package provider

import (
	"encoding/hex"
	"io"
	"net/http"
	"sync"
	"time"
)

type attachmentDownloadKey struct {
	scope AgentScope
	id    string
}

type attachmentDownloadSnapshot struct {
	Status   string `json:"status"`
	Received int64  `json:"received"`
	Total    int64  `json:"total,omitempty"`
}

type attachmentDownloadProgress struct {
	mu       sync.Mutex
	snapshot attachmentDownloadSnapshot
	updated  time.Time
}

const attachmentDownloadRetention = time.Hour

type attachmentDownloadStore struct {
	mu      sync.Mutex
	entries map[attachmentDownloadKey]*attachmentDownloadProgress
}

func validAttachmentDownloadID(id string) bool {
	if len(id) != 32 {
		return false
	}
	_, err := hex.DecodeString(id)
	return err == nil
}

func (s *attachmentDownloadStore) start(scope AgentScope, id string) *attachmentDownloadProgress {
	if !validAttachmentDownloadID(id) {
		return nil
	}
	now := time.Now()
	s.mu.Lock()
	defer s.mu.Unlock()
	for key, entry := range s.entries {
		_, updated := entry.read()
		if now.Sub(updated) > attachmentDownloadRetention {
			delete(s.entries, key)
		}
	}
	key := attachmentDownloadKey{scope, id}
	if len(s.entries) >= 1024 && s.entries[key] == nil {
		return nil
	}
	if s.entries == nil {
		s.entries = make(map[attachmentDownloadKey]*attachmentDownloadProgress)
	}
	progress := &attachmentDownloadProgress{
		snapshot: attachmentDownloadSnapshot{Status: "running"},
		updated:  now,
	}
	s.entries[key] = progress
	return progress
}

func (p *attachmentDownloadProgress) read() (attachmentDownloadSnapshot, time.Time) {
	p.mu.Lock()
	defer p.mu.Unlock()
	return p.snapshot, p.updated
}

func (p *attachmentDownloadProgress) finish(success bool) {
	if p == nil {
		return
	}
	p.mu.Lock()
	defer p.mu.Unlock()
	p.snapshot.Status = "failed"
	if success {
		p.snapshot.Status = "complete"
	}
	p.updated = time.Now()
}

func (p *attachmentDownloadProgress) writer(out io.Writer, total int64) io.Writer {
	if p == nil {
		return out
	}
	p.mu.Lock()
	p.snapshot.Total = total
	p.mu.Unlock()
	return attachmentProgressWriter{out: out, progress: p}
}

type attachmentProgressWriter struct {
	out      io.Writer
	progress *attachmentDownloadProgress
}

func (w attachmentProgressWriter) Write(buf []byte) (int, error) {
	n, err := w.out.Write(buf)
	w.progress.mu.Lock()
	w.progress.snapshot.Received += int64(n)
	w.progress.updated = time.Now()
	w.progress.mu.Unlock()
	return n, err
}

func (s *pluginServer) serveAttachmentDownloadProgress(w http.ResponseWriter, r *http.Request, id string) {
	w.Header().Set("Cache-Control", "no-store")
	account, selector := currentRequestAccountID(r), r.URL.Query().Get("name")
	if account == "" {
		http.Error(w, "account id is required", http.StatusUnauthorized)
		return
	}
	if !validAttachmentDownloadID(id) {
		http.NotFound(w, r)
		return
	}
	// The download request authorizes the target before creating a record.
	// Lookups also require the initiating account and exact target.
	key := attachmentDownloadKey{NormalizeAgentScope(selector, account), id}
	s.attachmentDownloads.mu.Lock()
	progress := s.attachmentDownloads.entries[key]
	s.attachmentDownloads.mu.Unlock()
	if progress == nil {
		http.NotFound(w, r)
		return
	}
	snapshot, updated := progress.read()
	if time.Since(updated) > attachmentDownloadRetention {
		http.NotFound(w, r)
		return
	}
	writeJSON(w, snapshot)
}

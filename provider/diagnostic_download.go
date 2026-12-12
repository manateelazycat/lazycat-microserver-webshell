package provider

import (
	"bytes"
	"crypto/rand"
	"errors"
	"io"
	"mime"
	"net/http"
	"regexp"
	"sync"
	"time"
	"unicode/utf8"
)

const (
	diagnosticDownloadLimit = 8 << 20
	diagnosticDownloadTTL   = 2 * time.Minute
	diagnosticDownloadSlots = 8
)

var diagnosticFilename = regexp.MustCompile(`^webshell-[a-zA-Z0-9-]{1,100}-log\.md$`)

type diagnosticDownload struct {
	account  string
	filename string
	body     []byte
	expires  time.Time
}

type diagnosticDownloadStore struct {
	slots chan struct{}
	items sync.Map
}

func newDiagnosticDownloadStore() *diagnosticDownloadStore {
	return &diagnosticDownloadStore{slots: make(chan struct{}, diagnosticDownloadSlots)}
}

func (s *diagnosticDownloadStore) stage(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	account := currentRequestAccountID(r)
	if account == "" {
		http.Error(w, "account id is required", http.StatusUnauthorized)
		return
	}
	filename := r.PathValue("filename")
	if !diagnosticFilename.MatchString(filename) {
		http.Error(w, "invalid log filename", http.StatusBadRequest)
		return
	}
	kind, _, err := mime.ParseMediaType(r.Header.Get("Content-Type"))
	if err != nil || kind != "text/markdown" {
		http.Error(w, "expected a Markdown log", http.StatusUnsupportedMediaType)
		return
	}
	select {
	case s.slots <- struct{}{}:
	default:
		http.Error(w, "too many pending log downloads", http.StatusTooManyRequests)
		return
	}
	saved := false
	defer func() {
		if !saved {
			<-s.slots
		}
	}()

	controller := http.NewResponseController(w)
	_ = controller.SetReadDeadline(time.Now().Add(30 * time.Second))
	defer controller.SetReadDeadline(time.Time{})
	body, err := io.ReadAll(http.MaxBytesReader(w, r.Body, diagnosticDownloadLimit))
	var tooLarge *http.MaxBytesError
	switch {
	case errors.As(err, &tooLarge):
		http.Error(w, "log is too large", http.StatusRequestEntityTooLarge)
		return
	case err != nil || len(body) == 0 || !utf8.Valid(body):
		http.Error(w, "invalid Markdown log", http.StatusBadRequest)
		return
	}

	token := rand.Text()
	s.items.Store(token, diagnosticDownload{
		account: account, filename: filename, body: body, expires: time.Now().Add(diagnosticDownloadTTL),
	})
	saved = true
	// Android may fetch the same attachment once in WebView and again in its downloader.
	time.AfterFunc(diagnosticDownloadTTL, func() {
		s.items.Delete(token)
		<-s.slots
	})
	writeJSONStatus(w, http.StatusCreated, map[string]string{"token": token})
}

func (s *diagnosticDownloadStore) serve(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	account := currentRequestAccountID(r)
	if account == "" {
		http.Error(w, "account id is required", http.StatusUnauthorized)
		return
	}
	value, _ := s.items.Load(r.URL.Query().Get("token"))
	log, ok := value.(diagnosticDownload)
	if !ok || log.account != account || log.filename != r.PathValue("filename") || !time.Now().Before(log.expires) {
		http.NotFound(w, r)
		return
	}
	w.Header().Set("Content-Type", "text/markdown; charset=utf-8")
	w.Header().Set("Content-Disposition", attachmentDisposition(log.filename))
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Content-Security-Policy", "sandbox")
	http.ServeContent(w, r, log.filename, time.Time{}, bytes.NewReader(log.body))
}

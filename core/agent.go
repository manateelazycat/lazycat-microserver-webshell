package core

import (
	"bufio"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"os"
	"path/filepath"
	"strings"
	"sync"
)

const (
	// v27 falls back to bounded raw history when a pane's checkpoint parser
	// fails, retaining diagnostics without rebuilding it. WASM is unchanged from v26.
	// v29 adds the local runtime; existing wire and checkpoint formats are unchanged.
	// v30 aligns the local Unified ready message with the container handshake.
	// v31 adds independent local shell sessions for the optional SSH adapter.
	// v32 adds optional managed SSH routes with purpose-scoped authorization.
	// v33 accepts non-empty SSH passwords without bcrypt's input limit and allows
	// 120 seconds for interactive authentication. Browser/checkpoint wire is unchanged.
	// v34 adds optional, on-demand host metrics for client instance cards.
	// v35 updates Chinese instance terminology; wire and checkpoint formats are unchanged.
	// v36 adds SSH exec, file transfer, forwarding, terminal modes and resume.
	// v37 separates SSH admission from the lifetime of owned terminal tasks.
	// v38 adds native allocation safety/diagnostics and changes the checkpoint WASM hash.
	// v39 initializes reused WASM page cells before publishing their new managed tables.
	// v40 adds a purpose-scoped local service publication tunnel; terminal replay is unchanged.
	// v41 owns the standalone client runtime; v40 wire protocols remain compatible.
	// v42 persists browser cursor appearance; terminal wire and checkpoint formats are unchanged.
	// v43 fixes physical PTY activity identity; wire and checkpoint formats are unchanged.
	// v44 adds read-only workspace inspection; terminal wire and WASM are unchanged.
	// v45 refreshes existing-pane activity during read-only workspace inspection.
	// v46 adds Provider-side workspace inspection compatibility for deployed PC cores.
	// v47 exposes output positions in workspace metadata for background unread tracking.
	// v48 observes terminal application lifecycle independently of foreground activity.
	// v49 adds the Provider's public, account-scoped instance order bridge;
	// terminal wire formats and checkpoint WASM remain unchanged.
	// v50 answers application lifecycle capability queries before the DA sentinel;
	// terminal wire formats and checkpoint WASM remain unchanged.
	// v51 moves the checkpoint core to Ghostty 1.4 and replaces whole-heap
	// ghostty-memory-v1 exports with ghostty-snapshot-v1 (GHOSTSNP); memory-v1
	// requests replay raw history.
	// v52 adds optional process/DI agent identity (pane.agent), independent of
	// turn status and recognizing the installed Antigravity CLI (agy); excludes
	// semantic OSC 133 zones from agent lifecycle detection and honors CAN/SUB
	// cancellation. Wire, checkpoint and GHOSTSNP snapshot formats match v51.
	// The client-runtime branch also introduced the following compatible capabilities.
	// Upstream v43 also restores physical PTY activity identity.
	// 主线 v44 增加移动端预输入设置，终端帧与快照格式不变。
	// v43 connects the native runtime through authenticated persistent channels.
	// v44 isolates the complete WASM patch build cache and changes its fingerprint.
	// v43 and earlier remain wire-compatible and use raw replay for this frontend.
	// v45 moves native registration and live worker updates into launcher v2.
	// v46 moves native runtime access to private IPC; v45 container agents remain compatible.
	// v47 prepares cached-launcher updates before worker creation; terminal frames stay compatible.
	// v51 reports the LightOS LPK version separately from runtime content digests.
	// v52 reuses the in-process PTY library; terminal wire and task ownership are unchanged.
	// v53 incorporates upstream activity fixes and the merged WASM build.
	// v54 合入主线移动预输入与 Codex 输入修复，沿用 v53 的 WASM 和终端帧。
	// v55 combines V3 workspace inspection and lifecycle reporting with the native runtime;
	// the merged WASM differs from v53/v54, which retain attach and raw history replay.
	// v56 merges Ghostty 1.4 snapshots and agent identity with the distributed runtime.
	// v57 follows the PTY helper relocation into hportal misc/cli; wire and snapshot formats stay unchanged.
	// v58 enables official Ghostty Kitty rendering and ordered core-owned query replies.
	// v59 recognizes CLI entrypoints and Redis multi-call binaries in Linux foreground metadata.
	// v60 binds shared PTY geometry to a pointer takeover on the attached connection.
	// v61 isolates Agent maintenance from login profiles and separates diagnostics from receipts.
	// v62 adds optional authenticated macOS IPC for physical terminal queues.
	// v63 scans generated terminal echoes by chunk during sustained PTY output.
	// v64 reduces checkpoint compilation's loop-check overhead on amd64 and arm64.
	// v65 reports container directory permission errors in the Provider.
	// v66 can move a live pane to an existing tab in the same workspace.
	AgentProtocolVersion = "lcmd-webshell-agent-v71"

	agentFrameBinary         = byte('B')
	AgentFrameText           = byte('T')
	AgentFrameInput          = byte('I')
	AgentFrameGeneratedInput = byte('G')
	AgentFrameResize         = byte('R')
	AgentFrameDetach         = byte('D')

	agentMaxFramePayload = 32 << 20
	AgentReconcileMarker = "__LCMD_WEBSHELL_AGENT_RECONCILED__"
)

type agentDaemon struct {
	runtime   *Runtime
	mu        sync.Mutex
	selector  string
	accountID string
	username  string
	workspace *terminalWorkspace
	closed    bool
}

func (rt *Runtime) runAgentDaemon(socketPath, readyFile, selector, accountID, username string) error {
	if err := rt.platform.ResetAgentSignals(); err != nil {
		return fmt.Errorf("reset agent daemon signal disposition failed: %w", err)
	}
	if err := rt.platform.RaiseAgentOpenFilesLimit(); err != nil {
		return fmt.Errorf("raise agent open files limit failed: %w", err)
	}
	socketPath = strings.TrimSpace(socketPath)
	if socketPath == "" {
		return errors.New("agent socket path is required")
	}
	if err := os.MkdirAll(filepath.Dir(socketPath), 0o755); err != nil {
		return fmt.Errorf("create agent socket directory failed: %w", err)
	}
	listener, cleanup, err := rt.platform.ListenAgent(socketPath)
	if err != nil {
		return err
	}
	defer cleanup()
	if err := writeAgentReadyFile(readyFile); err != nil {
		return fmt.Errorf("write agent readiness marker failed: %w", err)
	}

	daemon := &agentDaemon{
		selector:  strings.TrimSpace(selector),
		runtime:   rt,
		accountID: strings.TrimSpace(accountID),
		username:  strings.TrimSpace(username),
	}
	for {
		conn, err := listener.Accept()
		if err != nil {
			return fmt.Errorf("accept agent unix socket connection failed: %w", err)
		}
		go daemon.handleConn(conn)
	}
}

func writeAgentReadyFile(readyFile string) error {
	readyFile = strings.TrimSpace(readyFile)
	if readyFile == "" {
		return nil
	}
	dir := filepath.Dir(readyFile)
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return err
	}
	temporary, err := os.CreateTemp(dir, ".lcmd-webshell-agent.ready.*")
	if err != nil {
		return err
	}
	temporaryPath := temporary.Name()
	defer os.Remove(temporaryPath)
	if err := temporary.Chmod(0o600); err != nil {
		_ = temporary.Close()
		return err
	}
	if _, err := io.WriteString(temporary, agentReadyMarker+"\n"); err != nil {
		_ = temporary.Close()
		return err
	}
	if err := temporary.Close(); err != nil {
		return err
	}
	return os.Rename(temporaryPath, readyFile)
}

func (d *agentDaemon) handleConn(conn net.Conn) {
	defer conn.Close()
	reader := bufio.NewReader(conn)
	line, err := reader.ReadBytes('\n')
	if err != nil {
		return
	}
	var request AgentRequest
	if err := json.Unmarshal(bytesTrimSpace(line), &request); err != nil {
		_ = json.NewEncoder(conn).Encode(AgentResponse{OK: false, Version: AgentProtocolVersion, Error: err.Error()})
		return
	}
	switch strings.TrimSpace(request.Type) {
	case "ping":
		d.mu.Lock()
		err := d.validateRequestSelectorLocked(request.Selector)
		if err == nil {
			err = d.validateRequestAccountLocked(request.AccountID)
		}
		d.mu.Unlock()
		response := AgentResponse{OK: err == nil, Version: AgentProtocolVersion}
		if err != nil {
			response.Error = err.Error()
		}
		_ = json.NewEncoder(conn).Encode(response)
	case "state":
		state, err := d.WorkspaceState(context.Background(), request)
		d.writeStateResponse(conn, state, err)
	case "inspect":
		state, err := d.inspectWorkspace(context.Background(), request)
		d.writeStateResponse(conn, state, err)
	case "action":
		state, err := d.applyWorkspaceAction(context.Background(), request)
		d.writeStateResponse(conn, state, err)
	case "activity":
		activity, err := d.workspaceActivity(context.Background(), request)
		response := AgentResponse{OK: err == nil, Version: AgentProtocolVersion, Activity: activity}
		if err != nil {
			response.Error = err.Error()
		}
		_ = json.NewEncoder(conn).Encode(response)
	case "attach":
		d.handleAttach(context.Background(), conn, reader, request)
	default:
		_ = json.NewEncoder(conn).Encode(AgentResponse{OK: false, Version: AgentProtocolVersion, Error: "unknown request type"})
	}
}

func (d *agentDaemon) writeStateResponse(w io.Writer, state WorkspaceState, err error) {
	response := AgentResponse{OK: err == nil, Version: AgentProtocolVersion}
	if err != nil {
		response.Error = err.Error()
	} else {
		response.State = &state
	}
	_ = json.NewEncoder(w).Encode(response)
}

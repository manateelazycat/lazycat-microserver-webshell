import { installFullscreenTuiTouchAdapter } from "./common/index.js";

/**
 * Installs shared touch gestures and tool-specific desktop adapters.
 * Desktop identity rules and shared gesture mechanics live in their own modules;
 * this controller supplies application actions and cancellation commands;
 * gesture state remains in each adapter.
 */
export function createTerminalTUIAdapterInstaller({
  ElementCtor = globalThis.Element,
  isTouchShortcutLayout = () => false,
  isMobileMenuOpen = () => false,
  isClaudeContextMenuEvent = () => false,
  isClaudeDesktopSelectionEvent = () => false,
  isCodexContextMenuEvent = () => false,
  isCodexDesktopSelectionEvent = () => false,
  isGrokContextMenuEvent = () => false,
  isGrokDesktopSelectionEvent = () => false,
  isOpencodeContextMenuEvent = () => false,
  isOpencodeDesktopSelectionEvent = () => false,
  getTerminalMouse = () => null,
  getTerminalIME = () => null,
  getTerminalSelection = () => null,
  getTerminalResize = () => null,
  setActivePane = () => {},
  getTabById = () => null,
  markContextMenuCandidate = () => {},
  registerCleanup = () => {},
  installCodexFullscreenContextMenuAdapter = () => {},
  installCodexFullscreenDesktopSelectionAdapter = () => {},
  installOpencodeFullscreenContextMenuAdapter = () => {},
  installOpencodeFullscreenDesktopSelectionAdapter = () => {},
  installClaudeFullscreenContextMenuAdapter = () => {},
  installClaudeFullscreenDesktopSelectionAdapter = () => {},
  installGrokFullscreenContextMenuAdapter = () => {},
  installGrokFullscreenDesktopSelectionAdapter = () => {},
  moveThresholdPx = 8,
  longPressDelayMs = 450,
  desktopSelectionMoveThresholdPx = 4,
} = {}) {
  const touchCancellations = new WeakMap();
  const isElement = (value) => (
    typeof ElementCtor === "function"
      ? value instanceof ElementCtor
      : Boolean(value && typeof value.closest === "function")
  );

  const activateSessionPane = (session) => {
    const tab = getTabById(session?.tabId);
    if (tab && session?.id) {
      setActivePane(tab, session.id, { focus: false });
    }
  };

  const touchOptions = (session, host) => ({
    shell: session?.shellEl,
    shouldStart: (event) => {
      if (
        !isTouchShortcutLayout()
        || Number(event?.touches?.length || 0) !== 1
        || getTerminalMouse()?.hasTracking(session) !== true
        || isMobileMenuOpen()
      ) {
        return false;
      }
      const target = event?.target;
      return isElement(target)
        && !target.closest(".mobile-selection-handle")
        && target.closest(".terminal-host") === host;
    },
    cellFromPoint: (clientX, clientY) => getTerminalSelection()?.cellFromPoint(session, clientX, clientY),
    activatePane: () => activateSessionPane(session),
    markContextMenuCandidate,
    blurInput: () => getTerminalIME()?.blurInput(session),
    suppressTouchScroll: () => getTerminalSelection()?.suppressTouchScroll(session),
    applySelection: (start, end, options) => getTerminalSelection()?.apply(session, start, end, options),
    selectStringAtCell: (cell) => getTerminalSelection()?.selectStringAtCell(session, cell),
    updateSelectionHandles: () => getTerminalSelection()?.updateHandles(session),
    updateSelectionAutoScroll: (state, applyPoint) => getTerminalSelection()?.updateAutoScroll(session, state, applyPoint),
    stopSelectionAutoScroll: (state) => getTerminalSelection()?.stopAutoScroll(state),
    clearSelectionIfTapOutside: (touch) => getTerminalSelection()?.clearIfTapOutside(session, touch) === true,
    hasSelection: () => getTerminalSelection()?.hasSelection(session) === true,
    isKeyboardClaimed: (event) => getTerminalIME()?.isKeyboardClaimed(event) === true,
    shouldPreserveTouchDefault: (event) => getTerminalIME()?.shouldPreserveTouchDefault?.(event) === true,
    prepareMouseInput: () => getTerminalResize()?.reassertSize(session),
    rowHeight: () => {
      const renderer = session?.term?.renderer;
      return Math.max(
        moveThresholdPx,
        Number(renderer?.getMetrics?.().height) || Number(renderer?.charHeight) || 18,
      );
    },
    sendWheel: (steps, event, touch) => getTerminalMouse()?.sendWheel(session, steps, event, touch) === true,
    sendClick: (event, touch) => getTerminalMouse()?.sendClick(session, event, touch) === true,
    registerCleanup: (callback) => registerCleanup(session, callback),
    moveThresholdPx,
    longPressDelayMs,
  });

  const installTouch = (session) => {
    const shell = session?.shellEl;
    const host = session?.terminalHost;
    if (!shell || !host || !session?.term || touchCancellations.has(session)) {
      return false;
    }
    const cancel = installFullscreenTuiTouchAdapter(touchOptions(session, host));
    touchCancellations.set(session, cancel);
    registerCleanup(session, () => touchCancellations.delete(session));
    return true;
  };

  const installClaudeContextMenu = (session) => {
    const shell = session?.shellEl;
    const host = session?.terminalHost;
    if (!shell || !host) {
      return false;
    }
    installClaudeFullscreenContextMenuAdapter({
      shell,
      shouldStart: (event) => {
        const target = event?.target;
        return isElement(target)
          && target.closest(".terminal-host") === host
          && isClaudeContextMenuEvent(session, event);
      },
      claimEvent: (event) => getTerminalMouse()?.claimEvent(event),
      registerCleanup: (callback) => registerCleanup(session, callback),
    });
    return true;
  };

  const installClaudeDesktopSelection = (session) => {
    const shell = session?.shellEl;
    const host = session?.terminalHost;
    if (!shell || !host) {
      return false;
    }
    installClaudeFullscreenDesktopSelectionAdapter({
      shell,
      shouldStart: (event) => {
        const target = event?.target;
        return isElement(target)
          && target.closest(".terminal-host") === host
          && isClaudeDesktopSelectionEvent(session, event);
      },
      claimEvent: (event) => getTerminalMouse()?.claimEvent(event),
      sendClick: (event) => getTerminalMouse()?.sendClick(session, event) === true,
      registerCleanup: (callback) => registerCleanup(session, callback),
      moveThresholdPx: desktopSelectionMoveThresholdPx,
    });
    return true;
  };

  const installGrokContextMenu = (session) => {
    const shell = session?.shellEl;
    const host = session?.terminalHost;
    if (!shell || !host) {
      return false;
    }
    installGrokFullscreenContextMenuAdapter({
      shell,
      shouldStart: (event) => {
        const target = event?.target;
        return isElement(target)
          && target.closest(".terminal-host") === host
          && isGrokContextMenuEvent(session, event);
      },
      claimEvent: (event) => getTerminalMouse()?.claimEvent(event),
      registerCleanup: (callback) => registerCleanup(session, callback),
    });
    return true;
  };

  const installCodexContextMenu = (session) => {
    const shell = session?.shellEl;
    const host = session?.terminalHost;
    if (!shell || !host) return false;
    installCodexFullscreenContextMenuAdapter({
      shell,
      shouldStart: (event) => {
        const target = event?.target;
        return isElement(target)
          && target.closest(".terminal-host") === host
          && isCodexContextMenuEvent(session, event);
      },
      claimEvent: (event) => getTerminalMouse()?.claimEvent(event),
      registerCleanup: (callback) => registerCleanup(session, callback),
    });
    return true;
  };

  const installOpencodeContextMenu = (session) => {
    const shell = session?.shellEl;
    const host = session?.terminalHost;
    if (!shell || !host) return false;
    installOpencodeFullscreenContextMenuAdapter({
      shell,
      shouldStart: (event) => {
        const target = event?.target;
        return isElement(target)
          && target.closest(".terminal-host") === host
          && isOpencodeContextMenuEvent(session, event);
      },
      claimEvent: (event) => getTerminalMouse()?.claimEvent(event),
      registerCleanup: (callback) => registerCleanup(session, callback),
    });
    return true;
  };

  const installGrokDesktopSelection = (session) => {
    const shell = session?.shellEl;
    const host = session?.terminalHost;
    if (!shell || !host) {
      return false;
    }
    installGrokFullscreenDesktopSelectionAdapter({
      shell,
      shouldStart: (event) => {
        const target = event?.target;
        return isElement(target)
          && target.closest(".terminal-host") === host
          && isGrokDesktopSelectionEvent(session, event);
      },
      claimEvent: (event) => getTerminalMouse()?.claimEvent(event),
      sendClick: (event) => getTerminalMouse()?.sendClick(session, event) === true,
      registerCleanup: (callback) => registerCleanup(session, callback),
      moveThresholdPx: desktopSelectionMoveThresholdPx,
    });
    return true;
  };

  const installCodexDesktopSelection = (session) => {
    const shell = session?.shellEl;
    const host = session?.terminalHost;
    if (!shell || !host) return false;
    installCodexFullscreenDesktopSelectionAdapter({
      shell,
      shouldStart: (event) => {
        const target = event?.target;
        return isElement(target)
          && target.closest(".terminal-host") === host
          && isCodexDesktopSelectionEvent(session, event);
      },
      claimEvent: (event) => getTerminalMouse()?.claimEvent(event),
      // Shift-click extends WebShell's local selection; do not let Codex also select.
      sendClick: (event) => event?.shiftKey !== true && getTerminalMouse()?.sendClick(session, event) === true,
      registerCleanup: (callback) => registerCleanup(session, callback),
      moveThresholdPx: desktopSelectionMoveThresholdPx,
    });
    return true;
  };

  const installOpencodeDesktopSelection = (session) => {
    const shell = session?.shellEl;
    const host = session?.terminalHost;
    if (!shell || !host) return false;
    installOpencodeFullscreenDesktopSelectionAdapter({
      shell,
      shouldStart: (event) => {
        const target = event?.target;
        return isElement(target)
          && target.closest(".terminal-host") === host
          && isOpencodeDesktopSelectionEvent(session, event);
      },
      claimEvent: (event) => getTerminalMouse()?.claimEvent(event),
      // Preserve WebShell's Shift-click selection without forwarding it to opencode.
      sendClick: (event) => event?.shiftKey !== true && getTerminalMouse()?.sendClick(session, event) === true,
      registerCleanup: (callback) => registerCleanup(session, callback),
      moveThresholdPx: desktopSelectionMoveThresholdPx,
    });
    return true;
  };

  return Object.freeze({
    cancelTouchInteraction(session) {
      touchCancellations.get(session)?.();
    },
    installClaudeContextMenu,
    installClaudeDesktopSelection,
    installCodexContextMenu,
    installCodexDesktopSelection,
    installGrokContextMenu,
    installGrokDesktopSelection,
    installOpencodeContextMenu,
    installOpencodeDesktopSelection,
    installTouch,
  });
}

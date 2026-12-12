import { createTerminalMouseLifecycle } from "./mouse_lifecycle.js";
import {
  encodeTerminalMouseSequence,
  terminalMouseButtonFromButtons,
  terminalMouseButtonFromEvent,
  terminalMouseEventFromTouch,
  terminalMouseTrackingState,
} from "./mouse_model.js";

export function createTerminalMouseController({
  documentObject = globalThis.document,
  lifecycleFactory = createTerminalMouseLifecycle,
  cellFromPoint = () => null,
  activateSession = () => {},
  clearSelection = () => {},
  sendInput = () => {},
  reassertSize = () => {},
  canBrowseLocally = () => false,
  registerSessionCleanup = () => {},
} = {}) {
  const lifecycle = lifecycleFactory({ documentObject });
  const claimedEvents = new WeakSet();
  const cleanupRegisteredSessions = new WeakSet();
  const installedSessions = new WeakSet();
  const sessions = new Set();
  let started = false;
  let disposed = false;

  const start = () => {
    if (started || disposed) {
      return;
    }
    started = true;
    lifecycle.start();
  };

  const ensureSessionCleanup = (session) => {
    if (!session || cleanupRegisteredSessions.has(session)) {
      return;
    }
    cleanupRegisteredSessions.add(session);
    registerSessionCleanup(session, () => disposeSession(session));
  };

  const trackingState = (session) => disposed || canBrowseLocally(session) ? null : terminalMouseTrackingState(session);

  const encode = (session, event, action, button = -1) => {
    if (disposed) {
      return "";
    }
    const state = trackingState(session);
    if (!state) {
      return "";
    }
    const cell = cellFromPoint(session, event?.clientX, event?.clientY);
    return encodeTerminalMouseSequence({
      trackingState: state,
      cell,
      event,
      action,
      button,
    });
  };

  const sendClick = (session, event, touch = null) => {
    if (disposed || !session) {
      return false;
    }
    const mouseEvent = touch ? terminalMouseEventFromTouch(event, touch) : event;
    const press = encode(session, mouseEvent, "press", 0);
    if (!press) {
      return false;
    }
    const release = encode(session, mouseEvent, "release", 0);
    sendInput(session, press + release);
    return true;
  };

  const sendWheel = (session, steps, event, touch) => {
    if (disposed || !session) {
      return false;
    }
    const count = Math.abs(Math.trunc(Number(steps) || 0));
    if (!count) {
      return false;
    }
    const wheelEvent = terminalMouseEventFromTouch(event, touch, {
      deltaX: 0,
      deltaY: Math.sign(steps),
    });
    const sequence = encode(session, wheelEvent, "wheel");
    if (!sequence) {
      return false;
    }
    sendInput(session, sequence.repeat(count));
    return true;
  };

  const stopEvent = (event) => {
    event?.preventDefault?.();
    event?.stopPropagation?.();
    event?.stopImmediatePropagation?.();
  };

  const installSession = (session) => {
    if (disposed || installedSessions.has(session)) {
      return;
    }
    const shell = session?.shellEl;
    const host = session?.terminalHost;
    if (!shell || !host || !session?.term) {
      return;
    }
    start();
    installedSessions.add(session);
    sessions.add(session);
    ensureSessionCleanup(session);

    const isTerminalMouseTarget = (target) => target?.closest?.(".terminal-host") === host;
    const mouseState = {
      activeButton: -1,
      lastMoveSequence: "",
    };
    const wheelState = {
      remainderPx: 0,
      direction: 0,
      axis: "",
      deltaMode: -1,
      tracking: "",
    };
    const resetWheelState = () => {
      wheelState.remainderPx = 0;
      wheelState.direction = 0;
      wheelState.axis = "";
      wheelState.deltaMode = -1;
      wheelState.tracking = "";
    };
    const syncWheelTracking = () => {
      const state = trackingState(session);
      const tracking = state ? [state.x10, state.normal, state.drag, state.any, state.sgr].join(":") : "";
      if (tracking !== wheelState.tracking) {
        resetWheelState();
        wheelState.tracking = tracking;
      }
      return state;
    };
    const sendMouseSequence = (event, action, button = -1) => {
      const sequence = encode(session, event, action, button);
      if (!sequence) {
        return false;
      }
      if (action === "move") {
        if (sequence === mouseState.lastMoveSequence) {
          return true;
        }
        mouseState.lastMoveSequence = sequence;
      } else {
        mouseState.lastMoveSequence = "";
      }
      reassertSize(session, event);
      sendInput(session, sequence);
      return true;
    };

    const handleMouseDown = (event) => {
      if (claimedEvents.has(event)) {
        mouseState.activeButton = -1;
        mouseState.lastMoveSequence = "";
        return;
      }
      if (!isTerminalMouseTarget(event.target)) {
        return;
      }
      if (!trackingState(session)) {
        mouseState.activeButton = -1;
        mouseState.lastMoveSequence = "";
        return;
      }
      const button = terminalMouseButtonFromEvent(event);
      if (button < 0) {
        return;
      }
      stopEvent(event);
      activateSession(session);
      mouseState.activeButton = button;
      sendMouseSequence(event, "press", button);
    };

    const handleMouseMove = (event) => {
      if (claimedEvents.has(event)) {
        return;
      }
      const state = trackingState(session);
      if (!state) {
        mouseState.lastMoveSequence = "";
        return;
      }
      const button = terminalMouseButtonFromButtons(event.buttons, mouseState.activeButton);
      const hasCapturedButton = mouseState.activeButton >= 0;
      const isLocalTarget = isTerminalMouseTarget(event.target);
      if (!hasCapturedButton && !isLocalTarget) {
        return;
      }
      if (hasCapturedButton || (isLocalTarget && state.any)) {
        stopEvent(event);
      }
      sendMouseSequence(event, "move", hasCapturedButton ? button : -1);
    };

    const handleMouseUp = (event) => {
      if (claimedEvents.has(event)) {
        mouseState.activeButton = -1;
        mouseState.lastMoveSequence = "";
        return;
      }
      const hadActiveButton = mouseState.activeButton >= 0;
      const state = trackingState(session);
      if (!state && !hadActiveButton) {
        return;
      }
      const button = terminalMouseButtonFromEvent(event);
      const releasedButton = mouseState.activeButton >= 0 ? mouseState.activeButton : button;
      mouseState.activeButton = terminalMouseButtonFromButtons(event.buttons, mouseState.activeButton);
      if (mouseState.activeButton === releasedButton) {
        mouseState.activeButton = -1;
      }
      mouseState.lastMoveSequence = "";
      if (!state) {
        return;
      }
      if (hadActiveButton || isTerminalMouseTarget(event.target)) {
        stopEvent(event);
        sendMouseSequence(event, "release", releasedButton);
      }
    };

    const handleWheel = (event) => {
      if (!isTerminalMouseTarget(event.target) || !syncWheelTracking()) {
        return;
      }
      // Even a fraction of a row belongs to the application. Do not let it
      // reach Ghostty's history/alternate-screen wheel handler.
      stopEvent(event);
      if (event.momentum === true) {
        resetWheelState();
        return;
      }
      const deltaMode = event.deltaMode;
      const sequence = encode(session, event, "wheel");
      if (!sequence) {
        resetWheelState();
        return;
      }
      // Preserve the protocol encoder's existing dominant-axis mapping.
      const axis = Math.abs(event.deltaY || 0) >= Math.abs(event.deltaX || 0) ? "y" : "x";
      const delta = axis === "y" ? event.deltaY : event.deltaX;
      const direction = Math.sign(delta);
      const renderer = session.term.renderer;
      const rowHeight = Math.max(1, Number(renderer?.getMetrics?.().height) || Number(renderer?.charHeight) || 20);
      let deltaPx = Math.abs(delta);
      if (deltaMode === 1) {
        deltaPx *= rowHeight;
      } else if (deltaMode === 2) {
        deltaPx *= rowHeight * session.term.rows;
      }
      if (!Number.isFinite(deltaPx) || !deltaPx) {
        resetWheelState();
        return;
      }
      if (direction !== wheelState.direction || axis !== wheelState.axis || deltaMode !== wheelState.deltaMode) {
        wheelState.remainderPx = 0;
      }
      wheelState.direction = direction;
      wheelState.axis = axis;
      wheelState.deltaMode = deltaMode;
      wheelState.remainderPx += deltaPx;
      const count = Math.trunc(wheelState.remainderPx / rowHeight);
      if (!count) {
        return;
      }
      wheelState.remainderPx -= count * rowHeight;
      mouseState.lastMoveSequence = "";
      reassertSize(session, event);
      sendInput(session, sequence.repeat(count));
    };

    const handleClickLike = (event) => {
      if (claimedEvents.has(event)) {
        return;
      }
      if (isTerminalMouseTarget(event.target) && trackingState(session)) {
        stopEvent(event);
      }
    };

    const listenerOptions = { capture: true, passive: false };
    lifecycle.listenSession(session, shell, "mousedown", handleMouseDown, listenerOptions);
    lifecycle.listenSession(session, shell, "mousemove", handleMouseMove, listenerOptions);
    lifecycle.listenSession(session, shell, "wheel", handleWheel, listenerOptions);
    lifecycle.listenSession(session, shell, "click", handleClickLike, listenerOptions);
    lifecycle.listenSession(session, shell, "dblclick", handleClickLike, listenerOptions);
    lifecycle.listenSession(session, shell, "auxclick", handleClickLike, listenerOptions);
    lifecycle.listenSession(session, shell, "contextmenu", handleClickLike, listenerOptions);
    lifecycle.listenSession(session, documentObject, "mousemove", handleMouseMove, listenerOptions);
    lifecycle.listenSession(session, documentObject, "mouseup", handleMouseUp, listenerOptions);
    const wheelRenderDisposable = session.term.onRender?.(() => {
      if (wheelState.remainderPx) {
        syncWheelTracking();
      }
    });
    lifecycle.addSessionCleanup(session, () => {
      wheelRenderDisposable?.dispose?.();
      resetWheelState();
      mouseState.activeButton = -1;
      mouseState.lastMoveSequence = "";
    });
  };

  function disposeSession(session) {
    if (!session) {
      return;
    }
    lifecycle.disposeSession(session);
    installedSessions.delete(session);
    sessions.delete(session);
  }

  return Object.freeze({
    claimEvent(event) {
      if (disposed || !event || (typeof event !== "object" && typeof event !== "function")) {
        return false;
      }
      claimedEvents.add(event);
      return true;
    },

    dispose() {
      if (disposed) {
        return;
      }
      disposed = true;
      for (const session of [...sessions]) {
        disposeSession(session);
      }
      lifecycle.dispose();
    },

    disposeSession,
    encode,

    hasTracking(session) {
      return Boolean(trackingState(session));
    },

    installSession,
    sendClick,
    sendWheel,
    start,
    trackingState,
  });
}

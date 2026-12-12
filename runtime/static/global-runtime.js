// Global runtime boundary.
//
// This file is the sole owner of application-wide state, startup ordering,
// page lifecycle wiring, recovery and teardown ordering. Feature behavior is
// implemented by the controllers imported below; this layer only creates
// them, passes explicit dependencies and coordinates their public APIs.
import { CanvasRenderer, FitAddon, Terminal, init as initGhostty } from "./ghostty-web.js";
import {
  createCodexThemeAdapter,
  resolveCodexKeyInput,
  resolveCodexShortcutInput,
  installCodexFullscreenContextMenuAdapter,
  installCodexFullscreenDesktopSelectionAdapter,
  isCodexFullscreenContextMenuCandidate,
  isCodexFullscreenDesktopSelectionCandidate,
  installClaudeFullscreenContextMenuAdapter,
  isClaudeFullscreenContextMenuCandidate,
  installClaudeFullscreenDesktopSelectionAdapter,
  isClaudeFullscreenDesktopSelectionCandidate,
  createTerminalTUIAdapterInstaller,
  installGrokFullscreenContextMenuAdapter,
  installGrokFullscreenDesktopSelectionAdapter,
  installOpencodeFullscreenContextMenuAdapter,
  installOpencodeFullscreenDesktopSelectionAdapter,
  isGrokFullscreenContextMenuCandidate,
  isGrokFullscreenDesktopSelectionCandidate,
  isOpencodeFullscreenContextMenuCandidate,
  isOpencodeFullscreenDesktopSelectionCandidate,
} from "./terminal/tui_adapters/index.js";
import {
  createDiagnosticsController,
  createDiagnosticsNetworkContext,
  createStartupDiagnostics,
} from "./diagnostics/index.js";
import { createDevicesController } from "./devices/index.js";
import { createServiceForwardingController } from "./service_forwarding/index.js";
import { createAttachmentsController, createAttachmentsAPI, validateAttachmentFiles } from "./attachments/index.js";
import { createPreInputController } from "./terminal/pre_input/index.js";
import {
  createInstancesController,
  isClientInstanceName,
  readInstanceTargetName,
} from "./instances/index.js";
import {
  createAppearanceController,
  createAppearanceRuntimeController,
} from "./appearance/index.js";
import {
  DEFAULT_TERMINAL_CURSOR_STYLE as defaultTerminalCursorStyle,
  DEFAULT_TERMINAL_FONT_FAMILY as defaultTerminalFontFamily,
  DEFAULT_TERMINAL_LINE_HEIGHT_PERCENT as defaultTerminalLineHeightPercent,
  DEFAULT_TERMINAL_SCROLLBACK as defaultTerminalScrollback,
  applyStickyModifierInput,
  canApplyStickyModifierInput,
  createSettingsController,
  normalizeMobileShortcutTextData,
  normalizeTerminalLineHeightPercent,
  readStoredTerminalFontSize,
  resolveMobileShortcutInputData,
} from "./settings/index.js";
import {
  TerminalReplayController,
  createTerminalSessionReplayController,
  terminalCheckpointCapabilitiesForTerminal,
} from "./terminal/history/index.js";
import {
  buildTerminalLogicalLines as buildLogicalLines,
  createTerminalClipboardController,
  createTerminalContextMenuController,
  createTerminalLinkController,
  createTerminalSearchController,
  terminalFullBufferText,
} from "./terminal/interaction/index.js";
import { retireClientTerminalHistory, requireManagedClientWorkspace } from "./terminal-client/index.js";
import { createTerminalOverviewController } from "./terminal/overview/index.js";
import {
  createTerminalPresentationController,
  createTerminalScreenRefreshController,
  createTerminalRenderProbe,
  createTerminalRendererAdapter,
  createTerminalRuntimeController,
  createTerminalSurfaceController,
  installKittyGraphicsSupport,
  isKittyGraphicsResponse,
  terminalPixelSize,
} from "./terminal/rendering/index.js";
import {
  createTerminalResizeController,
} from "./terminal/resize/index.js";
import { createTerminalMobileViewportController } from "./terminal/viewport/index.js";
import {
  createTerminalOutputController,
} from "./terminal/output/index.js";
import { createTerminalWorkScheduler } from "./terminal/scheduling/index.js";
import { createTerminalBackendManager } from "./terminal/backend/index.js";
import {
  createTerminalInputController,
  createTerminalIMEController,
  createTerminalKeyOverridesController,
  createMobileShortcutsController,
  isAndroidPlatform,
  isIOSPlatform,
} from "./terminal/input/index.js";
import { createTerminalLongScreenshot } from "./terminal/screenshot/index.js";
import { createTerminalMouseController } from "./terminal/mouse/index.js";
import { createTerminalSelectionController } from "./terminal/selection/index.js";
import { createTerminalPolicyController } from "./terminal/policy/index.js";
import { createTerminalMetricsController } from "./terminal/metrics/index.js";
import {
  TERMINAL_RUNTIME_CONFIG,
  TERMINAL_STORAGE_PREFIX,
} from "./terminal/config/index.js";
import {
  createTerminalSessionController,
  createTerminalSessionExitController,
  createTerminalSessionHealthController,
  createTerminalSessionInstallationController,
  createTerminalSessionResourceFactory,
  createTerminalSessionRecoveryController,
  createTerminalStartupErrorController,
} from "./terminal/session/index.js";
import {
  createTerminalSessionConnectionController,
  createTerminalSessionProtocolController,
  createTerminalTransportRuntimeController,
  createTerminalUnifiedTransportController,
  createTerminalThemeController,
  decodeFastBinaryFrame,
  terminalUnifiedWebSocketURL,
  terminalWebSocketURL,
} from "./terminal/transport/index.js";
import {
  createWorkspaceLayoutController,
  createWorkspaceLayoutViewController,
  createWorkspacePaneActivationController,
  createWorkspaceRefreshController,
  createWorkspaceStateApplyController,
  createWorkspaceTabActivationController,
  createWorkspaceTabController,
  createWorkspaceTabRegistry,
  createWorkspaceTabView,
  createWorkspaceTargetController,
  createWorkspaceActivityController,
  createWorkspaceAPI,
  createWorkspacePersistenceController,
  createWorkspacePresentationController,
  createWorkspaceTabLabelController,
  createWorkspaceTabNavigationController,
  createWorkspaceTabReorderController,
  ensureWorkspaceResponseSelector as ensureResponseSelector,
  restoreInitialWorkspaceLocation,
  workspaceResponseSelector as responseSelector,
} from "./workspace/index.js";
import {
  createAppBootstrapController,
  createLegacyWebShellStorageCleanupController,
  createAppCommandController,
  createAppDOMRegistry,
  createAppFeedbackController,
  createAppLayoutController,
  createAppLifecycle,
  createAppFileDropController,
  createDesktopWorkspaceController,
  createAppPasteController,
  formatPastedAttachmentPaths,
  createAgentProtocolUpdateController,
  createAppRuntimeRecoveryController,
  createAppShortcutController,
  createDialogController,
  createServerRevisionController,
} from "./app/index.js";
import { createSVGIconFactory } from "./ui/icons/index.js";
import { createSelectController } from "./ui/select_controller.js";
import { createI18nRuntime } from "./i18n.js";
import {
  isIndependentClient,
  openConfigurationPage,
} from "./vendor/lzc-mobile-bridge-0.0.2.js";

installKittyGraphicsSupport(Terminal);

const ghosttyWASMURL = new URL("./ghostty-vt.wasm", import.meta.url).toString();
const params = new URLSearchParams(globalThis.window?.location?.search || "");

export function startGlobalRuntime() {
  const i18n = createI18nRuntime({
    root: document,
    autoApply: true,
    observe: true,
  });
  if (typeof globalThis !== "undefined") {
    globalThis.$t = i18n.t;
  }
  const hadRequestedTarget = Boolean((params.get("target") || params.get("name") || "").trim());
  const restoredFromStorage = restoreInitialWorkspaceLocation({ windowObject: window, searchParams: params });
  const restoredWorkspace = params.get("workspace_restore") === "1" || (restoredFromStorage && !hadRequestedTarget);
  if (params.has("workspace_restore")) {
    params.delete("workspace_restore");
    const url = new URL(window.location.href);
    url.searchParams.delete("workspace_restore");
    window.history.replaceState(window.history.state, "", url);
  }
  const isEmbedMode = params.has("embed");
  document.body?.classList.toggle("is-embed-mode", isEmbedMode);
  const startupDiagnostics = createStartupDiagnostics();
  const markWebShellStartupMetric = startupDiagnostics.mark;
  const serverLogSinceUnixMS = Date.now();
  const ghosttyInitPromise = initGhostty(ghosttyWASMURL).then(() => {
    markWebShellStartupMetric("ghosttyReadyAt");
    startupDiagnostics.trace("Ghostty WASM 已就绪");
  });

  return (async () => {
  const domRegistry = createAppDOMRegistry({ documentObject: document });
  const {
    workspace: {
      tabs: tabsEl,
      newTabButton,
      mobileActiveTabTitle,
      terminalArea,
      emptyState,
      emptyStateAction,
    },
    agentProtocolUpdate: {
      notice: agentProtocolUpdateNotice,
    },
    startup: {
      errorPanel: startupErrorPanel,
      errorText: startupErrorText,
      errorRetry: startupErrorRetry,
      networkBanner,
      toast,
    },
    dialog: {
      backdrop: dialogBackdrop,
      panel: dialogPanel,
      title: dialogTitle,
      message: dialogMessage,
      input: dialogInput,
      cancel: dialogCancel,
      ok: dialogOK,
    },
    mobile: {
      shortcuts: mobileShortcuts,
      closeConfirmSheet: mobileCloseConfirmSheet,
      closeConfirmScrim: mobileCloseConfirmScrim,
      closeConfirmHandle: mobileCloseConfirmHandle,
      closeConfirmTitle: mobileCloseConfirmTitle,
      closeConfirmMessage: mobileCloseConfirmMessage,
      closeConfirmActions: mobileCloseConfirmActions,
      closeConfirmCancel: mobileCloseConfirmCancel,
      closeConfirmOK: mobileCloseConfirmOK,
    },
  } = domRegistry;

  const workspaceTabRegistry = createWorkspaceTabRegistry();
  const tabs = workspaceTabRegistry.tabs;
  const getActiveTabId = () => workspaceTabRegistry.getActiveTabId();
  const getAllSessions = () => Array.from(tabs.values()).flatMap((tab) => Array.from(tab.panes.values()));
  const storagePrefix = TERMINAL_STORAGE_PREFIX;
  const {
    touchShortcutMoveThresholdPx,
    touchSelectionMoveThresholdPx,
    touchSelectionLongPressDelayMs,
    mobileSelectionAutoScrollEdgePx,
    mobileSelectionAutoScrollIntervalMs,
    mobileSelectionAutoScrollMaxLines,
    mobileKeyboardDoubleTapDelayMs,
    mobileKeyboardFocusPrompt,
    desktopSelectionCopyMoveThresholdPx,
    terminalSizeReassertIntervalMs,
    terminalSizeClaimIntervalMs,
    terminalCursorBlinkHoldMs,
    terminalWebSocketPingIntervalMs,
    terminalUnifiedHealthCheckIntervalMs,
    terminalUnifiedPongTimeoutMs,
    terminalUnifiedTransitionTimeoutMs,
    terminalWebSocketConnectTimeoutMs,
    terminalUnifiedPaneRetryBaseDelayMs,
    terminalUnifiedPaneRetryMaxDelayMs,
    terminalWebSocketHealthTimeoutMs,
    terminalResumeProbeTimeoutMs,
    terminalResumeDeadlineMs,
    terminalUserRecoveryThrottleMs,
    terminalAttachReadyTimeoutMs,
    terminalAgentPrepareTimeoutMs,
    terminalResizeThrottleMs,
    terminalResizeSettleMs,
    terminalResizeOutputQuietMs,
    terminalResizeOutputMaxHoldMs,
    terminalReplayFailureLimit,
    terminalReplayCheckpointDelayMs,
    activityPollIntervalMs,
  } = TERMINAL_RUNTIME_CONFIG;
  const initialTerminalFontSize = readStoredTerminalFontSize(window.localStorage, storagePrefix);
  const terminalOptionsBase = {
    cursorBlink: false,
    cursorStyle: defaultTerminalCursorStyle,
    // PTY LF preserves the current column; inserting CR corrupts TUI updates.
    convertEol: false,
    scrollback: defaultTerminalScrollback,
    fontFamily: defaultTerminalFontFamily,
    fontSize: initialTerminalFontSize,
  };
  const initialActiveName = readInstanceTargetName(params);
  let workspaceTargetController = null;
  const getActiveName = () => workspaceTargetController?.getActiveName() ?? initialActiveName;
  const getActiveGeneration = () => workspaceTargetController?.getGeneration() ?? 0;
  const setActiveInstanceName = (name) => workspaceTargetController?.setActiveName(name) ?? 0;
  let activeWorkspaceGeneration = "";
  let workspaceSupportsSnapshotCheckpoints = false;
  let workspaceSupportsMovingPanes = false;
  const getWorkspaceGeneration = () => activeWorkspaceGeneration;
  const setWorkspaceGenerationFromState = (state) => {
    requireManagedClientWorkspace(state);
    workspaceSupportsSnapshotCheckpoints = Array.isArray(state?.agent_capabilities)
      && state.agent_capabilities.includes("ghostty_snapshot_v1");
    workspaceSupportsMovingPanes = state?.agent_capabilities?.includes("move_pane_to_existing_tab") === true;
    const next = String(state?.workspace_generation || "").trim();
    if (next === activeWorkspaceGeneration) {
      return false;
    }
    activeWorkspaceGeneration = next;
    return true;
  };
  const isCurrentInstanceRequest = (name, generation) => (
    workspaceTargetController?.isCurrentRequest(name, generation)
      ?? (String(name || "").trim() === initialActiveName && generation === 0)
  );
  const isCurrentInstanceSession = (session) => workspaceTargetController?.isCurrentSession(session)
    ?? (Boolean(String(session?.name || "").trim()) && String(session.name).trim() === initialActiveName);
  const switchInstance = (name, options) => (
    workspaceTargetController?.switchTo(name, options) || Promise.resolve(false)
  );
  let disposed = false;
  let terminalSessionConnection = null;
  let terminalSessionProtocol = null;
  let terminalUnifiedTransport = null;
  let terminalTransportRuntime = null;
  let terminalSessionController = null;
  let terminalSessionExit = null;
  let terminalSessionInstallation = null;
  let sessionRecovery = null;
  let terminalStartupError = null;
  let terminalOverview = null;
  let desktopWorkspace = null;
  const scheduleWorkspaceNavigationRender = () => {
    terminalOverview?.scheduleRender();
    desktopWorkspace?.scheduleRender();
  };
  let terminalInteraction = null;
  let terminalSearch = null;
  let terminalClipboard = null;
  let terminalLinks = null;
  let terminalMouse = null;
  let terminalPresentation = null;
  let terminalScreenRefresh = null;
  let terminalRenderProbe = null;
  let terminalRenderer = null;
  let terminalSurfaces = null;
  let terminalRuntime = null;
  let terminalResize = null;
  let terminalViewport = null;
  let terminalOutput = null;
  let terminalReplay = null;
  let terminalInput = null;
  let terminalKeyOverrides = null;
  let terminalIME = null;
  let mobileShortcutsController = null;
  let preInput = null;
  let terminalSelection = null;
  let terminalPolicy = null;
  let terminalMetrics = null;
  let terminalTheme = null;
  let terminalTUIAdapterInstaller = null;
  let appearanceRuntime = null;
  let appLifecycle = null;
  let runtimeRecovery = null;
  let appBootstrap = null;
  let legacyStorageCleanup = null;
  let shortcutController = null;
  let appCommands = null;
  let appPaste = null;
  let appFileDrop = null;
  let workspaceLayoutView = null;
  let workspaceLayout = null;
  let workspacePaneActivation = null;
  let workspaceActivity = null;
  let workspaceTabLabels = null;
  let workspacePresentation = null;
  let workspaceTabNavigation = null;
  let workspaceTabActivation = null;
  let workspaceTabController = null;
  let workspaceTabReorder = null;
  let workspaceTabView = null;
  let workspaceAPI = null;
  let workspaceRefresh = null;
  const closeContextMenu = () => terminalInteraction?.close();
  const closeMobileActionSheet = () => terminalInteraction?.closeMobile();
  const openMobileActionSheet = () => terminalInteraction?.openMobile();
  const renderMobileActionSheet = () => terminalInteraction?.refreshMobile();
  const markTerminalTouchContextMenuCandidate = (touch) => terminalInteraction?.markTouchCandidate(touch);
  const shouldSuppressTerminalContextMenu = (event) => terminalInteraction?.shouldSuppressContextMenu(event) === true;
  const clearTerminalRuntimeBuffer = (session) => terminalRuntime?.clearBuffer(session) === true;
  const resetTerminalAfterInitialFit = (session) => terminalRuntime?.resetAfterInitialFit(session) === true;
  const resetTerminalRuntimeState = (session) => terminalRuntime?.reset(session) === true;
  const beginTerminalRenderSuppression = (session, reason) => terminalRuntime?.beginRenderSuppression(session, reason) === true;
  const endTerminalRenderSuppression = (session, options) => terminalRuntime?.endRenderSuppression(session, options) === true;
  const invalidateSessionStartupError = (session, options) => terminalStartupError?.invalidate(session, options) === true;
  const showSessionStartupError = (session, fallback) => terminalStartupError?.show(session, fallback) || Promise.resolve(false);
  const isRetryableTerminalTransportError = (message) => terminalStartupError?.isRetryable(message) === true;
  const setNetworkBanner = (visible, message) => runtimeRecovery?.setNetworkBanner(visible, message) === true;
  const reconnectVisibleSessions = (options) => runtimeRecovery?.reconnectVisibleSessions(options) === true;
  const reconnectWorkspaceSessions = (options) => runtimeRecovery?.reconnectWorkspaceSessions(options) === true;
  const recoverVisibleSessionsFromUserGesture = () => runtimeRecovery?.recoverVisibleSessionsFromUserGesture() === true;
  const setActivePane = (tab, paneId, options) => workspacePaneActivation?.activate(tab, paneId, options) === true;
  const focusPaneAtPoint = (clientX, clientY) => workspacePaneActivation?.focusAtPoint(clientX, clientY) === true;
  let feedback = null;
  let workspaceStateApply = null;
  const isApplyingWorkspaceState = () => workspaceStateApply?.isApplying() === true;
  const applyWorkspaceState = (state, options) => {
    workspaceTabReorder?.beforeApplyWorkspaceState(state, options);
    const applied = workspaceStateApply?.apply(state, options) || false;
    if (applied) {
      desktopWorkspace?.acceptState(state, options?.instanceName || state.selector || getActiveName());
      workspacePresentation?.markWorkspaceReady();
    }
    return applied;
  };
  let serverRevision = null;
  let agentProtocolUpdate = null;
  let suppressBeforeUnloadOnce = false;
  let suppressBeforeUnloadResetTimer = 0;
  let customSelect = null;
  let dialogController = null;
  let layoutController = null;
  let settings = null;
  const createUserTab = (...args) => appCommands?.createUserTab(...args) || Promise.resolve(false);
  feedback = createAppFeedbackController({
    windowObject: window,
    toast,
    startupErrorPanel,
    startupErrorText,
  });
  const showToast = (message) => feedback?.showToast(message) === true;
  const showStartupErrorPanel = (message) => feedback?.showStartupError(message) === true;
  const hideStartupErrorPanel = () => feedback?.hideStartupError() === true;
  const workspacePersistence = createWorkspacePersistenceController({
    windowObject: window,
    storagePrefix,
    getActiveName,
    getActiveTabId,
    getActiveGeneration,
    getTabById: (tabId) => tabs.get(tabId),
    isCurrentRequest: (name, generation) => isCurrentInstanceRequest(name, generation),
    getRecentTabIds: () => workspaceTabNavigation?.getRecentTabIds() || [],
    postWorkspaceAction: (action, payload, options) => postWorkspaceAction(action, payload, options),
    logWarning: (...args) => appendDebugWarning(...args),
    updateWorkspaceLocation: (state) => terminalOverview?.updateWorkspaceLocation(state),
  });
  const updateLocationName = (name, options) => workspacePersistence.updateLocationName(name, options);
  const workspaceLocationURL = (name, tabId) => workspacePersistence.workspaceLocationURL(name, tabId);
  const rememberWorkspaceRestoreState = () => workspacePersistence.rememberWorkspaceRestoreState();
  const rememberActiveTab = () => workspacePersistence.rememberActiveTab();
  const readRestartTabForName = (name) => workspacePersistence.readRestartTabForName(name);
  const clearRestartTabForReload = () => workspacePersistence.clearRestartTabForReload();
  const rememberRestartTabForReload = (name, tabId) => workspacePersistence.rememberRestartTabForReload(name, tabId);
  const persistActiveWorkspaceSelection = (tabId, paneId) => workspacePersistence.persistActiveWorkspaceSelection(tabId, paneId);

  const terminalOptions = (overrides = {}) => ({
    ...terminalOptionsBase,
    fontSize: settings?.getTerminalFontSize() || initialTerminalFontSize,
    cursorStyle: settings?.getTerminalCursorStyle() || defaultTerminalCursorStyle,
    theme: appearance.getTerminalTheme(),
    ...overrides,
  });

  const getDiagnosticsNetworkContext = createDiagnosticsNetworkContext({
    getActiveName,
    getTabs: () => tabs.values(),
    isOnline: () => navigator.onLine !== false,
  });
  const diagnostics = createDiagnosticsController({
    documentObject: document,
    windowObject: window,
    storage: window.localStorage,
    storagePrefix,
    terminalArea,
    startupDiagnostics,
    getNetworkContext: getDiagnosticsNetworkContext,
    copyText: (text) => terminalClipboard?.copyText(text) || false,
    showToast: (message) => showToast(message),
    onDebugModeChange: () => settings?.syncDebugModeDependents(),
    onAutoScreenRefreshChange: (enabled) => terminalScreenRefresh?.setEnabled(enabled),
    getRenderCaptureContext: () => ({ tab: getActiveTabId(), target: getActiveName(),
      sessions: currentTab()?.panes?.values?.() || [] }),
    captureTerminalRenderState: (session, options) => terminalRenderProbe?.capture(session, options) || { pane: session.id, status: "probe_not_ready" },
  });
  const {
    appendError: appendDebugError,
    appendLog: appendDebugLog,
    appendStartupTrace,
    appendWarning: appendDebugWarning,
    isDebugLogEnabled,
    isDebugModeEnabled,
    measurePerformanceTask,
    now: performanceTaskNow,
    recordPerformanceTask,
    recordTerminalRuntimeMaxMetric,
    recordTerminalRuntimeMetric,
    recordTerminalSessionEvent,
    refreshNetworkView: renderTerminalNetworkMonitor,
    syncNetworkSockets: syncTerminalNetworkMonitorSockets,
  } = diagnostics;
  const terminalHealth = createTerminalSessionHealthController({
    windowObject: window,
    isOnline: () => navigator.onLine !== false,
    now: () => performanceTaskNow(),
    isCommitted: (session) => terminalReplay?.isCommitted(session) === true,
    getOutput: (session) => terminalOutput?.getSnapshot(session) || {},
    getResize: (session) => terminalResize?.snapshot(session) || {},
    recover: (session) => {
      // Retire presentation readiness before replacing the Worker. Keep the
      // last visible frame protected throughout reconnect/checkpoint restore.
      terminalPresentation?.beginHold(session);
      terminalPresentation?.markSyncPending(session);
      // Detach/discard first so old stream bytes cannot enter the replacement.
      if (!requestSessionHistoryReplay(session)) return false;
      terminalResize.retireForRecovery(session);
      terminalBackend.prepareRecovery(session);
      return true;
    },
    report: (session, reason, exhausted) => {
      appendDebugError(exhausted ? "终端自动恢复已停止" : "终端处理停滞，正在恢复", `${session.name}/${session.id}: ${reason}`);
      if (exhausted) showToast("终端暂时无法恢复，请刷新页面重试。");
    },
  });
  const terminalWorkScheduler = createTerminalWorkScheduler({
    windowObject: window,
    now: () => performanceTaskNow(),
    onError: (session, key, error) => terminalHealth.fail(session, `${key}: ${error?.message || error}`),
  });
  const terminalBackend = createTerminalBackendManager({
    wasmURL: ghosttyWASMURL,
    drainGeneratedResponses: (session) => terminalInput?.drainGeneratedResponses(session),
    diagnosticsEnabled: () => diagnostics.isInitializationCollecting() || diagnostics.isByteIOLogEnabled(),
    resizeDiagnosticsEnabled: () => diagnostics.isTerminalRenderCaptureEnabled(),
    recordEvent: recordTerminalSessionEvent,
    isVisible: (session) => !document.hidden && session?.tabId === getActiveTabId(),
    onError: (session, error) => {
      if (session && !session.closed) terminalHealth.fail(session, error.message);
      else appendDebugError("终端后台启动失败", error.message);
    },
    onReady: (session) => {
      if (session && !session.closed && session.name === getActiveName() && session.tabId === getActiveTabId()) {
        terminalViewport?.ensureGeometryClaim("backend_ready");
      }
      if (session && !session.closed && (session.pendingConnect || session.connectionRetrying)) terminalTransportRuntime?.connectPendingSession(session);
    },
  });
  if (window.__testsAutoPresentationProbe) {
    window.__testsAutoTerminalTimelineSnapshot = () => getAllSessions().map((session) => ({
      paneID: String(session?.id || ""),
      tabID: String(session?.tabId || ""),
      resize: terminalResize?.snapshot(session) || null,
      inputReady: terminalInput?.isReady(session) === true,
      events: diagnostics.terminalTimelineSnapshot(session),
    }));
  }
  serverRevision = createServerRevisionController({
    windowObject: window,
    navigatorObject: navigator,
    storage: window.localStorage,
    storagePrefix,
    getActiveName,
    getActiveGeneration,
    isCurrentRequest: (name, generation) => isCurrentInstanceRequest(name, generation),
    getActiveTabId,
    isMobileLayout: () => isMobileLayout(),
    openDialog: (options) => openDialog(options),
    confirmMobileSheet: (options) => confirmMobileSheet(options),
    rememberRestartTabForReload: (name, tabId) => rememberRestartTabForReload(name, tabId),
    suppressBeforeUnloadForNavigation: () => suppressBeforeUnloadForNavigation(),
    showToast: (message) => showToast(message),
    appendDebugWarning: (...args) => appendDebugWarning(...args),
    appendDebugError: (...args) => appendDebugError(...args),
  });
  const instances = createInstancesController({
    documentObject: document,
    windowObject: window,
    isEmbedMode,
    getActiveName,
    setActiveName: (name) => setActiveInstanceName(name),
    updateLocation: (name, options) => updateLocationName(name, options),
    onSwitchTarget: (name, options) => switchInstance(name, options),
    onInstancesChange: () => desktopWorkspace?.handleInstancesChange(),
    onSameTargetNavigation: (nextTab) => {
      if (nextTab && tabs.has(nextTab)) {
        workspacePersistence.withLocationUpdateSuppressed(() => setActiveTab(nextTab, { resizeForSelection: true }));
      }
    },
    consumePopState: () => terminalOverview?.consumeHistoryBack() === true,
    prepareSwitcherOpen: () => {
      closeContextMenu();
      devices.closePanel({ focus: false });
    },
    prepareHomeNavigation: () => {
      devices.closePanel({ focus: false });
      rememberActiveTab();
    },
    commitHomeNavigation: () => {
      workspacePersistence.commitHomeNavigation();
      suppressBeforeUnloadForNavigation();
    },
    rollbackHomeNavigation: () => {
      workspacePersistence.rollbackHomeNavigation();
    },
    getMobileRemoteDesktopEnabled: () => settings?.getMobileRemoteDesktopEnabled() === true,
    showToast: (message) => showToast(message),
  });
  const appearance = createAppearanceController({
    documentObject: document,
    windowObject: window,
    storage: window.localStorage,
    storageKey: `${storagePrefix}.theme`,
    isMobileLayout: () => isMobileLayout(),
    preparePickerOpen: () => {
      closeContextMenu();
      devices.closePanel({ focus: false });
    },
    onPickerBackdropClose: ({ clientX, clientY }) => focusPaneAtPoint(clientX, clientY),
    onThemeChange: (theme, previousTheme) => applyAppearanceThemeToWorkspace(theme, previousTheme),
  });
  const devices = createDevicesController({
    documentObject: document,
    windowObject: window,
    storage: window.localStorage,
    storagePrefix,
    clientID: serverRevision.getClientID(),
    initialDebugMode: isDebugModeEnabled(),
    preparePanelOpen: () => {
      closeContextMenu();
      appearance.closePicker();
      settings?.close();
      instances.closeSwitcher();
    },
    focusTerminal: () => activeSession()?.term?.focus(),
    isMobileLayout: () => isMobileLayout(),
    measureTask: (name, task) => measurePerformanceTask(name, task),
    appendError: (message, details) => appendDebugError(message, details),
  });
  terminalLinks = createTerminalLinkController({
    windowObject: window,
    copyText: (value) => terminalClipboard?.copyText(value) || Promise.resolve(false),
    showToast: (message) => showToast(message),
  });
  const serviceForwarding = createServiceForwardingController({
    documentObject: document,
    windowObject: window,
    getTarget: () => {
      return {
        selector: getActiveName(),
        displayName: instances.getActiveDisplayName(),
      };
    },
    setFeedback: (message, tone) => settings?.setFeedback(message, tone),
    confirmDelete: (message, options) => confirmDialog(message, options),
    confirmPublicAccess: (message, options) => confirmDialog(message, options),
    openURL: (url) => terminalLinks.open(url),
    closeSelect: () => closeCustomSelect(),
  });
  const attachments = createAttachmentsController({
    documentObject: document,
    windowObject: window,
    getActiveSession: () => activeSession(),
    getContext: () => ({
      targetName: getActiveName(),
      isClient: isClientInstanceName(getActiveName()),
      cwd: activeSession()?.cwd || "",
      tabId: currentTab()?.id || "",
      activeTabId: getActiveTabId(),
      searchOpen: terminalSearch?.isOpen() === true,
    }),
    getTabHost: (tabId) => tabs.get(tabId)?.paneEl || null,
    prepareOverlayOpen: () => {
      closeContextMenu();
      instances.closeSwitcher();
      devices.closePanel({ focus: false });
    },
    focusTerminal: () => terminalIME?.focusForNativePaste(),
    showToast: (message) => showToast(message),
    copyText: (text) => terminalClipboard?.copyText(text) || false,
    isMobileLayout: () => isMobileLayout(),
    shouldChooseUploadSource: () => !isForcePCModeActive() && (
      isMobileLayout() || isAndroidPlatform(navigator) || isIOSPlatform(navigator)
    ),
    shouldPasteSelectedFiles: () => usesMobilePaste(),
    ingestSelectedFiles: (files, session) => appPaste?.handleDroppedFiles(session, files) || { handled: false },
    measureTask: (name, task) => measurePerformanceTask(name, task),
    recordPerformanceTask: (name, duration) => recordPerformanceTask(name, duration),
    now: () => performanceTaskNow(),
  });

  settings = createSettingsController({
    documentObject: document,
    windowObject: window,
    navigatorObject: navigator,
    storage: window.localStorage,
    storagePrefix,
    isMobileLayout: () => isMobileLayout(),
    isDebugModeEnabled: () => isDebugModeEnabled(),
    prepareOpen: () => {
      closeContextMenu();
      appearance.closePicker();
      devices.closePanel({ focus: false });
      instances.closeSwitcher();
    },
    closeCustomSelect: () => closeCustomSelect(),
    confirmAction: (message, options) => confirmDialog(message, options),
    promptPresetName: () => promptDialog("添加快捷键预设", ""),
    focusTerminal: () => activeSession()?.term?.focus(),
    showToast: (message) => showToast(message),
    measureTask: (name, task) => measurePerformanceTask(name, task),
    renderThemeSettings: () => appearance.renderSettingsThemes(),
    hideThemeScrollbar: () => appearance.hideSettingsScrollbar(),
    openThemePicker: () => appearance.openPicker(),
    renderServiceForwarding: () => serviceForwarding.render(),
    setServiceForwardingSelected: (selected) => serviceForwarding.setSelected(selected),
    closeServiceForwardingEditor: () => serviceForwarding.closeEditor(),
    syncDebugControls: () => {
      diagnostics.syncControls();
      devices.syncControls();
    },
    onDebugModeDependents: (enabled) => devices.setDebugMode(enabled),
    onTerminalFontFamilyChange: (fontFamily) => terminalMetrics?.applyFontFamily(fontFamily),
    onTerminalCursorStyleChange: (style) => terminalRenderer?.applyCursorStyle(style),
    onTerminalSmoothCursorChange: () => terminalRenderer?.refreshCursorMotions(),
    onTerminalFontSizeChange: (fontSize) => terminalMetrics?.applyFontSize(fontSize),
    onTerminalHorizontalPaddingChange: (value) => {
      terminalArea.style.setProperty("--terminal-horizontal-padding", `${value}px`);
    },
    onTerminalScrollbackChange: (previousScrollback, nextScrollback) => (
      terminalMetrics?.applyScrollbackChange(previousScrollback, nextScrollback)
    ),
    onTerminalLineHeightChange: (value, previousValue) => terminalMetrics?.applyLineHeight(value, previousValue),
    onDesktopShortcutsBarChange: () => terminalResize?.resizeActiveTabForCurrentDevice(),
    onRestartWorkspaceRestoreSaved: (enabled) => {
      if (enabled) {
        refreshWorkspace({ focus: false }).catch((error) => showToast(error.message));
      }
    },
    onMobilePreInputChange: () => preInput?.syncContext(),
    onMobilePixelScrollChange: (enabled) => terminalMetrics?.applyMobilePixelScroll(enabled),
    onMobileDoubleTapReminderChange: () => updateMobileActiveTabTitle(),
    onMobileShortcutsChange: () => mobileShortcutsController?.render(),
    onForcePCModeChange: () => syncForcePCModeState(),
    onLegacyPCLayoutChange: () => desktopWorkspace?.syncMode(),
    isIndependentClient: () => isIndependentClient(),
    openClientSettings: () => {
      instances.closeSwitcher();
      return openConfigurationPage();
    },
  });

  terminalReplay = createTerminalSessionReplayController({
    windowObject: window,
    getActiveName,
    hasQueuedOutput: (session) => terminalOutput?.hasQueued(session) === true,
    endRenderSuppression: (session, options) => endTerminalRenderSuppression(session, options),
    clearOutputOverload: (session) => terminalOutput?.clearOverload(session),
    clearAttachReadyTimer: (session) => terminalSessionConnection?.clearAttachReadyTimer(session),
    appendDebugLog: (...args) => appendDebugLog(...args),
    appendDebugError: (...args) => appendDebugError(...args),
    describeSession: (session) => terminalLocationDescription(session),
    clearUnifiedRetry: (session, options) => terminalTransportRuntime?.clearUnifiedRetry(session, options),
    isActivePane: (session) => (
      session?.tabId === getActiveTabId()
      && tabs.get(getActiveTabId())?.activePaneId === session.id
    ),
    hideStartupError: () => hideStartupErrorPanel(),
    notifyDirectReplayReady: (session, leaseID) => terminalTransportRuntime?.notifyDirectReplayReady(session, leaseID),
    setPresentationReady: (session, ready) => terminalPresentation?.setReady(session, ready),
    ensurePresentation: (session, options) => terminalPresentation?.ensure(session, options),
    flushPendingInput: (session) => terminalInput?.flushPending(session),
    onReplayReady: (session) => {
      terminalResize?.resumeSelectionResize(session);
      if (isClientInstanceName(getActiveName())) {
        terminalTransportRuntime?.syncConnectionDemands({ reason: "replay_ready" });
      }
    },
    beginPresentationHold: (session) => terminalPresentation?.beginHold(session),
    isMeasurable: (session) => terminalResize?.isMeasurable(session) === true,
    canvasMatchesExpectedSize: (session) => terminalResize?.canvasMatchesExpectedSize(session) === true,
    recordEvent: (session, event, details) => recordTerminalSessionEvent(session, event, details),
    replayFailureLimit: terminalReplayFailureLimit,
    checkpointDelayMs: terminalReplayCheckpointDelayMs,
  });

  terminalSessionConnection = createTerminalSessionConnectionController({
    windowObject: window,
    consoleObject: console,
    getActiveName,
    getDisposed: () => disposed,
    isCurrentSession: (session) => isCurrentInstanceSession(session),
    isOnline: () => navigator.onLine !== false,
    setNetworkBanner: (visible) => setNetworkBanner(visible),
    isReplayRetryPaused: (session) => terminalReplay.isRetryPaused(session),
    isReplayCommitted: (session) => terminalReplay.isCommitted(session),
    recycleUnifiedSession: (session, reason, options) => terminalTransportRuntime?.recycleUnifiedSession(session, reason, options),
    getCurrentLease: (session) => terminalTransportRuntime?.currentLease(session) || null,
    notifyConnectionFailure: (session, leaseID, error, options) => (
      terminalTransportRuntime?.notifyDirectFailure(session, leaseID, error, options) === true
    ),
    requestConnection: (session, options) => terminalTransportRuntime?.requestConnection(session, options),
    connectPendingSession: (session, options) => terminalTransportRuntime?.connectPendingSession(session, options),
    scheduleUnifiedSync: (options) => terminalTransportRuntime?.scheduleUnifiedSync(options),
    isInputReady: (session) => terminalInput?.isReady(session) === true,
    isActivePane: (session) => (
      session?.tabId === getActiveTabId()
      && tabs.get(session.tabId)?.activePaneId === session.id
    ),
    appendDebugError: (...args) => appendDebugError(...args),
    showStartupError: (session, fallback) => showSessionStartupError(session, fallback),
    describeSession: (session) => terminalLocationDescription(session),
    flushPendingInput: (session) => terminalInput?.flushPending(session),
    now: () => Date.now(),
    isSocketOpen: (socket) => socket?.readyState === WebSocket.OPEN,
    isSocketConnecting: (socket) => socket?.readyState === WebSocket.CONNECTING,
    pingIntervalMs: terminalWebSocketPingIntervalMs,
    healthTimeoutMs: terminalWebSocketHealthTimeoutMs,
    resumeProbeTimeoutMs: terminalResumeProbeTimeoutMs,
    connectTimeoutMs: terminalWebSocketConnectTimeoutMs,
    attachReadyTimeoutMs: terminalAttachReadyTimeoutMs,
    agentPrepareTimeoutMs: terminalAgentPrepareTimeoutMs,
  });

  terminalUnifiedTransport = createTerminalUnifiedTransportController({
    windowObject: window,
    buildConnectionURL: (targetName) => {
      const url = terminalUnifiedWebSocketURL(targetName, {
        windowObject: window,
        clientID: serverRevision.getClientID(),
      });
      if (isDebugLogEnabled()) {
        url.searchParams.set("server_logs", "1");
        url.searchParams.set("server_log_since_ms", String(serverLogSinceUnixMS));
      }
      return url.toString();
    },
    getDisposed: () => disposed,
    isOnline: () => navigator.onLine !== false,
    getActiveName,
    getSessions: () => getAllSessions(),
    getMembershipPaneIDs: () => terminalTransportRuntime?.snapshot().membership.paneIDs || [],
    refreshMembership: (options) => terminalTransportRuntime?.refreshMembership(options),
    reconnectWorkspaceSessions: (options) => reconnectWorkspaceSessions(options),
    scheduleLogicalSync: (options) => terminalTransportRuntime?.scheduleUnifiedSync(options),
    invalidateStartupError: (session, options) => invalidateSessionStartupError(session, options),
    syncNetworkMonitor: () => syncTerminalNetworkMonitorSockets(),
    appendDebugWarning: (...args) => appendDebugWarning(...args),
    appendDebugError: (...args) => appendDebugError(...args),
    onPhysicalEvent: ({ type, ...details } = {}) => {
      if (type === "physical_websocket_create_start") {
        agentProtocolUpdate?.beginTarget(details.targetName);
      } else if (type === "physical_server_ready") {
        agentProtocolUpdate?.observe(details);
      }
      const eventNames = {
        physical_websocket_create_start: "物理 WebSocket 创建开始",
        physical_websocket_open: "物理 WebSocket 已打开",
        logical_subscriptions_sent: "逻辑层订阅已发送",
        physical_server_agent_prepare_start: "物理通道服务端 Agent 准备开始",
        physical_server_ready: "物理通道服务端已就绪",
      };
      const name = eventNames[type];
      if (!name) {
        return;
      }
      appendStartupTrace(
        name,
        `physicalConnectionID=${String(details.physicalConnectionID || "")} logicalCount=${Number(details.logicalCount || 0)}${details.physicalOpenLatencyMs !== undefined ? ` openLatencyMs=${Number(details.physicalOpenLatencyMs || 0)}` : ""}${details.serverPrepareDurationMs !== undefined ? ` serverPrepareDurationMs=${Number(details.serverPrepareDurationMs || 0)}` : ""}`,
        {
          dedupeKey: `${type}:${String(details.physicalConnectionID || "")}:${Number(details.subscriptionRevision || 0)}`,
          diagnosticDetails: details,
        },
      );
    },
    socketConnecting: WebSocket.CONNECTING,
    socketOpen: WebSocket.OPEN,
    socketClosing: WebSocket.CLOSING,
    socketClosed: WebSocket.CLOSED,
    healthCheckIntervalMs: terminalUnifiedHealthCheckIntervalMs,
    pongTimeoutMs: terminalUnifiedPongTimeoutMs,
    transitionTimeoutMs: terminalUnifiedTransitionTimeoutMs,
  });

  const codexThemeAdapter = createCodexThemeAdapter({ getThemes: () => appearance.snapshot().themes });
  terminalRenderer = createTerminalRendererAdapter({
    documentObject: document,
    windowObject: window,
    getLineHeightPercent: () => settings?.getTerminalLineHeightPercent(),
    normalizeLineHeightPercent: (value) => normalizeTerminalLineHeightPercent(value),
    defaultLineHeightPercent: defaultTerminalLineHeightPercent,
    getFontSize: () => settings?.getTerminalFontSize(),
    initialFontSize: initialTerminalFontSize,
    getFontFamily: () => terminalOptionsBase.fontFamily,
    getBackgroundColorMap: (session, theme) => codexThemeAdapter.getBackgroundColorMap(session, theme),
    getSessions: () => Array.from(tabs.values()).flatMap((tab) => Array.from(tab.panes.values())),
    isCursorAnimationAllowed: (session) => {
      const tab = tabs.get(getActiveTabId());
      return Boolean(
        !document.hidden
        && settings?.getTerminalSmoothCursorEnabled() !== false
        && session?.renderReady === true
        && !session.closed
        && tab?.panes?.get(tab.activePaneId) === session
        && terminalPresentation?.isRenderAllowed(session) === true
        && terminalResize?.isVisible(session) === true
        && terminalResize?.isLiveGeometryActive(session) !== true
        && !session.terminalFrameHeld
        && !session.resizePresentationHold
        && !session.presentationCommitPending
        && !session.terminalRenderSuppressionActive
        && !session.term?.renderSuppressionDepth
        && !session.term?.backendResizePending
        && Number(session.term?.viewportY || 0) <= 0.01
        && Number(session.term?.targetViewportY || 0) <= 0.01
      );
    },
    workScheduler: terminalWorkScheduler,
    registerSessionCleanup: (session, cleanup) => terminalSessionController?.addCleanup(session, cleanup),
  });

  terminalPresentation = createTerminalPresentationController({
    onSurfacePixelsChanged: () => terminalSurfaces?.scheduleTrim(),
    isByteIOLogEnabled: () => diagnostics.isByteIOLogEnabled(),
    windowObject: window,
    workScheduler: terminalWorkScheduler,
    getActiveName,
    getActiveTabId,
    getBackground: () => appearance.getActiveTheme()?.background || terminalOptionsBase.theme?.background || "#000000",
    isReplayCommitted: (session) => terminalReplay.isCommitted(session),
    isReplayCommitPending: (session) => terminalReplay.commitIsPending(session),
    isPaneVisible: (session) => !document.hidden && terminalResize?.isVisible(session) === true,
    isPaneMeasurable: (session) => terminalResize?.isMeasurable(session) === true,
    isLiveGeometryActive: (session) => terminalResize?.isLiveGeometryActive(session) === true,
    isCurrentDeviceClaimRequired: (session) => terminalResize?.isCurrentDeviceClaimRequired(session) === true,
    isViewportGeometryClaimPending: () => terminalViewport?.isGeometryClaimPending() === true,
    ensureViewportGeometryClaim: (_session, reason) => terminalViewport?.ensureGeometryClaim(reason),
    getViewportGeometryState: () => terminalViewport?.snapshot() || null,
    canvasMatchesExpectedSize: (session) => terminalResize?.canvasMatchesExpectedSize(session) === true,
    normalizeResizeEpoch: (value) => terminalResize?.normalizeEpoch(value) || "",
    scheduleResize: (session, options, scheduleOptions) => terminalResize?.schedulePresentationResize(session, options, scheduleOptions) === true,
    retryResize: (session) => terminalResize?.resendPendingSize(session) === true,
    recordEvent: (session, event, details) => recordTerminalSessionEvent(session, event, details),
    onReady: (session, details) => {
      terminalHealth.completeRecovery(session);
      terminalSessionInstallation?.handlePresentationReady(session, details);
    },
    onRenderObserved: (session) => {
      terminalViewport?.syncPan(session);
      if (
        terminalReplay?.isCommitted(session) === true
        && terminalPresentation?.isCurrent(session) === true
      ) {
        terminalOverview?.capturePreview(session);
      }
    },
    recoverTransport: (session, reason) => terminalHealth.fail(session, reason),
    isSocketOpen: (session) => session?.socket?.readyState === WebSocket.OPEN,
    now: () => performanceTaskNow(),
    registerSessionCleanup: (session, cleanup) => terminalSessionController?.addCleanup(session, cleanup),
    activityPollIntervalMs,
  });

  terminalRuntime = createTerminalRuntimeController({
    advanceContentGeneration: (session) => terminalPresentation?.advanceContentGeneration(session),
    isRenderAllowed: (session) => terminalPresentation?.isRenderAllowed(session) === true,
    clearCanvas: (session) => terminalPresentation?.clearCanvas(session),
    syncSelectionRuntime: (session) => terminalSelection?.syncRuntimeReferences(session),
    syncRendererRuntime: (session) => terminalRenderer?.syncRuntime(session),
    appendDebugWarning: (...args) => appendDebugWarning(...args),
    appendDebugError: (...args) => appendDebugError(...args),
    describeSession: (session) => `${session?.name || "unknown"}/${session?.id || "unknown"}`,
  });

  terminalResize = createTerminalResizeController({
    windowObject: window,
    workScheduler: terminalWorkScheduler,
    onResizeError: (session, error) => terminalHealth.fail(session, error?.message || String(error)),
    ResizeObserverCtor: globalThis.ResizeObserver,
    getActiveName,
    getActiveTabId,
    getCurrentTab: () => currentTab(),
    getPresentation: () => terminalPresentation,
    getPixelSize: (term) => terminalPixelSize(term),
    captureViewport: (term) => terminalRenderer?.captureViewport(term),
    isHostElement: (value) => value instanceof HTMLElement,
    isCanvasElement: (value) => value instanceof HTMLCanvasElement,
    isSocketOpen: (session) => session?.socket?.readyState === WebSocket.OPEN,
    isReplayCommitted: (session) => terminalReplay.isCommitted(session),
    isMobileKeyboardResizeSuppressed: () => terminalViewport?.isResizeSuppressed() === true,
    measureTask: (name, task) => measurePerformanceTask(name, task),
    now: () => performanceTaskNow(),
    recordEvent: (session, event, details) => recordTerminalSessionEvent(session, event, details),
    beginRenderSuppression: (session, reason) => beginTerminalRenderSuppression(session, reason),
    endRenderSuppression: (session, options) => endTerminalRenderSuppression(session, options),
    flushOutput: (session, options) => terminalOutput?.flush(session, options) ?? true,
    scheduleOutputFlush: (session) => terminalOutput?.scheduleFlush(session) === true,
    getOutputQueueEntryCount: (session) => terminalOutput?.getQueueEntryCount(session) || 0,
    getOutputAppliedEntryCount: (session) => terminalOutput?.getAppliedEntryCount(session) || 0,
    getOutputQueuedBytes: (session) => terminalOutput?.getQueuedBytes(session) || 0,
    resetHostViewport: (session, options) => terminalIME?.resetHostViewport(session, options),
    positionInput: (session) => terminalIME?.positionInput(session),
    syncViewportPan: (session) => terminalViewport?.syncPan(session),
    updateSelectionHandles: (session) => terminalSelection?.updateHandles(session),
    resetAfterInitialFit: (session) => resetTerminalAfterInitialFit(session),
    syncTabMobilePixelScroll: (tab) => syncTabMobilePixelScroll(tab),
    connectPendingSession: (session) => terminalTransportRuntime?.connectPendingSession(session),
    registerSessionCleanup: (session, cleanup) => terminalSessionController?.addCleanup(session, cleanup),
    throttleMs: terminalResizeThrottleMs,
    settleMs: terminalResizeSettleMs,
    outputQuietMs: terminalResizeOutputQuietMs,
    outputMaxHoldMs: terminalResizeOutputMaxHoldMs,
    sizeReassertIntervalMs: terminalSizeReassertIntervalMs,
    sizeClaimIntervalMs: terminalSizeClaimIntervalMs,
  });

  terminalScreenRefresh = createTerminalScreenRefreshController({
    windowObject: window,
    documentObject: document,
    getSessions: () => getAllSessions(),
    presentation: terminalPresentation,
    resize: terminalResize,
    workScheduler: terminalWorkScheduler,
    recordEvent: (session, event, details) => recordTerminalSessionEvent(session, event, details),
  });
  terminalScreenRefresh.setEnabled(diagnostics.isAutoScreenRefreshEnabled());
  terminalRenderProbe = createTerminalRenderProbe({ windowObject: window, documentObject: document,
    presentation: terminalPresentation, resize: terminalResize });

  terminalMetrics = createTerminalMetricsController({
    windowObject: window,
    getTabs: () => tabs.values(),
    getCurrentTab: () => currentTab(),
    getTerminalArea: () => terminalArea,
    getScrollback: () => terminalOptionsBase.scrollback,
    getDefaultFontFamily: () => defaultTerminalFontFamily,
    setFontFamily: (fontFamily) => {
      terminalOptionsBase.fontFamily = fontFamily;
    },
    setFontSize: (fontSize) => {
      terminalOptionsBase.fontSize = fontSize;
    },
    setScrollback: (scrollback) => {
      terminalOptionsBase.scrollback = scrollback;
    },
    isMobileLayout: () => isMobileLayout(),
    resizeActiveTabForCurrentDevice: () => terminalResize?.resizeActiveTabForCurrentDevice(),
    getRenderer: () => terminalRenderer,
    getPresentation: () => terminalPresentation,
    getResize: () => terminalResize,
    recordEvent: (session, event, details) => recordTerminalSessionEvent(session, event, details),
    isElement: (value) => value instanceof HTMLElement,
    registerSessionCleanup: (session, cleanup) => terminalSessionController?.addCleanup(session, cleanup),
    consoleObject: console,
  });

  terminalViewport = createTerminalMobileViewportController({
    windowObject: window,
    documentObject: document,
    navigatorObject: navigator,
    mobileShortcuts,
    isAuxiliaryInputFocused: () => preInput?.isInputFocused() === true,
    isIOSPlatform: (navigatorObject) => isIOSPlatform(navigatorObject),
    isAndroidPlatform: (navigatorObject) => isAndroidPlatform(navigatorObject),
    isForcePCModeActive: () => isForcePCModeActive(),
    isMobileLayout: () => isMobileLayout(),
    isTouchShortcutLayout: () => isTouchShortcutLayout(),
    getActiveSession: () => activeSession(),
    getSessions: () => getAllSessions(),
    hasActivePanes: () => Boolean(currentTab()?.panes.size),
    resizeActiveTabForCurrentDevice: (options) => terminalResize?.resizeActiveTabForCurrentDevice(options),
    resetHostViewport: (session, options) => terminalIME?.resetHostViewport(session, options),
    positionInput: (session) => terminalIME?.positionInput(session),
    updateSelectionHandles: (session) => terminalSelection?.updateHandles(session),
    updateSelection: () => terminalSelection?.update(),
    isMobileMenuOpen: () => terminalInteraction?.isMobileOpen() === true,
    renderMobileMenu: () => renderMobileActionSheet(),
    scheduleOverviewRender: scheduleWorkspaceNavigationRender,
    updateActiveTabTitle: () => updateMobileActiveTabTitle(),
  });

  terminalClipboard = createTerminalClipboardController({
    documentObject: document,
    navigatorObject: navigator,
    windowObject: window,
    getActiveSession: () => activeSession(),
    getSelectionText: (session) => terminalSelection?.getSelectedText(session) || "",
    clearSelectionState: (session) => terminalSelection?.clearFullBufferSelection(session),
    sendInput: (session, data) => terminalInput?.sendOrQueue(session, data),
    updateSelectionUI: () => terminalSelection?.update(),
    showToast: (message) => showToast(message),
    isMobileLayout: () => isMobileLayout(),
    isDesktopMouseClipboardEnabled: () => settings?.getDesktopMouseClipboardEnabled() === true,
    activateSession: (session) => {
      const tab = tabs.get(session?.tabId);
      if (tab && session?.id) {
        setActivePane(tab, session.id, { focus: false });
      }
    },
    reassertSessionSize: (session) => terminalResize?.reassertSize(session, { force: true }),
    focusForNativePaste: (session) => terminalIME?.focusForNativePaste(session),
    usesNativePasteFallback: () => usesMobilePaste(),
    pasteFiles: (session, files) => appPaste?.handleClipboardFiles(session, files).completion || false,
    prepareSelectionManager: (session) => terminalSelection?.prepareManager(session),
    dragThresholdPx: desktopSelectionCopyMoveThresholdPx,
  });

  appPaste = createAppPasteController({
    uploadFiles: (files, { session } = {}) => attachments.uploadPastedFiles(files, {
      targetName: session?.name,
      tabId: session?.tabId,
    }),
    pasteText: (session, text) => terminalClipboard.pasteSession(session, text),
    isSessionValid: (session, result) => {
      if (disposed || !session || session.closed) {
        return false;
      }
      const tab = tabs.get(session.tabId);
      return tab?.panes?.get(session.id) === session
        && (!result?.tabId || result.tabId === session.tabId)
        && (!result?.instanceName || result.instanceName === session.name)
        && isCurrentInstanceSession(session);
    },
    reassertSize: (session) => terminalResize?.reassertSize(session, { force: true }),
    showToast: (message) => showToast(message),
  });
  appFileDrop = createAppFileDropController({
    windowObject: window,
    documentObject: document,
    translate: (key) => (typeof globalThis.$t === "function" ? globalThis.$t(key) : key),
    isBlocked: () => (
      attachments.isAnyOpen()
      || settings?.isOpen() === true
      || devices.isPanelOpen()
      || appearance.isPickerOpen()
      || instances.isSwitcherOpen()
      || dialogController?.isOpen() === true
      || terminalOverview?.isOpen() === true
      || terminalInteraction?.isMobileOpen() === true
    ),
    resolveSessionAtPoint: (clientX, clientY) => {
      if (!Number.isFinite(clientX) || !Number.isFinite(clientY)) {
        return null;
      }
      const target = document.elementFromPoint(clientX, clientY);
      const shellEl = target instanceof Element ? target.closest(".pane-shell") : null;
      if (!(shellEl instanceof HTMLElement)) {
        return null;
      }
      const paneId = shellEl.dataset.paneId;
      const tabId = shellEl.closest(".terminal-pane")?.dataset.tabId || getActiveTabId();
      const tab = tabs.get(tabId);
      const session = tab?.panes?.get(paneId) || null;
      if (!session || session.closed || !session.terminalHost) {
        return null;
      }
      return session;
    },
    activateSession: (_session, clientX, clientY) => focusPaneAtPoint(clientX, clientY),
    ingestFiles: (session, files) => appPaste?.handleDroppedFiles(session, files),
    showToast: (message) => showToast(message),
  });

  terminalInteraction = createTerminalContextMenuController({
    documentObject: document,
    windowObject: window,
    getTabById: (tabId) => tabs.get(tabId) || null,
    getOrderedTabs: () => getOrderedTabs(),
    getCurrentTab: () => currentTab(),
    getActiveSession: () => activeSession(),
    getSelectionText: (session) => session?.term?.getSelection?.() || "",
    isFullBufferSelection: (session) => terminalSelection?.isFullBufferSelection(session) === true,
    findFirstURLInText: (text) => terminalLinks.findFirst(text),
    hasSelection: (session) => terminalSelection?.hasSelection(session) === true,
    isMobileLayout: () => isMobileLayout(),
    isTouchShortcutLayout: () => isTouchShortcutLayout(),
    isTouchSelectionLayout: () => isTouchSelectionLayout(),
    createIcon: (name) => createSVGIcon(name),
    getShortcutHint: (action) => settings?.getDesktopShortcutHint(action) || "",
    prepareMobileOpen: () => {
      terminalIME?.blurMobileKeyboard();
      instances.closeSwitcher();
      appearance.closePicker();
      devices.closePanel({ focus: false });
    },
    copySession: (session) => terminalClipboard.copySession(session),
    pasteSession: (session) => terminalClipboard.pasteSession(session),
    selectAllSession: (session) => terminalSelection?.selectAll(session),
    openSearch: () => terminalSearch?.open(),
    captureLongScreenshot: (session) => runLongScreenshot(session),
    openLink: (url) => terminalLinks.open(url),
    copyLink: (url) => terminalLinks.copy(url),
    renameTab: (tabId) => renameTab(tabId),
    moveTab: (tabId, position) => moveTab(tabId, position),
    closeOtherTabs: (tabId) => closeOtherTabs(tabId),
    splitPane: (tabId, paneId, direction) => splitPane(tabId, paneId, direction),
    movePaneToNewTab: (tabId, paneId) => movePaneToNewTab(tabId, paneId),
    canMovePaneToExistingTab: () => workspaceSupportsMovingPanes,
    movePaneToExistingTab: (tabId, paneId, targetTabId) => workspaceTabController.movePaneToExistingTab(tabId, paneId, targetTabId),
    getNeighboringPane: (tab, paneId, direction) => workspaceLayout.getNeighboringPane(tab, paneId, direction),
    movePaneInDirection: (tab, paneId, direction) => workspaceLayout.movePaneInDirection(tab, paneId, direction),
    closePane: (tabId, paneId) => closePane(tabId, paneId),
    closeTab: (tabId) => closeTab(tabId),
    openTheme: () => settings?.openTheme(),
    showToast: (message) => showToast(message),
  });

  terminalSearch = createTerminalSearchController({
    documentObject: document,
    windowObject: window,
    getActiveSession: () => activeSession(),
    getSearchSeed: (session) => terminalClipboard.getSelectedText(session),
    closeContextMenu: () => closeContextMenu(),
    refreshOverlayLayout: () => attachments.refreshUploadPanels(),
    focusSession: (session) => session?.term?.focus?.(),
    showToast: (message) => showToast(message),
  });

  terminalMouse = createTerminalMouseController({
    documentObject: document,
    canBrowseLocally: (session) => terminalPresentation.canBrowseLocally(session),
    cellFromPoint: (session, clientX, clientY) => terminalSelection?.cellFromPoint(session, clientX, clientY),
    activateSession: (session) => {
      const tab = tabs.get(session?.tabId);
      if (tab && session?.id) {
        setActivePane(tab, session.id, { focus: false });
      }
    },
    clearSelection: (session) => terminalSelection?.clear(session),
    sendInput: (session, data) => terminalInput?.sendOrQueue(session, data),
    reassertSize: (session, event) => terminalResize?.reassertSizeForMouse(session, event),
    registerSessionCleanup: (session, cleanup) => terminalSessionController?.addCleanup(session, cleanup),
  });

  terminalSelection = createTerminalSelectionController({
    documentObject: document,
    windowObject: window,
    getActiveSession: () => activeSession(),
    getFullBufferText: (term) => term.wasmTerm?.isRemote ? term.wasmTerm.text() : terminalFullBufferText(term),
    isTouchSelectionLayout: () => isTouchSelectionLayout(),
    isMobileLayout: () => isMobileLayout(),
    isOverviewOpen: () => terminalOverview?.isOpen() === true,
    isMobileMenuOpen: () => terminalInteraction?.isMobileOpen() === true,
    refreshMobileMenu: () => renderMobileActionSheet(),
    blurInput: (session) => terminalIME?.blurInput(session),
    isKeyboardClaimed: (event) => terminalIME?.isKeyboardClaimed(event) === true,
    activateSession: (session) => {
      const tab = tabs.get(session?.tabId);
      if (tab && session?.id) {
        setActivePane(tab, session.id, { focus: false });
      }
    },
    markContextMenuCandidate: (touch) => markTerminalTouchContextMenuCandidate(touch),
    onTouchSelectionFeedback: () => mobileShortcutsController?.playIOSGestureFeedback(),
    hasMouseTracking: (session) => terminalMouse?.hasTracking(session) === true,
    isRenderAllowed: (session) => terminalPresentation.isRenderAllowed(session),
    copyCurrentSelection: (session) => terminalClipboard?.copyCurrentSelection(session),
    copySession: (session) => terminalClipboard?.copySession(session),
    pasteSession: (session) => terminalClipboard?.pasteSession(session),
    openSearchFromSelection: () => terminalSearch?.openFromSelection(),
    showToast: (message) => showToast(message),
    registerSessionCleanup: (session, cleanup) => terminalSessionController?.addCleanup(session, cleanup),
    isDesktopAutoCopyEnabled: () => settings?.getDesktopMouseClipboardEnabled() === true,
    touchMoveThresholdPx: touchSelectionMoveThresholdPx,
    longPressDelayMs: touchSelectionLongPressDelayMs,
    autoScrollEdgePx: mobileSelectionAutoScrollEdgePx,
    autoScrollIntervalMs: mobileSelectionAutoScrollIntervalMs,
    autoScrollMaxLines: mobileSelectionAutoScrollMaxLines,
  });

  appendStartupTrace(
    "页面模块已启动",
    `target=${String(params.get("name") || params.get("target") || "").trim() || "未指定"}`,
    { dedupeKey: "module-start" },
  );

  const terminalEstimatedSizeForElement = (element) => (
    terminalMetrics?.estimatedSizeForElement(element) || null
  );

  const terminalSizeQuery = () => (
    terminalMetrics?.sizeQuery() || { cols: 120, rows: 32 }
  );

  terminalStartupError = createTerminalStartupErrorController({
    retryButton: startupErrorRetry,
    restartSession: (session) => workspaceTabController.restartExitedPane(session),
    getTerminalText: (session, range) => session.term.wasmTerm?.isRemote ? session.term.wasmTerm.text(range) : terminalFullBufferText(session.term),
    windowObject: window,
    navigatorObject: navigator,
    fetchImpl: fetch,
    getActiveTabId,
    getTabById: (tabId) => tabs.get(tabId) || null,
    isCurrentSession: (session) => isCurrentInstanceSession(session),
    showStartupErrorPanel: (message) => showStartupErrorPanel(message),
    hideStartupErrorPanel: () => hideStartupErrorPanel(),
    writeImmediate: (session, message) => terminalOutput?.writeImmediate(session, message),
    appendDebugWarning: (...args) => appendDebugWarning(...args),
    describeSession: (session) => terminalLocationDescription(session),
    consoleObject: console,
  });

  workspaceAPI = createWorkspaceAPI({
    windowObject: window,
    getActiveName,
    getActiveGeneration,
    getTerminalSize: () => terminalSizeQuery(),
    isCurrentRequest: (name, generation) => isCurrentInstanceRequest(name, generation),
    observeServerRevision: (state) => serverRevision.observe(state),
    observeAgentProtocolUpdate: (state) => agentProtocolUpdate?.observe(state),
    applyWorkspaceState: (state, options) => applyWorkspaceState(state, options),
  });
  const workspaceActivityURL = (name) => workspaceAPI.activityURL(name);
  const fetchWorkspaceState = (name) => workspaceAPI.fetchState(name);
  const postWorkspaceAction = (action, payload, options) => workspaceAPI.postAction(action, payload, options);
  workspaceRefresh = createWorkspaceRefreshController({
    getActiveName,
    getActiveGeneration,
    isCurrentRequest: (name, generation) => isCurrentInstanceRequest(name, generation),
    fetchWorkspaceState: (name) => fetchWorkspaceState(name),
    ensureResponseSelector: (state, name) => ensureResponseSelector(state, name),
    observeServerRevision: (state) => serverRevision.observe(state),
    applyWorkspaceState: (state, options) => applyWorkspaceState(state, options),
    markStartupMetric: (name) => markWebShellStartupMetric(name),
    appendStartupTrace: (...args) => appendStartupTrace(...args),
    performanceNow: () => performanceTaskNow(),
    measureTask: (name, task) => measurePerformanceTask(name, task),
    getTabCount: () => tabs.size,
    getStateRevision: () => workspaceStateApply?.getRevision() || 0,
    getMutationState: () => workspaceAPI.getMutationState(),
    lifecycleOptions: {
      windowObject: window,
      navigatorObject: navigator,
      logInfo: (...args) => console.info(...args),
      logWarning: (...args) => appendDebugWarning(...args),
      onError: (error) => showToast(error.message),
    },
  });
  const requestWorkspaceRefresh = (options) => workspaceRefresh.request(options);
  const applyWorkspaceRefresh = (result, options) => workspaceRefresh.apply(result, options);
  const refreshWorkspace = (options) => workspaceRefresh.refresh(options);
  const refreshWorkspaceWithRetry = (options) => workspaceRefresh.refreshWithRetry(options);
  const scheduleWorkspaceRefreshRetry = (options) => workspaceRefresh.scheduleRetry(options);
  const clearWorkspaceRefreshRetry = () => workspaceRefresh.clearRetry();

  const suppressBeforeUnloadForNavigation = () => {
    suppressBeforeUnloadOnce = true;
    window.clearTimeout(suppressBeforeUnloadResetTimer);
    suppressBeforeUnloadResetTimer = window.setTimeout(() => {
      suppressBeforeUnloadOnce = false;
      suppressBeforeUnloadResetTimer = 0;
    }, 1000);
  };

  const holdTerminalCursorVisible = (session) => appearanceRuntime?.holdCursorVisible(session) === true;
  const applyThemeToSession = (session, theme = appearance.getActiveTheme()) => (
    appearanceRuntime?.applyThemeToSession(session, theme) === true
  );
  const applyAppearanceThemeToWorkspace = (theme) => (
    appearanceRuntime?.applyWorkspaceTheme(theme) === true
  );

  const currentTab = () => tabs.get(getActiveTabId()) || null;
  const renderTabLabel = (tab) => workspaceTabLabels?.renderTabLabel(tab) === true;
  const updateMobileActiveTabTitle = () => {
    workspacePresentation?.updateMobileActiveTabTitle();
    preInput?.syncContext();
  };
  const refreshTabAutoLabel = (tab) => workspacePresentation?.refreshTabAutoLabel(tab) === true;
  const updateDocumentTitle = () => {
    desktopWorkspace?.scheduleRender();
    return workspacePresentation?.updateDocumentTitle();
  };
  const syncNotificationPresentation = (changed) => {
    if (changed) {
      desktopWorkspace?.syncNotifications();
      desktopWorkspace?.scheduleRender();
    }
    return changed === true;
  };
  const clearTabNotification = (tab) => {
    desktopWorkspace?.clearNotification(tab?.id);
    return syncNotificationPresentation(workspacePresentation?.clearTabNotification(tab));
  };
  const markSessionTitleNotification = (session) => !desktopWorkspace?.isActive()
    && syncNotificationPresentation(workspacePresentation?.markSessionTitleNotification(session));
  const markSessionActivityNotification = (session, wasBusy, isBusy) => (
    !desktopWorkspace?.isActive() && syncNotificationPresentation(workspacePresentation?.markSessionActivityNotification(session, wasBusy, isBusy))
  );
  const markSessionIdleNotification = (session, wasBusy, isBusy) => (
    !desktopWorkspace?.isActive() && syncNotificationPresentation(workspacePresentation?.markSessionIdleNotification(session, wasBusy, isBusy))
  );
  const markSessionUserInput = (session) => workspacePresentation?.markSessionUserInput(session);
  const resetSessionUserInput = (session) => workspacePresentation?.resetSessionUserInput(session);
  const syncCursorBlinkState = () => workspacePresentation?.syncCursorBlinkState();
  const updateEmptyState = () => workspacePresentation?.updateEmptyState();

  const isForcePCModeActive = () => layoutController?.isForcePCModeActive() === true;
  const isMobileLayout = () => layoutController?.isMobileLayout() === true;
  const isTouchShortcutLayout = () => layoutController?.isTouchShortcutLayout() === true;
  const usesMobilePaste = () => !isForcePCModeActive() && (
    isMobileLayout() || isTouchShortcutLayout() || isAndroidPlatform(navigator) || isIOSPlatform(navigator)
  );
  const isDesktopShortcutBarLayout = () => layoutController?.isDesktopShortcutBarLayout() === true;
  const isTouchSelectionLayout = () => layoutController?.isTouchSelectionLayout() === true;
  const requiresTouchKeyboardDoubleTap = () => layoutController?.requiresTouchKeyboardDoubleTap() === true;
  const syncForcePCModeState = () => layoutController?.syncForcePCModeState() === true;

  customSelect = createSelectController({ documentObject: document, windowObject: window });
  const closeCustomSelect = () => customSelect?.close();
  const syncCustomSelectPosition = () => customSelect?.syncPosition();

  const syncTerminalMobilePixelScroll = (session) => layoutController?.syncTerminalMobilePixelScroll(session) === true;
  const syncTabMobilePixelScroll = (tab) => layoutController?.syncTabMobilePixelScroll(tab) === true;

  layoutController = createAppLayoutController({
    windowObject: window,
    documentObject: document,
    isDebugModeEnabled: () => isDebugModeEnabled(),
    getForcePCModeEnabled: () => settings?.getForcePCModeEnabled() === true,
    getDesktopShortcutsBarEnabled: () => settings?.getDesktopShortcutsBarEnabled() === true,
    getMobilePixelScrollEnabled: () => settings?.getMobilePixelScrollEnabled() !== false,
    getTabs: () => tabs.values(),
    closeMobileActionSheet: () => closeMobileActionSheet(),
    closeMobileCloseConfirm: (value) => closeMobileCloseConfirm(value),
    closeCustomSelect: () => closeCustomSelect(),
    hideSelection: () => terminalSelection?.hide(),
    handleViewportLayoutChange: () => terminalViewport?.handleLayoutChange(),
    resizeActiveTabForCurrentDevice: () => terminalResize?.resizeActiveTabForCurrentDevice(),
    handleHostLayoutChange: () => {
      settings?.handleHostLayoutChange();
      preInput?.syncContext();
      desktopWorkspace?.syncMode();
    },
    updateMobileActiveTabTitle: () => updateMobileActiveTabTitle(),
    updateSelection: () => terminalSelection?.update(),
  });

  workspaceTabNavigation = createWorkspaceTabNavigationController({
    windowObject: window,
    storage: window.localStorage,
    storagePrefix,
    tabsElement: tabsEl,
    getTabs: () => tabs,
    getActiveTabId,
    getActiveName,
    activateTab: (tabId) => setActiveTab(tabId, { resizeForSelection: true }),
    showToast: (message) => showToast(message),
  });
  const getOrderedTabs = () => workspaceTabNavigation.getOrderedTabs();
  const loadStoredRecentTabIds = (name) => workspaceTabNavigation.loadStoredRecentTabIds(name);
  const applyRecentTabIds = (ids, options) => workspaceTabNavigation.applyRecentTabIds(ids, options);
  const rememberRecentTab = (tabId, previousTabId) => workspaceTabNavigation.rememberRecentTab(tabId, previousTabId);
  const swapRecentTabs = () => workspaceTabNavigation.swapRecentTabs();
  const scrollTabButtonIntoView = (button) => {
    workspaceTabNavigation.scrollButtonIntoView(button);
    desktopWorkspace?.scrollSessionIntoView(button?.dataset?.tabId);
  };

  desktopWorkspace = createDesktopWorkspaceController({
    documentObject: document,
    windowObject: window,
    storage: window.localStorage,
    storagePrefix,
    isMobileLayout,
    isEmbedMode,
    isLegacyLayout: () => isDebugModeEnabled() && settings?.getLegacyPCLayoutEnabled() === true,
    getInstances: () => instances.snapshot().instances,
    loadInstances: () => instances.load(),
    getActiveName,
    getActiveGeneration,
    getActiveTabId,
    getOrderedTabs,
    switchTarget: (name, options) => instances.switchTo(name, options),
    refreshActiveWorkspace: (name) => refreshWorkspaceWithRetry({
      instanceName: name, generation: getActiveGeneration(), focus: false,
    }),
    activateTab: (tabId, options) => setActiveTab(tabId, options),
    createTab: () => createUserTab(),
    closeTab: (tabId) => closeTab(tabId),
    beginInlineRename: (tabId) => workspaceTabLabels?.beginInlineTabRename(tabId),
    cancelInlineRename: () => workspaceTabLabels?.finishInlineTabRename({ commit: false }),
    isRenaming: () => workspaceTabLabels?.isRenaming() === true,
    positionInlineRename: () => workspaceTabLabels?.positionInlineTabRenameInput(),
    openContextMenu: (event, tabId) => terminalInteraction.openTabMenu(event, {
      type: "tab", tabId, paneId: tabs.get(tabId)?.activePaneId,
    }),
    previewTabOrder: (order) => workspaceTabView.syncTabButtonOrder(order.map((id) => tabs.get(id)).filter(Boolean)),
    reorderTab: (tabId, beforeTabId) => postWorkspaceAction("reorder_tab", {
      tab_id: tabId, before_tab_id: beforeTabId,
    }, { focus: false, preferStateActiveTab: false, preserveLocalState: true }),
    closeMenus: () => {
      closeContextMenu();
      instances.closeSwitcher();
    },
    closeOverview: () => terminalOverview?.close(),
    isOverviewOpen: () => terminalOverview?.isOpen() === true,
    scheduleOverviewRender: () => terminalOverview?.scheduleRender(),
    releasePreview: (pane) => terminalOverview?.releasePreview(pane),
    onNotificationsChange: () => workspacePresentation?.updateDocumentTitle(),
    onLayoutChange: () => {
      terminalResize?.resizeActiveTabForCurrentDevice();
      settings?.handleDesktopLayoutChange();
    },
    onResizeStart: () => {
      const tab = currentTab();
      terminalResize?.beginTabInteractiveResize(tab);
      return tab;
    },
    onResize: (tab) => terminalResize?.updateTabInteractiveResize(tab),
    onResizeEnd: (tab) => terminalResize?.endTabInteractiveResize(tab),
    showToast,
  });

  terminalOverview = createTerminalOverviewController({
    documentObject: document,
    windowObject: window,
    terminalArea,
    getOrderedTabs,
    getActiveTabId,
    getActiveName,
    getGroupedOverview: () => desktopWorkspace?.isOverviewEnabled() ? desktopWorkspace : null,
    onOverviewVisibilityChange: (open) => desktopWorkspace?.handleOverviewVisibility(open),
    workspaceLocationURL,
    isMobileLayout,
    isFrameHoldCurrent: (session) => terminalPresentation.frameHoldIsCurrent(session),
    canPersistPreview: (session) => Boolean(
      !disposed
      && session
      && !session.closed
      && session.renderReady
      && session.hasPresentedFrame
      && terminalReplay?.isCommitted(session) === true
      && terminalResize?.isLiveGeometryActive(session) !== true
      && terminalPresentation?.isCurrent(session) === true
    ),
    onPreviewError: (session, error) => appendDebugWarning(
      "[terminal-overview] preview persistence failed",
      {
        name: session?.name || "",
        tab: session?.tabId || "",
        pane: session?.id || "",
        message: error?.message || String(error),
      },
    ),
    prepareOpen: () => {
      closeContextMenu();
      appearance.closePicker();
      devices.closePanel({ focus: false });
      instances.closeSwitcher();
    },
    isBlockingOverlayOpen: () => Boolean(
      appearance.isPickerOpen()
      || settings?.isOpen()
      || devices.isPanelOpen()
      || instances.isSwitcherOpen()
      || terminalInteraction?.isMobileOpen() === true
      || dialogController?.isMobileConfirmOpen() === true
      || serviceForwarding.isEditorOpen()
      || attachments.isAnyOpen()
      || dialogController?.isDialogOpen() === true
      || terminalInteraction?.isDesktopOpen() === true
      || terminalSelection?.isSheetOpen() === true
    ),
    createTab: () => createUserTab(),
    activateTab: (tabId) => setActiveTab(tabId, { resizeForSelection: true }),
    closeTab: (tabId) => closeTab(tabId),
    canReorderTabs: () => !desktopWorkspace?.isActive() && workspaceTabReorder?.isSupported() === true,
    onTouchReorderStart: () => mobileShortcutsController?.playIOSGestureFeedback(),
    reorderTab: (tabId, beforeTabId) => postWorkspaceAction("reorder_tab", {
      tab_id: tabId,
      before_tab_id: beforeTabId,
    }, {
      focus: false,
      preferStateActiveTab: false,
      preserveLocalState: true,
    }),
    showToast: (message) => showToast(message),
    measureTask: (name, task) => measurePerformanceTask(name, task),
  });

  const setActiveTabByOffset = (offset) => desktopWorkspace?.isActive()
    ? desktopWorkspace.selectAdjacentSession(offset)
    : workspaceTabNavigation.activateByOffset(offset);
  const setActiveTabByIndex = (index) => workspaceTabNavigation.activateByIndex(index);

  workspacePaneActivation = createWorkspacePaneActivationController({
    onActivated: () => {
      terminalStartupError?.syncActiveExit();
      preInput?.syncContext();
    },
    documentObject: document,
    ElementCtor: globalThis.Element,
    HTMLElementCtor: globalThis.HTMLElement,
    getActiveTabId,
    getTabById: (tabId) => tabs.get(tabId) || null,
    activateTab: (tabId, options) => setActiveTab(tabId, options),
    isApplyingWorkspaceState,
    resetSessionUserInput: (session) => resetSessionUserInput(session),
    refreshTabAutoLabel: (tab) => refreshTabAutoLabel(tab),
    syncCursorBlinkState: () => syncCursorBlinkState(),
    updateSelectionHandles: (session) => terminalSelection?.updateHandles(session),
    schedulePaneResize: (session, options, scheduleOptions) => terminalResize?.schedulePane(session, options, scheduleOptions),
    presentationIsCurrent: (session) => terminalPresentation?.isCurrent(session) === true,
    cancelPendingRender: (term) => terminalPresentation?.cancelPendingRender(term),
    connectPendingSession: (session) => terminalTransportRuntime?.connectPendingSession(session),
    checkSessionHealth: (session, options) => terminalSessionConnection?.checkHealth(session, options),
    syncConnectionDemands: (options) => terminalTransportRuntime?.syncConnectionDemands(options),
    persistActivePane: persistActiveWorkspaceSelection,
    showToast: (message) => showToast(message),
    lifecycleOptions: { windowObject: window },
  });

  workspaceLayout = createWorkspaceLayoutController({
    getCurrentTab: () => currentTab(),
    setActivePane: (tab, paneId) => setActivePane(tab, paneId),
    updateLayout: (tab, paneId, layout) => postWorkspaceAction("update_layout", {
      tab_id: tab.id, pane_id: paneId, active_pane_id: paneId, layout,
    }),
  });

  const terminalThemePayload = () => appearance.getTerminalThemePayload();
  terminalTheme = createTerminalThemeController({
    getThemePayload: () => terminalThemePayload(),
    socketOpen: WebSocket.OPEN,
  });
  const sendTerminalTheme = (pane) => terminalTheme?.send(pane) === true;

  const activeSession = () => {
    const tab = currentTab();
    return tab?.panes.get(tab.activePaneId) || null;
  };

  dialogController = createDialogController({
    windowObject: window,
    documentObject: document,
    dialog: {
      backdrop: dialogBackdrop,
      panel: dialogPanel,
      title: dialogTitle,
      message: dialogMessage,
      input: dialogInput,
      ok: dialogOK,
      cancel: dialogCancel,
    },
    mobileSheet: {
      container: mobileCloseConfirmSheet,
      scrim: mobileCloseConfirmScrim,
      handle: mobileCloseConfirmHandle,
      title: mobileCloseConfirmTitle,
      message: mobileCloseConfirmMessage,
      actions: mobileCloseConfirmActions,
      ok: mobileCloseConfirmOK,
      cancel: mobileCloseConfirmCancel,
    },
    isMobileLayout: () => isMobileLayout(),
    closeMobileActionSheet,
    focusActiveTerminal: () => activeSession()?.term?.focus(),
  });
  const closeDialog = (value) => dialogController?.closeDialog(value) === true;
  const openDialog = (options) => dialogController?.openDialog(options) || Promise.resolve(false);
  const confirmDialog = (message, options) => dialogController?.confirmDialog(message, options) || Promise.resolve(false);
  const closeMobileCloseConfirm = (value = false) => dialogController?.closeMobileCloseConfirm(value) === true;
  const confirmMobileSheet = (options) => dialogController?.confirmMobileSheet(options) || Promise.resolve(false);
  const confirmMobileClose = (options) => dialogController?.confirmMobileClose(options) || Promise.resolve(false);
  const confirmCloseRunningCommand = (message, options) => (
    dialogController?.confirmCloseRunningCommand(message, options) || Promise.resolve(false)
  );
  const promptDialog = (title, value) => dialogController?.promptDialog(title, value) || Promise.resolve(null);

  agentProtocolUpdate = createAgentProtocolUpdateController({
    windowObject: window,
    notice: agentProtocolUpdateNotice,
    getActiveName,
    getTerminalInput: () => terminalInput,
    prepareUpdate: async () => {
      suppressBeforeUnloadForNavigation();
      disposeRuntime({ keepUpdateUI: true });
      await terminalUnifiedTransport.getClosingPromise();
    },
    openDialog: (options) => openDialog(options),
    suppressBeforeUnloadForNavigation: () => suppressBeforeUnloadForNavigation(),
    showToast: (message) => showToast(message),
    appendDebugLog: (...args) => appendDebugLog(...args),
    appendDebugError: (...args) => appendDebugError(...args),
  });

  const refreshTerminalMetrics = (session, options) => (
    terminalMetrics?.refresh(session, options) === true
  );

  terminalPolicy = createTerminalPolicyController({
    windowObject: window,
    isDialogOpen: () => (
      serverRevision?.isDialogOpen() === true
      || agentProtocolUpdate?.isDialogOpen() === true
    ),
    captureViewport: (term) => terminalRenderer?.captureViewport(term),
    normalizeBottomViewport: (term) => terminalRenderer?.normalizeBottomViewport(term),
    hasMouseTracking: (session) => terminalMouse?.hasTracking(session) === true,
    isTouchSelectionLayout: () => isTouchSelectionLayout(),
    shouldSuppressContextMenu: (event) => shouldSuppressTerminalContextMenu(event),
    claudeContextMenuCandidate: isClaudeFullscreenContextMenuCandidate,
    claudeDesktopSelectionCandidate: isClaudeFullscreenDesktopSelectionCandidate,
    codexContextMenuCandidate: isCodexFullscreenContextMenuCandidate,
    codexDesktopSelectionCandidate: isCodexFullscreenDesktopSelectionCandidate,
    grokContextMenuCandidate: isGrokFullscreenContextMenuCandidate,
    grokDesktopSelectionCandidate: isGrokFullscreenDesktopSelectionCandidate,
    opencodeContextMenuCandidate: isOpencodeFullscreenContextMenuCandidate,
    opencodeDesktopSelectionCandidate: isOpencodeFullscreenDesktopSelectionCandidate,
  });

  const terminalLocationDescription = (session) => (
    terminalPolicy?.terminalLocationDescription(session) || ""
  );
  const isCodexFullscreenContextMenuEvent = (session, event) => terminalPolicy?.isCodexFullscreenContextMenuEvent(session, event) === true;
  const isCodexFullscreenDesktopSelectionEvent = (session, event) => terminalPolicy?.isCodexFullscreenDesktopSelectionEvent(session, event) === true;
  const isClaudeFullscreenContextMenuEvent = (session, event) => terminalPolicy?.isClaudeFullscreenContextMenuEvent(session, event) === true;
  const isClaudeFullscreenDesktopSelectionEvent = (session, event) => terminalPolicy?.isClaudeFullscreenDesktopSelectionEvent(session, event) === true;
  const isGrokFullscreenContextMenuEvent = (session, event) => terminalPolicy?.isGrokFullscreenContextMenuEvent(session, event) === true;
  const isGrokFullscreenDesktopSelectionEvent = (session, event) => terminalPolicy?.isGrokFullscreenDesktopSelectionEvent(session, event) === true;
  const isOpencodeFullscreenContextMenuEvent = (session, event) => terminalPolicy?.isOpencodeFullscreenContextMenuEvent(session, event) === true;
  const isOpencodeFullscreenDesktopSelectionEvent = (session, event) => terminalPolicy?.isOpencodeFullscreenDesktopSelectionEvent(session, event) === true;
  const scrollTerminalToBottomForUserInput = (session) => terminalPolicy?.scrollTerminalToBottomForUserInput(session) === true;

  workspaceActivity = createWorkspaceActivityController({
    windowObject: window,
    documentObject: document,
    navigatorObject: navigator,
    getTabs: () => tabs.values(),
    getCurrentTab: () => currentTab(),
    getActiveTabId,
    getActiveName,
    getInstanceGeneration: getActiveGeneration,
    getActivityURL: (name) => workspaceActivityURL(name),
    syncPaneMembership: (observation) => workspaceRefresh.syncMembership(observation),
    getMutationState: () => workspaceAPI.getMutationState(),
    isCurrentInstanceRequest: (name, generation) => isCurrentInstanceRequest(name, generation),
    ensureResponseSelector: (state, name, label) => ensureResponseSelector(state, name, label),
    observeServerGeometry: (pane, state) => terminalResize?.observeServerGeometry(pane, state),
    onPaneProcessChange: (session) => {
      desktopWorkspace?.scheduleRender();
      if (terminalRenderer?.syncBackgroundColors(session) && terminalPresentation?.isRenderAllowed(session)) {
        session.term?.requestRender?.({ full: true });
      }
    },
    onPaneActivity: (session, state) => desktopWorkspace?.updatePaneActivity(session, state),
    recoverSessions: (sessions) => terminalPresentation?.recoverSessions(sessions),
    refreshTabAutoLabel: (tab) => refreshTabAutoLabel(tab),
    updateMobileActiveTabTitle: () => updateMobileActiveTabTitle(),
    updateDocumentTitle: () => updateDocumentTitle(),
    markSessionActivityNotification: (session, wasBusy, isBusy) => markSessionActivityNotification(session, wasBusy, isBusy),
    markSessionIdleNotification: (session, wasBusy, isBusy) => markSessionIdleNotification(session, wasBusy, isBusy),
    showToast: (message) => showToast(message),
    confirmCloseRunningCommand: (message, options) => confirmCloseRunningCommand(message, options),
    isDisposed: () => disposed,
    activityPollIntervalMs,
  });

  const createSVGIcon = createSVGIconFactory({ documentObject: document });

  terminalTUIAdapterInstaller = createTerminalTUIAdapterInstaller({
    ElementCtor: globalThis.Element,
    isTouchShortcutLayout: () => isTouchShortcutLayout(),
    isMobileMenuOpen: () => terminalInteraction?.isMobileOpen() === true,
    isCodexContextMenuEvent: (session, event) => isCodexFullscreenContextMenuEvent(session, event),
    isCodexDesktopSelectionEvent: (session, event) => isCodexFullscreenDesktopSelectionEvent(session, event),
    isClaudeContextMenuEvent: (session, event) => isClaudeFullscreenContextMenuEvent(session, event),
    isClaudeDesktopSelectionEvent: (session, event) => isClaudeFullscreenDesktopSelectionEvent(session, event),
    isGrokContextMenuEvent: (session, event) => isGrokFullscreenContextMenuEvent(session, event),
    isGrokDesktopSelectionEvent: (session, event) => isGrokFullscreenDesktopSelectionEvent(session, event),
    isOpencodeContextMenuEvent: (session, event) => isOpencodeFullscreenContextMenuEvent(session, event),
    isOpencodeDesktopSelectionEvent: (session, event) => isOpencodeFullscreenDesktopSelectionEvent(session, event),
    getTerminalMouse: () => terminalMouse,
    getTerminalIME: () => terminalIME,
    getTerminalSelection: () => terminalSelection,
    getTerminalResize: () => terminalResize,
    setActivePane: (tab, paneId, options) => setActivePane(tab, paneId, options),
    getTabById: (tabId) => tabs.get(tabId),
    markContextMenuCandidate: (touch) => markTerminalTouchContextMenuCandidate(touch),
    registerCleanup: (session, callback) => terminalSessionController?.addCleanup(session, callback),
    installCodexFullscreenContextMenuAdapter,
    installCodexFullscreenDesktopSelectionAdapter,
    installOpencodeFullscreenContextMenuAdapter,
    installOpencodeFullscreenDesktopSelectionAdapter,
    installClaudeFullscreenContextMenuAdapter,
    installClaudeFullscreenDesktopSelectionAdapter,
    installGrokFullscreenContextMenuAdapter,
    installGrokFullscreenDesktopSelectionAdapter,
    moveThresholdPx: touchShortcutMoveThresholdPx,
    longPressDelayMs: touchSelectionLongPressDelayMs,
    desktopSelectionMoveThresholdPx: desktopSelectionCopyMoveThresholdPx,
  });

  const { runLongScreenshot } = createTerminalLongScreenshot({
    mobileShortcuts,
    createSVGIcon,
    confirmDialog,
    showToast,
  });

  const detachSessionSocket = (session, currentSocket, options) => (
    sessionRecovery?.detachSessionSocket(session, currentSocket, options) === true
  );

  const sessionConnectingState = (session) => (
    session?.connectionRetrying === true ? "reconnecting" : "connecting"
  );

  const resetTerminalForHistoryReplay = (session) => (
    sessionRecovery?.resetTerminalForHistoryReplay(session) === true
  );

  const requestSessionHistoryReplay = (session) => (
    sessionRecovery?.requestSessionHistoryReplay(session) === true
  );

  const connectSession = (session, options) => {
    const protocol = terminalSessionProtocol;
    return protocol ? protocol.connectSession(session, options) : Promise.resolve(false);
  };


  terminalTransportRuntime = createTerminalTransportRuntimeController({
    windowObject: window,
    documentObject: document,
    getDisposed: () => disposed,
    isOnline: () => navigator.onLine !== false,
    getActiveName,
    getActiveTabID: getActiveTabId,
    getTabs: () => tabs.values(),
    isApplyingWorkspaceState,
    isCurrentSession: (session) => isCurrentInstanceSession(session),
    isReplayRetryPaused: (session) => terminalReplay.isRetryPaused(session),
    isReplayCommitted: (session) => terminalReplay.isCommitted(session),
    getUnifiedTransport: () => terminalUnifiedTransport,
    resizeSession: (session, options) => terminalResize.resizePane(session, options),
    isSessionMeasurable: (session) => terminalResize.isMeasurable(session),
    scheduleSessionResize: (session, options, scheduleOptions) => terminalResize.schedulePane(session, options, scheduleOptions),
    detachSessionSocket: (session, socket, options) => detachSessionSocket(session, socket, options),
    connectSession: (session, options) => connectSession(session, options),
    sessionConnectingState: (session) => sessionConnectingState(session),
    appendDebugWarning: (...args) => appendDebugWarning(...args),
    appendDebugError: (...args) => appendDebugError(...args),
    recordRuntimeEvent: (event, details) => diagnostics.recordRuntimeEvent(event, details),
    describeSession: (session) => terminalLocationDescription(session),
    socketConnecting: WebSocket.CONNECTING,
    socketOpen: WebSocket.OPEN,
    unifiedRetryBaseDelayMs: terminalUnifiedPaneRetryBaseDelayMs,
    unifiedRetryMaxDelayMs: terminalUnifiedPaneRetryMaxDelayMs,
  });

  terminalKeyOverrides = createTerminalKeyOverridesController({
    KeyboardEventCtor: globalThis.KeyboardEvent,
    resolveKeyInput: resolveCodexKeyInput,
    handleFontSizeShortcut: (event) => settings?.handleTerminalFontSizeShortcut(event) === true,
    hasStickyModifiers: () => mobileShortcutsController?.hasStickyModifiers() === true,
    shouldApplyStickyTextInput: (value, inputType) => (
      mobileShortcutsController?.shouldApplyStickyTextInput(value, inputType) === true
    ),
    consumeStickyInput: (value) => mobileShortcutsController?.consumeStickyInput(value) || "",
    sendInput: (session, data) => terminalInput?.sendOrQueue(session, data),
    registerSessionCleanup: (session, cleanup) => terminalSessionController?.addCleanup(session, cleanup),
  });

  terminalInput = createTerminalInputController({
    windowObject: window,
    getSessions: () => getAllSessions(),
    isKittyGraphicsResponse: (data) => isKittyGraphicsResponse(data),
    isReplayCommitted: (session) => terminalReplay.isCommitted(session),
    isSocketOpen: (session) => session?.socket?.readyState === WebSocket.OPEN,
    getCurrentLease: (session) => terminalTransportRuntime?.currentLease(session) || null,
    getThemePayload: () => terminalThemePayload(),
    getBufferedAmount: (session) => Number(session?.socket?.bufferedAmount || 0),
    checkConnectionHealth: (session, options) => terminalSessionConnection.checkHealth(session, options),
    recycleUnifiedSession: (session, reason, options) => terminalTransportRuntime?.recycleUnifiedSession(session, reason, options),
    requestConnection: (session, options) => terminalTransportRuntime?.requestConnection(session, options),
    markUserInput: (session) => markSessionUserInput(session),
    scrollToBottom: (session) => scrollTerminalToBottomForUserInput(session),
    scheduleActivityRefresh: (delay) => workspaceActivity.scheduleActivityRefresh(delay),
    showToast: (message) => showToast(message),
    appendDebugError: (title, details) => appendDebugError(title, details),
    holdCursorVisible: (session) => holdTerminalCursorVisible(session),
    reassertSize: (session) => terminalResize.reassertSize(session),
    registerSessionCleanup: (session, cleanup) => terminalSessionController?.addCleanup(session, cleanup),
  });

  terminalIME = createTerminalIMEController({
    windowObject: window,
    documentObject: document,
    navigatorObject: navigator,
    appendDiagnosticLog: (level, title, details, options) => appendDebugLog(level, title, details, options),
    getViewportSnapshot: () => terminalViewport?.snapshot(),
    getActiveSession: () => activeSession(),
    activateSession: (session) => {
      const tab = tabs.get(session?.tabId);
      if (tab?.id === getActiveTabId()) {
        setActivePane(tab, session.id, { focus: false, resize: false, syncConnection: false });
      }
    },
    getTerminalFontSize: () => settings?.getTerminalFontSize(),
    getTerminalFontFamily: () => terminalOptionsBase.fontFamily,
    getTheme: () => appearance.getActiveTheme(),
    isTouchShortcutLayout: () => isTouchShortcutLayout(),
    requiresTouchKeyboardDoubleTap: () => requiresTouchKeyboardDoubleTap(),
    isKeyboardViewportActive: () => terminalViewport?.isKeyboardActive() === true,
    updateActiveTabTitle: () => updateMobileActiveTabTitle(),
    captureInputViewportLock: (session) => terminalViewport?.captureInputLock(session),
    releaseInputViewportLock: (session, options) => terminalViewport?.releaseInputLock(session, options),
    scheduleKeyboardDismissRecovery: (options) => terminalViewport?.scheduleKeyboardDismissRecovery(options),
    cancelKeyboardDismissRecovery: () => terminalViewport?.cancelKeyboardDismissRecovery(),
    cancelTouchInteraction: (session) => {
      terminalSelection?.cancelTouchInteraction(session);
      terminalTUIAdapterInstaller?.cancelTouchInteraction(session);
    },
    reassertSize: (session, options) => terminalResize?.reassertSize(session, options),
    claimFromTerminalGesture: (session, event) => terminalResize?.claimFromTerminalGesture(session, event),
    scrollToBottom: (session) => scrollTerminalToBottomForUserInput(session),
    sendInput: (session, data) => terminalInput?.sendOrQueue(session, data),
    pasteText: (session, text) => terminalClipboard?.pasteSession(session, text),
    handleNativePaste: (session, event) => appPaste?.handleNativePaste(session, event),
    showToast: (message) => showToast(message),
    shouldApplyStickyTextInput: (value, inputType) => mobileShortcutsController?.shouldApplyStickyTextInput(value, inputType) === true,
    shouldApplyStickyCompositionInput: (value) => mobileShortcutsController?.shouldApplyStickyCompositionInput(value) === true,
    consumeStickyInput: (value) => mobileShortcutsController?.consumeStickyInput(value) || String(value || ""),
    installKeyOverrides: (session) => terminalKeyOverrides?.installSession(session),
    registerSessionCleanup: (session, cleanup) => terminalSessionController?.addCleanup(session, cleanup),
    moveThresholdPx: touchShortcutMoveThresholdPx,
    doubleTapDelayMs: mobileKeyboardDoubleTapDelayMs,
    longPressDelayMs: touchSelectionLongPressDelayMs,
  });

  const preInputAttachmentsAPI = createAttachmentsAPI({ baseURL: window.location.href });
  preInput = createPreInputController({
    windowObject: window,
    documentObject: document,
    host: mobileShortcuts,
    isEnabled: () => settings?.getMobilePreInputEnabled() === true,
    isMobileLayout: () => isMobileLayout() || isTouchShortcutLayout(),
    getContext: () => {
      const session = activeSession();
      return { targetName: getActiveName(), session: isCurrentInstanceSession(session) ? session : null };
    },
    uploadFile: ({ targetName, file, onProgress }) => preInputAttachmentsAPI.upload({
      targetName, files: [file], onProgress,
    }),
    validateFiles: validateAttachmentFiles,
    formatPaths: formatPastedAttachmentPaths,
    sendText: (session, text) => {
      if (!isCurrentInstanceSession(session) || session.closed || session.exitExpected) return false;
      const bracketed = session.term?.wasmTerm?.hasBracketedPaste?.() === true;
      return terminalInput?.sendOrQueue(session, bracketed ? `\x1b[200~${text}\x1b[201~` : text, {
        acceptQueued: true,
      }) === true;
    },
    registerSessionCleanup: (session, cleanup) => terminalSessionController?.addCleanup(session, cleanup),
    onHeightChange: () => terminalResize?.resizeActiveTabForCurrentDevice(),
    onKeyboardFocusChange: (focused) => {
      if (focused) terminalViewport?.cancelKeyboardDismissRecovery();
      else terminalViewport?.scheduleKeyboardDismissRecovery();
      terminalViewport?.sync();
    },
    translate: (key) => typeof globalThis.$t === "function" ? globalThis.$t(key) : key,
  });

  mobileShortcutsController = createMobileShortcutsController({
    documentObject: document,
    windowObject: window,
    storage: window.localStorage,
    storageKey: `${storagePrefix}.touchShortcutFeedback`,
    mobileShortcuts,
    getShortcutRows: () => settings?.getMobileShortcutRows() || [[], []],
    getActiveSession: () => activeSession(),
    getCurrentTab: () => currentTab(),
    isDesktopShortcutBarLayout: () => isDesktopShortcutBarLayout(),
    terminalIME,
    sendInput: (session, data) => terminalInput?.sendOrQueue(session, data),
    resolveShortcutInputData: (shortcut, modifiers, session) => (
      resolveCodexShortcutInput(session, shortcut, modifiers) || resolveMobileShortcutInputData(shortcut, modifiers)
    ),
    normalizeShortcutText: (value) => normalizeMobileShortcutTextData(value),
    applyStickyModifierInput: (value, modifiers) => applyStickyModifierInput(value, modifiers),
    canApplyStickyModifierInput: (value) => canApplyStickyModifierInput(value),
    updateSelection: () => terminalSelection?.update(),
    createIcon: (name, className) => createSVGIcon(name, className),
    onAction: (action, session) => appCommands?.runAction(action, session),
    showToast: (message) => showToast(message),
    PointerEventCtor: globalThis.PointerEvent,
    HTMLElementCtor: globalThis.HTMLElement,
    performanceObject: globalThis.performance,
    touchMoveThresholdPx: touchShortcutMoveThresholdPx,
  });

  terminalOutput = createTerminalOutputController({
    onLiveOutput: (session, data) => desktopWorkspace?.markSessionOutput(session, data),
    observeWriteBatch: (session, data, options) => diagnostics.beginTerminalWriteComparison(session, data, options),
    observeReplayBytes: (session, data, options) => diagnostics.observeTerminalReplayBytes(session, data, options),
    isByteIOLogEnabled: () => diagnostics.isByteIOLogEnabled(),
    windowObject: window,
    workScheduler: terminalWorkScheduler,
    getPriority: (session) => session.tabId === getActiveTabId() ? 2 : 0,
    onProcessingError: (session, error) => terminalHealth.fail(session, error?.message || String(error)),
    getActiveName,
    isReplayCommitted: (session) => terminalReplay.isCommitted(session),
    getResizeTransition: (session) => terminalResize?.transitionState(session) || {},
    noteResizeOutput: (session) => terminalResize?.noteOutput(session),
    requestHistoryReplay: (session) => requestSessionHistoryReplay(session),
    finishHistoryReplayIfReady: (session) => {
      const result = terminalReplay.finishIfReady(session);
      terminalSessionExit?.settle(session);
      return result;
    },
    scheduleReplayPresentationCheckpoint: (session) => terminalReplay.schedulePresentationCheckpoint(session),
    beginPresentationHold: (session) => terminalPresentation.beginHold(session),
    isRenderAllowed: (session) => terminalPresentation.isRenderAllowed(session),
    advanceContentGeneration: (session) => terminalPresentation.advanceContentGeneration(session),
    deferHiddenRender: (session) => terminalPresentation.deferHiddenRender(session),
    cancelPendingRender: (term) => terminalPresentation.cancelPendingRender(term),
    schedulePresentationValidation: (session) => terminalPresentation.scheduleValidation(session),
    armReplayGeneratedSuppression: (session) => terminalInput?.armReplayGeneratedSuppression(session),
    resetHostViewport: (session, options) => terminalIME?.resetHostViewport(session, options),
    positionInput: (session) => terminalIME?.positionInput(session),
    recoverQueueTurnAck: (session) => terminalHealth.fail(session, "Terminal queue turn acknowledgement failed."),
    recordMetric: (name, value) => recordTerminalRuntimeMetric(name, value),
    recordMaxMetric: (name, value) => recordTerminalRuntimeMaxMetric(name, value),
    recordEvent: (session, event, details) => recordTerminalSessionEvent(session, event, details),
    measureTask: (name, task) => measurePerformanceTask(name, task),
    recordPerformanceTask: (name, duration) => recordPerformanceTask(name, duration),
    now: () => performanceTaskNow(),
    isDebugLogEnabled: () => isDebugLogEnabled(),
    appendDebugLog: (level, title, details, options) => appendDebugLog(level, title, details, options),
    appendStartupTrace: (title, details, options) => appendStartupTrace(title, details, options),
    onDiscard: (session) => terminalReplay.discardSession(session),
  });

  terminalSessionExit = createTerminalSessionExitController({
    isReplayCommitted: (session) => terminalReplay.isCommitted(session),
    hasQueuedOutput: (session) => terminalOutput.hasQueued(session),
    finishResize: (session) => terminalResize.finishExited(session),
    clearConnectionTimers: (session) => terminalSessionConnection.clearConnectionTimers(session),
    clearRetry: (session) => terminalTransportRuntime.clearUnifiedRetry(session, { resetAttempts: true }),
    discardInput: (session) => terminalInput.discardSession(session),
    stopHealth: (session) => terminalHealth.disposeSession(session),
    flushOutput: (session) => terminalOutput.flush(session),
    retireTransport: (session) => terminalTransportRuntime.finishExitedSession(session),
    showError: (session, message, readOutput) => terminalStartupError.showExited(session, message, readOutput),
    ensurePresentation: (session, options) => terminalPresentation.ensure(session, options),
    recordEvent: recordTerminalSessionEvent,
  });

  const sessionProtocolOptions = {
    supportsSnapshotCheckpoints: () => workspaceSupportsSnapshotCheckpoints,
    isByteIOLogEnabled: () => diagnostics.isByteIOLogEnabled(),
    documentObject: document,
    navigatorObject: navigator,
    WebSocketCtor: WebSocket,
    getActiveName,
    getActiveTabId,
    getCurrentTab: () => currentTab(),
    getTerminalTransportRuntime: () => terminalTransportRuntime,
    terminalSessionConnection,
    terminalUnifiedTransport,
    terminalReplay,
    terminalOutput,
    terminalPresentation,
    terminalResize,
    terminalInput,
    TerminalReplayController,
    terminalCheckpointCapabilitiesForTerminal,
    terminalAgentPrepareTimeoutMs,
    serverRevisionClientID: serverRevision.getClientID(),
    webSocketURL: (path) => terminalWebSocketURL(path, { windowObject: window }),
    terminalThemePayload,
    sendTerminalTheme,
    syncTerminalNetworkMonitorSockets,
    isCurrentInstanceSession,
    terminalLocationDescription,
    isRetryableTerminalTransportError,
    detachSessionSocket: (session, socket, options) => detachSessionSocket(session, socket, options),
    invalidateSessionStartupError,
    showSessionStartupError,
    handleProcessExit: (session, message) => terminalSessionExit.accept(session, message),
    resetTerminalForHistoryReplay,
    beginTerminalRenderSuppression,
    endTerminalRenderSuppression,
    sessionConnectingState,
    refreshWorkspaceWithRetry: (...args) => refreshWorkspaceWithRetry(...args),
    showToast,
    appendStartupTrace,
    appendDebugLog,
    appendDebugWarning,
    appendDebugError,
    isDebugLogEnabled,
    serverLogSinceUnixMS,
    recordTerminalSessionEvent,
  };
  terminalSessionProtocol = createTerminalSessionProtocolController(sessionProtocolOptions);

  terminalSurfaces = createTerminalSurfaceController({
    TerminalCtor: Terminal,
    RendererCtor: CanvasRenderer,
    windowObject: window,
    getActiveTabId,
    capturePreview: (session, options) => terminalOverview?.capturePreview(session, options),
    releaseHold: (session) => terminalPresentation.releaseHold(session),
    resetCursor: (session, options) => terminalRenderer.resetCursor(session, options),
    registerSessionCleanup: (session, cleanup) => terminalSessionController.addCleanup(session, cleanup),
  });
  const terminalSessionResources = createTerminalSessionResourceFactory({
    prepareSurface: (term) => terminalSurfaces.prepare(term),
    attachBackend: (term) => terminalBackend.attach(term),
    documentObject: document,
    TerminalCtor: Terminal,
    FitAddonCtor: FitAddon,
    getTerminalOptions: (initialTerminalOptions) => terminalOptions(initialTerminalOptions),
    getMobilePixelScroll: () => settings?.getMobilePixelScrollEnabled() !== false && isMobileLayout(),
  });

  workspaceLayoutView = createWorkspaceLayoutViewController({
    documentObject: document,
    windowObject: window,
    isApplyingWorkspaceState,
    setActivePane: (tab, paneId, options) => setActivePane(tab, paneId, options),
    resizeTab: (tab) => terminalResize?.resizeTab(tab),
    beginTabInteractiveResize: (tab, options) => terminalResize?.beginTabInteractiveResize(tab, options),
    updateTabInteractiveResize: (tab, options) => terminalResize?.updateTabInteractiveResize(tab, options),
    endTabInteractiveResize: (tab, options) => terminalResize?.endTabInteractiveResize(tab, options),
    postWorkspaceAction: (action, payload, options) => postWorkspaceAction(action, payload, options),
    showToast: (message) => showToast(message),
  });

  terminalSessionController = createTerminalSessionController({
    createResources: terminalSessionResources.create,
    lifecycleAdapters: {
      cancelFrameRelease: (session) => terminalPresentation.cancelFrameRelease(session),
      cancelScheduledResize: (session) => terminalResize?.cancelPane(session),
      clearCanvasPixels: (session) => terminalPresentation.clearCanvas(session),
      clearConnectionTimers: (session) => terminalSessionConnection.clearConnectionTimers(session),
      clearFullRenderValidation: (session) => terminalPresentation.clearValidation(session),
      clearInputFlushTimer: (session) => terminalInput?.clearInputFlushTimer(session),
      clearInputPumpTimer: (session) => terminalInput?.clearInputPumpTimer(session),
      clearPendingInputExpiry: (session) => terminalInput?.clearPendingInputExpiry(session),
      clearPresentationRetry: (session) => terminalPresentation.clearRetry(session),
      clearReconnectTimer: (session) => terminalSessionConnection.clearReconnectTimer(session),
      clearUnifiedRetry: (session, options) => terminalTransportRuntime?.clearUnifiedRetry(session, options),
      detachLogicalStream: (session, reason) => terminalTransportRuntime?.detachUnifiedSession(session, reason),
      disposeOutput: (session) => {
        terminalOutput?.disposeSession(session);
        terminalHealth.disposeSession(session);
        terminalWorkScheduler.cancelOwner(session);
      },
      releaseTerminalFrame: (session) => terminalPresentation.releaseHold(session),
      unregisterConnection: (session, reason) => terminalTransportRuntime?.unregisterSession(session, reason),
    },
    windowObject: window,
  });

  sessionRecovery = createTerminalSessionRecoveryController({
    getActiveName,
    clearOutputSettle: (session) => terminalResize?.clearOutputSettle(session),
    resetReplayController: (session) => session?.replayController?.reset(),
    setReplayAuthorization: (session, authorized) => terminalReplay?.setAuthorization(session, authorized),
    clearConnectionTimers: (session) => terminalSessionConnection?.clearConnectionTimers(session),
    beginRenderSuppression: (session, reason) => beginTerminalRenderSuppression(session, reason),
    endRenderSuppression: (session, options) => endTerminalRenderSuppression(session, options),
    recordSessionEvent: (session, event, details) => recordTerminalSessionEvent(session, event, details),
    discardOutput: (session) => terminalOutput?.discard(session),
    markPresentationSyncPending: (session) => terminalPresentation?.markSyncPending(session),
    retainLocalFrame: (session) => terminalPresentation?.retainLocalFrame(session),
    resetRuntimeState: (session) => resetTerminalRuntimeState(session),
    cancelPendingRender: (term) => terminalPresentation?.cancelPendingRender(term),
    clearSelection: (session, options) => terminalSelection?.clear(session, options),
    hasKnownSize: (session) => terminalTransportRuntime?.hasKnownSize(session) === true,
    resetHostViewport: (session, options) => terminalIME?.resetHostViewport(session, options),
    positionInput: (session) => terminalIME?.positionInput(session),
    recycleUnifiedSession: (session, reason, options) => terminalTransportRuntime?.recycleUnifiedSession(session, reason, options),
    closeSocketForReconnect: (session, socket, reason) => terminalSessionConnection?.closeSocketForReconnect(session, socket, reason),
    requestConnection: (session, options) => terminalTransportRuntime?.requestConnection(session, options),
    measureTask: (name, task) => measurePerformanceTask(name, task),
    appendDebugWarning: (...args) => appendDebugWarning(...args),
    describeSession: (session) => terminalLocationDescription(session),
  });

  workspaceTabLabels = createWorkspaceTabLabelController({
    documentObject: document,
    windowObject: window,
    tabsElement: tabsEl,
    getTabs: () => tabs,
    getActiveTabId,
    getRenameAnchor: (tab) => desktopWorkspace?.isActive()
      ? desktopWorkspace.getRenameAnchor(tab?.id) : null,
    isMobileLayout: () => isMobileLayout(),
    isApplyingWorkspaceState,
    closeContextMenu: () => closeContextMenu(),
    activateTab: (tabId, options) => setActiveTab(tabId, options),
    postWorkspaceAction: (action, payload, options) => postWorkspaceAction(action, payload, options),
    updateDocumentTitle: () => updateDocumentTitle(),
    scheduleOverviewRender: scheduleWorkspaceNavigationRender,
    showToast: (message) => showToast(message),
  });

  workspacePresentation = createWorkspacePresentationController({
    documentObject: document,
    mobileActiveTabTitle,
    emptyState,
    isApplyingWorkspaceState,
    mobileKeyboardFocusPrompt,
    getTabs: () => tabs,
    getActiveTabId,
    getCurrentTab: () => currentTab(),
    hasExternalNotifications: () => desktopWorkspace?.hasNotifications() === true,
    getMobileDoubleTapReminderEnabled: () => settings?.getMobileDoubleTapReminderEnabled() === true,
    requiresTouchKeyboardDoubleTap: () => requiresTouchKeyboardDoubleTap(),
    renderTabLabel: (tab) => renderTabLabel(tab),
  });

  terminalSessionInstallation = createTerminalSessionInstallationController({
    backend: terminalBackend,
    documentObject: document,
    sessionController: terminalSessionController,
    getActiveTheme: () => appearance.getActiveTheme(),
    getWorkspaceGeneration,
    isReplayCommitted: (session) => terminalReplay.isCommitted(session),
    appendStartupTrace: (title, details, options) => appendStartupTrace(title, details, options),
    clearUnifiedRetry: (session, options) => terminalTransportRuntime?.clearUnifiedRetry(session, options),
    presentation: terminalPresentation,
    output: terminalOutput,
    clearRuntimeBuffer: (session) => clearTerminalRuntimeBuffer(session),
    ime: terminalIME,
    renderer: terminalRenderer,
    surfaces: terminalSurfaces,
    selection: terminalSelection,
    tuiAdapterInstaller: terminalTUIAdapterInstaller,
    mouse: terminalMouse,
    clipboard: terminalClipboard,
    paste: appPaste,
    resize: terminalResize,
    input: terminalInput,
    interaction: terminalInteraction,
    links: terminalLinks,
    getTabById: (tabId) => tabs.get(tabId) || null,
    setActivePane: (tab, paneId, options) => setActivePane(tab, paneId, options),
    refreshTabAutoLabel: (tab) => refreshTabAutoLabel(tab),
    markSessionTitleNotification: (session) => markSessionTitleNotification(session),
    transportRuntime: terminalTransportRuntime,
  });
  const createPaneSession = (tab, instanceName, options) => (
    terminalSessionInstallation.createPaneSession(tab, instanceName, options)
  );

  workspaceTabView = createWorkspaceTabView({
    documentObject: document,
    windowObject: window,
    tabsElement: tabsEl,
    terminalArea,
    isRenaming: (tabId) => workspaceTabLabels?.isRenaming(tabId) === true,
    positionInlineRename: () => workspaceTabLabels?.positionInlineTabRenameInput(),
    closeTab: (tabId) => workspaceTabController?.closeTab(tabId),
    activateTab: (tabId, options) => setActiveTab(tabId, options),
    beginInlineRename: (tabId) => workspaceTabLabels?.beginInlineTabRename(tabId),
    bindContextMenu: (button, options) => terminalInteraction.bindTab(button, options),
    renderTabLabel: (tab) => renderTabLabel(tab),
  });
  workspaceTabController = createWorkspaceTabController({
    tabRegistry: workspaceTabRegistry,
    tabView: workspaceTabView,
    getActiveName,
    getActiveTabId,
    isApplyingWorkspaceState,
    runApplying: (task) => workspaceStateApply ? workspaceStateApply.runApplying(task) : task(),
    createPaneSession: (tab, instanceName, options) => createPaneSession(tab, instanceName, options),
    disposePaneSession: (pane, { preservePreview = false } = {}) => {
      if (preservePreview) terminalOverview?.releasePreview(pane);
      else terminalOverview?.deletePreview(pane);
      terminalSessionController.dispose(pane);
    },
    renderTabLayout: (tab) => workspaceLayoutView.renderTabLayout(tab),
    splitLayout: (layout, paneId, direction, nextPaneId) => workspaceLayout.splitLayout(layout, paneId, direction, nextPaneId),
    removePaneFromLayout: (layout, paneId) => workspaceLayout.removePaneFromLayout(layout, paneId),
    collectPaneIds: (layout) => workspaceLayout.collectPaneIds(layout),
    activateTab: (tabId, options) => setActiveTab(tabId, options),
    clearActiveTab: () => workspaceTabActivation?.clear(),
    cancelTabActivation: () => workspaceTabActivation?.clear(),
    getOrderedTabs: () => getOrderedTabs(),
    updateEmptyState: () => updateEmptyState(),
    scheduleOverviewRender: scheduleWorkspaceNavigationRender,
    syncConnectionDemands: (options) => terminalTransportRuntime?.syncConnectionDemands(options),
    cancelTabResize: (tab) => terminalResize.cancelTab(tab),
    handleTabRemoved: (tabId) => attachments.handleTabRemoved(tabId),
    isRenaming: (tabId) => workspaceTabLabels?.isRenaming(tabId) === true,
    cancelRename: () => workspaceTabLabels?.finishInlineTabRename({ commit: false }),
    refreshAndConfirmClose: (panes, message) => workspaceActivity.refreshAndConfirmClose(panes, message),
    targetPanesFromTab: (tab) => workspaceActivity.targetPanesFromTab(tab),
    postWorkspaceAction: (action, payload) => postWorkspaceAction(action, payload),
    refreshWorkspace,
    translate: (message) => globalThis.$t?.(message) || message,
    promptRename: (title, value) => promptDialog(desktopWorkspace?.isActive() ? "重命名会话" : title, value),
    commitTabRename: (tabId, label, options) => workspaceTabLabels?.commitTabRename(tabId, label, options),
    showToast: (message) => showToast(message),
    clearRecentTabs: () => workspaceTabNavigation.clear(),
  });
  const createTab = (options) => workspaceTabController.createTab(options);
  const recreateTabButton = (tab) => workspaceTabController.recreateTabButton(tab);
  const disposePane = (pane) => workspaceTabController.disposePane(pane);
  const splitPane = (tabId, paneId, direction) => workspaceTabController.splitPane(tabId, paneId, direction);
  const closePane = (tabId, paneId) => workspaceTabController.closePane(tabId, paneId);
  const closeTab = (tabId, options) => workspaceTabController.closeTab(tabId, options);
  const closeOtherTabs = (tabId) => workspaceTabController.closeOtherTabs(tabId);
  const renameTab = (tabId) => desktopWorkspace?.isActive()
    ? desktopWorkspace.beginRename(tabId) : workspaceTabController.renameTab(tabId);
  const movePaneToNewTab = (tabId, paneId) => workspaceTabController.movePaneToNewTab(tabId, paneId);
  const moveTab = (tabId, position) => workspaceTabController.moveTab(tabId, position);

  workspaceTabActivation = createWorkspaceTabActivationController({
    beforeActivate: (previous, next) => {
      if (previous !== next) terminalResize.cancelSelectionResize(previous);
      terminalSurfaces.beforeActivate(previous, next);
    },
    onActivated: (tab, previous) => terminalSurfaces.activate(tab, previous),
    onCleared: () => terminalSurfaces.clear(),
    finishLayoutInteraction: () => {
      workspaceLayoutView?.finishDrag();
      desktopWorkspace?.finishResize();
    },
    tabRegistry: workspaceTabRegistry,
    tabView: workspaceTabView,
    getInstanceGeneration: getActiveGeneration,
    isAppDisposed: () => disposed,
    isApplyingWorkspaceState,
    measureTask: (name, task) => measurePerformanceTask(name, task),
    presentationStateIsCurrent: (pane) => terminalPresentation.stateIsCurrent(pane),
    canBrowseLocally: (pane) => terminalPresentation.canBrowseLocally(pane),
    holdPresentationFrame: (pane) => terminalPresentation.holdFrame(pane),
    schedulePresentationFrameRelease: (pane) => terminalPresentation.scheduleFrameRelease(pane),
    beginPresentationHold: (pane, options) => terminalPresentation.beginHold(pane, options),
    setPresentationReady: (pane, ready) => terminalPresentation.setReady(pane, ready),
    resetMeasurementAttempts: (pane) => terminalTransportRuntime?.resetMeasurementAttempts(pane),
    resetSessionUserInput: (pane) => resetSessionUserInput(pane),
    clearTabNotification: (tab) => clearTabNotification(tab),
    rememberRecentTab: (tabId, previousTabId) => rememberRecentTab(tabId, previousTabId),
    setActivePane: (tab, paneId, options) => setActivePane(tab, paneId, options),
    rememberActiveTab: () => rememberActiveTab(),
    refreshUploadPanels: () => attachments.refreshUploadPanels(),
    scrollTabButtonIntoView: (button) => scrollTabButtonIntoView(button),
    scheduleOverviewRender: scheduleWorkspaceNavigationRender,
    scheduleVisibleTabResize: (tab, options) => terminalResize.scheduleVisibleTab(tab, options),
    syncConnectionDemands: (options) => terminalTransportRuntime?.syncConnectionDemands(options),
    persistActiveTab: persistActiveWorkspaceSelection,
    showToast: (message) => showToast(message),
  });
  const setActiveTab = (tabId, options) => {
    desktopWorkspace?.syncNotifications();
    return workspaceTabActivation.activate(tabId, options);
  };

  workspaceStateApply = createWorkspaceStateApplyController({
    getTabs: () => tabs,
    getActiveTabId,
    getActiveName,
    getActiveGeneration,
    isCurrentRequest: (name, generation) => isCurrentInstanceRequest(name, generation),
    ensureResponseSelector: (state, name) => ensureResponseSelector(state, name),
    responseSelector: (state) => responseSelector(state),
    showToast: (message) => showToast(message),
    readRestartTabForName: (name) => readRestartTabForName(name),
    clearRestartTabForReload: () => clearRestartTabForReload(),
    readRequestedTab: () => new URLSearchParams(window.location.search).get("tab") || "",
    // A top-level navigation opens a terminal. An Android WebShell can also
    // remount after a screen change while restoring an existing workspace.
    resizeOnInitialNavigation: !restoredWorkspace && !isEmbedMode && window === window.top
      && window.performance?.getEntriesByType?.("navigation")[0]?.type === "navigate",
    resizeOnMount: !isEmbedMode && isAndroidPlatform(navigator),
    setWorkspaceGenerationFromState: (state) => setWorkspaceGenerationFromState(state),
    closeTab: (tabId, options) => closeTab(tabId, options),
    createTab: (options) => createTab(options),
    recreateTabButton: (tab) => recreateTabButton(tab),
    createPaneSession: (tab, targetName, options) => createPaneSession(tab, targetName, options),
    disposePane: (pane) => disposePane(pane),
    updatePaneActivity: (paneState) => workspaceActivity.updatePaneActivity(paneState),
    renderTabLabel: (tab) => renderTabLabel(tab),
    renderTabLayout: (tab) => workspaceLayoutView.renderTabLayout(tab),
    clearTabButtons: () => workspaceTabView.clearTabButtons(),
    syncTabButtonOrder: (orderedTabs) => workspaceTabView.syncTabButtonOrder(orderedTabs),
    applyRecentTabIds: (ids, options) => applyRecentTabIds(ids, options),
    loadStoredRecentTabIds: (name) => loadStoredRecentTabIds(name),
    getRecentTabIds: () => workspaceTabNavigation.getRecentTabIds(),
    readLastActiveTab: (name) => workspacePersistence.readLastActiveTab(name),
    setActiveTab: (tabId, options) => setActiveTab(tabId, options),
    clearActiveTab: () => workspaceTabActivation.clear(),
    updateEmptyState: () => updateEmptyState(),
    scheduleOverviewRender: scheduleWorkspaceNavigationRender,
    resizeActiveTabForCurrentDevice: () => terminalResize.resizeActiveTabForCurrentDevice(),
    connectPendingSessionsForTab: (tab, options) => terminalTransportRuntime?.connectPendingSessionsForTab(tab, options),
    flushPendingMembershipRefresh: (reason) => terminalTransportRuntime?.flushPendingMembershipRefresh(reason),
    measureTask: (name, task) => measurePerformanceTask(name, task),
    lifecycleOptions: { windowObject: window },
  });

  workspaceTabReorder = createWorkspaceTabReorderController({
    documentObject: document,
    windowObject: window,
    tabsElement: tabsEl,
    getOrderedTabs: () => getOrderedTabs(),
    getTab: (tabId) => tabs.get(tabId) || null,
    activateTab: (tabId, options) => setActiveTab(tabId, options),
    isTouchReorderLayout: () => (
      isForcePCModeActive() || (isTouchShortcutLayout() && !isMobileLayout())
    ),
    onTouchReorderStart: () => mobileShortcutsController?.playIOSGestureFeedback(),
    isRenaming: (tabId) => workspaceTabLabels?.isRenaming(tabId) === true,
    postWorkspaceAction: (action, payload, options) => postWorkspaceAction(action, payload, options),
    refreshWorkspace: (options) => refreshWorkspace(options),
    showToast: (message) => showToast(message),
  });

  workspaceTargetController = createWorkspaceTargetController({
    initialName: initialActiveName,
    isDisposed: () => disposed,
    clearRefreshRetry: () => clearWorkspaceRefreshRetry(),
    hideStartupError: () => hideStartupErrorPanel(),
    invalidateWorkspaceGeneration: () => {
      activeWorkspaceGeneration = "";
      workspaceSupportsSnapshotCheckpoints = false;
      workspaceSupportsMovingPanes = false;
    },
    syncNetworkSockets: (options) => syncTerminalNetworkMonitorSockets(options),
    onTargetChange: ({ previousName, name }) => {
      workspacePresentation?.beginWorkspaceLoad();
      desktopWorkspace?.handleTargetChange(previousName);
      if (terminalUnifiedTransport?.getTargetName()
        && !terminalUnifiedTransport.matchesTarget(name)) {
        terminalUnifiedTransport.close("workspace_target_changed");
      }
      agentProtocolUpdate?.beginTarget(name);
      instances.handleActiveTargetChange();
      desktopWorkspace?.scheduleRender();
      serviceForwarding.handleTargetChange();
      attachments.handleTargetChange();
      preInput?.syncContext();
    },
    setOpeningResize: (generation, requested) => workspaceStateApply.setOpeningResize(generation, requested),
    resetWorkspace: () => workspaceTabController?.resetForInstance(),
    updateLocation: (name, options) => updateLocationName(name, options),
    refreshWorkspaceWithRetry: (options) => workspaceRefresh?.refreshWithRetry(options),
  });

  runtimeRecovery = createAppRuntimeRecoveryController({
    networkBanner,
    getTabs: () => tabs.values(),
    getCurrentTab: () => currentTab(),
    getActiveName,
    isOnline: () => navigator.onLine !== false,
    clearUnifiedRetry: (session) => terminalTransportRuntime?.clearUnifiedRetry(session),
    isReplayRetryPaused: (session) => terminalReplay?.isRetryPaused(session) === true,
    resumeReplayRetry: (session, reason) => terminalReplay?.resumeRetry(session, reason),
    checkSessionHealth: (session, options) => terminalSessionConnection?.checkHealth(session, options) === true,
    probeOpenSocket: (session, options) => terminalSessionConnection?.probeOpenSocket(session, options),
    setTransportOnline: (online) => terminalTransportRuntime?.setOnline(online),
    probeUnifiedTransport: (reason) => terminalUnifiedTransport?.probe(reason) === true,
    retryUnifiedTransport: (reason) => terminalUnifiedTransport?.retryUnavailable(reason) === true,
    waitForUnifiedClosures: () => terminalUnifiedTransport?.waitForClosures() || Promise.resolve(),
    clearExpectedCloseReason: () => terminalUnifiedTransport?.clearExpectedCloseReason(),
    refreshMembership: (options) => terminalTransportRuntime?.refreshMembership(options),
    syncConnectionDemands: (options) => terminalTransportRuntime?.syncConnectionDemands(options),
    closeUnifiedTransport: (reason) => terminalUnifiedTransport?.close(reason),
    rememberWorkspaceRestoreState: () => rememberWorkspaceRestoreState(),
    resumeDevices: () => devices.handleResume(),
    resizeActiveTabForCurrentDevice: (options) => terminalResize?.resizeActiveTabForCurrentDevice(options),
    resumeWorkspaceRetry: () => workspaceRefresh?.resumeRetry(),
    refreshWorkspaceActivity: (options) => workspaceActivity?.refreshActivity(options),
    updateSelection: () => terminalSelection?.update(),
    renderNetworkMonitor: () => renderTerminalNetworkMonitor(),
    showToast: (message) => showToast(message),
    appendDebugLog: (...args) => appendDebugLog(...args),
    recordRuntimeEvent: (event, details) => diagnostics.recordRuntimeEvent(event, details),
    recordMetric: (name, value) => recordTerminalRuntimeMetric(name, value),
    isRecoveryReady: () => {
      const tab = currentTab();
      const panes = Array.from(tab?.panes?.values?.() || []).filter((pane) => (
        !pane.closed && pane.name === getActiveName()
      ));
      return panes.length > 0 && panes.every((pane) => terminalPresentation?.isCurrent(pane) === true);
    },
    onResumeDeadline: () => {
      const tab = currentTab();
      for (const pane of tab?.panes?.values?.() || []) {
        if (pane.closed || pane.name !== getActiveName() || !pane.shellEl?.dataset) {
          continue;
        }
        if (pane.shellEl.dataset.connection !== "offline" && pane.shellEl.dataset.connection !== "network-error") {
          pane.shellEl.dataset.connection = "reconnecting";
        }
      }
    },
    resumeDeadlineMs: terminalResumeDeadlineMs,
    lifecycleOptions: {
      now: () => Date.now(),
      userRecoveryThrottleMs: terminalUserRecoveryThrottleMs,
    },
  });

  appearanceRuntime = createAppearanceRuntimeController({
    windowObject: window,
    getActiveTheme: () => appearance.getActiveTheme(),
    getTerminalTheme: () => appearance.getTerminalTheme(),
    getSessions: () => getAllSessions(),
    beginPresentationHold: (session) => terminalPresentation?.beginHold(session),
    isRenderAllowed: (session) => terminalPresentation?.isRenderAllowed(session) === true,
    installThemeMapper: (session) => terminalRenderer?.installThemeMapper(session),
    installCellSeam: (session) => terminalRenderer?.installCellSeam(session),
    refreshTerminalMetrics: (session) => refreshTerminalMetrics(session),
    resizeActiveTab: () => terminalResize?.resizeActiveTab(),
    scheduleOverviewRender: scheduleWorkspaceNavigationRender,
    sendTerminalTheme: (session) => sendTerminalTheme(session),
    syncCursorBlinkState: () => syncCursorBlinkState(),
    cursorBlinkHoldMs: terminalCursorBlinkHoldMs,
    isDisposed: () => disposed,
  });
  legacyStorageCleanup = createLegacyWebShellStorageCleanupController({
    windowObject: window,
    navigatorObject: navigator,
    cacheStorage: globalThis.caches,
    consoleObject: console,
  });
  appBootstrap = createAppBootstrapController({
    startControllers: [
      diagnostics,
      instances,
      appearance,
      devices,
      terminalLinks,
      terminalSelection,
      serviceForwarding,
      attachments,
      terminalClipboard,
      appPaste,
      appFileDrop,
      terminalInteraction,
      terminalSearch,
      terminalOverview,
      workspaceTabReorder,
      settings,
      desktopWorkspace,
      terminalViewport,
    ],
    ghosttyReady: ghosttyInitPromise,
    loadTheme: () => appearance.load(),
    loadSettings: () => settings.load({ deferFontLoad: true }),
    loadInstances: () => instances.load(),
    getActiveName,
    getActiveGeneration,
    isCurrentRequest: (name, generation) => isCurrentInstanceRequest(name, generation),
    prepareTransport: ({ instanceName, generation }) => (
      isCurrentInstanceRequest(instanceName, generation)
        ? terminalUnifiedTransport.prepare(instanceName)
        : null
    ),
    requestWorkspace: (context) => requestWorkspaceRefresh(context),
    refreshWorkspaceWithRetry: (options) => refreshWorkspaceWithRetry(options),
    scheduleWorkspaceRetry: (options) => scheduleWorkspaceRefreshRetry(options),
    applyWorkspace: (result, options) => applyWorkspaceRefresh(result, options),
    startWorkspaceActivity: () => workspaceActivity.startActivityRefresh(),
    refreshWorkspaceActivity: (options) => workspaceActivity.refreshActivity(options),
    getTabCount: () => tabs.size,
    markStartupMetric: (name) => markWebShellStartupMetric(name),
    appendStartupTrace: (...args) => appendStartupTrace(...args),
    showToast: (message) => showToast(message),
    appendDebugError: (...args) => appendDebugError(...args),
    showStartupErrorPanel: (message) => showStartupErrorPanel(message),
    clearActiveTarget: () => setActiveInstanceName(""),
    createErrorTab: (options) => createTab(options),
    getCurrentTab: () => currentTab(),
    writeErrorTerminal: (pane, message) => pane?.term?.write(message),
    isAppDisposed: () => disposed,
  });

  appCommands = createAppCommandController({
    getActiveName,
    getCurrentTab: () => currentTab(),
    postWorkspaceAction: (action, payload) => postWorkspaceAction(action, payload),
    closeTab: (tabId) => closeTab(tabId),
    renameTab: (tabId) => renameTab(tabId),
    swapRecentTabs: () => swapRecentTabs(),
    setActiveTabByOffset: (offset) => setActiveTabByOffset(offset),
    splitPane: (tabId, paneId, direction) => splitPane(tabId, paneId, direction),
    openOverview: () => terminalOverview?.open(),
    openSearch: () => terminalSearch?.open(),
    openAttachments: () => attachments.openDialog(),
    importAttachmentFromClipboard: () => attachments.importFromClipboard(),
    selectAttachmentFiles: () => attachments.selectFiles(),
    copySession: (session) => terminalClipboard?.copySession(session),
    pasteSession: (session) => terminalClipboard?.pasteSession(session),
    scrollSession: (session, delta) => session?.term?.scrollPages?.(delta),
    adjustTerminalFontSize: (delta) => settings?.adjustTerminalFontSize(delta),
    openMobileMenu: () => openMobileActionSheet(),
    showToast: (message) => showToast(message),
  });

  shortcutController = createAppShortcutController({
    documentObject: document,
    navigatorObject: navigator,
    getCurrentTab: () => currentTab(),
    getOrderedTabs: () => getOrderedTabs(),
    getActiveSession: () => activeSession(),
    setActiveTabByOffset: (offset) => setActiveTabByOffset(offset),
    setActiveTabByIndex: (index) => setActiveTabByIndex(index),
    createUserTab: () => createUserTab(),
    closeTab: (tabId) => closeTab(tabId),
    closeOtherTabs: (tabId) => closeOtherTabs(tabId),
    renameTab: (tabId) => renameTab(tabId),
    moveTab: (tabId, position) => moveTab(tabId, position),
    splitPane: (tabId, paneId, direction) => splitPane(tabId, paneId, direction),
    closePane: (tabId, paneId) => closePane(tabId, paneId),
    selectPaneInDirection: (direction) => workspaceLayout.selectPaneInDirection(direction),
    swapRecentTabs: () => swapRecentTabs(),
    movePaneInDirection: (tab, paneId, direction) => workspaceLayout.movePaneInDirection(tab, paneId, direction),
    movePaneToNewTab: (tabId, paneId) => movePaneToNewTab(tabId, paneId),
    choosePaneDestination: (tab, paneId) => terminalInteraction.openPaneDestinationMenu(tab, paneId),
    isTerminalMenuOpen: () => terminalInteraction.isAnyOpen(),
    isDialogOpen: () => dialogController?.isDialogOpen() || dialogController?.isMobileConfirmOpen(),
    resolveDesktopShortcutAction: (shortcut) => settings?.resolveDesktopShortcutAction(shortcut) || "",
    handleTerminalFontSizeShortcut: (event) => settings?.handleTerminalFontSizeShortcut(event) === true,
    isAppearancePickerOpen: () => appearance.isPickerOpen(),
    isSettingsOpen: () => settings?.isOpen() === true,
    isDevicesPanelOpen: () => devices.isPanelOpen(),
    isInstanceSwitcherOpen: () => instances.isSwitcherOpen(),
    isAttachmentsOpen: () => attachments.isAnyOpen(),
    isTerminalOverviewOpen: () => terminalOverview?.isOpen() === true,
    openTheme: () => settings?.openTheme(),
    openInstanceSwitcher: () => instances.openSwitcher(),
    copyTerminal: () => terminalClipboard?.copySession(),
    focusForNativePaste: () => terminalIME?.focusForNativePaste(),
    openSearch: () => terminalSearch?.open(),
    selectAllTerminal: () => terminalSelection?.selectAll(),
    importAttachmentFromClipboard: () => attachments.importFromClipboard(),
    selectAttachmentFiles: () => attachments.selectFiles(),
    pasteTerminal: () => terminalClipboard?.pasteSession(),
    isTerminalPasteRedirectTarget: (target) => attachments.isFileInputTarget(target),
    closeContextMenu: () => closeContextMenu(),
    showToast: (message) => showToast(message),
  });

  mobileShortcutsController?.render();
  preInput?.syncContext();
  customSelect.install();
  dialogController.install();
  appCommands.install({
    newTabButton,
    emptyStateAction,
    tabsElement: tabsEl,
  });

  const disposeRuntime = ({ keepUpdateUI = false } = {}) => {
    if (disposed) return;
    appLifecycle?.dispose();
    disposed = true;
    appBootstrap?.dispose();
    terminalScreenRefresh?.dispose();
    diagnostics.stopTerminalRenderCapture();
    terminalRenderProbe?.dispose();
    legacyStorageCleanup?.dispose();
    workspaceTargetController?.dispose();
    runtimeRecovery?.dispose();
    workspaceActivity?.dispose();
    workspaceTabLabels?.dispose();
    workspaceTabNavigation?.dispose();
    workspacePaneActivation?.dispose();
    workspaceTabActivation?.dispose();
    workspaceTabReorder?.dispose();
    workspaceTabController?.dispose();
    workspaceStateApply?.dispose();
    workspacePersistence.dispose();
    workspaceAPI?.dispose();
    terminalViewport?.dispose();
    terminalIME?.dispose();
    terminalKeyOverrides?.dispose();
    terminalInput?.dispose();
    terminalOutput?.dispose();
    terminalSessionInstallation?.dispose();
    terminalSessionController?.disposeAll(getAllSessions());
    terminalStartupError?.dispose();
    serverRevision?.dispose();
    if (!keepUpdateUI) agentProtocolUpdate?.dispose();
    terminalTransportRuntime?.dispose("page_disposed");
    terminalSessionConnection.dispose();
    terminalReplay.dispose();
    terminalResize?.dispose();
    terminalPresentation?.dispose();
    terminalRuntime?.dispose();
    terminalUnifiedTransport.dispose("page_disposed");
    instances.dispose();
    appearance.dispose();
    appearanceRuntime?.dispose();
    workspaceRefresh.dispose();
    if (!keepUpdateUI) diagnostics.dispose();
    serviceForwarding.dispose();
    appPaste?.dispose();
    appFileDrop?.dispose();
    attachments.dispose();
    terminalLinks?.dispose();
    terminalMouse?.dispose();
    terminalPolicy?.dispose();
    terminalMetrics?.dispose();
    terminalTheme?.dispose();
    terminalSurfaces?.dispose();
    terminalRenderer?.dispose();
    terminalSelection?.dispose();
    terminalClipboard?.dispose();
    terminalInteraction?.dispose();
    terminalSearch?.dispose();
    desktopWorkspace?.dispose();
    terminalOverview?.dispose();
    devices.dispose();
    settings?.dispose();
    appCommands?.dispose();
    shortcutController?.dispose();
    preInput?.dispose();
    mobileShortcutsController?.dispose();
    customSelect?.dispose();
    layoutController?.dispose();
    dialogController?.dispose();
    if (!keepUpdateUI) feedback?.dispose();
    sessionRecovery?.dispose();
    terminalHealth.dispose();
    terminalWorkScheduler.dispose();
    terminalBackend.dispose();
  };

  appLifecycle = createAppLifecycle({
    windowObject: window,
    documentObject: document,
    visualViewport: window.visualViewport,
    fonts: document.fonts,
    heartbeatIntervalMs: 5 * 1000,
    handlers: {
      onStart: () => layoutController?.start(),
      onRecoverUserGesture: recoverVisibleSessionsFromUserGesture,
      onPointerDown: (event) => {
        const target = event.target;
        const terminalPointer = target instanceof Element && Boolean(target.closest(".terminal-host"));
        if (
          !terminalPointer
          && (typeof PointerEvent === "undefined" || !(event instanceof PointerEvent) || !event.pointerType || event.pointerType === "mouse")
        ) {
          terminalResize.reassertSize(activeSession());
        }
      },
      onModalKeydown: (event) => {
        if (devices.handleEscape(event)) {
          return;
        }
        if (serviceForwarding.handleEscape(event)) {
          return;
        }
        if (attachments.handleEscape(event)) {
          return;
        }
        dialogController.handleEscape(event);
      },
      onGlobalKeydown: (event) => {
        recoverVisibleSessionsFromUserGesture();
        if (event.key === "Escape") {
          closeMobileCloseConfirm(false);
          attachments.closeAll({ focus: false });
          appearance.closePicker();
          settings?.close();
          devices.closePanel();
          terminalOverview?.close();
        }
        shortcutController?.handleKeydown(event);
      },
      onResize: () => {
        layoutController?.scheduleResponsiveLayout();
        syncCustomSelectPosition();
        if (!isMobileLayout()) {
          closeMobileCloseConfirm(false);
          terminalResize?.scheduleTabLiveGeometry(currentTab());
        }
        appearance.handleResize();
        updateMobileActiveTabTitle();
        terminalSelection?.update();
        settings?.handleHostLayoutChange();
        devices.handleResize();
      },
      onVisualViewportChange: syncCustomSelectPosition,
      onFontsReady: () => {
        for (const pane of getAllSessions()) {
          refreshTerminalMetrics(pane);
        }
      },
      onOnline: () => runtimeRecovery?.handleOnline(),
      onOffline: () => runtimeRecovery?.handleOffline(),
      onVisibilityChange: () => {
        if (!document.hidden) layoutController?.syncResponsiveLayout();
        runtimeRecovery?.handleVisibilityChange({ hidden: document.hidden });
      },
      onFocus: () => runtimeRecovery?.handleFocus(),
      onPageShow: () => {
        layoutController?.syncResponsiveLayout();
        runtimeRecovery?.handlePageShow();
      },
      onPageHide: () => {
        rememberWorkspaceRestoreState();
        settings?.flushPending();
        terminalOverview?.captureAllPreviews(getAllSessions(), { immediate: true });
        devices.handlePageHide();
      },
      onBeforeUnload: (event) => {
        rememberWorkspaceRestoreState();
        settings?.flushPending();
        if (!suppressBeforeUnloadOnce && workspaceActivity.hasCachedBusyPane()) {
          event.preventDefault();
          event.returnValue = "";
          return "";
        }
        disposeRuntime();
      },
      onHeartbeat: () => {
        terminalHealth.check(getAllSessions());
        rememberWorkspaceRestoreState();
      },
    },
  });
  appLifecycle.start();

  legacyStorageCleanup.cleanup();
  retireClientTerminalHistory(window);


  serverRevision.scheduleInitialCheck();

  appBootstrap.start().catch((error) => appBootstrap.handleFailure(error));
  })();
}

// Compatibility alias for callers that used the former app root name.
export const startWebShellApp = startGlobalRuntime;

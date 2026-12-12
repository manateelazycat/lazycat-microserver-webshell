import { installFullscreenTuiContextMenuAdapter } from "../common/index.js";
import { isCodexTerminalIdentity } from "./theme_adapter.js";

export const isCodexFullscreenContextMenuCandidate = (
  session,
  { mouseTracking = false, button = -1, contextMenuSuppressed = false } = {},
) => (
  isCodexTerminalIdentity(session) && mouseTracking === true
  && Number(button) === 2
  && contextMenuSuppressed !== true
);

export const installCodexFullscreenContextMenuAdapter = (options = {}) => (
  installFullscreenTuiContextMenuAdapter(options)
);

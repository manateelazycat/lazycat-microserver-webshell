import { installFullscreenTuiContextMenuAdapter } from "../common/index.js";
import { isClaudeTerminalIdentity } from "./identity.js";

export const isClaudeFullscreenContextMenuCandidate = (
  session,
  {
    mouseTracking = false,
    button = -1,
    contextMenuSuppressed = false,
  } = {},
) => (
  isClaudeTerminalIdentity(session) && mouseTracking === true
  && Number(button) === 2
  && contextMenuSuppressed !== true
);

export const installClaudeFullscreenContextMenuAdapter = (options = {}) => (
  installFullscreenTuiContextMenuAdapter(options)
);

import { installFullscreenTuiContextMenuAdapter } from "../common/index.js";
import { isGrokTerminalIdentity } from "./identity.js";

export const isGrokFullscreenContextMenuCandidate = (
  session,
  {
    mouseTracking = false,
    button = -1,
    contextMenuSuppressed = false,
  } = {},
) => (
  isGrokTerminalIdentity(session) && mouseTracking === true
  && Number(button) === 2
  && contextMenuSuppressed !== true
);

export const installGrokFullscreenContextMenuAdapter = (options = {}) => (
  installFullscreenTuiContextMenuAdapter(options)
);

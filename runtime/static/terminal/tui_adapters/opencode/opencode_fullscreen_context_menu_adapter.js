import { installFullscreenTuiContextMenuAdapter } from "../common/index.js";
import { isOpencodeTerminalIdentity } from "./identity.js";

export const isOpencodeFullscreenContextMenuCandidate = (
  session,
  { mouseTracking = false, button = -1, contextMenuSuppressed = false } = {},
) => (
  isOpencodeTerminalIdentity(session) && mouseTracking === true
  && Number(button) === 2
  && contextMenuSuppressed !== true
);

export const installOpencodeFullscreenContextMenuAdapter = (options = {}) => (
  installFullscreenTuiContextMenuAdapter(options)
);

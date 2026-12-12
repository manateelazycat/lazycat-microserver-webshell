import { installFullscreenTuiDesktopSelectionAdapter } from "../common/index.js";
import { isOpencodeTerminalIdentity } from "./identity.js";

export const isOpencodeFullscreenDesktopSelectionCandidate = (
  session,
  { mouseTracking = false, button = -1, touchSelectionLayout = false } = {},
) => (
  isOpencodeTerminalIdentity(session) && mouseTracking === true
  && Number(button) === 0
  && touchSelectionLayout !== true
);

export const installOpencodeFullscreenDesktopSelectionAdapter = (options = {}) => (
  installFullscreenTuiDesktopSelectionAdapter(options)
);

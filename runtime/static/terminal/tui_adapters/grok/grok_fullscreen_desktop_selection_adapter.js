import { installFullscreenTuiDesktopSelectionAdapter } from "../common/index.js";
import { isGrokTerminalIdentity } from "./identity.js";

export const isGrokFullscreenDesktopSelectionCandidate = (
  session,
  {
    mouseTracking = false,
    button = -1,
    touchSelectionLayout = false,
    applicationModifier = false,
  } = {},
) => (
  isGrokTerminalIdentity(session) && mouseTracking === true
  && Number(button) === 0
  && touchSelectionLayout !== true
  && applicationModifier !== true
);

export const installGrokFullscreenDesktopSelectionAdapter = (options = {}) => (
  installFullscreenTuiDesktopSelectionAdapter(options)
);

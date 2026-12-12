import { installFullscreenTuiDesktopSelectionAdapter } from "../common/index.js";
import { isCodexTerminalIdentity } from "./theme_adapter.js";

export const isCodexFullscreenDesktopSelectionCandidate = (
  session,
  {
    mouseTracking = false,
    button = -1,
    touchSelectionLayout = false,
  } = {},
) => (
  isCodexTerminalIdentity(session) && mouseTracking === true
  && Number(button) === 0
  && touchSelectionLayout !== true
);

export const installCodexFullscreenDesktopSelectionAdapter = (options = {}) => (
  installFullscreenTuiDesktopSelectionAdapter(options)
);

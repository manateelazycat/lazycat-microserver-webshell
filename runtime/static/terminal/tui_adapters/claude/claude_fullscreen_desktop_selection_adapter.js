import { installFullscreenTuiDesktopSelectionAdapter } from "../common/index.js";
import { isClaudeTerminalIdentity } from "./identity.js";

export const isClaudeFullscreenDesktopSelectionCandidate = (
  session,
  {
    mouseTracking = false,
    button = -1,
    touchSelectionLayout = false,
    applicationModifier = false,
  } = {},
) => (
  isClaudeTerminalIdentity(session) && mouseTracking === true
  && Number(button) === 0
  && touchSelectionLayout !== true
  && applicationModifier !== true
);

export const installClaudeFullscreenDesktopSelectionAdapter = (options = {}) => (
  installFullscreenTuiDesktopSelectionAdapter(options)
);

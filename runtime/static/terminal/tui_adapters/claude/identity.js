const stripCommandTokenQuotes = (value) => {
  const token = String(value || "").trim();
  if (token.length < 2) {
    return token;
  }
  const quote = token[0];
  return (quote === "\"" || quote === "'") && token[token.length - 1] === quote
    ? token.slice(1, -1)
    : token;
};

const commandLineTokens = (value) => (
  String(value || "").match(/(?:[^\s"']+|"[^"]*"|'[^']*')+/g) || []
).map(stripCommandTokenQuotes);

const executableName = (value) => {
  const normalized = stripCommandTokenQuotes(value).replace(/\\/g, "/");
  return normalized.slice(normalized.lastIndexOf("/") + 1);
};

const claudeExecutablePattern = /^claude(?:-\d+(?:\.\d+){1,3})?$/i;

const isOfficialClaudeEntrypoint = (value) => {
  const normalized = stripCommandTokenQuotes(value).replace(/\\/g, "/");
  return (
    claudeExecutablePattern.test(executableName(normalized))
    || /(?:^|\/)@anthropic-ai\/claude-code(?:\/|$)/i.test(normalized)
    || /(?:^|\/)\.local\/share\/claude\/versions\/\d+(?:\.\d+){1,3}$/i.test(normalized)
  );
};

export const isClaudeTerminalIdentity = (session) => {
  if (claudeExecutablePattern.test(executableName(session?.command))) {
    return true;
  }
  const tokens = commandLineTokens(session?.processCommandLine);
  if (isOfficialClaudeEntrypoint(tokens[0])) {
    return true;
  }
  const launcher = executableName(tokens[0]).toLowerCase();
  if (["node", "nodejs", "bun", "deno"].includes(launcher) && isOfficialClaudeEntrypoint(tokens[1])) {
    return true;
  }
  const title = String(session?.title || "").trim().toLowerCase();
  return title === "claude" || title === "claude code";
};

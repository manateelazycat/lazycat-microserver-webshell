// Keep form values on the select so existing settings handlers and form reads
// continue to use the same controls. Only the trigger and list are drawn here.
const syncEvent = "custom-select-sync";

export function setSelectValue(select, value, fallback) {
  if (!select) return;
  const previous = select.selectedIndex;
  select.value = value;
  if (select.selectedIndex < 0 && fallback !== undefined) select.value = fallback;
  if (select.selectedIndex !== previous) {
    select.dispatchEvent(new (select.ownerDocument.defaultView.Event)(syncEvent));
  }
}

export function createSelectController({
  documentObject = globalThis.document,
  windowObject = globalThis.window,
} = {}) {
  const entries = new Map();
  let popover;
  let panel;
  let current;
  let disposed = false;
  let installed = false;
  let typeahead = "";
  let lastTypeahead = 0;

  const close = ({ focus = false } = {}) => {
    if (!current) return false;
    const { trigger } = current;
    current = null;
    typeahead = "";
    trigger.setAttribute("aria-expanded", "false");
    popover.hidden = true;
    panel.replaceChildren();
    if (focus && trigger.isConnected && !trigger.disabled) trigger.focus({ preventScroll: true });
    return true;
  };

  const syncPosition = () => {
    if (!current) return;
    const rect = current.trigger.getBoundingClientRect();
    if (current.trigger.disabled || !current.trigger.getClientRects().length) {
      close();
      return;
    }
    const viewport = windowObject.visualViewport;
    const leftEdge = viewport?.offsetLeft ?? 0;
    const topEdge = viewport?.offsetTop ?? 0;
    const width = viewport?.width ?? windowObject.innerWidth;
    const height = viewport?.height ?? windowObject.innerHeight;
    const margin = 8;
    const gap = 6;
    const panelWidth = Math.max(1, Math.min(Math.max(180, rect.width), width - margin * 2));
    const x = Math.max(leftEdge + margin, Math.min(rect.left, leftEdge + width - panelWidth - margin));
    const below = topEdge + height - rect.bottom - margin - gap;
    const above = rect.top - topEdge - margin - gap;
    panel.style.width = `${panelWidth}px`;
    const fitsBelow = below >= Math.min(panel.scrollHeight, 360) || below >= above;
    panel.style.maxHeight = `${Math.max(1, Math.min(360, fitsBelow ? below : above))}px`;
    const y = fitsBelow ? rect.bottom + gap : rect.top - panel.offsetHeight - gap;
    panel.style.left = `${Math.round(x)}px`;
    panel.style.top = `${Math.round(Math.max(topEdge + margin, y))}px`;
  };

  const enabledItems = () => Array.from(panel.querySelectorAll("button:enabled"));
  const focusItem = (item) => {
    if (!item) return;
    item.focus({ preventScroll: true });
    item.scrollIntoView({ block: "nearest" });
  };

  const onListKeydown = (event) => {
    if (!current) return;
    const items = enabledItems();
    const index = items.indexOf(documentObject.activeElement);
    let next;
    switch (event.key) {
      case "Tab":
        close({ focus: true });
        return;
      case "ArrowDown":
        next = items[(index + 1) % items.length];
        break;
      case "ArrowUp":
        next = items[index <= 0 ? items.length - 1 : index - 1];
        break;
      case "Home":
        next = items[0];
        break;
      case "End":
        next = items.at(-1);
        break;
      default: {
        if (event.key.length !== 1 || event.key === " " || event.altKey || event.ctrlKey || event.metaKey) return;
        const stamp = Date.now();
        const letter = event.key.toLocaleLowerCase();
        typeahead = stamp - lastTypeahead < 550 && typeahead !== letter ? typeahead + letter : letter;
        lastTypeahead = stamp;
        const start = typeahead.length === 1 ? index + 1 : Math.max(0, index);
        next = [...items.slice(start), ...items.slice(0, start)]
          .find((item) => item.textContent.trim().toLocaleLowerCase().startsWith(typeahead));
      }
    }
    event.preventDefault();
    focusItem(next);
  };

  const onEscape = (event) => {
    if (event.key !== "Escape" || !current) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    close({ focus: true });
  };

  const ensurePopover = () => {
    if (popover) return;
    popover = documentObject.createElement("div");
    popover.className = "custom-select-popover";
    const scrim = documentObject.createElement("div");
    scrim.className = "custom-select-scrim";
    scrim.setAttribute("aria-hidden", "true");
    scrim.addEventListener("click", () => close({ focus: true }));
    panel = documentObject.createElement("div");
    panel.id = "customSelectListbox";
    panel.className = "custom-select-panel";
    panel.setAttribute("role", "listbox");
    panel.addEventListener("keydown", onListKeydown);
    popover.append(scrim, panel);
    documentObject.body.append(popover);
  };

  const renderOptions = (entry) => {
    const { select, trigger } = entry;
    const previousFocus = panel.contains(documentObject.activeElement) ? documentObject.activeElement.dataset.value : null;
    panel.setAttribute("aria-label", entry.label());
    panel.replaceChildren(...Array.from(select.options, (option) => {
      const item = documentObject.createElement("button");
      item.type = "button";
      item.tabIndex = -1;
      item.className = "custom-select-option";
      item.setAttribute("role", "option");
      item.setAttribute("aria-selected", String(option.selected));
      item.dataset.value = option.value;
      item.disabled = option.disabled || option.closest("optgroup")?.disabled === true;
      item.textContent = option.label;
      item.addEventListener("click", () => {
        if (item.disabled || select.disabled || option.index < 0 || !select.contains(option)) return;
        const previous = select.selectedIndex;
        select.selectedIndex = option.index;
        close({ focus: true });
        entry.sync();
        if (select.selectedIndex !== previous) {
          select.dispatchEvent(new windowObject.Event("input", { bubbles: true }));
          select.dispatchEvent(new windowObject.Event("change", { bubbles: true }));
        }
      });
      return item;
    }));
    popover.hidden = false;
    trigger.setAttribute("aria-expanded", "true");
    syncPosition();
    if (!current) return;
    const items = enabledItems();
    focusItem(items.find((item) => item.dataset.value === previousFocus)
      || items.find((item) => item.getAttribute("aria-selected") === "true")
      || items[0]);
  };

  const open = (entry) => {
    if (disposed || entry.trigger.disabled) return;
    if (current === entry) {
      close({ focus: true });
      return;
    }
    close();
    ensurePopover();
    current = entry;
    renderOptions(entry);
  };

  const install = () => {
    if (installed || disposed) return;
    installed = true;
    documentObject.addEventListener("keydown", onEscape, true);
    for (const select of documentObject.querySelectorAll("select:not([multiple])")) {
      const trigger = documentObject.createElement("button");
      trigger.type = "button";
      trigger.id = `${select.id}Trigger`;
      trigger.className = `${select.className} custom-select-trigger`;
      trigger.setAttribute("aria-haspopup", "listbox");
      trigger.setAttribute("aria-controls", "customSelectListbox");
      trigger.setAttribute("aria-expanded", "false");
      const text = documentObject.createElement("span");
      trigger.append(text);
      const labels = Array.from(select.labels || []);
      const label = () => String(select.getAttribute("aria-label")
        || labels[0]?.querySelector("span")?.textContent || labels[0]?.textContent || "").trim();
      const originalHidden = select.hidden;
      const explicitLabels = labels.filter((item) => item.htmlFor === select.id);
      for (const explicit of explicitLabels) explicit.htmlFor = trigger.id;
      select.before(trigger);
      select.hidden = true;
      const entry = { select, trigger, label };
      entry.sync = () => {
        const value = select.selectedOptions[0]?.label || "";
        trigger.disabled = select.disabled || !Array.from(select.options).some(
          (option) => !option.disabled && option.closest("optgroup")?.disabled !== true,
        );
        text.textContent = value;
        trigger.setAttribute("aria-label", [label(), value].filter(Boolean).join("，"));
        if (current === entry) {
          if (trigger.disabled) close();
          else renderOptions(entry);
        }
      };
      const observer = new windowObject.MutationObserver(entry.sync);
      observer.observe(select, { attributes: true, childList: true, characterData: true, subtree: true });
      select.addEventListener(syncEvent, entry.sync);
      select.addEventListener("change", entry.sync);
      trigger.addEventListener("click", () => open(entry));
      trigger.addEventListener("keydown", (event) => {
        if (!["ArrowDown", "ArrowUp", "F4"].includes(event.key)) return;
        event.preventDefault();
        open(entry);
      });
      entry.dispose = () => {
        observer.disconnect();
        select.removeEventListener(syncEvent, entry.sync);
        select.removeEventListener("change", entry.sync);
        for (const explicit of explicitLabels) explicit.htmlFor = select.id;
        select.hidden = originalHidden;
        trigger.remove();
      };
      entries.set(select, entry);
      entry.sync();
    }
  };

  return Object.freeze({
    install,
    close,
    syncPosition,
    dispose() {
      if (disposed) return;
      close();
      disposed = true;
      documentObject.removeEventListener("keydown", onEscape, true);
      for (const entry of entries.values()) entry.dispose();
      entries.clear();
      popover?.remove();
    },
  });
}

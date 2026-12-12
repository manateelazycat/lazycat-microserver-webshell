const mobileActionIconNames = Object.freeze({
  "capture-long-screenshot": "screenshot",
  copy: "copy",
  paste: "paste",
  "select-all": "select-all",
  search: "search",
  "open-link": "open-link",
  "copy-link": "copy-link",
  "rename-tab": "rename",
  "move-tab-first": "move-first",
  "move-tab-left": "move-left",
  "move-tab-right": "move-right",
  "move-tab-last": "move-last",
  "close-other-tabs": "close-others",
  "split-vertical": "split-vertical",
  "split-horizontal": "split-horizontal",
  "move-pane-new-tab": "pane-new-tab",
  "move-pane-target": "pane-new-tab",
  theme: "theme",
  "close-pane": "close-pane",
  "close-tab": "close-tab",
});

export function createTerminalContextMenuView({
  documentObject = globalThis.document,
  windowObject = globalThis.window,
} = {}) {
  const desktopMenu = documentObject?.getElementById?.("contextMenu") || null;
  const flyout = documentObject?.getElementById?.("contextMenuFlyout") || null;
  let flyoutTrigger = null;
  const mobileSheet = documentObject?.getElementById?.("mobileActionSheet") || null;
  const mobileScrim = documentObject?.getElementById?.("mobileActionSheetScrim") || null;
  const mobileHandle = documentObject?.getElementById?.("mobileActionSheetHandle") || null;
  const mobileGrid = documentObject?.getElementById?.("mobileActionGrid") || null;
  const mobileShortcuts = documentObject?.getElementById?.("mobileShortcuts") || null;

  const actionDefinitions = () => Array.from(desktopMenu?.querySelectorAll?.(".context-menu-btn") || [])
    .map((button) => ({
      action: String(button.dataset?.action || "").trim(),
      label: String(button.textContent || "").trim(),
      danger: button.classList?.contains?.("danger") === true,
    }))
    .filter((item) => item.action && item.label && item.action !== "move-pane-direction");

  const updateDesktopGroups = () => {
    let hasVisibleGroup = false;
    for (const group of desktopMenu?.querySelectorAll?.(".context-menu-group") || []) {
      const hasVisibleItem = Array.from(group.querySelectorAll?.(".context-menu-btn") || [])
        .some((item) => !item.hidden);
      group.hidden = !hasVisibleItem;
      group.classList?.toggle?.("with-divider", hasVisibleGroup && hasVisibleItem);
      hasVisibleGroup = hasVisibleGroup || hasVisibleItem;
    }
  };

  const closeFlyout = ({ focusParent = false } = {}) => {
    if (flyout) {
      flyout.hidden = true;
      flyout.replaceChildren();
    }
    flyoutTrigger?.setAttribute("aria-expanded", "false");
    if (focusParent) flyoutTrigger?.focus({ preventScroll: true });
    flyoutTrigger = null;
  };

  const closeDesktop = () => {
    closeFlyout();
    if (desktopMenu) desktopMenu.hidden = true;
  };

  const positionMenu = (menu, x, y) => {
    const rect = menu.getBoundingClientRect();
    menu.style.left = `${Math.max(8, Math.min(x || 0, windowObject.innerWidth - rect.width - 8))}px`;
    menu.style.top = `${Math.max(8, Math.min(y || 0, windowObject.innerHeight - rect.height - 8))}px`;
  };

  const itemsIn = (menu) => Array.from(menu?.querySelectorAll(".context-menu-btn:not([hidden]):not(:disabled)") || []);
  const focusItem = (item) => item?.focus();
  const moveFocus = (menu, key) => {
    const items = itemsIn(menu);
    if (!items.length) return false;
    const focused = items.indexOf(documentObject.activeElement);
    const last = items.length - 1;
    const index = key === "Home" ? 0 : key === "End" ? last
      : key === "ArrowDown" ? (focused + 1) % items.length
      : focused <= 0 ? last : focused - 1;
    focusItem(items[index]);
    return true;
  };

  const closeMobile = () => {
    if (mobileSheet) {
      mobileSheet.hidden = true;
    }
    documentObject?.body?.classList?.remove?.("mobile-action-sheet-open");
    mobileShortcuts?.removeAttribute?.("aria-hidden");
    for (const button of mobileShortcuts?.querySelectorAll?.('[data-mobile-action="open_mobile_menu"]') || []) {
      button.setAttribute?.("aria-expanded", "false");
    }
  };

  return Object.freeze({
    actionDefinitions,
    canOpenMobile() {
      return Boolean(mobileSheet && mobileGrid);
    },
    closeDesktop,
    closeFlyout,
    closeMobile,
    containsDesktopTarget(target) {
      return Boolean(desktopMenu?.contains(target) || flyout?.contains(target));
    },
    desktopButtonFromTarget(target) {
      const item = target?.closest?.(".context-menu-btn") || null;
      return item && !item.disabled && (desktopMenu?.contains(item) || flyout?.contains(item)) ? item : null;
    },
    dispose() {
      closeDesktop();
      closeMobile();
      if (mobileGrid) {
        mobileGrid.textContent = "";
      }
    },
    elements: Object.freeze({
      desktopMenu,
      flyout,
      mobileGrid,
      mobileHandle,
      mobileScrim,
    }),
    isDesktopOpen() {
      return Boolean((desktopMenu && !desktopMenu.hidden) || (flyout && !flyout.hidden));
    },
    isFlyoutOpen: () => Boolean(flyout && !flyout.hidden),
    focusFlyout: () => focusItem(itemsIn(flyout)[0]),
    moveDesktopFocus(key) {
      const element = documentObject.activeElement;
      const inFlyout = flyout && !flyout.hidden && (flyout.contains(element) || desktopMenu?.hidden);
      return moveFocus(inFlyout ? flyout : desktopMenu, key);
    },
    isMobileOpen() {
      return Boolean(mobileSheet && !mobileSheet.hidden);
    },
    mobileActionFromTarget(target) {
      const item = target?.closest?.(".mobile-action-item") || null;
      if (!item || !mobileGrid?.contains?.(item) || item.disabled) {
        return "";
      }
      return String(item.dataset?.action || "");
    },
    openMobile() {
      if (!mobileSheet) {
        return;
      }
      mobileSheet.hidden = false;
      documentObject?.body?.classList?.add?.("mobile-action-sheet-open");
      mobileShortcuts?.setAttribute?.("aria-hidden", "true");
      for (const button of mobileShortcuts?.querySelectorAll?.('[data-mobile-action="open_mobile_menu"]') || []) {
        button.setAttribute?.("aria-expanded", "true");
      }
    },
    renderDesktop({ x, y, target, focus = false, isActionVisible, isActionEnabled = () => true, shortcutForAction = () => "" }) {
      if (!desktopMenu) return false;
      const wasOpen = !desktopMenu.hidden;
      closeFlyout();
      desktopMenu.hidden = false;
      desktopMenu.dataset.type = String(target?.type || "");
      for (const item of desktopMenu.querySelectorAll(".context-menu-btn")) {
        const action = item.dataset.action;
        item.hidden = !isActionVisible(action);
        item.disabled = !isActionEnabled(action);
        item.dataset.shortcutHint = shortcutForAction(action);
        item.setAttribute("role", "menuitem");
        item.tabIndex = -1;
      }
      updateDesktopGroups();
      positionMenu(desktopMenu, x, y);
      if (focus && !wasOpen) focusItem(itemsIn(desktopMenu)[0]);
      return true;
    },
    renderFlyout({ x, y, label, choices, trigger, focus = false }) {
      if (!flyout) return false;
      closeFlyout();
      flyoutTrigger = trigger;
      trigger?.setAttribute("aria-expanded", "true");
      flyout.setAttribute("aria-label", trigger?.textContent?.trim() || label);
      for (const choice of choices) {
        const button = documentObject.createElement("button");
        button.type = "button";
        button.className = "context-menu-btn";
        button.dataset.action = `pane-choice:${choice.id}`;
        button.dataset.shortcutHint = choice.hint || "";
        button.disabled = choice.disabled === true;
        button.setAttribute("role", "menuitem");
        if (choice.current) button.setAttribute("aria-current", "true");
        button.tabIndex = -1;
        const name = documentObject.createElement("span");
        name.textContent = choice.label || flyout.dataset[choice.id];
        button.append(name);
        flyout.append(button);
      }
      flyout.hidden = false;
      flyout.style.removeProperty("--flyout-width");
      if (trigger) {
        const parent = desktopMenu.getBoundingClientRect();
        const row = trigger.getBoundingClientRect();
        const leftSpace = parent.left - 8;
        const rightSpace = windowObject.innerWidth - parent.right - 8;
        const room = Math.max(leftSpace, rightSpace);
        const fitsRight = rightSpace >= flyout.offsetWidth - 2 || rightSpace >= leftSpace;
        if (room >= 160) flyout.style.setProperty("--flyout-width", `${Math.min(250, room + 2)}px`);
        x = fitsRight ? parent.right - 2 : parent.left - flyout.offsetWidth + 2;
        y = Math.max(parent.top, row.top - 6);
      }
      positionMenu(flyout, x, y);
      if (focus) focusItem(itemsIn(flyout)[0]);
      return true;
    },
    renderMobile({ isActionEnabled, createIcon }) {
      if (!mobileGrid) {
        return false;
      }
      mobileGrid.textContent = "";
      const fragment = documentObject?.createDocumentFragment?.();
      const host = fragment || mobileGrid;
      for (const item of actionDefinitions()) {
        const button = documentObject.createElement("button");
        button.type = "button";
        button.className = "mobile-action-item";
        button.dataset.action = item.action;
        button.disabled = !isActionEnabled(item.action);
        button.setAttribute("role", "menuitem");
        button.setAttribute("aria-label", item.label);
        if (item.danger) {
          button.classList.add("danger");
        }

        const icon = documentObject.createElement("span");
        icon.className = "mobile-action-icon";
        const iconElement = createIcon?.(mobileActionIconNames[item.action] || "default");
        if (iconElement) {
          icon.appendChild(iconElement);
        }

        const label = documentObject.createElement("span");
        label.className = "mobile-action-label";
        label.textContent = item.label;
        button.append(icon, label);
        host.appendChild(button);
      }
      if (fragment) {
        mobileGrid.appendChild(fragment);
      }
      return true;
    },
  });
}

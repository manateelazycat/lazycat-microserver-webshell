import {
  attachmentBrowserDisplayName,
  attachmentBrowserPathSegments,
  attachmentBrowserSortNames,
  attachmentUploadStatusText,
  attachmentUploadTitle,
  formatAttachmentBytes,
  formatAttachmentFileSize,
  formatAttachmentModified,
  formatAttachmentModifiedExact,
  normalizeAttachmentBrowserPath,
} from "./attachments_model.js";

export function createAttachmentsView({
  documentObject = globalThis.document,
  windowObject = globalThis.window,
  now = () => Date.now(),
} = {}) {
  const translate = (key) => typeof globalThis.$t === "function" ? globalThis.$t(key) : key;
  const sortLabel = (label) => translate("排序") === "sort"
    ? `${translate("按")}${label}`
    : `${translate("按")}${label}${translate("排序")}`;
  const byID = (id) => documentObject?.getElementById?.(id) || null;
  const elements = {
    toggle: byID("attachmentToggle"),
    dialogBackdrop: byID("attachmentBackdrop"),
    dialogPanel: byID("attachmentPanel"),
    dialogTitle: byID("attachmentTitle"),
    clipboardButton: byID("attachmentClipboard"),
    fileButton: byID("attachmentFile"),
    uploadLibrary: byID("attachmentUploadLibrary"),
    uploadCamera: byID("attachmentUploadCamera"),
    uploadBrowse: byID("attachmentUploadBrowse"),
    capturePhoto: byID("attachmentCapturePhoto"),
    captureVideo: byID("attachmentCaptureVideo"),
    browserButton: byID("attachmentDownload"),
    browserBackdrop: byID("attachmentBrowserBackdrop"),
    browserBack: byID("attachmentBrowserBack"),
    browserClose: byID("attachmentBrowserClose"),
    browserPath: byID("attachmentBrowserPath"),
    browserBreadcrumbs: byID("attachmentBrowserBreadcrumbs"),
    browserSortbar: byID("attachmentBrowserSortbar"),
    browserSortButtons: Array.from(documentObject?.querySelectorAll?.("[data-attachment-sort-key]") || []),
    browserFeedback: byID("attachmentBrowserFeedback"),
    browserProgress: byID("attachmentBrowserProgress"),
    browserList: byID("attachmentBrowserList"),
    browserCancel: byID("attachmentBrowserCancel"),
    browserDownload: byID("attachmentBrowserDownload"),
    transferStack: byID("attachmentTransferStack"),
    fileInput: byID("attachmentFileInput"),
  };
  const uploadPanels = new Map();
  const downloadPanels = new Map();
  let breadcrumbFrame = 0;

  const cancelBreadcrumbFrame = () => {
    if (breadcrumbFrame) {
      windowObject?.cancelAnimationFrame?.(breadcrumbFrame);
      breadcrumbFrame = 0;
    }
  };

  const renderBreadcrumbs = (path) => {
    if (!elements.browserBreadcrumbs || !documentObject) {
      return;
    }
    cancelBreadcrumbFrame();
    const currentPath = normalizeAttachmentBrowserPath(path);
    elements.browserBreadcrumbs.textContent = "";
    const fragment = documentObject.createDocumentFragment();
    for (const [index, segment] of attachmentBrowserPathSegments(currentPath).entries()) {
      if (index > 0) {
        const separator = documentObject.createElement("span");
        separator.className = "attachment-browser-breadcrumb-separator";
        separator.textContent = ">";
        separator.setAttribute("aria-hidden", "true");
        fragment.appendChild(separator);
      }
      const button = documentObject.createElement("button");
      button.type = "button";
      button.className = "attachment-browser-breadcrumb";
      button.dataset.path = segment.path;
      button.textContent = segment.label;
      button.title = segment.path;
      if (segment.path === currentPath) {
        button.disabled = true;
        button.setAttribute("aria-current", "page");
      }
      fragment.appendChild(button);
    }
    elements.browserBreadcrumbs.appendChild(fragment);
    const scrollToEnd = () => {
      breadcrumbFrame = 0;
      if (elements.browserBreadcrumbs) {
        elements.browserBreadcrumbs.scrollLeft = elements.browserBreadcrumbs.scrollWidth;
      }
    };
    if (typeof windowObject?.requestAnimationFrame === "function") {
      breadcrumbFrame = windowObject.requestAnimationFrame(scrollToEnd);
    } else {
      scrollToEnd();
    }
  };

  const renderSortControls = (sort, busy) => {
    const activeLabel = attachmentBrowserSortNames[sort?.key] || "";
    const direction = sort?.direction === "desc" ? "desc" : "asc";
    const activeDirectionLabel = translate(direction === "desc" ? "降序" : "升序");
    elements.browserSortbar?.setAttribute("data-sort-key", sort?.key || "name");
    elements.browserSortbar?.setAttribute("data-sort-direction", direction);
    for (const button of elements.browserSortButtons) {
      const key = String(button.dataset?.attachmentSortKey || "");
      const active = key === sort?.key;
      const label = translate(attachmentBrowserSortNames[key] || String(button.textContent || "").trim());
      button.disabled = busy;
      button.classList?.toggle?.("is-active", active);
      button.dataset.sortDirection = active ? direction : "";
      button.setAttribute("aria-pressed", active ? "true" : "false");
      button.setAttribute("aria-label", active
        ? `${sortLabel(label)}, ${translate("当前")} ${activeDirectionLabel}, ${translate("点击切换排序")}`
        : sortLabel(label));
    }
    elements.browserList?.setAttribute("aria-label", activeLabel
      ? `${translate("文件列表")}, ${translate("当前")} ${translate(activeLabel)} ${activeDirectionLabel} ${translate("排序")}`
      : translate("文件列表"));
  };

  const createBrowserItem = (entry, selectedPaths, modifiedAt) => {
    const item = documentObject.createElement("div");
    item.className = "attachment-browser-item";
    item.dataset.path = entry.path;
    item.dataset.type = entry.type;
    item.setAttribute("role", "listitem");

    const row = documentObject.createElement("div");
    row.className = "attachment-browser-file";
    const checkbox = documentObject.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "attachment-browser-check";
    checkbox.value = entry.path;
    checkbox.checked = selectedPaths.has(entry.path);
    checkbox.setAttribute("aria-label", `选择 ${entry.name || entry.path}`);
    const button = documentObject.createElement("button");
    button.type = "button";
    button.className = "attachment-browser-file-main";
    button.dataset.path = entry.path;
    button.setAttribute("aria-label", entry.type === "dir" ? `打开 ${entry.name || entry.path}` : `下载 ${entry.name || entry.path}`);
    const name = documentObject.createElement("span");
    name.className = "attachment-browser-file-name";
    name.textContent = entry.name || entry.path;
    button.appendChild(name);
    const size = documentObject.createElement("span");
    size.className = "attachment-browser-file-meta attachment-browser-file-size";
    size.textContent = formatAttachmentFileSize(entry);
    size.title = size.textContent;
    const modified = documentObject.createElement("span");
    modified.className = "attachment-browser-file-meta attachment-browser-file-modified";
    const modifiedText = formatAttachmentModified(entry, modifiedAt);
    const exactModifiedText = formatAttachmentModifiedExact(entry);
    modified.textContent = translate(modifiedText);
    modified.title = exactModifiedText || modified.textContent;
    modified.setAttribute("aria-label", modified.title
      ? `${translate("修改日期")}: ${modified.title}`
      : translate("修改日期"));
    modified.dataset.recent = modifiedText === "刚刚" ? "true" : "false";
    row.append(checkbox, button, size, modified);
    item.appendChild(row);
    return item;
  };

  const renderBrowserList = ({ busy, entries, selectedPaths, showEmpty, modifiedAt }) => {
    const { browserList } = elements;
    if (!browserList || !documentObject) {
      return;
    }
    browserList.textContent = "";
    browserList.setAttribute("aria-busy", String(busy));
    if (busy) {
      const loading = documentObject.createElement("div");
      loading.className = "attachment-browser-loading";
      loading.setAttribute("role", "progressbar");
      loading.setAttribute("aria-label", translate("正在加载文件"));
      browserList.appendChild(loading);
      return;
    }
    if (!entries?.length) {
      if (entries && showEmpty) {
        const empty = documentObject.createElement("div");
        empty.className = "attachment-browser-empty";
        empty.textContent = translate("这个目录没有文件");
        browserList.appendChild(empty);
      }
      return;
    }
    const fragment = documentObject.createDocumentFragment();
    for (const entry of entries) {
      fragment.appendChild(createBrowserItem(entry, selectedPaths, modifiedAt));
    }
    browserList.appendChild(fragment);
  };

  const createUploadPanel = (upload, handlers) => {
    const panel = documentObject.createElement("section");
    panel.className = "attachment-upload-panel";
    panel.setAttribute("aria-live", "polite");
    panel.innerHTML = `
      <div class="attachment-upload-head">
        <div class="attachment-upload-title"></div>
        <button class="attachment-upload-copy" type="button" hidden>复制路径</button>
        <button class="attachment-upload-close" type="button" aria-label="关闭上传提示">&times;</button>
      </div>
      <div class="attachment-upload-detail"></div>
      <div class="attachment-upload-progress" aria-hidden="true"><span></span></div>
    `;
    panel.querySelector?.(".attachment-upload-copy")?.addEventListener?.("click", () => handlers?.onCopy?.(upload.id));
    panel.querySelector?.(".attachment-upload-close")?.addEventListener?.("click", () => handlers?.onClose?.(upload.id));
    uploadPanels.set(upload.id, panel);
    return panel;
  };

  const renderDownloadProgress = (progress, download) => {
    if (!progress) return;
    progress.hidden = !download;
    if (!download) return;
    const complete = download.status === "complete";
    const ratio = complete ? 1 : download.total > 0 ? Math.min(1, download.received / download.total) : 0;
    const indeterminate = !complete && !(download.total > 0);
    progress.classList.toggle("is-indeterminate", indeterminate);
    progress.firstElementChild.style.width = indeterminate ? "" : `${ratio * 100}%`;
    if (indeterminate) progress.removeAttribute("aria-valuenow");
    else progress.setAttribute("aria-valuenow", String(Math.floor(ratio * 100)));
    progress.setAttribute("aria-valuetext", downloadProgressText(download));
  };

  const downloadProgressText = ({ received, total, status }) => {
    if (total > 0) {
      const percent = status === "complete" ? 100 : Math.min(99, Math.floor(received / total * 100));
      return `${formatAttachmentBytes(received)} / ${formatAttachmentBytes(total)} · ${percent}%`;
    }
    return received > 0 ? `${translate("已接收")} ${formatAttachmentBytes(received)}` : "";
  };

  const positionDialog = () => {
    const { dialogBackdrop, dialogPanel, toggle } = elements;
    if (!dialogBackdrop || !dialogPanel) return;

    const margin = 8;
    const gap = 4;
    const viewport = windowObject.visualViewport;
    const leftEdge = viewport?.offsetLeft ?? 0;
    const topEdge = viewport?.offsetTop ?? 0;
    const viewportWidth = viewport?.width ?? windowObject.innerWidth;
    const viewportHeight = viewport?.height ?? windowObject.innerHeight;
    const rightEdge = leftEdge + viewportWidth;
    const bottomEdge = topEdge + viewportHeight;
    const bounds = toggle?.getBoundingClientRect();
    const hasAnchor = bounds?.width > 0 && bounds.right > leftEdge && bounds.left < rightEdge
      && bounds.bottom > topEdge && bounds.top < bottomEdge;
    const column = hasAnchor ? toggle.closest(".desktop-workspace-sidebar")?.getBoundingClientRect() : null;
    const preferredWidth = column ? column.width - margin * 2 : 280;
    const width = Math.max(1, Math.min(viewportWidth - margin * 2, preferredWidth));
    const anchorX = hasAnchor ? bounds.left + bounds.width / 2 : leftEdge + margin;
    let left = hasAnchor ? bounds.left : anchorX;
    if (column) left = column.left + margin;
    else if (hasAnchor && anchorX > leftEdge + viewportWidth / 2) left = bounds.right - width;
    const x = Math.max(leftEdge + margin, Math.min(left, rightEdge - width - margin));
    dialogPanel.style.setProperty("--file-menu-width", `${width}px`);
    dialogPanel.style.setProperty("--file-menu-left", `${x}px`);
    dialogPanel.style.setProperty("--file-menu-origin-x", `${Math.max(0, Math.min(width, anchorX - x))}px`);

    const belowTop = hasAnchor ? Math.max(topEdge + margin, bounds.bottom + gap) : topEdge + margin;
    const heightBelow = bottomEdge - margin - belowTop;
    const aboveBottom = hasAnchor ? Math.min(bottomEdge - margin, bounds.top - gap) : topEdge;
    const heightAbove = aboveBottom - topEdge - margin;
    const naturalHeight = dialogPanel.scrollHeight + dialogPanel.offsetHeight - dialogPanel.clientHeight;
    const placeBelow = heightBelow >= naturalHeight || heightBelow >= heightAbove;
    dialogPanel.style.setProperty("--file-menu-max-height", `${Math.max(1, placeBelow ? heightBelow : heightAbove)}px`);
    const y = placeBelow ? belowTop : aboveBottom - dialogPanel.offsetHeight;
    dialogPanel.style.setProperty("--file-menu-top", `${y}px`);
    dialogPanel.style.setProperty("--file-menu-origin-y", placeBelow ? "top" : "bottom");
  };

  return {
    elements,
    closeBrowser() {
      if (elements.browserBackdrop) {
        elements.browserBackdrop.hidden = true;
      }
      documentObject?.body?.classList?.remove?.("attachment-browser-open");
    },
    closeDialog() {
      if (elements.dialogBackdrop) elements.dialogBackdrop.hidden = true;
      elements.toggle?.setAttribute("aria-expanded", "false");
    },
    blurFileInput() {
      elements.fileInput?.blur?.();
    },
    consumeInputFiles() {
      const files = Array.from(elements.fileInput?.files || []);
      if (elements.fileInput) {
        elements.fileInput.value = "";
      }
      return files;
    },
    dispose() {
      cancelBreadcrumbFrame();
      for (const panel of uploadPanels.values()) {
        panel.remove?.();
      }
      uploadPanels.clear();
      this.closeDialog();
      this.closeBrowser();
    },
    focusBrowserBack() {
      elements.browserBack?.focus?.();
    },
    focusDialog() {
      elements.dialogPanel?.querySelector("[data-attachment-menu]:not([hidden]) button:not([hidden]):enabled")
        ?.focus({ preventScroll: true });
    },
    focusToggle() {
      elements.toggle?.focus?.({ preventScroll: true });
    },
    isAvailable() {
      return Boolean(elements.dialogBackdrop || elements.browserBackdrop);
    },
    isBrowserOpen() {
      return Boolean(elements.browserBackdrop && !elements.browserBackdrop.hidden);
    },
    isDialogOpen() {
      return Boolean(elements.dialogBackdrop && !elements.dialogBackdrop.hidden);
    },
    isFileInputTarget(target) {
      return Boolean(elements.fileInput && target === elements.fileInput);
    },
    openBrowser() {
      documentObject?.body?.classList?.add?.("attachment-browser-open");
      if (elements.browserBackdrop) {
        elements.browserBackdrop.hidden = false;
      }
    },
    openDialog(menu = "files") {
      if (!elements.dialogBackdrop) return;
      const title = { files: "文件管理", upload: "上传文件", camera: "拍照或录像" }[menu];
      if (elements.dialogTitle) elements.dialogTitle.textContent = translate(title);
      for (const section of elements.dialogPanel?.querySelectorAll("[data-attachment-menu]") || []) {
        section.hidden = section.dataset.attachmentMenu !== menu;
      }
      if (elements.uploadCamera && elements.fileInput) {
        elements.uploadCamera.hidden = !("capture" in elements.fileInput);
      }
      elements.dialogBackdrop.hidden = false;
      positionDialog();
      elements.toggle?.setAttribute("aria-expanded", "true");
    },
    positionDialog,
    containDialogTab(event) {
      if (event.key !== "Tab") return;
      const controls = Array.from(elements.dialogPanel?.querySelectorAll("button:not(:disabled)") || [])
        .filter((button) => button.getClientRects().length);
      const from = event.shiftKey ? controls.at(0) : controls.at(-1);
      if (documentObject.activeElement !== from) return;
      event.preventDefault();
      (event.shiftKey ? controls.at(-1) : controls.at(0))?.focus();
    },
    openFilePicker({ accept = "", capture = false, photoLibrary = false } = {}) {
      const { fileInput } = elements;
      if (!fileInput) return;
      fileInput.accept = accept;
      fileInput.multiple = !capture;
      if (capture) fileInput.setAttribute("capture", "environment");
      else fileInput.removeAttribute("capture");
      if (photoLibrary) windowObject?.android_window?.PreferPhotoPickerForNextInput?.();
      fileInput.click();
    },
    removeUpload(id) {
      const panel = uploadPanels.get(id);
      panel?.remove?.();
      uploadPanels.delete(id);
    },
    renderDownload(download, onClose) {
      if (!elements.transferStack) return;
      let panel = downloadPanels.get(download.id);
      if (!panel) {
        panel = documentObject.createElement("section");
        panel.className = "attachment-upload-panel attachment-download-card";
        panel.innerHTML = `
          <div class="attachment-upload-head">
            <div class="attachment-upload-title"></div>
            <button class="attachment-upload-close" type="button">&times;</button>
          </div>
          <div class="attachment-upload-detail">
            <span class="attachment-download-status" role="status"></span>
            <span class="attachment-download-bytes"></span>
          </div>
          <div class="attachment-upload-progress attachment-download-progress" role="progressbar"><span></span></div>
        `;
        panel.querySelector(".attachment-upload-title").textContent = download.filename;
        const close = panel.querySelector(".attachment-upload-close");
        close.setAttribute("aria-label", translate("关闭下载提示"));
        close.addEventListener("click", () => onClose(download.id));
        panel.querySelector(".attachment-download-progress").setAttribute("aria-label", translate("下载进度"));
        elements.transferStack.appendChild(panel);
        downloadPanels.set(download.id, panel);
      }
      const labels = {
        complete: "传输完成",
        failed: "下载传输中断",
        unknown: "暂无进度，请查看浏览器下载列表",
        running: download.received > 0 ? "正在下载…" : "正在准备下载…",
      };
      panel.dataset.status = download.status === "complete" ? "success" : download.status === "failed" ? "error" : download.status;
      const status = panel.querySelector(".attachment-download-status");
      const label = translate(labels[download.status]);
      if (status.textContent !== label) status.textContent = label;
      const showProgress = download.status === "running" || download.status === "complete";
      panel.querySelector(".attachment-download-bytes").textContent = showProgress ? downloadProgressText(download) : "";
      renderDownloadProgress(panel.querySelector(".attachment-download-progress"), showProgress ? download : null);
    },
    removeDownload(id) {
      downloadPanels.get(id)?.remove();
      downloadPanels.delete(id);
    },
    setBrowserDownloadProgress(download) {
      renderDownloadProgress(elements.browserProgress, download);
      if (download?.received > 0 && elements.browserFeedback) {
        elements.browserFeedback.textContent = downloadProgressText(download);
      }
    },
    renderBrowser({ busy = false, downloadState, currentPath = "/", entries = null, selectedPaths = new Set(),
      showEmpty = true, sort = {}, scrollToTop = false } = {}) {
      if (elements.browserPath) {
        elements.browserPath.textContent = attachmentBrowserDisplayName(currentPath);
        elements.browserPath.title = normalizeAttachmentBrowserPath(currentPath);
      }
      renderBreadcrumbs(currentPath);
      renderSortControls(sort, busy);
      const modifiedAt = typeof now === "function" ? now() : Date.now();
      renderBrowserList({ busy, entries, selectedPaths, showEmpty, modifiedAt });
      if (scrollToTop && elements.browserList) {
        // Replacing the list contents does not reliably reset scroll position
        // in every browser/layout. Explicitly reset it after a path is opened
        // or refreshed so each directory always starts at the top.
        elements.browserList.scrollTop = 0;
        elements.browserList.scrollLeft = 0;
      }
      const count = selectedPaths.size;
      if (elements.browserDownload) {
        elements.browserDownload.disabled = busy || (downloadState ? downloadState !== "ready" : count === 0);
        if (downloadState === "preparing") elements.browserDownload.textContent = "正在准备…";
        else if (downloadState) elements.browserDownload.textContent = "保存文件";
        else elements.browserDownload.textContent = count > 0 ? `下载选中 (${count})` : "下载选中";
      }
      elements.browserCancel?.toggleAttribute?.("disabled", busy);
    },
    setTransferSearchOpen(searchOpen) {
      elements.transferStack?.classList.toggle("search-open", searchOpen);
    },
    renderUpload(upload, { visible = false, handlers = {} } = {}) {
      if (!upload || !elements.transferStack) {
        return null;
      }
      let panel = uploadPanels.get(upload.id);
      if (!panel?.isConnected) {
        panel = createUploadPanel(upload, handlers);
        elements.transferStack.appendChild(panel);
      }
      panel.dataset.status = upload.status;
      panel.hidden = !visible;
      const title = panel.querySelector?.(".attachment-upload-title");
      const copyButton = panel.querySelector?.(".attachment-upload-copy");
      const detail = panel.querySelector?.(".attachment-upload-detail");
      const progress = panel.querySelector?.(".attachment-upload-progress span");
      if (title) {
        title.textContent = attachmentUploadTitle(upload);
      }
      if (copyButton) {
        copyButton.hidden = upload.status !== "success" || !upload.copyFailed || !String(upload.paths || "").trim();
      }
      if (detail) {
        detail.textContent = attachmentUploadStatusText(upload);
      }
      if (progress) {
        const percent = upload.total > 0 ? Math.max(0, Math.min(100, (upload.loaded / upload.total) * 100)) : 0;
        progress.style.width = upload.status === "success" ? "100%" : `${percent}%`;
      }
      return panel;
    },
    resolveBreadcrumb(event) {
      const button = event?.target?.closest?.(".attachment-browser-breadcrumb[data-path]");
      if (!button || button.disabled) {
        return "";
      }
      return String(button.dataset?.path || "/");
    },
    resolveBrowserItem(event) {
      const button = event?.target?.closest?.(".attachment-browser-file-main[data-path]");
      if (!button) {
        return null;
      }
      const item = button.closest?.(".attachment-browser-item[data-type]");
      return {
        path: String(button.dataset?.path || "").trim(),
        type: String(item?.dataset?.type || "file").trim(),
      };
    },
    resolveSelection(event) {
      const input = event?.target?.closest?.(".attachment-browser-check");
      if (!input) {
        return null;
      }
      return { checked: input.checked === true, path: String(input.value || "").trim() };
    },
    resolveSortKey(event) {
      const button = event?.target?.closest?.("[data-attachment-sort-key]");
      return button ? String(button.dataset?.attachmentSortKey || "").trim() : "";
    },
    setBrowserFeedback(message, tone = "info") {
      if (!elements.browserFeedback) {
        return;
      }
      const text = String(message || "").trim();
      elements.browserFeedback.hidden = !text;
      elements.browserFeedback.textContent = text;
      elements.browserFeedback.dataset.tone = tone;
    },
    triggerDownload(url, filename) {
      if (!documentObject?.body) {
        return;
      }
      const link = documentObject.createElement("a");
      link.href = String(url || "");
      link.download = String(filename || "download");
      link.style.display = "none";
      documentObject.body.appendChild(link);
      link.click?.();
      link.remove?.();
    },
  };
}

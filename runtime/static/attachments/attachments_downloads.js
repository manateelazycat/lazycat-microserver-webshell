const downloadPollInterval = 800;
const downloadProgressTimeout = 60_000;
const completedDownloadNoticeDuration = 2_000;

export function createAttachmentDownloads({ api, view, windowObject }) {
  const downloads = new Map();

  const remove = (id) => {
    const download = downloads.get(id);
    if (!download) {
      return;
    }
    downloads.delete(id);
    windowObject.clearTimeout(download.timer);
    download.controller.abort();
    view.removeDownload?.(id);
  };

  const poll = async (download) => {
    let snapshot = null;
    try {
      snapshot = await api.downloadProgress({
        targetName: download.targetName,
        id: download.id,
        signal: download.controller.signal,
      });
    } catch {
      // A transient status request failure does not interrupt the download.
    }
    if (!downloads.has(download.id)) {
      return;
    }
    if (snapshot && ["running", "complete", "failed"].includes(snapshot.status)) {
      download.status = snapshot.status;
      download.received = snapshot.received;
      download.total = snapshot.total;
      download.lastUpdate = Date.now();
    } else if (Date.now() - download.lastUpdate > downloadProgressTimeout) {
      download.status = "unknown";
    }
    view.renderDownload?.(download, remove);
    if (download.status === "running") {
      schedulePoll(download);
    } else if (download.status === "complete") {
      download.timer = windowObject.setTimeout(() => remove(download.id), completedDownloadNoticeDuration);
    }
  };

  const schedulePoll = (download) => {
    download.timer = windowObject.setTimeout(() => { void poll(download); }, downloadPollInterval);
  };

  return {
    start({ targetName, paths, filename, saveFilename, androidHost }) {
      const bytes = new Uint8Array(16);
      windowObject.crypto.getRandomValues(bytes);
      const id = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
      const url = api.downloadURL({ targetName, paths, filename: saveFilename, downloadID: id, androidHost });
      for (const previous of downloads.values()) {
        if (previous.status === "failed" || previous.status === "unknown") {
          remove(previous.id);
        }
      }
      const download = {
        id,
        targetName,
        filename,
        status: "running",
        total: 0,
        received: 0,
        lastUpdate: Date.now(),
        controller: new AbortController(),
        timer: 0,
      };
      downloads.set(id, download);
      view.renderDownload?.(download, remove);
      view.triggerDownload?.(url, filename);
      schedulePoll(download);
    },
    dispose() {
      for (const id of downloads.keys()) {
        remove(id);
      }
    },
  };
}

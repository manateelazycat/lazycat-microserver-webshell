export function createDiagnosticLogDownload({
  documentObject = globalThis.document,
  windowObject = globalThis.window,
} = {}) {
  const downloads = new Map();
  const embeddedAndroid = /Android/i.test(windowObject?.navigator?.userAgent || "")
    && (windowObject?.navigator?.userAgent.includes("Lazycat_101") || Boolean(windowObject?.android_window));
  let disposed = false;
  const release = (url) => {
    windowObject.clearTimeout(downloads.get(url));
    downloads.delete(url);
    windowObject.URL.revokeObjectURL(url);
  };
  return Object.freeze({
    async download(kind, text) {
      if (disposed) throw new Error("Log downloader is disposed");
      const timestamp = new Date().toISOString().replace(/[-:]/g, "").replace(/[.]/g, "-");
      const name = String(kind).replace(/[^a-z0-9-]/gi, "-");
      const filename = `webshell-${name}-${timestamp}-log.md`;
      const type = "text/markdown;charset=utf-8";
      let url;
      if (embeddedAndroid) {
        const downloadURL = new URL(`./api/diagnostics/download/${filename}`, windowObject.location.href);
        const response = await windowObject.fetch(downloadURL, {
          method: "POST", headers: { "Content-Type": type }, body: text, redirect: "error",
        });
        if (!response.ok) throw new Error(`Cannot prepare log download (${response.status})`);
        const { token } = await response.json();
        if (disposed) return;
        if (typeof token !== "string" || token === "") throw new Error("Missing log download token");
        downloadURL.searchParams.set("token", token);
        url = downloadURL.href;
      } else {
        const blob = new windowObject.Blob([text], { type });
        url = windowObject.URL.createObjectURL(blob);
      }
      const link = documentObject.createElement("a");
      try {
        link.href = url;
        link.download = filename;
        link.hidden = true;
        documentObject.body.appendChild(link);
        link.click();
        if (!embeddedAndroid) {
          // Keep the URL alive while the browser starts its download/save flow.
          downloads.set(url, windowObject.setTimeout(() => release(url), 60000));
        }
      } catch (error) {
        if (!embeddedAndroid) release(url);
        throw error;
      } finally {
        link.remove();
      }
      return filename;
    },
    dispose() {
      disposed = true;
      for (const url of downloads.keys()) release(url);
    },
  });
}

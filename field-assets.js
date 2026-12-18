// Large document libraries are unnecessary for maps, photo capture or ZIP export.
window.FieldAssets = (() => {
  const pending = new Map();
  const files = {pdf: "vendor/jspdf.js", excel: "vendor/exceljs.js"};
  function load(kind) {
    if (pending.has(kind)) return pending.get(kind);
    const request = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = files[kind];
      script.onload = resolve;
      script.onerror = () => {
        pending.delete(kind);
        script.remove();
        reject(Error("文件元件載入失敗，請連線後重試"));
      };
      document.head.append(script);
    });
    pending.set(kind, request);
    return request;
  }
  return {load};
})();

const CACHE = "mediscan-trusted-v1.2.0";
const SHELL = [
  "./", "./index.html", "./manifest.json", "./icon.svg",
  "./js/engine.js", "./js/vision.js", "./js/alternatives.js",
  "./js/authenticity.js", "./js/packaging.js", "./js/main.js",
  "./js/auth-ui.js", "./js/package-ui.js", "./js/offline.js",
  "./data/alerts.json", "./data/pmbi-products.json", "./data/demo-registry.json",
  "./vendor/paddleocr.js", "./vendor/jsQR.js", "./vendor/heic2any.min.js",
  "./vendor/ort/ort-wasm-simd-threaded.mjs", "./vendor/ort/ort-wasm-simd-threaded.wasm",
  "./vendor/ort/ort-wasm-simd-threaded.jsep.mjs", "./vendor/ort/ort-wasm-simd-threaded.jsep.wasm",
  "./models/ocr/PP-OCRv5_mobile_det_onnx_infer.tar", "./models/ocr/PP-OCRv5_mobile_rec_onnx_infer.tar"
];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key)))));
  self.clients.claim();
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith(caches.match(request).then(cached => {
    const fresh = fetch(request).then(response => {
      if (response.ok) caches.open(CACHE).then(cache => cache.put(request, response.clone()));
      return response;
    }).catch(() => cached || caches.match("./index.html"));
    return cached || fresh;
  }));
});

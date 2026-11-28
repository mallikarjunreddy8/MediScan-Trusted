/*
 * MediScan vision: everything that looks at a photo, all on the device.
 *   openImage  – any photo (JPEG, PNG, WebP, iPhone HEIC even if named .jpg, huge photos)
 *   readText   – OCR with Tesseract.js, retrying rotated photos (strips are often shot sideways)
 *   readCodes  – QR / DataMatrix / barcodes (phone's built-in reader, else jsQR)
 *   classify   – packaging model (genuine vs counterfeit), ONNX Runtime Web
 */
(function (global) {
  "use strict";
  const CDN = "https://cdn.jsdelivr.net/npm/";

  function loadScript(src) {
    return new Promise((ok, fail) => {
      if ([...document.scripts].some((s) => s.src === src)) return ok();
      const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = () => fail(new Error("Couldn't load " + src));
      document.head.append(s);
    });
  }

  // ---------------------------------------------------------------- opening photos
  async function sniff(file) {
    if (!file.size) return "empty";
    const b = new Uint8Array(await file.slice(0, 16).arrayBuffer()), a = (s, e) => String.fromCharCode(...b.slice(s, e));
    if (b[0] === 0xff && b[1] === 0xd8) return "jpeg";
    if (b[0] === 0x89 && a(1, 4) === "PNG") return "png";
    if (a(0, 4) === "RIFF" && a(8, 12) === "WEBP") return "webp";
    if (a(0, 4) === "%PDF") return "pdf";
    if (a(4, 8) === "ftyp") return /^avi[fs]/i.test(a(8, 12)) ? "avif" : "heic";
    return "unknown";
  }
  async function decodeBlob(blob) {
    // Full size first (never enlarge: upscaling blurs fine print); reduced size only if a huge photo fails.
    try { return await createImageBitmap(blob); } catch (_) {}
    try { return await createImageBitmap(blob, { resizeWidth: 2400, resizeQuality: "high" }); } catch (_) {}
    const url = URL.createObjectURL(blob);
    try { const img = new Image(); img.src = url; await img.decode(); return img; } finally { URL.revokeObjectURL(url); }
  }
  /** Returns a canvas (≤ 2000 px). Throws {reason} = empty | pdf | heic | unreadable. */
  async function openImage(file) {
    const kind = await sniff(file);
    if (kind === "empty" || kind === "pdf") throw { reason: kind };
    let src;
    if (kind === "heic") {
      try {
        await loadScript(CDN + "heic2any@0.0.4/dist/heic2any.min.js");
        const out = await global.heic2any({ blob: file, toType: "image/jpeg", quality: 0.92 });
        src = await decodeBlob(Array.isArray(out) ? out[0] : out);
      } catch (_) { throw { reason: "heic" }; }
    } else {
      try { src = await decodeBlob(file); } catch (_) { throw { reason: "unreadable" }; }
    }
    return toCanvas(src, 2000);
  }
  function toCanvas(src, max) {
    const w = src.naturalWidth || src.videoWidth || src.width, h = src.naturalHeight || src.videoHeight || src.height;
    const s = Math.min(1, max / Math.max(w, h)), c = document.createElement("canvas");
    c.width = Math.round(w * s); c.height = Math.round(h * s);
    c.getContext("2d").drawImage(src, 0, 0, c.width, c.height);
    if (src.close) src.close();
    return c;
  }

  // ---------------------------------------------------------------- codes
  let detector;
  async function readCodes(source) {
    if (detector === undefined) {
      detector = null;
      try {
        if ("BarcodeDetector" in global) {
          const have = await global.BarcodeDetector.getSupportedFormats();
          const formats = ["qr_code", "data_matrix", "ean_13", "code_128", "pdf417"].filter((f) => have.includes(f));
          if (formats.length) detector = new global.BarcodeDetector({ formats });
        }
      } catch (_) {}
    }
    if (detector) { try { return (await detector.detect(source)).map((b) => b.rawValue).filter(Boolean); } catch (_) {} }
    try {
      await loadScript(CDN + "jsqr@1.4.0/dist/jsQR.min.js");
      const c = toCanvasNoClose(source, 1000), d = c.getContext("2d").getImageData(0, 0, c.width, c.height);
      const r = global.jsQR(d.data, c.width, c.height, { inversionAttempts: "attemptBoth" });
      return r && r.data ? [r.data] : [];
    } catch (_) { return []; }
  }
  function toCanvasNoClose(src, max) {
    const w = src.videoWidth || src.width, h = src.videoHeight || src.height, s = Math.min(1, max / Math.max(w, h));
    const c = document.createElement("canvas"); c.width = Math.round(w * s); c.height = Math.round(h * s);
    c.getContext("2d", { willReadFrequently: true }).drawImage(src, 0, 0, c.width, c.height);
    return c;
  }

  // ---------------------------------------------------------------- OCR
  let ocr = null, onOcrProgress = null;
  function ocrWorker() {
    ocr = ocr || loadScript(CDN + "tesseract.js@5.1.1/dist/tesseract.min.js").then(() =>
      global.Tesseract.createWorker("eng", 1, { logger: (m) => onOcrProgress && m.progress != null && onOcrProgress(m.status, m.progress) }));
    ocr.catch(() => (ocr = null));
    return ocr;
  }
  function prepForOcr(c, turns) {
    const s = Math.min(1, 1800 / Math.max(c.width, c.height)), w = Math.round(c.width * s), h = Math.round(c.height * s);
    const o = document.createElement("canvas"); o.width = turns % 2 ? h : w; o.height = turns % 2 ? w : h;
    const x = o.getContext("2d", { willReadFrequently: true });
    x.translate(o.width / 2, o.height / 2); x.rotate((turns * Math.PI) / 2); x.drawImage(c, -w / 2, -h / 2, w, h);
    const img = x.getImageData(0, 0, o.width, o.height), d = img.data; // greyscale + contrast stretch
    let lo = 255, hi = 0;
    for (let i = 0; i < d.length; i += 16) { const v = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8; lo = Math.min(lo, v); hi = Math.max(hi, v); }
    const k = 255 / Math.max(1, hi - lo);
    for (let i = 0; i < d.length; i += 4) { const v = (((d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8) - lo) * k; d[i] = d[i + 1] = d[i + 2] = v; }
    x.putImageData(img, 0, 0);
    return o;
  }
  /**
   * Foil-strip clean-up for OCR:
   *  1. darkest colour channel: red AND blue print become dark, silver foil stays bright
   *     (plain greyscale turns red print into the same grey as the foil);
   *  2. a light blur flattens the embossed diamond pattern of blister foil;
   *  3. Sauvola adaptive threshold: each pixel is judged against its own neighbourhood,
   *     so glare and shadows across the strip don't wipe out the text.
   */
  function prepFoil(c, turns) {
    const s = Math.min(1, 2000 / Math.max(c.width, c.height)), w = Math.round(c.width * s), h = Math.round(c.height * s);
    const o = document.createElement("canvas"); o.width = turns % 2 ? h : w; o.height = turns % 2 ? w : h;
    const x = o.getContext("2d", { willReadFrequently: true });
    x.filter = "blur(1px)";
    x.translate(o.width / 2, o.height / 2); x.rotate((turns * Math.PI) / 2); x.drawImage(c, -w / 2, -h / 2, w, h);
    const W = o.width, H = o.height, img = x.getImageData(0, 0, W, H), d = img.data, g = new Float64Array(W * H);
    for (let i = 0; i < W * H; i++) g[i] = Math.min(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
    // integral images for fast local mean / variance
    const S = new Float64Array((W + 1) * (H + 1)), Q = new Float64Array((W + 1) * (H + 1));
    for (let y = 0; y < H; y++) {
      let rs = 0, rq = 0;
      for (let x2 = 0; x2 < W; x2++) {
        const v = g[y * W + x2]; rs += v; rq += v * v;
        S[(y + 1) * (W + 1) + x2 + 1] = S[y * (W + 1) + x2 + 1] + rs;
        Q[(y + 1) * (W + 1) + x2 + 1] = Q[y * (W + 1) + x2 + 1] + rq;
      }
    }
    const r = Math.max(8, Math.round(Math.min(W, H) / 40)), k = 0.2, R = 128;
    for (let y = 0; y < H; y++) {
      const y0 = Math.max(0, y - r), y1 = Math.min(H, y + r + 1);
      for (let x2 = 0; x2 < W; x2++) {
        const x0 = Math.max(0, x2 - r), x1 = Math.min(W, x2 + r + 1), n = (y1 - y0) * (x1 - x0);
        const sum = S[y1 * (W + 1) + x1] - S[y0 * (W + 1) + x1] - S[y1 * (W + 1) + x0] + S[y0 * (W + 1) + x0];
        const sq = Q[y1 * (W + 1) + x1] - Q[y0 * (W + 1) + x1] - Q[y1 * (W + 1) + x0] + Q[y0 * (W + 1) + x0];
        const mean = sum / n, sd = Math.sqrt(Math.max(0, sq / n - mean * mean));
        const v = g[y * W + x2] > mean * (1 + k * (sd / R - 1)) ? 255 : 0, i = (y * W + x2) * 4;
        d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
      }
    }
    x.setTransform(1, 0, 0, 1, 0, 0); x.filter = "none"; x.putImageData(img, 0, 0);
    return o;
  }

  const goodWords = (r) => r.words.filter((w) => w.confidence > 60 && w.text.length > 2).length;
  const score = (r) => r.confidence * Math.sqrt(goodWords(r));
  async function recog(w, canvas) {
    const { data } = await w.recognize(canvas);
    return { text: data.text, confidence: data.confidence, words: data.words || [] };
  }
  const hasDetails = (t) => { const L = global.MSEngine ? global.MSEngine.readLabel(t) : {}; return { batch: !!L.batch, exp: !!L.exp }; };

  /**
   * Ink map for a strip edge: batch / date lines are usually inkjet-printed in a colour (blue, black-blue,
   * green) on silver foil. "How colourful" separates ink from foil far better than brightness, which the
   * embossed foil pattern ruins. Contrast-stretched so the strongest ink is black, foil white.
   */
  function edgeInk(c, side, turns, frac = 0.25, scale = 1.5) {
    const cw = Math.round(c.width * frac), crop = document.createElement("canvas");
    crop.width = Math.round(cw * scale); crop.height = Math.round(c.height * scale);
    const cx = crop.getContext("2d"); cx.imageSmoothingQuality = "high";
    cx.drawImage(c, side === "right" ? c.width - cw : 0, 0, cw, c.height, 0, 0, crop.width, crop.height);
    const o = document.createElement("canvas"); o.width = crop.height; o.height = crop.width;
    const x = o.getContext("2d", { willReadFrequently: true });
    x.translate(o.width / 2, o.height / 2); x.rotate((turns * Math.PI) / 2); x.drawImage(crop, -crop.width / 2, -crop.height / 2);
    const im = x.getImageData(0, 0, o.width, o.height), d = im.data, n = d.length / 4, v = new Float32Array(n);
    for (let i = 0; i < n; i++) v[i] = Math.max(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]) - Math.min(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
    const s = Float32Array.from(v).sort(), lo = s[Math.floor(n * 0.5)], hi = s[Math.floor(n * 0.99)];
    for (let i = 0; i < n; i++) { const t = Math.min(1, Math.max(0, (v[i] - lo) / Math.max(1, hi - lo))); d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = 255 - t * 255; }
    x.setTransform(1, 0, 0, 1, 0, 0); x.putImageData(im, 0, 0);
    return o;
  }

  // ---------------------------------------------------------------- PaddleOCR (primary reader)
  // Official PaddleOCR browser SDK, PP-OCRv5 mobile models (~13 MB, downloaded once). Uses the
  // graphics chip (WebGPU) when the browser has it: ~2 s per photo instead of ~10 s on the CPU.
  const PADDLE = CDN + "@paddleocr/paddleocr-js@0.4.2/+esm", ORT = CDN + "onnxruntime-web@1.22.0/dist/";
  let paddle = null;
  function paddleOcr() {
    paddle = paddle || (async () => {
      const { PaddleOCR } = await import(PADDLE);
      // Models are served from this app (the official download server is in China and can take minutes from India).
      const here = (p) => new URL(p, location.href).href;
      const make = (backend) => PaddleOCR.create({
        textDetectionModelName: "PP-OCRv5_mobile_det", textDetectionModelAsset: { url: here("models/ocr/PP-OCRv5_mobile_det_onnx_infer.tar") },
        textRecognitionModelName: "en_PP-OCRv5_mobile_rec", textRecognitionModelAsset: { url: here("models/ocr/en_PP-OCRv5_mobile_rec_onnx_infer.tar") },
        ortOptions: { backend, wasmPaths: ORT },
      });
      if (navigator.gpu) { try { return await make("webgpu"); } catch (_) { /* fall back to CPU */ } }
      return make("wasm");
    })();
    paddle.catch(() => (paddle = null));
    return paddle;
  }
  /** Edge strip of the photo turned upright (strips print batch / dates sideways along an edge). */
  function edgeTurned(c, side, turns, frac = 0.27, scale = 1) {
    const cw = Math.round(c.width * frac), o = document.createElement("canvas");
    o.width = Math.round(c.height * scale); o.height = Math.round(cw * scale);
    const x = o.getContext("2d"); x.translate(o.width / 2, o.height / 2); x.rotate((turns * Math.PI) / 2);
    x.drawImage(c, side === "right" ? c.width - cw : 0, 0, cw, c.height,
      -(cw * scale) / 2, -(c.height * scale) / 2, cw * scale, c.height * scale);
    return o;
  }
  const copy = (c) => { const o = document.createElement("canvas"); o.width = c.width; o.height = c.height; o.getContext("2d").drawImage(c, 0, 0); return o; };
  const lines = (r, min = 0.5) => r.items.filter((i) => i.score >= min).map((i) => i.text);
  // A batch number shorter than 5 characters is probably cut off: keep looking for a fuller reading.
  const batchOf = (t) => (global.MSEngine ? global.MSEngine.readLabel(t).batch : "").replace(/[^A-Z0-9]/gi, "");
  const goodBatch = (t) => batchOf(t).length >= 5;
  async function readWithPaddle(canvas) {
    const ocr = await paddleOcr();
    const [full] = await ocr.predict(copy(canvas));
    let text = lines(full).join("\n"), found = hasDetails(text), front = "";
    const scores = full.items.map((i) => i.score);
    for (const [side, turns] of [["right", 1], ["left", 3], ["right", 3], ["left", 1]]) {
      if (goodBatch(front + "\n" + text) && found.exp) break;
      const [r] = await ocr.predict(edgeTurned(canvas, side, turns), { textDetThresh: 0.2, textDetBoxThresh: 0.4 });
      const got = lines(r, 0.7).filter((l) => /\b(MFD|MFG|EXP|B\.?\s?NO|BATCH|LOT)\b/i.test(l) || hasDetails(l).batch || hasDetails(l).exp);
      if (!got.length) continue;
      // a longer batch reading from the edge goes first, so it wins over a cut-off one in the main text
      if (batchOf(got.join("\n")).length >= batchOf(front + "\n" + text).length) front = got.join("\n");
      else text += "\n" + got.join("\n");
      found = hasDetails(front + "\n" + text);
    }
    // Still no batch or expiry: the whole photo may be sideways (e.g. a close-up of a strip's edge,
    // or a box photographed on its side). Read it turned both ways and keep what it adds.
    for (const t of [1, 3]) {
      if (goodBatch(front + "\n" + text) && found.exp) break;
      const o = document.createElement("canvas"); o.width = canvas.height; o.height = canvas.width;
      const x = o.getContext("2d"); x.translate(o.width / 2, o.height / 2); x.rotate((t * Math.PI) / 2); x.drawImage(canvas, -canvas.width / 2, -canvas.height / 2);
      const [r] = await ocr.predict(o, { textDetThresh: 0.2, textDetBoxThresh: 0.4 });
      if (r.items.length > full.items.length * 2) { text += "\n" + lines(r).join("\n"); }   // mostly sideways: keep it all
      else {
        const got = lines(r, 0.7).filter((l) => /\b(MFD|MFG|EXP|B\.?\s?NO|BATCH|LOT)\b/i.test(l) || hasDetails(l).batch || hasDetails(l).exp);
        if (!got.length) continue;
        if (batchOf(got.join("\n")).length > batchOf(front + "\n" + text).length) front = got.join("\n") + (front ? "\n" + front : "");
        else text += "\n" + got.join("\n");
      }
      found = hasDetails(front + "\n" + text);
    }
    text = front ? front + "\n" + text : text;
    const conf = scores.length ? (scores.reduce((a, b) => a + b, 0) / scores.length) * 100 : 0;
    return { text, confidence: conf, engine: "PaddleOCR (" + (await ocr).getInitializationSummary().detProvider + ")" };
  }

  /** Reads all text on a pack: PaddleOCR first, Tesseract only if PaddleOCR can't load. */
  async function readText(canvas, onStep) {
    try { return await readWithPaddle(canvas); }
    catch (paddleError) {
      console.warn("PaddleOCR failed; using Tesseract fallback", paddleError);
      return { ...(await readWithTesseract(canvas, onStep)), engine: "Tesseract" };
    }
  }

  /**
   * Fallback reader (Tesseract):
   *  1. upright, foil-tuned clean-up (plain clean-up too if that reads poorly);
   *  2. strips print batch / dates sideways along an edge: if either is missing, read the right and
   *     left edges turned both ways and add any lines that contain them;
   *  3. if the whole photo was taken sideways, read it turned and keep the better reading.
   */
  async function readWithTesseract(canvas, onStep) {
    const w = await ocrWorker();
    const a = await recog(w, prepFoil(canvas, 0));
    let best = a;
    if (goodWords(a) < 12 || a.confidence < 60) { const b = await recog(w, prepForOcr(canvas, 0)); if (score(b) > score(a)) best = b; }
    let text = best.text, found = hasDetails(text);
    const add = (r) => { const f = hasDetails(r.text); if ((f.batch && !found.batch) || (f.exp && !found.exp)) { text += "\n" + r.text; found = hasDetails(text); } };
    for (const [side, turns] of [["right", 1], ["left", 3], ["right", 3], ["left", 1]]) {
      if (found.batch && found.exp) break;
      if (onStep) onStep("edges");
      add(await recog(w, edgeInk(canvas, side, turns)));
    }
    if (goodWords(best) < 8) { // the whole photo may be sideways
      for (const turns of [1, 3]) {
        const r = await recog(w, prepFoil(canvas, turns));
        if (score(r) > score(best) * 1.5) { best = r; text = r.text + "\n" + text; found = hasDetails(text); }
      }
    }
    return { text, confidence: best.confidence };
  }

  // ---------------------------------------------------------------- packaging model
  let model = null;
  async function loadModel() {
    model = model || (async () => {
      await loadScript(CDN + "onnxruntime-web@1.20.1/dist/ort.min.js");
      global.ort.env.wasm.wasmPaths = CDN + "onnxruntime-web@1.20.1/dist/";
      const meta = await (await fetch("model/packaging.json")).json();
      const session = await global.ort.InferenceSession.create("model/packaging.onnx", { executionProviders: ["wasm"] });
      return { meta, session };
    })();
    model.catch(() => (model = null));
    return model;
  }
  /** Same preprocessing as training: resize short side to size×1.14, centre-crop size×size, ImageNet normalisation. */
  async function classify(canvas) {
    const { meta, session } = await loadModel();
    const S = meta.size, short = Math.round(S * 1.14), sc = short / Math.min(canvas.width, canvas.height);
    const c = document.createElement("canvas"); c.width = S; c.height = S;
    const x = c.getContext("2d", { willReadFrequently: true }), w = canvas.width * sc, h = canvas.height * sc;
    x.drawImage(canvas, (S - w) / 2, (S - h) / 2, w, h);
    const px = x.getImageData(0, 0, S, S).data, input = new Float32Array(3 * S * S);
    for (let i = 0; i < S * S; i++) for (let ch = 0; ch < 3; ch++) input[ch * S * S + i] = (px[i * 4 + ch] / 255 - meta.mean[ch]) / meta.std[ch];
    const out = await session.run({ image: new global.ort.Tensor("float32", input, [1, 3, S, S]) });
    const [a, b] = out.logits.data, m = Math.max(a, b), ea = Math.exp(a - m), eb = Math.exp(b - m);
    return { pFake: eb / (ea + eb), genuineThr: meta.genuine_threshold, fakeThr: meta.counterfeit_threshold, test: meta.test };
  }

  /** Scaled copy of a canvas, leaving the original untouched. */
  function toCanvasKeep(src, max) { return toCanvasNoClose(src, max); }

  global.MSVision = { openImage, toCanvas, toCanvasKeep, readCodes, readText, classify, loadModel, ocrWorker, paddleOcr, set onOcrProgress(f) { onOcrProgress = f; } };
})(window);

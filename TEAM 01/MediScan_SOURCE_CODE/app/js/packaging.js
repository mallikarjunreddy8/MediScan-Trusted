/* Local reference-image comparison. This reports similarity, never authenticity. */
(function (global) {
  "use strict";
  const SIZE = 32;

  async function bitmap(source) {
    if (source instanceof HTMLCanvasElement || source instanceof ImageBitmap) return source;
    return createImageBitmap(source, { imageOrientation: "from-image" });
  }
  async function features(source) {
    const image = await bitmap(source), canvas = document.createElement("canvas");
    canvas.width = SIZE; canvas.height = SIZE;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.fillStyle = "white"; ctx.fillRect(0, 0, SIZE, SIZE);
    const scale = Math.min(SIZE / image.width, SIZE / image.height);
    const w = image.width * scale, h = image.height * scale;
    ctx.drawImage(image, (SIZE - w) / 2, (SIZE - h) / 2, w, h);
    const data = ctx.getImageData(0, 0, SIZE, SIZE).data;
    const gray = new Float32Array(SIZE * SIZE), rgb = [0, 0, 0];
    for (let i = 0, p = 0; i < data.length; i += 4, p++) {
      rgb[0] += data[i]; rgb[1] += data[i + 1]; rgb[2] += data[i + 2];
      gray[p] = .299 * data[i] + .587 * data[i + 1] + .114 * data[i + 2];
    }
    return { gray, rgb: rgb.map((x) => x / (SIZE * SIZE)) };
  }
  function compareFeatures(a, b) {
    let pixelDifference = 0;
    for (let i = 0; i < a.gray.length; i++) pixelDifference += Math.abs(a.gray[i] - b.gray[i]) / 255;
    const pixel = 1 - pixelDifference / a.gray.length;
    const color = 1 - a.rgb.reduce((sum, value, i) => sum + Math.abs(value - b.rgb[i]) / 255, 0) / 3;
    const score = Math.max(0, Math.min(1, .75 * pixel + .25 * color));
    const percent = Math.round(score * 100);
    const level = score >= .9 ? "similar" : score < .72 ? "mismatch" : "review";
    return { score, percent, level, pixel, color };
  }
  async function compare(reference, candidate) { return compareFeatures(await features(reference), await features(candidate)); }
  global.MSPackaging = { features, compareFeatures, compare };
})(typeof window !== "undefined" ? window : globalThis);


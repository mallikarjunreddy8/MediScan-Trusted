"use strict";
const field = id => document.getElementById(id);
let codes = [];
let scan = 0;
let supplement = false;
let previewUrl;
const records = fetch("data/alerts.json").then(async response => {
  if (!response.ok) throw Error();
  const data = await response.json();
  if (!Array.isArray(data.alerts) || !data.alerts.length) throw Error();
  const index = MSEngine.indexAlerts(data);
  field("coverage").textContent = data.alerts.length.toLocaleString() + " alert records · Snapshot dated " + data.updated;
  return index;
}).catch(() => {
  field("coverage").textContent = "Alert records unavailable. Reload to retry.";
  return null;
});

field("photo").onchange = async event => {
  const version = ++scan;
  const file = event.target.files[0];
  codes = [];
  supplement = false;
  field("productType").textContent = "";
  field("dateChoices").replaceChildren();
  field("rawText").textContent = "";
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  field("preview").hidden = !file;
  if (file) {
    previewUrl = URL.createObjectURL(file);
    field("preview").src = previewUrl;
  }
  field("form").reset();
  field("result").hidden = true;
  if (!file) {
    field("form").querySelector("button").disabled = false;
    return;
  }
  const submit = field("form").querySelector("button");
  submit.disabled = true;
  field("status").textContent = "Reading the photo…";
  try {
    const canvas = await MSVision.openImage(file);
    const [ocr, decoded] = await Promise.all([MSVision.readText(canvas).catch(() => null), MSVision.readCodes(canvas).catch(() => [])]);
    if (version !== scan) return;
    const label = MSEngine.readLabel(ocr?.text || "");
    const text = ocr?.text || "";
    field("rawText").textContent = text || "No readable text found.";
    supplement = /DIETARY\s+SUPPLEMENT|NOT\s+FOR\s+MEDICINAL\s+USE|FSSAI/i.test(text);
    field("productType").textContent = supplement ? "This label identifies a dietary supplement. The bundled medicine alerts have limited coverage for this product." : "";
    const candidates = [...new Set(text.match(/\b(?:0?[1-9]|1[0-2])\s*[\/.-]\s*(?:20\d{2})\b/g) || [])];
    if (candidates.length) {
      const caption = document.createElement("p");
      caption.textContent = "Dates read from the photo. Select the printed expiry after comparing it with the pack.";
      field("dateChoices").append(caption);
      for (const candidate of candidates) {
        const date = MSEngine.parseDate(candidate);
        if (!date) continue;
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = date.month + "/" + date.year;
        button.style.margin = "4px";
        button.onclick = () => {
          field("expiry").value = date.month + "/" + date.year;
          field("result").hidden = true;
        };
        field("dateChoices").append(button);
      }
    }
    codes = decoded.map(MSEngine.parseCode);
    field("batch").value = label.batch || codes.find(code => code.batch)?.batch || "";
    const date = label.exp || codes.find(code => code.exp?.month >= 1 && code.exp.month <= 12)?.exp;
    field("expiry").value = date ? date.month + "/" + date.year : "";
    field("status").textContent = label.batch
      ? "Check every batch character against the photo, including the first character. Select or enter the expiry below."
      : "The batch could not be read reliably. Enter it from the photo and select or enter the expiry.";
  } catch {
    if (version === scan) field("status").textContent = "Couldn’t open the photo. Enter the printed details below.";
  } finally {
    if (version === scan) submit.disabled = false;
  }
};

field("form").oninput = () => { field("result").hidden = true; };
field("form").onsubmit = async event => {
  event.preventDefault();
  const index = await records;
  const batch = MSEngine.normBatch(field("batch").value);
  const expiryText = field("expiry").value.trim();
  const expiry = MSEngine.parseDate(expiryText);
  const result = field("result");
  result.hidden = false;
  if (batch.length < 3 || (expiryText && !expiry)) {
    result.textContent = batch.length < 3 ? "Enter at least three batch letters or digits to search this index." : "Enter a valid expiry, for example 09/2027.";
    return;
  }
  const hits = index && (index.exact.get(batch) || index.folded.get(MSEngine.ocrFold(batch)) || []);
  const lines = [];
  if (supplement) lines.push("Dietary supplement identified. These medicine records have limited coverage for this product.");
  if (!hits) lines.push("Alert lookup unavailable.");
  else if (!hits.length) lines.push("No matching batch in this snapshot. Authenticity remains unverified.");
  else {
    lines.push(index.exact.has(batch) ? "Batch number appears in an alert. Compare the product and manufacturer below." : "Similar batch number found. Verify each character against the alert.");
    for (const hit of hits) lines.push([hit.batch, hit.product, hit.maker, hit.type === "fake" ? "Spurious listing" : "Quality alert", hit.reported].filter(Boolean).join(" · "));
  }
  if (field("name").value.trim()) lines.push("Entered product: " + field("name").value.trim());
  const today = new Date();
  if (expiry) lines.push(new Date(expiry.year, expiry.month, 1) <= today ? "The entered expiry has passed." : "The entered expiry month has not passed.");
  else lines.push("Expiry unchecked.");
  for (const code of codes) {
    if ((code.batch && MSEngine.normBatch(code.batch) !== batch) || (code.exp && expiry && (expiry.year !== code.exp.year || expiry.month !== code.exp.month))) {
      lines.push("Code and entered details disagree. Recheck the pack."); break;
    }
  }
  result.textContent = lines.join("\n\n");
};

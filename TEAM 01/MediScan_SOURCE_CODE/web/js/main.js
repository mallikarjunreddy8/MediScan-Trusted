/*
 * MediScan UI: home → camera / upload / typed batch → checking → result.
 */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  for (const id of ["tExp", "fixExp"]) {
    $(id + "Slash").onclick = () => {
      const input = $(id);
      input.focus();
      if (!input.value.includes("/")) {
        input.setRangeText("/", input.selectionStart, input.selectionEnd, "end");
      } else {
        const afterSlash = input.value.indexOf("/") + 1;
        input.setSelectionRange(afterSlash, afterSlash);
      }
    };
    $(id).addEventListener("input", ({ target }) => {
      // Numeric phone keyboards may have no slash key.
      if (!/^\d{3,6}$/.test(target.value)) return;
      const cursor = target.selectionStart;
      target.value = target.value.slice(0, 2) + "/" + target.value.slice(2);
      target.setSelectionRange(cursor > 2 ? cursor + 1 : cursor, cursor > 2 ? cursor + 1 : cursor);
    });
  }
  const E = MSEngine, V = MSVision, A = MSAlternatives;
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const title = (s) => String(s || "").toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase()).replace(/^\(|\)$/g, "");

  // ---------------------------------------------------------------- words
  const VERDICT = {
    genuine: ["Details consistent", "Printed details and available checks agree. Physical authenticity is not confirmed."],
    likely: ["No listed problem found", "Some checks passed, but authenticity remains unconfirmed."],
    fake: ["DO NOT USE — listed fake", "This medicine matches an official CDSCO spurious/fake-drug record. Keep the pack and bill, return it to a pharmacist, and report it."],
    substandard: ["DO NOT USE — quality alert", "This medicine matches a batch declared Not of Standard Quality. Do not consume it; keep the pack and return it to a pharmacist."],
    expired: ["Expired", "This medicine is past its expiry date. Don't use it."],
    suspicious: ["WARNING — verify before use", "A possible government alert or conflicting detail was found. Do not use it until a pharmacist verifies the exact product, manufacturer and batch."],
    uncertain: ["Can't tell yet", "Take a sharp, close photo of the side with the batch number, or type it below."],
  };
  const ICON = {
    good: '<path d="M7 12.5l3.2 3.2L17 9"/>', bad: '<path d="M8 8l8 8M16 8l-8 8"/>',
    warn: '<path d="M12 7.5v5.5M12 16.5h.01"/>', neutral: '<path d="M9.5 9.5a2.5 2.5 0 1 1 3.6 2.2c-.7.4-1.1 1-1.1 1.8M12 16.5h.01"/>',
  };
  const TILE_ICON = {
    records: '<path d="M4 5h16v14H4z"/><path d="M8 9h8M8 13h8M8 17h5"/>',
    expiry: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M4 10h16"/>',
    code: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM18 14h2M14 18h2"/>',
    licence: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>',
    supply: '<path d="M3 7l9-4 9 4-9 4z"/><path d="M3 7v10l9 4 9-4V7"/>',
    ai: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M9 9h6v6H9z"/>',
    productType: '<path d="M12 3v18M5 8h14M7 16h10"/>',
  };
  const ROW = { records: "Govt. records", expiry: "Expiry", code: "QR code", ai: "Packaging AI", supply: "Sale status", licence: "Mfg. licence", productType: "Product type" };
  function rowText(r) {
    const p = r.p, what = title(p.brand || p.product);
    switch (r.key) {
      case "rec.fake": return ["DO NOT USE — FAKE", `Danger: batch ${p.batch} is on CDSCO's official spurious (fake) drug list${what ? ` for ${what}` : ""}. Do not consume it. Keep the pack and bill, return it to a pharmacist, and report it. Reported ${p.reported}${p.by ? ` by ${p.by}` : ""}. Reason: ${p.reason}`];
      case "rec.nsq": return ["DO NOT USE — QUALITY ALERT", `Warning: batch ${p.batch}${what ? ` of ${what}` : ""} was declared Not of Standard Quality by CDSCO (${p.reported}). Do not consume it; keep the pack and return it to a pharmacist. Reason: ${p.reason}`];
      case "rec.possible": return ["WARNING — POSSIBLE ALERT", `The same batch number (${p.batch}) appears in a CDSCO ${p.type === "fake" ? "spurious/fake" : "Not of Standard Quality"} record for ${what || "another product"}. Batch numbers can be reused by different manufacturers, so compare the exact product and maker. Do not use it until a pharmacist verifies the match.`];
      case "rec.clear": return ["Not on any alert", `Batch ${p.batch} isn't on CDSCO's fake or substandard lists (updated ${p.updated}).`];
      case "rec.offline": return ["Not checked", "The bundled government-alert file could not be opened. Restart the app and try again."];
      case "rec.noBatch": return ["Batch not read", "Couldn't read a batch number, so it couldn't be checked against government records."];
      case "exp.expired": return [`Expired ${p.exp}`, `Expired in ${p.exp}.`];
      case "exp.futureMfg": return ["Check the date", `We read the manufacturing date as ${p.mfg} (expiry ${p.exp}), which isn't possible. It may be a reading error; if the pack really says that, it's fake.`];
      case "exp.soon": return [p.exp, `Expires soon (${p.left} month${p.left === 1 ? "" : "s"} left).`];
      case "exp.ok": return [p.exp, `Valid until ${p.exp}.`];
      case "exp.none": return ["Not read", "Couldn't read the expiry date."];
      case "code.mismatch": return ["Doesn't match", `The code says ${[p.codeBatch && `batch ${p.codeBatch}`, p.codeExp && `expiry ${p.codeExp}`].filter(Boolean).join(", ")}, but the print says ${[p.batch, p.exp].filter(Boolean).join(", ")}. A copied code is a strong sign of a fake.`];
      case "code.match": return ["Matches print", "The code's batch and expiry match what's printed."];
      case "code.noData": return ["Found", "A code was found, but it has no batch or expiry to compare."];
      case "lic.ok": return [p.lic, `Manufacturing licence no. ${p.lic} is printed, as the law requires.`];
      case "lic.none": return ["Not read", "No manufacturing licence number was read. Genuine Indian packs print one (Mfg. Lic. No.)."];
      case "ai.fake": return ["Looks counterfeit", `The packaging model rates this ${p.pct}% likely counterfeit.`];
      case "ai.genuine": return ["Looks genuine", `The packaging model rates this ${p.pct}% likely genuine.`];
      case "ai.unsure": return ["Unclear", `The packaging model isn't sure (${p.pct}% counterfeit).`];
      case "supply.govt": return ["Govt. supply", "Marked “Government supply – Not for sale”. It's meant to be given free at government hospitals or dispensaries. If a shop sold it to you, that's illegal; ask for a bill and report the shop."];
      case "type.supplement": return ["Dietary supplement", "The pack says it is not for medicinal use. CDSCO medicine-alert coverage may be limited; check the FSSAI licence and consult a qualified professional before use."];
      default: return [r.key, ""];
    }
  }

  // ---------------------------------------------------------------- screens
  const SCREENS = ["home", "checking", "result"];
  function show(id) {
    SCREENS.forEach((s) => ($(s).hidden = s !== id));
    window.scrollTo(0, 0);
    if (location.hash.slice(1) !== id) history.pushState(null, "", "#" + id);
  }
  window.addEventListener("popstate", () => {
    closeCamera();
    const h = location.hash.slice(1), target = SCREENS.includes(h) && (h !== "result" || last) && h !== "checking" ? h : "home";
    SCREENS.forEach((s) => ($(s).hidden = s !== target));
  });
  function toast(text, ms = 4000) { const t = $("toast"); t.textContent = text; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), ms); }

  // ---------------------------------------------------------------- official records
  let alertsIndex = null;
  const records = fetch("data/alerts.json").then((r) => (r.ok ? r.json() : null)).then((d) => {
    alertsIndex = d ? E.indexAlerts(d) : null;
    if (d) $("statAlerts").textContent = (d.counts.fake + d.counts.substandard).toLocaleString("en-IN");
    return alertsIndex;
  }).catch(() => null);
  let productCatalog = null;
  const catalog = fetch("data/pmbi-products.json").then((r) => {
    if (!r.ok) throw new Error("catalog unavailable");
    return r.json();
  }).then((data) => {
    productCatalog = data;
    $("altMeta").textContent = `${data.count.toLocaleString("en-IN")} current PMBI catalogue products • updated ${new Date(data.fetchedAt).toLocaleDateString("en-IN")}`;
    return data;
  }).catch(() => {
    $("altMeta").textContent = "The bundled product catalogue could not be opened. Restart the app and try again.";
    return null;
  });
  const withTimeout = (promise, ms) => Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error("OCR timed out")), ms)),
  ]);

  // ---------------------------------------------------------------- camera
  let stream = null;
  // ---------------------------------------------------------------- front + back
  // A pack is checked from two photos: the front (medicine name) and the back (batch no., MFG, EXP).
  let sides = [];
  const HINT = ["Photo 1 of 2: the FRONT (medicine name)", "Photo 2 of 2: the BACK (batch no., MFG, EXP)"];
  function startNew() { sides = []; $("sideSheet").hidden = true; }
  function gotPhoto(canvas) {
    sides.push(canvas);
    if (sides.length >= 2) return finishSides();
    $("sideFront").src = canvas.toDataURL("image/jpeg", 0.6);
    $("sideSheet").hidden = false;
  }
  async function finishSides() {
    const c = sides; sides = []; $("sideSheet").hidden = true;
    if (!c.length) return;
    try {
      await check({ canvases: c });
    } catch (error) {
      console.error("Photo check failed", error);
      sides = c.slice(0, 1);
      show("home");
      $("sideSheet").hidden = false;
      toast("Couldn’t finish the photo check. Tap to try again.");
    }
  }
  $("sideCam").onclick = () => { $("sideSheet").hidden = true; openCamera(); };
  $("sideSkip").onclick = finishSides;

  async function openCamera() {
    $("camHint").textContent = HINT[sides.length ? 1 : 0];
    if (window.MediScanAndroid) return $("nativeCam").click(); // reliable native Android camera / photo picker
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) return $("nativeCam").click(); // phone's camera app
    $("camera").hidden = false;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false });
      $("video").srcObject = stream; await $("video").play();
      const caps = stream.getVideoTracks()[0].getCapabilities?.() || {};
      $("torch").hidden = !caps.torch;
    } catch (_) { closeCamera(); $("nativeCam").click(); }
  }
  function closeCamera() { stream?.getTracks().forEach((t) => t.stop()); stream = null; $("camera").hidden = true; }
  $("shutter").onclick = () => { const v = $("video"); if (!v.videoWidth) return; const c = V.toCanvas(v, 2000); closeCamera(); gotPhoto(c); };
  $("torch").onclick = async () => { const t = stream?.getVideoTracks()[0]; if (!t) return; const on = !$("torch").dataset.on; try { await t.applyConstraints({ advanced: [{ torch: on }] }); $("torch").dataset.on = on ? "1" : ""; } catch (_) {} };

  // ---------------------------------------------------------------- photos
  const WHY = {
    empty: "That file is empty. If it's in OneDrive or Google Drive, download it first.",
    pdf: "That's a PDF, not a photo. Take a screenshot or use the photo itself.",
    heic: "Couldn't convert that iPhone photo. Check your internet, or set Camera → Formats → Most Compatible.",
    unreadable: "Couldn't open that photo. Try a JPG or PNG.",
  };
  async function fromFile(e) {
    const files = [...e.target.files].slice(0, 2 - sides.length); e.target.value = ""; closeCamera();
    if (!files.length) return;
    for (const f of files) {
      try { gotPhoto(await V.openImage(f)); }
      catch (err) { toast(WHY[err && err.reason] || WHY.unreadable, 6000); if (sides.length) $("sideSheet").hidden = false; return; }
    }
  }
  $("upload").onchange = fromFile;
  $("upload2").onchange = fromFile;
  $("nativeCam").onchange = fromFile;
  document.querySelector('#home label[for="upload"]').addEventListener("click", startNew); // a new pack from the home screen

  // ---------------------------------------------------------------- check
  let last = null;
  const step = (id, state) => { $(id).className = state; };
  async function check({ canvases = [], typed }) {
    const evidence = { text: "", codes: [], ai: null, typed: typed || null, photos: canvases.length };
    const canvas = canvases[0], back = canvases[canvases.length - 1];
    show("checking");
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    $("thumb").src = canvas ? canvas.toDataURL("image/jpeg", 0.7) : "icon.svg";
    $("s-read").textContent = canvases.length > 1 ? `Reading ${canvases.length} photos (front & back)` : "Reading the label";
    ["s-read", "s-ai", "s-rec"].forEach((s) => step(s, ""));
    const t0 = performance.now();
    if (canvas) {
      step("s-read", "active");
      const texts = [], confs = [], engines = [];
      for (const [i, c] of canvases.entries()) {            // one after another: the reader runs one photo at a time
        if (i) $("thumb").src = c.toDataURL("image/jpeg", 0.7);
        const [ocr, codes] = await Promise.all([
          withTimeout(V.readText(c), 60000).catch((error) => { evidence.ocrFailed = true; evidence.ocrError = error.message; return null; }),
          V.readCodes(c).catch(() => []),
        ]);
        if (ocr) { texts.push(ocr.text); confs.push(ocr.confidence || 0); engines.push(ocr.engine); }
        evidence.codes.push(...codes);
      }
      evidence.text = texts.join("\n");
      evidence.ocrConf = confs.length ? Math.max(...confs) : 0;
      evidence.engine = engines[0];
      step("s-read", "done");
    } else step("s-read", "done");
    step("s-ai", "active"); await new Promise((r) => setTimeout(r, 250)); step("s-ai", "done");
    step("s-rec", "active");
    const index = await records;
    await new Promise((r) => setTimeout(r, 300));
    step("s-rec", "done");
    evidence.secs = ((performance.now() - t0) / 1000).toFixed(1);
    last = { ...E.decide(evidence, index), evidence, index, thumb: canvas ? $("thumb").src : null,
      thumbLarge: back ? V.toCanvasKeep(back, 1400).toDataURL("image/jpeg", 0.85) : null }; // the back shows the batch
    $("fixBatch").value = ""; $("fixExp").value = "";
    $("composition").value = "";
    render(last); renderPythonCheck(last);
    show("result");
  }

  async function renderPythonCheck(item) {
    let panel = document.getElementById("pythonCheck");
    if (!panel) {
      panel = document.createElement("section");
      panel.id = "pythonCheck";
      panel.className = "card";
      $("resultAction").after(panel);
    }
    panel.textContent = "Checking the local Python records…";
    try {
      const response = await fetch("/api/screen", {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify(item.evidence)});
      if (!response.ok) throw new Error();
      const result = await response.json();
      if (item === last) panel.textContent = [result.status, ...result.warnings, ...result.observations].join(" ");
    } catch {
      if (item === last) panel.textContent = "Python screening unavailable. Check that the local server is running.";
    }
  }
  // ---------------------------------------------------------------- result
  function ring(pct, tone) {
    const R = 56, C = 2 * Math.PI * R, off = C * (1 - pct / 100);
    return `<div class="ring" role="img" aria-label="Confidence ${pct}%"><svg viewBox="0 0 132 132"><circle cx="66" cy="66" r="${R}" fill="none" stroke="rgba(255,255,255,.22)" stroke-width="10"/>
      <circle cx="66" cy="66" r="${R}" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${off}"/></svg>
      <div class="mid"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${ICON[tone]}</svg></div></div>`;
  }
  function render(r) {
    const tone = E.CATEGORY[r.category].tone, [h, sub] = VERDICT[r.category];
    const evidenceLabel = {
      fake: "Official fake/spurious record match",
      substandard: "Official quality-alert match",
      expired: "Expired date confirmed",
      suspicious: "Manual verification required",
      genuine: "Strong screening evidence",
      likely: "Partial screening evidence",
    }[r.category] || "";
    $("banner").className = "banner " + tone;
    $("verdict").innerHTML = `${ring(r.confidence, tone)}<h2>${esc(h)}</h2><p>${esc(sub)}</p>
      ${evidenceLabel ? `<span class="conf">${esc(evidenceLabel)}</span>` : ""}`;
    const name = (r.evidence.typed && r.evidence.typed.name) || "";
    $("facts").innerHTML = `<div><span>Batch</span><b>${esc(r.batch || "—")}</b></div><div><span>Expiry</span><b>${esc(r.exp || "—")}</b></div>${name ? `<div style="grid-column:1/-1"><span>Medicine</span><b>${esc(name)}</b></div>` : ""}`;
    const nextStep = {
      fake: ["Stop — do not use this medicine", "Keep the pack and bill. Return it to a pharmacist and report the suspected fake medicine."],
      substandard: ["Stop — do not use this batch", "Keep the pack and return it to a pharmacist. This batch matches a government quality alert."],
      expired: ["Do not use expired medicine", "Separate it from usable medicines and ask a pharmacist about safe disposal."],
      suspicious: ["Verify before taking it", "Do not use it until a pharmacist checks the exact product, manufacturer and batch."],
      uncertain: ["One more detail is needed", "Confirm the printed batch number and expiry below to complete the government-record check."],
      genuine: ["Available checks are consistent", "This is screening support, not laboratory proof. Use only as directed by a qualified professional."],
      likely: ["No listed problem was found", "Authenticity is still unconfirmed. Check the seal and printed details before use."],
    }[r.category];
    $("resultAction").className = `card result-action ${tone}`;
    $("resultAction").innerHTML = `<div class="action-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[tone]}</svg></div><div><h3>${esc(nextStep[0])}</h3><p>${esc(nextStep[1])}</p></div>`;
    const extracted = A.extract(r.evidence.text);
    if (!$("composition").value || r !== last) $("composition").value = extracted || name;
    $("altList").replaceChildren();
    $("useSummary").hidden = !extracted;
    $("useSummary").innerHTML = extracted ? `<strong>Common use</strong><span class="alt-meta">${esc(A.describeUse({ name: extracted }))}</span>` : "";
    if (extracted) {
      $("altList").innerHTML = `<div class="alt-item"><strong>Finding same-composition options…</strong><span class="alt-meta">Checking ingredients, strength and dosage form in the bundled PMBI catalogue.</span></div>`;
      void findAlternatives(extracted);
    }

    const reviewPhoto = !!r.thumb && !r.photoConfirmed;
    const needBatch = !!r.thumb && (reviewPhoto || !r.batch || r.needsReview);
    const needExp = !!r.thumb && (reviewPhoto || !r.exp || r.needsReview);
    $("dateChoices").replaceChildren();
    $("fix").hidden = !needBatch && !needExp;
    if (!$("fix").hidden) {
      $("fixImg").src = r.thumbLarge || r.thumb;
      $("fixBatch").hidden = !needBatch; $("fixExp").hidden = !needExp;
      if (reviewPhoto) {
        $("fixBatch").value = r.batch || r.suggestedBatch || "";
        $("fixExp").value = r.exp || r.suggestedExp || "";
      }
      if (needExp) {
        const dates = new Set();
        for (const match of r.evidence.text.matchAll(/\b(?:0?[1-9]|1[0-2])\s*\/\s*20\d{2}\b/g)) {
          const date = E.parseDate(match[0]);
          if (date) dates.add(String(date.month).padStart(2, "0") + "/" + date.year);
        }
        for (const date of dates) {
          const button = document.createElement("button");
          button.type = "button";
          button.className = "btn ghost";
          button.textContent = date;
          button.onclick = () => { $("fixExp").value = date; };
          $("dateChoices").append(button);
        }
      }
      $("fixLabel").textContent = r.evidence.ocrFailed ? "Automatic text reading could not finish on this device. Enter the batch number and expiry printed on the pack:"
        : reviewPhoto || r.needsReview ? "Compare the batch and expiry with the photo. Select or enter the printed expiry:"
        : needBatch && needExp ? "Couldn't read the batch number and expiry. Type them from the pack:"
        : needBatch ? "Couldn't read the batch number. Type it from the pack:" : "Couldn't read the expiry date. Type it from the pack:";
    }
    $("rows").innerHTML = r.rows.map((x) => `<div class="tile ${x.tone}"><div class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TILE_ICON[x.id] || TILE_ICON.records}</svg></div>
      <div class="t">${ROW[x.id]}</div><div class="v">${esc(rowText(x)[0])}</div></div>`).join("");
    $("details").innerHTML = r.rows.map((x) => `<p><b>${ROW[x.id]}.</b> ${esc(rowText(x)[1])}</p>`).join("")
      + `<p><b>How the verdict works.</b> Any red flag (an official fake or substandard listing, an expired or impossible date, or a QR code that contradicts the print) decides immediately. Otherwise evidence consistency adds up: batch checked against ${r.index ? (r.index.counts.fake + r.index.counts.substandard).toLocaleString("en-IN") : "the"} government records (35), valid expiry (20), licence no. printed (15), manufacturer named (10), QR matches (15), crisp print (5). A high score means the visible details agree; it does not prove the contents.</p>`
      + `<p><b>Remember.</b> MediScan is a screening tool, not a lab test. A perfect copy of genuine packaging can only be caught when its batch is on an official list. If anything looks wrong, ask your pharmacist.</p>`
      + (r.evidence.engine ? `<p><b>Read by</b> ${esc(r.evidence.engine)} from ${r.evidence.photos} photo${r.evidence.photos === 1 ? "" : "s"} in ${r.evidence.secs} s.</p>` : "")
      + (r.evidence.text ? `<pre>${esc(r.evidence.text.trim())}</pre>` : "");
    $("details").hidden = true; $("moreBtn").textContent = "Show details"; $("moreBtn").setAttribute("aria-expanded", "false");
  }
  async function findAlternatives(requestedQuery) {
    const query = typeof requestedQuery === "string" ? requestedQuery.trim() : $("composition").value.trim();
    if (!query) return toast("Enter the full generic composition printed on the pack");
    const data = productCatalog || await catalog;
    if (!data) return toast("The official product catalogue is unavailable right now");
    if ($("composition").value.trim() !== query) return;
    const matches = A.search(query, data.products);
    if (!matches.length) {
      $("altList").innerHTML = `<div class="alt-item"><strong>No exact option in the bundled PMBI catalogue</strong><span class="alt-meta">This can happen with long supplement formulas or incomplete OCR. Enter every ingredient, strength and dosage form exactly as printed, or try one of the tested examples above.</span></div>`;
      return;
    }
    const safe = matches.filter((x) => x.level !== "compare");
    const shown = safe.length ? safe : matches;
    $("altList").innerHTML = (safe.length ? "" : `<div class="alt-item"><strong>Possible catalogue matches only</strong><span class="alt-meta">These are search matches, not confirmed substitutes. Compare all ingredients with a pharmacist.</span></div>`) + shown.map((x) => {
      const p = x.product, price = Number(p.mrp) > 0 ? `₹${Number(p.mrp).toFixed(2)} listed MRP` : "MRP being updated";
      const label = x.level === "exact" ? "Exact wording" : x.level === "same" ? "Same composition match" : "Compare carefully";
      return `<article class="alt-item"><span class="match ${x.level}">${label}</span><strong>${esc(p.name)}</strong><span class="alt-meta"><b>Common use:</b> ${esc(A.describeUse(p))}</span><div class="line"><span>${esc(p.pack || "Pack not listed")}</span><span>${esc(price)}</span><span>PMBI code ${esc(p.code)}</span></div><span class="alt-meta">${esc(x.why)} • Confirm the exact composition and local stock.</span></article>`;
    }).join("");
  }
  $("findAlternatives").onclick = () => findAlternatives();
  $("alternativeSamples").onclick = (event) => {
    const sample = event.target.closest("[data-composition]");
    if (!sample) return;
    $("composition").value = sample.dataset.composition;
    void findAlternatives(sample.dataset.composition);
  };
  $("fix").onsubmit = (e) => {
    e.preventDefault();
    const batch = $("fixBatch").value.trim(), exp = $("fixExp").value.trim();
    if (exp && !E.parseDate(exp)) return toast("Expiry should look like 09/2027");
    if (!batch && !exp) return $("fixBatch").focus();
    const ev = { ...last.evidence, typed: { ...(last.evidence.typed || {}), ...(batch && { batch }), ...(exp && { exp }) } };
    last = { ...last, ...E.decide(ev, last.index), evidence: ev, photoConfirmed: !!batch && !!exp };
    render(last); renderPythonCheck(last); window.scrollTo(0, 0);
  };
  $("moreBtn").onclick = () => { const d = $("details"); d.hidden = !d.hidden; $("moreBtn").textContent = d.hidden ? "Show details" : "Hide details"; $("moreBtn").setAttribute("aria-expanded", String(!d.hidden)); };
  $("againBtn").onclick = () => { show("home"); startNew(); openCamera(); };
  $("backBtn").onclick = () => show("home");
  $("shareBtn").onclick = async () => {
    const r = last; if (!r) return;
    const text = [`MediScan: ${VERDICT[r.category][0]}`, r.batch && `Batch ${r.batch}${r.exp ? `, exp ${r.exp}` : ""}`, ...r.rows.map((x) => `• ${ROW[x.id]}: ${rowText(x)[1]}`)].filter(Boolean).join("\n");
    try { if (navigator.share) return await navigator.share({ title: "MediScan result", text }); } catch (e) { if (e.name === "AbortError") return; }
    try { await navigator.clipboard.writeText(text); toast("Result copied"); } catch (_) { toast("Couldn't share on this device"); }
  };

  // ---------------------------------------------------------------- typed batch
  $("typeBtn").onclick = () => { $("typeSheet").hidden = false; setTimeout(() => $("tBatch").focus(), 50); };
  $("typeCancel").onclick = () => ($("typeSheet").hidden = true);
  $("typeSheet").onclick = (e) => { if (e.target === $("typeSheet")) $("typeSheet").hidden = true; };
  $("typeForm").onsubmit = (e) => {
    e.preventDefault();
    const typed = { batch: $("tBatch").value.trim(), exp: $("tExp").value.trim(), name: $("tName").value.trim() };
    if (typed.exp && !E.parseDate(typed.exp)) { toast("Expiry should look like 03/2027"); return; }
    $("typeSheet").hidden = true;
    check({ typed });
  };

  $("scanBtn").onclick = () => { startNew(); openCamera(); };
  $("camClose").onclick = () => { closeCamera(); if (sides.length) $("sideSheet").hidden = false; }; // keep the front photo
  if (location.hash && location.hash !== "#home") history.replaceState(null, "", "#home");
  // Shareable check link: ?batch=BDS25003&exp=01/2027&name=Sporlac
  const q = new URLSearchParams(location.search);
  if (q.get("batch")) check({ typed: { batch: q.get("batch"), exp: q.get("exp") || "", name: q.get("name") || "" } });
})();

// Opened by double-clicking index.html: the OCR models can't load from file://, and reading falls
// back to the much weaker Tesseract. Say so plainly instead of giving poor results silently.
if (location.protocol === "file:" && !window.MediScanAndroid) {
  document.body.insertAdjacentHTML("afterbegin",
    '<div style="position:fixed;top:0;left:0;right:0;z-index:99;background:#b91c1c;color:#fff;padding:10px 14px;font:600 14px/1.4 system-ui;text-align:center">' +
    "Text reading needs the app to be served. Close this page and double-click START_MEDISCAN.bat in the MediScan-AI folder.</div>");
}


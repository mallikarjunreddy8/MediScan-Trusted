/*
 * MediScan decision engine (pure functions, unit-tested in tests.html).
 *
 * Evidence, strongest first:
 *   1. Official records  – CDSCO public lists of batches declared SPURIOUS (fake) or NOT OF STANDARD QUALITY
 *   2. Printed dates      – expired packs
 *   3. Code vs print      – a QR/DataMatrix whose batch or expiry disagrees with the printed one
 *   4. Packaging AI       – image model trained on real genuine/counterfeit pack photos
 * Category = the strongest evidence found. Works with or without a QR code.
 */
(function (global) {
  "use strict";

  const CATEGORY = {
    fake: { rank: 5, tone: "bad" },          // officially spurious batch, or code contradicts print
    substandard: { rank: 4, tone: "bad" },   // officially NSQ batch
    expired: { rank: 3, tone: "bad" },
    suspicious: { rank: 2, tone: "warn" },   // packaging AI says counterfeit-looking, or a weaker red flag
    genuine: { rank: 1, tone: "good" },
    uncertain: { rank: 0, tone: "neutral" },
  };

  // ---------------------------------------------------------------- reading the label
  const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
  const up = (t) => String(t || "").toUpperCase().replace(/[‘’]/g, "'").replace(/[ \t]+/g, " ");

  /** Pack dates: 03/2025, 03/25, 01/03/2025, MAR.2025, MAR 25, MAR-2025 -> {month, year} */
  function parseDate(token) {
    const t = String(token || "").toUpperCase().replace(/\s+/g, "");
    let m = t.match(/^\d{1,2}[\/.\-](\d{1,2})[\/.\-](\d{2,4})$/) || t.match(/^(\d{1,2})[\/.\-](\d{2,4})$/), month, year;
    if (m) { month = +m[1]; year = +m[2]; }
    else if ((m = t.match(/^([A-Z]{3})[A-Z]*[\/.\-]?(\d{2,4})$/))) { month = MONTHS.indexOf(m[1]) + 1; year = +m[2]; }
    else return null;
    if (year < 100) year += 2000;
    return month >= 1 && month <= 12 && year > 1990 && year < 2100 ? { month, year } : null;
  }
  const DATE = String.raw`(\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4}|\d{1,2}[\/.\-]\d{2,4}|[A-Z]{3}[A-Z]*[\s.\-\/]?\d{2,4})`;
  function findDate(text, labels) {
    const re = new RegExp(String.raw`(?:${labels})[^A-Z0-9]{0,8}` + DATE, "g");
    let m;
    while ((m = re.exec(text))) { const d = parseDate(m[1]); if (d) return { ...d, raw: m[1].trim() }; }
    return null;
  }

  /** Batch, dates and words a pack carries, from OCR text. Tolerant of common OCR noise. */
  function readLabel(raw) {
    const text = up(raw);
    const b = text.match(/\b(?:B\.?\s?NO|BATCH\s*NO|BATCH|LOT\s*NO|LOT\b)[\s.:\-#]*([A-Z0-9][A-Z0-9\-\/]{2,15})/);
    const lic = text.match(/(?:MFG\.?\s*LIC|M\.?\s?L|D\.?\s?L|LIC(?:ENCE|ENSE)?)\.?\s*N[O0]\.?\s*[:.\-]*\s*([A-Z0-9][A-Z0-9\/\-.]{2,20}[A-Z0-9])/);
    return {
      batch: b ? b[1] : "",
      licence: lic ? lic[1] : "",
      maker: /MANUFACTURED|MFD\.?\s*BY|MFG\.?\s*BY|MARKETED\s*BY|MKTD|PVT\.?\s*LTD|\(P\)\s*LTD|LIMITED|\bLTD\b/.test(text),
      mfg: findDate(text, String.raw`MFG\.?\s*DATE|MFD\.?\s*(?:ON)?|MFG\.?|MANUFACTURING\s*DATE|M\.D\.?`),
      exp: findDate(text, String.raw`EXP\.?\s*DATE|EXPIRY\s*DATE|EXPIRY|EXP\.?|USE\s*BEFORE|E\.D\.?`),
      words: new Set(text.split(/[^A-Z0-9]+/).filter((w) => w.length >= 4 && !/^\d+$/.test(w))),
    };
  }

  // ---------------------------------------------------------------- codes (QR / DataMatrix / barcode)
  function parseCode(raw) {
    const s = String(raw || "").trim(), out = { raw: s };
    const gs1 = {}; let m; const re = /\((\d{2,4})\)([^()]+)/g;
    while ((m = re.exec(s))) gs1[m[1]] = m[2].trim();
    if (!Object.keys(gs1).length && /^(\][A-Za-z]\d)?01\d{14}/.test(s)) {
      let r = s.replace(/^\][A-Za-z]\d/, "");
      while (r.length) {
        const ai = r.slice(0, 2);
        if (ai === "01") { gs1["01"] = r.slice(2, 16); r = r.slice(16); }
        else if (ai === "17" || ai === "11") { gs1[ai] = r.slice(2, 8); r = r.slice(8); }
        else if (ai === "10" || ai === "21") { const e = r.indexOf("\x1d", 2); gs1[ai] = e < 0 ? r.slice(2) : r.slice(2, e); r = e < 0 ? "" : r.slice(e + 1); }
        else break;
      }
    }
    const ymd = (v) => (/^\d{6}$/.test(v || "") ? { month: +v.slice(2, 4), year: 2000 + +v.slice(0, 2) } : null);
    if (gs1["10"]) out.batch = gs1["10"];
    if (gs1["17"]) out.exp = ymd(gs1["17"]);
    if (out.batch || out.exp || gs1["01"]) return out;
    for (const part of s.split(/[\n;|]+/)) { // "Batch No: X" style text codes (Indian Schedule H2 QR codes)
      const kv = part.match(/^\s*([^:=]{2,40})\s*[:=]\s*(.+)$/);
      if (!kv) continue;
      if (/BATCH|LOT/i.test(kv[1])) out.batch = kv[2].trim();
      else if (/EXP/i.test(kv[1])) out.exp = parseDate(kv[2]) || out.exp;
    }
    return out;
  }

  const normBatch = (v) => String(v || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  // Characters OCR confuses on printed batch numbers fold to one symbol, so "CCV-A82" read from a strip
  // still finds a listing of "CCV-A02". Hits are then graded by brand words, so the looser key is safe.
  const ocrFold = (v) => normBatch(v).replace(/[OQDB8]/g, "0").replace(/[IL]/g, "1").replace(/S/g, "5").replace(/Z/g, "2").replace(/G/g, "6");

  // ---------------------------------------------------------------- official records
  /** Index of the CDSCO list by normalised batch number (exact and OCR-folded). */
  function indexAlerts(data) {
    const exact = new Map(), folded = new Map();
    for (const a of (data && data.alerts) || []) {
      if (!a.key || a.key.length < 3) continue;
      (exact.get(a.key) || exact.set(a.key, []).get(a.key)).push(a);
      const f = ocrFold(a.key);
      (folded.get(f) || folded.set(f, []).get(f)).push(a);
    }
    return { exact, folded, updated: data && data.updated, counts: data && data.counts };
  }

  /**
   * Looks a batch up. A listed batch number alone is not enough (short numbers repeat across
   * companies), so each hit is graded by how many of its brand/product words are on the pack.
   * Returns {entry, strength: "confirmed" | "possible"} or null.
   */
  function lookupBatch(index, batch, packWords) {
    if (!index || !batch) return null;
    const k = normBatch(batch);
    if (k.length < 3) return null;
    const hits = index.exact.get(k) || index.folded.get(ocrFold(k)) || [];
    if (!hits.length) return null;
    const scored = hits.map((e) => {
      const names = up(`${e.brand} ${e.product}`).split(/[^A-Z0-9]+/).filter((w) => w.length >= 4 && !/^(TABLETS?|CAPSULES?|INJECTION|SYRUP|ORAL|SUSPENSION|SOLUTION|USP|WITH)$/.test(w));
      const overlap = names.filter((w) => packWords.has(w)).length;
      return { entry: e, overlap, names: names.length };
    }).sort((a, b) => b.overlap - a.overlap || (b.entry.type === "fake") - (a.entry.type === "fake"));
    const best = scored[0];
    return { entry: best.entry, strength: best.overlap >= 1 ? "confirmed" : "possible", others: hits.length - 1 };
  }

  // ---------------------------------------------------------------- decision
  const monthsBetween = (a, b) => (b.year - a.year) * 12 + (b.month - a.month);
  const fmt = (d) => (d ? `${MONTHS[d.month - 1].charAt(0)}${MONTHS[d.month - 1].slice(1).toLowerCase()} ${d.year}` : "");

  /**
   * evidence: {
   *   text: OCR text of all photos, codes: [decoded strings],
   *   ai: {pFake, genuineThr, fakeThr} | null   (packaging model output)
   *   typed: {batch, exp, name} | null          (what the user typed instead of / in addition to photos)
   * }
   * Returns {category, headline facts, evidence rows}.
   */
  function decide(evidence, index, today = new Date()) {
    const label = readLabel(evidence.text || "");
    const typed = evidence.typed || {};
    if (typed.name) up(typed.name).split(/[^A-Z0-9]+/).filter((w) => w.length >= 4).forEach((w) => label.words.add(w));
    const now = { month: today.getMonth() + 1, year: today.getFullYear() };
    const scannedExp = label.exp;
    const dateConflict = !typed.exp && scannedExp && label.mfg
      && (monthsBetween(now, label.mfg) > 0 || monthsBetween(label.mfg, scannedExp) <= 0);
    const needsReview = !!dateConflict && !(typed.batch && typed.exp);
    const batch = typed.batch || (needsReview ? "" : label.batch);
    const exp = (typed.exp && parseDate(typed.exp)) || (needsReview ? null : scannedExp);
    const rows = [];
    let category = "uncertain";
    const raise = (c) => { if (CATEGORY[c].rank > CATEGORY[category].rank) category = c; };

    // 1. official records
    const hit = lookupBatch(index, batch, label.words);
    if (hit && hit.strength === "confirmed") {
      raise(hit.entry.type === "fake" ? "fake" : "substandard");
      rows.push({ id: "records", tone: "bad", key: hit.entry.type === "fake" ? "rec.fake" : "rec.nsq", p: { batch, ...hit.entry } });
    } else if (hit) {
      raise("suspicious");
      rows.push({ id: "records", tone: "warn", key: "rec.possible", p: { batch, ...hit.entry } });
    } else if (batch) {
      rows.push({ id: "records", tone: index ? "good" : "neutral", key: index ? "rec.clear" : "rec.offline", p: { batch, updated: index && index.updated } });
    } else rows.push({ id: "records", tone: "neutral", key: "rec.noBatch", p: {} });

    // 2. dates
    if (exp) {
      const left = monthsBetween(now, exp);
      if (left < 0) { raise("expired"); rows.push({ id: "expiry", tone: "bad", key: "exp.expired", p: { exp: fmt(exp) } }); }
      // A future or after-expiry manufacturing date is impossible on a genuine pack, but one misread digit
      // (6 read as 8) produces the same thing, so a date read from a photo only flags it for the user to check;
      // the verdict rests on the expiry, which is valid.
      // A date typed or confirmed by the user overrides an uncertain OCR manufacturing date.
      else if (!typed.exp && label.mfg && (monthsBetween(now, label.mfg) > 0 || monthsBetween(label.mfg, exp) <= 0)) rows.push({ id: "expiry", tone: "warn", key: "exp.futureMfg", p: { mfg: fmt(label.mfg), exp: fmt(exp) } });
      else rows.push({ id: "expiry", tone: left <= 3 ? "warn" : "good", key: left <= 3 ? "exp.soon" : "exp.ok", p: { exp: fmt(exp), left } });
    } else if (dateConflict) rows.push({ id: "expiry", tone: "warn", key: "exp.futureMfg", p: { mfg: fmt(label.mfg), exp: fmt(scannedExp) } });
    else rows.push({ id: "expiry", tone: "neutral", key: "exp.none", p: {} });

    // 3. code vs print (only when the pack has a code; packs without one are not penalised)
    const codes = (evidence.codes || []).map(parseCode);
    const code = codes.find((c) => c.batch || c.exp) || codes[0];
    if (code) {
      const badBatch = code.batch && batch && ocrFold(code.batch) !== ocrFold(batch);
      const badExp = code.exp && exp && (code.exp.month !== exp.month || code.exp.year !== exp.year);
      if (badBatch || badExp) { raise("fake"); rows.push({ id: "code", tone: "bad", key: "code.mismatch", p: { codeBatch: code.batch, batch, codeExp: fmt(code.exp), exp: fmt(exp) } }); }
      else rows.push({ id: "code", tone: code.batch || code.exp ? "good" : "neutral", key: code.batch || code.exp ? "code.match" : "code.noData", p: {} });
      // a code's batch is printed exactly, so use it for the records check if OCR missed the batch
      if (!batch && code.batch) {
        const h2 = lookupBatch(index, code.batch, label.words);
        if (h2) { raise(h2.strength === "confirmed" ? (h2.entry.type === "fake" ? "fake" : "substandard") : "suspicious");
          rows[0] = { id: "records", tone: h2.strength === "confirmed" ? "bad" : "warn", key: h2.strength === "confirmed" ? (h2.entry.type === "fake" ? "rec.fake" : "rec.nsq") : "rec.possible", p: { batch: code.batch, ...h2.entry } }; }
        else if (index) rows[0] = { id: "records", tone: "good", key: "rec.clear", p: { batch: code.batch, updated: index.updated } };
      }
    } // no code: normal for most medicines, nothing to show and nothing counted against the pack

    // 4. packaging AI (only when a trained model is loaded)
    const ai = evidence.ai;
    if (ai && typeof ai.pFake === "number") {
      const pct = Math.round(ai.pFake * 100);
      if (ai.pFake >= ai.fakeThr) { raise("suspicious"); rows.push({ id: "ai", tone: "bad", key: "ai.fake", p: { pct } }); }
      else if (ai.pFake < ai.genuineThr) rows.push({ id: "ai", tone: "good", key: "ai.genuine", p: { pct: 100 - pct } });
      else rows.push({ id: "ai", tone: "warn", key: "ai.unsure", p: { pct } });
    }

    // 5. government free-supply stock ("Not for sale") found in a shop is illegally diverted, even if genuine
    const T = up(evidence.text || "");
    if (/G[O0]V[A-Z]{0,9}\.?\s*(?:OF\s+\w+\s+)?SUPP?LY|N[O0]T\s+F[O0][RX]\s+S[A4][L1]E|N[O0]T\s+T[O0]\s+BE\s+S[O0]LD|F[O0]R\s+G[O0]VT\.?\s+USE|FREE\s+SUPP?LY/.test(T))
      rows.push({ id: "supply", tone: "warn", key: "supply.govt", p: {} });
    if (/DIETARY\s+SUPPLEMENT|NOT\s+FOR\s+MEDICINAL\s+USE|\bFSSAI\b/.test(T))
      rows.push({ id: "productType", tone: "warn", key: "type.supplement", p: {} });

    // 6. labelling a genuine Indian pack must carry
    if (label.licence) rows.push({ id: "licence", tone: "good", key: "lic.ok", p: { lic: label.licence } });
    else if (evidence.text) rows.push({ id: "licence", tone: "neutral", key: "lic.none", p: {} });

    // ---- confidence that the pack is genuine: add up independent positive evidence ----
    // Red flags above decide by themselves; this only runs when nothing is wrong.
    let trust = 0;
    const checked = !!(batch || (code && code.batch)) && !!index && !rows.some((r) => r.id === "records" && r.tone !== "good");
    if (checked) trust += 35;                                                        // batch verified against official records
    if (exp && monthsBetween(now, exp) >= 0) trust += 20;                            // valid expiry
    if (label.licence) trust += 15;                                                  // manufacturing licence no. printed
    if (label.maker) trust += 10;                                                    // manufacturer named
    if (code && rows.some((r) => r.id === "code" && r.tone === "good")) trust += 15; // QR agrees with print
    if ((evidence.ocrConf || 0) >= 85) trust += 5;                                   // clean, crisp printing
    if (ai && typeof ai.pFake === "number" && ai.pFake < ai.genuineThr) trust += 10; // packaging model agrees
    trust = Math.min(100, trust);
    if (category === "uncertain" || category === "genuine") {
      if (checked && trust >= 70) category = "genuine";
      else if (checked && trust >= 50) category = "likely";
      else category = "uncertain";
    }
    const confidence = { fake: 99, substandard: 99, expired: 99, suspicious: 60 }[category] ?? trust;

    return {
      category, confidence, trust, batch: batch || (code && code.batch) || "", exp: exp ? fmt(exp) : "", rows, code: !!code,
      needsReview, suggestedBatch: needsReview ? label.batch : "", suggestedExp: needsReview ? fmt(scannedExp) : "",
    };
  }

  CATEGORY.likely = { rank: 1, tone: "good" };
  global.MSEngine = { decide, readLabel, parseDate, parseCode, indexAlerts, lookupBatch, normBatch, ocrFold, CATEGORY };
})(typeof window !== "undefined" ? window : globalThis);

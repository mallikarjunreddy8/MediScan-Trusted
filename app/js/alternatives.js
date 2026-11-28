/* Same-composition catalogue search. Product availability is never inferred. */
(function () {
  "use strict";
  const STOP = new Set(("and with each contains contain composition approx ip bp usp film coated sustained extended release " +
    "tablet tablets capsule capsules injection syrup suspension cream ointment drops solution powder sachet softgel " +
    "the for of per oral use mg mcg gm g ml iu units").split(/\s+/));

  function norm(s) {
    return String(s || "").toLowerCase()
      .replace(/[μµ]g/g, "mcg").replace(/\bug\b/g, "mcg")
      .replace(/(\d)\s*(mg|mcg|g|gm|ml|iu)\b/g, "$1$2")
      .replace(/\btablets?\b/g, "tablet").replace(/\bcapsules?\b/g, "capsule")
      .replace(/\binjections?\b/g, "injection").replace(/[^a-z0-9.]+/g, " ").trim();
  }
  function doseSet(s) { return new Set(norm(s).match(/\b\d+(?:\.\d+)?(?:mg|mcg|g|gm|ml|iu)\b/g) || []); }
  function words(s) { return new Set(norm(s).split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w) && !/^\d/.test(w))); }
  function form(s) {
    const n = norm(s);
    return ["tablet", "capsule", "injection", "syrup", "suspension", "cream", "ointment", "drops", "solution", "powder", "sachet", "softgel"].find((x) => n.includes(x)) || "";
  }
  const everyIn = (small, large) => [...small].every((x) => large.has(x));
  const sameSet = (a, b) => a.size === b.size && everyIn(a, b);

  function classify(query, productName) {
    const qn = norm(query), pn = norm(productName);
    const qd = doseSet(query), pd = doseSet(productName), qw = words(query), pw = words(productName);
    const qf = form(query), pf = form(productName);
    if (!qw.size || (qf && pf && qf !== pf)) return null;
    if (qn === pn) return { level: "exact", score: 100, why: "Exact catalogue wording" };
    const allWords = everyIn(qw, pw), allDoses = qd.size ? everyIn(qd, pd) : true;
    if (!allWords || !allDoses) return null;
    const wordCoverage = qw.size / Math.max(qw.size, pw.size);
    if (qd.size && sameSet(qd, pd) && wordCoverage >= .8)
      return { level: "same", score: 90 + Math.round(wordCoverage * 9), why: "Ingredients and strengths match; verify the printed dosage form" };
    return { level: "compare", score: 55 + Math.round(wordCoverage * 30), why: qd.size ? "Contains the searched ingredients/strengths; may include additional ingredients" : "Name match only; enter strengths for a safer comparison" };
  }

  function search(query, products, limit = 8) {
    return (products || []).map((product) => {
      const match = classify(query, product.name);
      return match && { product, ...match };
    }).filter(Boolean).sort((a, b) => b.score - a.score || a.product.name.localeCompare(b.product.name)).slice(0, limit);
  }

  function extract(text) {
    const lines = String(text || "").split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
    const start = lines.findIndex((x) => /composition|each (?:film coated )?(?:tablet|capsule) contains|ingredients/i.test(x));
    if (start < 0) return "";
    const picked = [];
    for (const line of lines.slice(start + 1, start + 13)) {
      if (/recommended|store in|colour|warning|dosage|marketed|manufactured|nutritional/i.test(line)) break;
      if (/(?:\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml|iu))|vitamin|acid|zinc|calcium|paracetamol/i.test(line)) picked.push(line);
    }
    return picked.join(", ").slice(0, 600);
  }

  window.MSAlternatives = { norm, classify, search, extract };
})();

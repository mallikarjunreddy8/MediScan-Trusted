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

  function describeUse(product) {
    const name = norm(product && product.name), group = norm(product && product.group);
    if (/\b(paracetamol|acetaminophen)\b/.test(name)) return "Fever and minor pain such as headache, toothache or body pain.";
    if (/\b(ibuprofen|diclofenac|aceclofenac|naproxen|nimesulide|etoricoxib|indomethacin)\b/.test(name)) return "Pain and inflammation, including joint or muscle pain, when appropriate for the patient.";
    if (/\b(dicyclomine|drotaverine|hyoscine)\b/.test(name)) return "Abdominal cramps caused by bowel or smooth-muscle spasm.";
    if (/\b(pantoprazole|omeprazole|rabeprazole|esomeprazole|lansoprazole)\b/.test(name)) return "Acidity, heartburn and acid reflux.";
    if (/\b(ondansetron|domperidone)\b/.test(name)) return "Nausea and vomiting.";
    if (/\b(cetirizine|levocetirizine|loratadine|fexofenadine)\b/.test(name)) return "Allergy symptoms such as sneezing, itching or a runny nose.";
    if (/\b(metformin|glimepiride|gliclazide|sitagliptin|teneligliptin|voglibose)\b/.test(name)) return "Blood-sugar control in diabetes as prescribed.";
    if (/\b(amoxycillin|amoxicillin|azithromycin|cefixime|cefuroxime|ciprofloxacin|doxycycline|metronidazole)\b/.test(name)) return "Bacterial infections when prescribed for the specific infection.";
    if (/\b(vitamin|zinc|calcium|iron|folic acid|biotin|selenium|multivitamin)\b/.test(name)) return "Nutritional supplementation for the vitamins or minerals listed in the composition.";
    if (/analgesic|antipyretic|anti inflammatory/.test(group)) return "Pain, fever or inflammation, depending on the active ingredient.";
    if (/gastrointestinal/.test(group)) return "A digestive-system condition such as acidity, nausea, cramps or constipation, depending on the active ingredient.";
    if (/supplement|vitamin|mineral|nutraceutical/.test(group)) return "Nutritional supplementation for the listed vitamin, mineral or nutrient.";
    if (/anti diabetic/.test(group)) return "Blood-sugar control in diabetes as prescribed.";
    if (/antibiotic/.test(group)) return "A bacterial infection when prescribed for the specific infection.";
    if (/anti fungal/.test(group)) return "A fungal infection, depending on the dosage form and active ingredient.";
    if (/respiratory/.test(group)) return "A respiratory condition, depending on the active ingredient.";
    if (/cardiovascular/.test(group)) return "A heart or blood-pressure condition as prescribed.";
    if (/central nervous/.test(group)) return "A nervous-system condition as prescribed.";
    if (/derma|dermatology/.test(group)) return "A skin condition, depending on the active ingredient and dosage form.";
    return product && product.group ? `Therapeutic category: ${product.group}.` : "Use depends on the active ingredient and strength printed on the pack.";
  }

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
    if (start < 0) {
      const dosageLine = lines.find((line) =>
        /\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml|iu)\b/i.test(line) &&
        /\b(?:tablet|capsule|injection|syrup|suspension|cream|ointment|drops|solution|powder|sachet|softgel)s?\b/i.test(line) &&
        !/\b(?:batch|b\.?\s*no|mfg|mfd|exp|mrp|lic(?:ence)?\.?\s*no)\b/i.test(line)
      );
      return dosageLine ? dosageLine.slice(0, 300) : "";
    }
    const picked = [];
    for (const line of lines.slice(start + 1, start + 13)) {
      if (/recommended|store in|colour|warning|dosage|marketed|manufactured|nutritional/i.test(line)) break;
      if (/(?:\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml|iu))|vitamin|acid|zinc|calcium|paracetamol/i.test(line)) picked.push(line);
    }
    return picked.join(", ").slice(0, 600);
  }

  window.MSAlternatives = { norm, classify, search, extract, describeUse };
})();

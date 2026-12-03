(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>\"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  let registry = null;
  const loading = fetch("data/demo-registry.json").then((r) => {
    if (!r.ok) throw new Error("registry unavailable");
    return r.json();
  }).then((data) => (registry = data));

  function showResult(result) {
    const box = $("authResult"), p = result.product, r = result.record;
    box.className = `auth-result ${result.tone}`;
    box.hidden = false;
    box.innerHTML = `<h4>${esc(result.title)}</h4><p>${esc(result.detail)}</p>` + (r ? `<dl>
      <dt>Serial</dt><dd>${esc(r.serial)}</dd><dt>Product</dt><dd>${esc(p ? `${p.brand} — ${p.composition}` : r.productId)}</dd>
      <dt>Batch</dt><dd>${esc(r.batch)}</dd><dt>Expiry</dt><dd>${esc(r.exp)}</dd><dt>Supply route</dt><dd>${esc(r.route.join(" → "))}</dd>
      <dt>Signature</dt><dd>${result.signatureValid ? "ECDSA P-256 verified" : "Not verified"}</dd></dl>` : "");
  }

  $("authBtn").onclick = async () => {
    $("authSheet").hidden = false;
    $("authResult").hidden = true;
    try { await loading; } catch (_) { showResult({ tone:"neutral", title:"Demo registry unavailable", detail:"Reload the application and try again." }); }
  };
  $("authCancel").onclick = () => ($("authSheet").hidden = true);
  $("authSheet").onclick = (e) => { if (e.target === $("authSheet")) $("authSheet").hidden = true; };
  document.querySelectorAll("[data-auth-sample]").forEach((button) => button.onclick = async () => {
    await loading;
    $("authCode").value = registry.samples[button.dataset.authSample];
    $("authResult").hidden = true;
  });
  $("authForm").onsubmit = async (e) => {
    e.preventDefault();
    try {
      await loading;
      const result = await MSAuthenticity.verify($("authCode").value, registry, { location: $("authLocation").value });
      showResult(result);
    } catch (error) { showResult({ tone:"neutral", title:"Verification could not run", detail:error.message }); }
  };
  $("authReset").onclick = () => {
    MSAuthenticity.clearHistory();
    $("authResult").hidden = true;
    $("authCode").value = "";
  };
})();

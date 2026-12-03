(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  let reference = null, candidate = null;
  function preview(input, image, assign) {
    input.onchange = () => {
      const file = input.files && input.files[0];
      if (!file) return;
      assign(file); image.src = URL.createObjectURL(file); image.hidden = false;
    };
  }
  preview($("referencePhoto"), $("referencePreview"), (file) => (reference = file));
  preview($("candidatePhoto"), $("candidatePreview"), (file) => (candidate = file));
  $("packageBtn").onclick = () => { $("packageSheet").hidden = false; $("packageResult").hidden = true; };
  $("packageCancel").onclick = () => ($("packageSheet").hidden = true);
  $("packageSheet").onclick = (e) => { if (e.target === $("packageSheet")) $("packageSheet").hidden = true; };
  $("packageForm").onsubmit = async (e) => {
    e.preventDefault();
    const box = $("packageResult");
    if (!reference || !candidate) {
      box.className = "auth-result neutral"; box.hidden = false;
      box.innerHTML = "<h4>Two photos required</h4><p>Add a trusted reference and the package being checked.</p>";
      return;
    }
    try {
      const result = await MSPackaging.compare(reference, candidate);
      const words = result.level === "similar"
        ? ["good", "Packaging looks similar", "The resized colour and layout features are close to the selected reference."]
        : result.level === "mismatch"
          ? ["bad", "Packaging mismatch detected", "The visual difference is large. Check the product, pack version and reference source with a pharmacist."]
          : ["warn", "Manual comparison required", "The images are neither a clear match nor a clear mismatch. Retake both photos under similar lighting."];
      box.className = `auth-result ${words[0]}`; box.hidden = false;
      box.innerHTML = `<h4>${words[1]}</h4><p>${words[2]}</p><dl><dt>Similarity</dt><dd>${result.percent}%</dd><dt>Meaning</dt><dd>Supporting visual evidence only</dd></dl>`;
    } catch (error) {
      box.className = "auth-result neutral"; box.hidden = false;
      box.innerHTML = `<h4>Images could not be compared</h4><p>${error.message}</p>`;
    }
  };
})();

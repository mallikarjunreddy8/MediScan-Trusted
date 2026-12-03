/* Signed serial verification for the synthetic classroom registry. */
(function (global) {
  "use strict";
  const PREFIX = "MEDISCAN1";
  const HISTORY_KEY = "mediscan-demo-scan-history-v1";

  function decode64url(text) {
    const base = text.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((text.length + 3) % 4);
    const bytes = Uint8Array.from(atob(base), (c) => c.charCodeAt(0));
    return bytes;
  }
  function readJson(bytes) { return JSON.parse(new TextDecoder().decode(bytes)); }
  function getHistory(storage) {
    try { return JSON.parse(storage.getItem(HISTORY_KEY) || "[]"); } catch (_) { return []; }
  }
  function putHistory(storage, rows) {
    try { storage.setItem(HISTORY_KEY, JSON.stringify(rows.slice(-100))); } catch (_) {}
  }
  function productMap(registry) { return new Map(registry.products.map((p) => [p.id, p])); }
  function serialMap(registry) { return new Map(registry.serials.map((s) => [s.serial, s])); }

  async function verifySignature(encoded, signature, jwk) {
    const key = await crypto.subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    return crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, signature, new TextEncoder().encode(encoded));
  }

  async function verify(code, registry, options = {}) {
    const value = String(code || "").trim();
    const parts = value.split(".");
    if (parts.length !== 3 || parts[0] !== PREFIX) {
      return { status: "unsupported", tone: "neutral", title: "Not a MediScan signed code", detail: "Use OCR and official batch checks for ordinary package codes." };
    }
    let payload, signature;
    try { payload = readJson(decode64url(parts[1])); signature = decode64url(parts[2]); }
    catch (_) { return { status: "invalid", tone: "bad", title: "Damaged or altered code", detail: "The signed data could not be decoded." }; }
    if (payload.v !== 1 || payload.iss !== registry.issuer.id) {
      return { status: "invalid", tone: "bad", title: "Unknown code issuer", detail: "The code was not issued by this demonstration registry.", payload };
    }
    let signatureValid = false;
    try { signatureValid = await verifySignature(parts[1], signature, registry.issuer.publicKey); } catch (_) {}
    if (!signatureValid) {
      return { status: "invalid", tone: "bad", title: "Digital signature invalid", detail: "The QR contents were changed or were not signed by the registered issuer.", payload, signatureValid: false };
    }

    const record = serialMap(registry).get(payload.serial);
    if (!record) return { status: "unregistered", tone: "warn", title: "Valid signature, unknown serial", detail: "The issuer signed the data, but this serial is absent from the current registry snapshot.", payload, signatureValid: true };
    const fields = ["productId", "batch", "mfg", "exp"];
    const payloadFields = { productId: payload.product, batch: payload.batch, mfg: payload.mfg, exp: payload.exp };
    const mismatch = fields.filter((field) => record[field] !== payloadFields[field]);
    if (mismatch.length) return { status: "registry_mismatch", tone: "bad", title: "Signed data conflicts with registry", detail: `Mismatch in ${mismatch.join(", ")}.`, payload, record, signatureValid: true };

    const product = productMap(registry).get(record.productId) || null;
    const storage = options.storage || global.localStorage;
    const history = options.history || getHistory(storage);
    const earlier = history.filter((x) => x.serial === record.serial);
    const remote = record.remoteScans || [];
    let result;
    if (record.status === "recalled") result = { status: "recalled", tone: "bad", title: "Demo serial recalled", detail: "This synthetic registry record is marked recalled. Do not interpret it as a real medicine recall." };
    else if (record.cloneRisk || remote.length > 1) result = { status: "possible_clone", tone: "bad", title: "Possible cloned serial", detail: "The same demonstration serial has incompatible remote scan events." };
    else if (earlier.length) result = { status: "repeat_scan", tone: "warn", title: "Serial scanned before", detail: `This device previously checked the same serial ${earlier.length} time${earlier.length === 1 ? "" : "s"}. A repeat can be harmless, but repeated use across packs suggests cloning.` };
    else result = { status: "verified", tone: "good", title: "Signed serial verified", detail: "The digital signature, serial record and supply-chain fields agree." };

    if (options.recordScan !== false) {
      history.push({ serial: record.serial, at: new Date().toISOString(), location: options.location || "Location not provided" });
      if (!options.history) putHistory(storage, history);
    }
    return { ...result, payload, record, product, signatureValid: true, previousScans: earlier, remoteScans: remote };
  }

  function clearHistory(storage = global.localStorage) { try { storage.removeItem(HISTORY_KEY); } catch (_) {} }
  global.MSAuthenticity = { verify, clearHistory, getHistory, HISTORY_KEY };
})(typeof window !== "undefined" ? window : globalThis);


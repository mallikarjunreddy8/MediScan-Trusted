/*
 * Generates the synthetic MediScan manufacturer registry used for classroom
 * demonstrations. None of these records describe a marketed medicine.
 *
 * The private key stays in tools/demo-private-key.pem (gitignored). The web
 * app receives only the public key and signed sample codes.
 */
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, "app", "data", "demo-registry.json");
const PRIVATE_KEY = path.join(__dirname, "demo-private-key.pem");

const products = [
  { id: "DMP-PARA500", brand: "DemoRelief 500", composition: "Paracetamol Tablets IP 500 mg", maker: "MediScan Demo Labs", licence: "DEMO-LIC-001" },
  { id: "DMP-CET10", brand: "DemoAller 10", composition: "Cetirizine Hydrochloride Tablets IP 10 mg", maker: "MediScan Demo Labs", licence: "DEMO-LIC-001" },
  { id: "DMP-CALD3", brand: "DemoCal D3", composition: "Calcium 500 mg and Vitamin D3 250 IU Tablets", maker: "Campus Pharma Simulator", licence: "DEMO-LIC-002" },
];

const serials = [
  { serial: "MSD-P500-000001", productId: "DMP-PARA500", batch: "DMP-P26A", mfg: "2026-06", exp: "2028-05", status: "active", route: ["MediScan Demo Labs", "North Demo Distributor", "Campus Pharmacy"] },
  { serial: "MSD-P500-000002", productId: "DMP-PARA500", batch: "DMP-P26A", mfg: "2026-06", exp: "2028-05", status: "active", route: ["MediScan Demo Labs", "North Demo Distributor", "Campus Pharmacy"] },
  { serial: "MSD-CET10-000001", productId: "DMP-CET10", batch: "DMP-C26B", mfg: "2026-07", exp: "2028-06", status: "active", route: ["MediScan Demo Labs", "Central Demo Distributor", "Training Pharmacy"] },
  { serial: "MSD-CALD3-000001", productId: "DMP-CALD3", batch: "DMP-D26C", mfg: "2026-08", exp: "2028-07", status: "recalled", route: ["Campus Pharma Simulator", "College Demo Store"] },
  { serial: "MSD-P500-CLONED", productId: "DMP-PARA500", batch: "DMP-P26A", mfg: "2026-06", exp: "2028-05", status: "active", cloneRisk: true, route: ["MediScan Demo Labs", "North Demo Distributor", "Campus Pharmacy"], remoteScans: [
    { at: "2026-11-28T09:10:00+05:30", location: "Delhi demo node" },
    { at: "2026-11-28T09:14:00+05:30", location: "Bengaluru demo node" }
  ] },
];

function b64url(value) { return Buffer.from(value).toString("base64url"); }
function payloadFor(row) {
  return { v: 1, iss: "mediscan-demo", serial: row.serial, product: row.productId, batch: row.batch, mfg: row.mfg, exp: row.exp };
}

let privateKey;
if (fs.existsSync(PRIVATE_KEY)) {
  privateKey = crypto.createPrivateKey(fs.readFileSync(PRIVATE_KEY));
} else {
  const pair = crypto.generateKeyPairSync("ec", { namedCurve: "P-256" });
  privateKey = pair.privateKey;
  fs.writeFileSync(PRIVATE_KEY, privateKey.export({ type: "pkcs8", format: "pem" }), { mode: 0o600 });
}
const publicKey = crypto.createPublicKey(privateKey);

function signCode(row) {
  const encoded = b64url(JSON.stringify(payloadFor(row)));
  const signature = crypto.sign("sha256", Buffer.from(encoded), { key: privateKey, dsaEncoding: "ieee-p1363" });
  return `MEDISCAN1.${encoded}.${signature.toString("base64url")}`;
}

const signed = serials.map((row) => ({ ...row, code: signCode(row) }));
const tampered = signed[0].code.replace("MEDISCAN1.", "MEDISCAN1.X");
const registry = {
  schema: 1,
  generatedAt: new Date().toISOString(),
  dataClass: "synthetic classroom demonstration",
  warning: "These fictional records demonstrate the verification mechanism and are not government or manufacturer records.",
  issuer: { id: "mediscan-demo", name: "MediScan Classroom Demo Issuer", algorithm: "ECDSA P-256 SHA-256", publicKey: publicKey.export({ format: "jwk" }) },
  products,
  serials: signed,
  samples: {
    valid: signed[0].code,
    duplicateRisk: signed.find((x) => x.cloneRisk).code,
    recalled: signed.find((x) => x.status === "recalled").code,
    tampered
  }
};
fs.writeFileSync(OUT, JSON.stringify(registry, null, 2) + "\n");
console.log(`Generated ${serials.length} signed synthetic serials at ${OUT}`);


"""Independent catalogue, signature, scan history and image agents."""

import base64
import binascii
from collections import Counter
import json
import re
import shutil
import subprocess


def catalogue_agent(query, products, limit=8):
    def normalize(value):
        value = value.lower().replace("μg", "mcg").replace("µg", "mcg")
        value = re.sub(r"(\d)\s+(mg|mcg|g|ml|iu)\b", r"\1\2", value)
        value = re.sub(r"\b(tablet|capsule|injection)s\b", r"\1", value)
        return " ".join(re.findall(r"[a-z0-9]+(?:\.[0-9]+[a-z]*)?", value))

    terms = normalize(query)
    if not terms:
        return []
    forms = {"tablet", "capsule", "injection", "syrup", "suspension", "cream", "drops"}
    tokens = terms.split()
    requested_forms = forms.intersection(tokens)
    composition = " ".join(token for token in tokens if token not in forms)
    has_strength = bool(re.search(r"\d(?:mg|mcg|g|ml|iu)\b", composition))
    matches = []
    for product in products:
        name = normalize(product["name"])
        product_tokens = name.split()
        if requested_forms and not requested_forms.issubset(product_tokens):
            continue
        if name == terms:
            match = "Exact normalized catalogue wording"
        elif has_strength:
            product_composition = " ".join(token for token in product_tokens if token not in forms | {"ip", "bp", "usp"})
            if f" {composition} " not in f" {product_composition} ":
                continue
            match = "Search result for manual composition comparison"
        elif not Counter(tokens) - Counter(product_tokens):
            match = "Search result for manual composition comparison"
        else:
            continue
        matches.append((match, len(product_tokens), {"match": match, **product}))
    matches.sort(key=lambda row: (row[0], row[1], row[2]["name"]))
    return [row[2] for row in matches[:limit]]


def verify_serial(code, registry):
    """Verify a classroom code using the registry's ECDSA P-256 public key."""
    from cryptography.exceptions import InvalidSignature
    from cryptography.hazmat.primitives import hashes
    from cryptography.hazmat.primitives.asymmetric import ec, utils

    def decode(value):
        return base64.b64decode(value + "=" * (-len(value) % 4), altchars=b"-_", validate=True)

    parts = code.strip().split(".")
    if len(parts) != 3 or parts[0] != "MEDISCAN1":
        return {"status": "unsupported", "signature_valid": False}
    _, encoded, signature = parts
    try:
        payload = json.loads(decode(encoded))
        issuer = registry["issuer"]
        if not isinstance(payload, dict) or payload.get("v") != 1 or payload.get("iss") != issuer["id"]:
            return {"status": "unknown issuer or code format", "signature_valid": False}
        signature = decode(signature)
        if len(signature) != 64:
            raise ValueError("Expected a 64-byte raw P-256 signature")
        key = issuer["publicKey"]
        x, y = (int.from_bytes(decode(key[axis]), "big") for axis in ("x", "y"))
        public_key = ec.EllipticCurvePublicNumbers(x, y, ec.SECP256R1()).public_key()
        r, s = (int.from_bytes(signature[index:index + 32], "big") for index in (0, 32))
        public_key.verify(utils.encode_dss_signature(r, s), encoded.encode(), ec.ECDSA(hashes.SHA256()))
    except (ValueError, binascii.Error, InvalidSignature):
        return {"status": "invalid signature or damaged code", "signature_valid": False}

    record = next((row for row in registry["serials"] if row["serial"] == payload.get("serial")), None)
    if record is None:
        return {"status": "unregistered serial", "signature_valid": True}
    fields = {"product": "productId", "batch": "batch", "mfg": "mfg", "exp": "exp"}
    if any(payload.get(a) != record[b] for a, b in fields.items()):
        return {"status": "registry mismatch", "signature_valid": True}
    return {"status": "verified", "signature_valid": True, "record": record}


def history_agent(result, history):
    """Add independent scan-history evidence after signature and registry checks."""
    record = result.get("record")
    if not record:
        return result
    serial = record["serial"]
    repeats = history.get(serial, 0)
    history[serial] = repeats + 1
    if record["status"] == "recalled":
        status = "recalled demo serial"
    elif record.get("cloneRisk") or len(record.get("remoteScans", [])) > 1:
        status = "possible cloned demo serial"
    elif repeats:
        status = "repeat scan"
    else:
        status = "verified"
    return {"status": status, "signature_valid": True, "serial": serial, "previous_scans": repeats}


def packaging_agent(reference_path, candidate_path):
    """Compare mean pixel and color differences on fixed-size images."""
    from PIL import Image, ImageOps, ImageStat

    def features(path):
        with Image.open(path) as image:
            rgb = ImageOps.pad(ImageOps.exif_transpose(image).convert("RGB"), (32, 32), color="white")
            return list(rgb.convert("L").getdata()), ImageStat.Stat(rgb).mean

    gray_a, color_a = features(reference_path)
    gray_b, color_b = features(candidate_path)
    pixel = 1 - sum(abs(a - b) for a, b in zip(gray_a, gray_b)) / (255 * len(gray_a))
    color = 1 - sum(abs(a - b) for a, b in zip(color_a, color_b)) / (255 * len(color_a))
    score = 0.75 * pixel + 0.25 * color
    return {"visual_similarity_percent": round(score * 100),
            "level": "similar" if score >= 0.9 else "mismatch" if score < 0.72 else "review"}


def image_to_text(image_path):
    """Optional OCR adapter. Tesseract performs character recognition locally."""
    executable = shutil.which("tesseract")
    if not executable:
        raise RuntimeError("Tesseract is unavailable. Use --label-file for a text-based demonstration.")
    result = subprocess.run([executable, str(image_path.resolve()), "stdout", "--psm", "11"],
                            capture_output=True, text=True, encoding="utf-8", timeout=60)
    if result.returncode:
        raise RuntimeError(result.stderr.strip() or "Tesseract could not read the image.")
    return result.stdout

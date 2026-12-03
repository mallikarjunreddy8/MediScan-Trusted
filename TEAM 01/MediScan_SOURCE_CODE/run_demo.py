"""Run the Python agents in sequence from the terminal."""

import argparse
import json
from pathlib import Path
from subprocess import TimeoutExpired

from agents import catalogue_agent, history_agent, image_to_text, packaging_agent, verify_serial
from screening import code_fields, decision_agent, perception, record_agent

ROOT = Path(__file__).resolve().parent


def load(filename):
    return json.loads((ROOT / "web" / "data" / filename).read_text(encoding="utf-8"))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group()
    source.add_argument("--label-file", type=Path, help="Use transcribed or OCR text from a file")
    source.add_argument("--image", type=Path, help="Read an image using local Tesseract")
    parser.add_argument("--batch", help="Override the extracted batch")
    parser.add_argument("--expiry", default="", help="Override the extracted expiry")
    parser.add_argument("--code", default="", help="Paste an already decoded package code")
    parser.add_argument("--composition", help="Search the bundled PMBI catalogue")
    parser.add_argument("--signed-demo", action="store_true", help="Run the classroom serial examples")
    parser.add_argument("--compare", type=Path, nargs=2, metavar=("REFERENCE", "CANDIDATE"))
    args = parser.parse_args()
    default_demo = not any((args.label_file, args.image, args.batch, args.expiry, args.code,
                            args.composition, args.signed_demo, args.compare))
    output = {}
    try:
        if default_demo or args.label_file or args.image or args.batch or args.expiry or args.code:
            if args.label_file:
                label = args.label_file.read_text(encoding="utf-8-sig")
            elif args.image:
                label = image_to_text(args.image)
            elif default_demo:
                label = (ROOT / "examples" / "package_label.txt").read_text(encoding="utf-8")
            else:
                label = ""
            fields = perception(label)
            if args.batch:
                fields["batch"] = args.batch
            code_batch, _ = code_fields(args.code)
            records = record_agent(fields["batch"] or code_batch, load("alerts.json")["alerts"])
            output["screening"] = decision_agent(fields, records, expiry_override=args.expiry, code=args.code)
        if default_demo or args.composition:
            query = args.composition or "Paracetamol 500 mg tablet"
            output["catalogue"] = {"query": query, "results": catalogue_agent(query, load("pmbi-products.json")["products"])}
        if args.signed_demo:
            registry = load("demo-registry.json")
            history = {}
            for sample in ("valid", "valid", "duplicateRisk", "recalled", "tampered"):
                outcome = history_agent(verify_serial(registry["samples"][sample], registry), history)
                output.setdefault("signed_demo", []).append({"sample": sample, **outcome})
        if args.compare:
            output["packaging"] = packaging_agent(*args.compare)
    except (OSError, RuntimeError, TimeoutExpired) as error:
        parser.error(str(error))
    print(json.dumps(output, indent=2, ensure_ascii=True))


if __name__ == "__main__":
    main()


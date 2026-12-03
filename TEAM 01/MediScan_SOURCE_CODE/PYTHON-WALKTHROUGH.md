# MediScan Python Logic

A standalone code walkthrough for the MediScan evaluation. Run it in a VS Code terminal with Python 3.10 or newer. The included data files are local copies.

## Run the demonstration

```powershell
py run_demo.py
py run_demo.py --batch 21702S1117 --expiry 07/2022
py run_demo.py --composition "Paracetamol 500 mg tablet"
py supply_chain_demo.py
```

The first command reads the supplied classroom label transcription and runs a catalogue search. The second command uses a historical batch from the bundled snapshot and shows the matching alert alongside the expiry warning. A batch identifier can appear across products. Compare the product and manufacturer before interpreting a hit.

## Read the code one file at a time

1. **run_demo.py** is the entry point. It loads the selected input, calls the agents and prints their output as formatted JSON. Follow the assignments to see the order of the calls.
2. **screening.py** contains the main logic. `perception()` finds candidate fields using regular expressions. `record_agent()` compares normalized batch identifiers with the alert snapshot. `code_fields()` reads already-decoded text or parenthesized GS1 fields. `decision_agent()` compares dates and code fields and returns warnings with reasons. Month-only expiry uses the last day of that month.
3. **agents.py** contains independent checks. `catalogue_agent()` returns catalogue wording matches and candidates to compare. `verify_serial()` checks an ECDSA signature using the bundled public key and then compares the signed fields with the synthetic registry. `history_agent()` counts observations during the demonstration and distinguishes a repeat from a configured clone-risk case. `packaging_agent()` compares a candidate photo with a trusted reference using pixel and mean colour differences.
4. **supply_chain_demo.py** shows the five supply-chain roles using only Python's standard library. Read `run()` to see the manufacturer issue a serial, the counterfeiter copy it, the distributor deliver the packs, the pharmacies store them, and the scanner flag the repeated serial across locations.
5. **simulation/model.py** contains the original Mesa model copied into this folder. **simulation/run.py** runs the repeated experiments. The simulations run separately from package screening.
6. **data/** contains the historical CDSCO-derived alert snapshot (6,890 entries), the PMBI catalogue snapshot (2,453 entries), and the synthetic signed-serial demonstration registry. Catalogue prices are snapshot values.

## Optional demonstrations

```powershell
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe run_demo.py --signed-demo
.\.venv\Scripts\python.exe run_demo.py --compare reference.jpg candidate.jpg
.\.venv\Scripts\python.exe simulation/run.py
```

The core text demo uses the standard library. ECDSA verification uses cryptography, image comparison uses Pillow, and the simulation uses Mesa. For optional image-to-text input, install Tesseract and add the executable to PATH, then run `py run_demo.py --image package.jpg`. Use `--label-file examples/package_label.txt` to demonstrate text extraction without the OCR executable. The `--code` option takes the decoded code text.

## What to say in the viva

“The program extracts candidate fields, searches the local batch records and applies rules to explain the result. Separate functions handle catalogue matches, signatures, scan history and visual similarity. A valid signature protects the signed data, but a copied QR can carry that same valid signature. Mesa lets us study that repeat-scan behavior in a controlled synthetic experiment.”

The output describes package signals and dataset matches. It gives no chemical authenticity verdict or prescription advice. Confirm catalogue products with a pharmacist.

## Walk through one result

| Step | Function | Input | Output to show |
|---|---|---|---|
| 1 | `perception()` | Lines from the example label | Batch `SA/26/250`, expiry `02/2028`, and the supplement flag |
| 2 | `record_agent()` | Batch and alert entries | Matching records, or an empty list for the bundled example label |
| 3 | `decision_agent()` | Extracted fields, records, and today's date | Reasons for each warning and the last-day expiry used for the check |
| 4 | `catalogue_agent()` | A separate composition query | Catalogue product names, pack sizes, categories and listed prices |
| 5 | `verify_serial()` | A sample signed code and the synthetic registry | Signature result and matching registry record |
| 6 | `history_agent()` | Verified record and this run's scan history | First verification, repeat, clone-risk or recall status |
| 7 | `packaging_agent()` | A trusted reference and a candidate photo | Similarity percentage and comparison level |

For the signed demo, the first two inputs are the same code. Both signatures verify. The second run through the history function produces a repeat because the serial was previously observed in this process. The synthetic clone-risk example has a separate preconfigured history flag.

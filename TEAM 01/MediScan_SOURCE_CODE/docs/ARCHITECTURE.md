# MediScan Trusted architecture

## User-facing pipeline

1. The user photographs a package or types a batch number.
2. PaddleOCR reads package text; barcode/QR parsing runs where a code is present.
3. The decision engine checks expiry logic, licence/manufacturer evidence, QR-to-print consistency and CDSCO batch alerts.
4. A separate signed-serial verifier validates the ECDSA P-256 signature, registry fields, status and duplicate-scan history.
5. The packaging module compares a candidate photo with a user-selected trusted reference and reports only visual similarity.
6. The PMBI module searches for exact same-composition catalogue products when the requested medicine is unavailable.
7. The result screen explains each piece of evidence and routes uncertain cases to a pharmacist or laboratory.

## Agent/module responsibilities

- **Perception agent:** image preparation, OCR and code reading.
- **Record agent:** CDSCO fake/substandard batch lookup.
- **Authenticity agent:** signed serial and registry consistency verification.
- **Clone-detection agent:** local/remote repeated-serial evidence.
- **Packaging agent:** supporting reference-image similarity.
- **Alternative agent:** exact composition/strength/form search in the PMBI catalogue.
- **Decision agent:** deterministic evidence fusion and safety-first verdict.
- **Mesa simulation agents:** synthetic manufacturer, counterfeiter, distributor, pharmacy and scanner actors.

The mobile application is deterministic and explainable. The Mesa model is an experiment used to study system behaviour; it does not generate app verdicts.


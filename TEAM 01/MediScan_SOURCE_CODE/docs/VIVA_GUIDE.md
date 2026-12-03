# MediScan Trusted viva guide

## One-minute explanation

MediScan Trusted is an explainable package-screening system. It uses OCR to read batch, manufacturing and expiry details; checks a CDSCO-derived alert snapshot; verifies fictional digitally signed serials; watches for repeated serials; searches exact-composition PMBI catalogue entries; and shows every piece of evidence behind its result. A Mesa simulation demonstrates why a copied valid QR may pass once but becomes suspicious after the same serial is seen again. It is not a laboratory test and never treats a database miss as proof of genuineness.

## Why this is an AI project

The project combines perception, symbolic reasoning and intelligent agents:

1. The perception agent converts package images into candidate text fields.
2. Record, date, authenticity, duplicate and packaging agents evaluate specialised evidence.
3. The decision agent fuses that evidence using explainable red-flag priority rules.
4. The Mesa agent-based model studies behaviour that emerges from supply-chain interactions.

## Three-member explanation split

- Member 1: OCR pipeline, parsing, CDSCO matching and explainable decision rules.
- Member 2: ECDSA signed serials, scan history, WebView app and update mechanism.
- Member 3: Mesa agents, experiments, dataset audit, testing and report evidence.

Every member should still understand the full data flow and the safety boundary.

## Demo order

1. Scan or upload a package and show editable OCR fields.
2. Enter a known listed batch to show decisive official-record evidence.
3. Verify a valid classroom signed code, then scan its clone-risk version.
4. Alter one signed character and show signature failure.
5. Compare two package images and explain why similarity is supporting evidence only.
6. Search for an exact-composition alternative and point out the pharmacist warning.
7. Show the Mesa chart and state clearly that it is synthetic mechanism behaviour, not real accuracy.

## Likely questions

### Can a counterfeiter copy all printed details?

Yes. Packaging text alone cannot prevent that. A per-package signed serial prevents attackers from inventing a new valid code, but an exact copied code still has a valid signature. Cross-device scan history, distribution records and repeated observations are needed to detect the clone. Laboratory testing remains the final route for disputed contents.

### Why not use the old real/fake image classifier?

The audit found only 646 unique images among 2,224 files. Every validation and test image also appeared in training, and class labels were correlated with country/language. The reported 98.7% was therefore leakage-biased and was removed from application verdicts.

### What does a database miss mean?

Only that no matching entry exists in the bundled snapshot. It is weak negative evidence and never proof that a package is genuine.

### Why use Mesa?

Some risks appear only through interaction over time. Mesa makes the manufacturer, counterfeiter, distributor, pharmacy and scanner explicit and repeatable, allowing the team to study when duplicate evidence emerges.

### What is needed for production?

Authorised manufacturer/regulator APIs, a secure server-backed scan service, stable release signing, privacy controls, representative OCR evaluation, physical-device testing and professional/laboratory escalation.

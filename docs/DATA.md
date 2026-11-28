# Data provenance and boundaries

| Data | Role | Classification |
|---|---|---|
| `alerts.json` | Fake and Not-of-Standard-Quality batch lookup | Public CDSCO-derived snapshot |
| `pmbi-products.json` | Same-composition product search | Official PMBI catalogue snapshot |
| `demo-registry.json` | Signed QR, serial status, route and duplicate-scan demonstration | Synthetic classroom data |
| Mesa simulation state/results | Counterfeit-injection experiment | Synthetic generated data |

The project does not use the earlier Kaggle real/fake classifier in app verdicts. An audit found 2,224 files but only 646 unique images; every supplied validation and test image was duplicated in training. The classes also strongly correlate with country and image source. Consequently, the earlier 98.7% result is excluded from the new application and report as a measure of counterfeit detection.

Synthetic records use fictional names beginning with “Demo” or “MediScan” and are visibly labelled in the interface. They must not be described as manufacturer or government records.


# Verified results

## Browser modules

- Medicine decision engine: 26/26 tests passed.
- Signed serial verifier: 8/8 tests passed.
- Packaging-reference comparison: 4/4 tests passed.
- Bundled PaddleOCR smoke test: passed without a network-hosted library or model.
- Integrated home screen: no browser console errors.

## Mesa model

- Five invariant tests passed: unique issuance, exact-copy detection after repeated observation, unknown-code rejection, no-alert clean scenario and fixed-seed reproducibility.
- Scenario experiments use 40 steps and 20 fixed-seed repetitions at three synthetic injection rates.
- Generated files: `simulation/results/scenario_summary.csv`, `scenario_summary.json`, and `sample_run_timeseries.csv`.
- Results describe the synthetic model only and are not real-world diagnostic accuracy.

## Android package

- Gradle `assembleDebug`: successful.
- Package: `com.mediscan.trusted.debug`, version 1.2.0-debug.
- Minimum Android: API 24; target API 36.
- APK Signature Scheme v2 verification: successful.
- APK embeds the OCR engine and models, QR/HEIC readers, local datasets, authenticity and packaging modules, and the complete web UI. No separate runtime files or local server are required.
- SHA-256: `4F080C72A61CDB58F87ACFA58131AA0D578A28374EAD57A59050B2940E0DCB36`.
- Physical-device installation remains to be tested because no ADB device was connected during packaging.

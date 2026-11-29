# Verified results

## Browser modules

- Medicine decision engine: 26/26 tests passed.
- Signed serial verifier: 8/8 tests passed.
- Packaging-reference comparison: 4/4 tests passed.
- Integrated home screen: no browser console errors.

## Mesa model

- Five invariant tests passed: unique issuance, exact-copy detection after repeated observation, unknown-code rejection, no-alert clean scenario and fixed-seed reproducibility.
- Scenario experiments use 40 steps and 20 fixed-seed repetitions at three synthetic injection rates.
- Generated files: `simulation/results/scenario_summary.csv`, `scenario_summary.json`, and `sample_run_timeseries.csv`.
- Results describe the synthetic model only and are not real-world diagnostic accuracy.

## Android package

- Gradle `assembleDebug`: successful.
- Package: `com.mediscan.trusted.debug`, version 1.1.0-debug.
- Minimum Android: API 24; target API 36.
- APK Signature Scheme v2 verification: successful.
- APK embeds `alerts.json`, `pmbi-products.json`, `demo-registry.json`, `authenticity.js`, `packaging.js` and the main web UI.
- SHA-256: `18D2D249294600248AEC61492BEBA023B500301E2BD63A267B30F227CC706D50`.
- Physical-device installation remains to be tested because no ADB device was connected during packaging.

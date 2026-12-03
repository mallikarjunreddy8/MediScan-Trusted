# MediScan implementation
Run **py app.py** from this folder to open the scanner. In VS Code with Python and Python Debugger installed, F5 launches the same file.

## Follow one scan
1. Start at app.py. Python serves the web folder and handles POST /api/screen.
2. Open web/index.html for the camera, upload, manual entry and results screens.
3. Follow check() in web/js/main.js. It collects label text and codes using vision.js, calls engine.js for the browser verdict, then requests the additional Python check.
4. Follow perception(), record_agent() and decision_agent() in screening.py. The Python service checks the local batch records and dates. Its findings appear on the result screen.
5. Inspect web/data for the alerts, catalogue and signed classroom registry. See docs/DATA.md for their origins and limitations.
6. Open web/js/alternatives.js, authenticity.js and packaging.js for the browser catalogue, QR and packaging checks. web/models and web/vendor contain the local OCR resources.

## Explore the rest
- agents.py and run_demo.py expose Python checks through the terminal. PYTHON-WALKTHROUGH.md explains the examples and optional dependencies. The CLI uses web/data.
- supply_chain_demo.py and simulation/ contain the classroom supply-chain demonstrations and Mesa model.
- app/ is the mobile and GitHub Pages frontend. The Android build and Pages workflow use this directory. web/ is the localhost version with the Python integration.
- android/ contains the native Android source, resources and Gradle wrapper. release/ contains the existing 1.3.1 debug APK and its update manifest.
- tools/ contains the catalogue updater, OCR bundle builder and classroom registry generator with its demo-only signing fixture.
- docs/ explains architecture, data, tests and viva topics. Browser test pages are in the frontend folders.
- research/ preserves the earlier classifier experiments, sample photo and alert-data preparation. The historical classifier is excluded from app verdicts. The external Kaggle image collection is described in research/README.md.

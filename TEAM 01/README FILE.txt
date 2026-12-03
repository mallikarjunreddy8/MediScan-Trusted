 
MediScan: A Free On-Device Agent for Detecting Counterfeit, Substandard and Expired Medicines 



A guide to installing, demonstrating and explaining the project

Repository: https://github.com/mallikarjunreddy8/MediScan-Trusted

web page link: https://mallikarjunreddy8.github.io/MediScan-Trusted/features.html

  
The repository is private Sign into a GitHub account that has collaborator access.

1. WHAT THE PROJECT DOES
A user photographs a medicine package or types its batch number. The application reads label text, checks a bundled snapshot of public batch alerts, compares expiry dates and explains which observations produced its result. A batch identifies a production lot; several physical packages may share it. Label screening cannot establish chemical quality or prove where an individual pack was made.

2. INSTALL AND START THE REPOSITORY VERSION (WINDOWS)
Install Python 3 and use a current browser. Download the repository ZIP and extract it, or clone it with Git. Open a terminal in the directory containing app, android and simulation. Run:
  py -3 -m http.server 18128 --bind 127.0.0.1 --directory app
Open http://localhost:18128/ in the browser. Keep the terminal open during the demonstration; Ctrl+C stops it. The standard-library server needs no pip packages. If port 18128 is busy, choose another port in both the command and the URL. If redirected to a directory listing or a 404, check that app/index.html exists relative to the terminal directory.

3. START THE SEPARATE PYTHON DEMONSTRATION
The local MediScan-Full-Implementation folder also has app.py, screening.py and agents.py. Open that folder in VS Code and run:
  py app.py
The launcher opens a localhost URL and prints its port. Its browser scanner calls a local Python endpoint for an additional batch/date check. The Android APK runs the bundled web interface. To demonstrate Python rules without the interface, run:
  py run_demo.py
  py run_demo.py --batch 21702S1117 --expiry 07/2022
  py supply_chain_demo.py
Install the optional Python packages for image comparison, signature checks and Mesa in an isolated environment:
  py -m venv .venv
  .\.venv\Scripts\python.exe -m pip install -r requirements.txt
The repository-only download uses the command in section 2. The app.py launcher belongs to the separate local implementation.

4. SHOW ONE SCAN TO THE EVALUATOR
Choose Upload photo or Scan medicine. Use a clear image of the printed batch and dates. Continue with one photo, or add a second view to include the product name. Review OCR fields and correct any transcription errors. Enter batch no. is useful for showing the decision rules independently of image quality. Enter the expiry as MM/YYYY. Expand the evidence on the result screen to see the record and date decisions. Use the signed-code option for a supported demonstration QR. A standard retail QR may have only a URL.

5. HOW TO FOLLOW THE CODE
app/index.html defines the screens. app/js/main.js handles input, starts a check and presents the evidence. vision.js prepares images and runs local OCR and code reading. engine.js parses fields, indexes the alert snapshot and grades matches. authenticity.js verifies demonstration signatures and serial history. packaging.js compares a candidate with a selected reference image. alternatives.js searches the product catalogue. In the separate Python version, screening.py provides parsing, exact-key lookup and date rules; agents.py provides standalone checks. simulation/model.py models supply-chain actors; simulation/run.py repeats experimental scenarios. Java sources under android/app/src/main/java host the web interface and handle updates.

6. DATA AND INTERPRETATION
app/data/alerts.json holds 6,890 CDSCO-derived alert records in this snapshot. Compare the product and manufacturer when a batch matches. app/data/pmbi-products.json holds 2,453 PMBI catalogue entries. Compare ingredient, strength, form, pack size and recorded price. A catalogue entry does not indicate current stock. app/data/demo-registry.json contains fictional signed serials, recall states and clone examples. The earlier real/fake image training collection is excluded from production verdicts. A high screening score is an evidence summary, not a measured probability of genuineness.

7. REPRODUCIBLE DEMONSTRATION
Input                               Expected screen or observation
Sporlac, BDS25003                   DO NOT USE - listed fake (bundled record match).
Alzomac, 60098                      DO NOT USE - quality alert (bundled NSQ record).
BDS25003 without a matching name    WARNING - verify before use; the number alone is ambiguous.
ZZQ88123, expiry 02/2026            Expired when checked after February 2026.
ZZQ88123, expiry 05/2028            No listed problem found on the reference test date.
Unreadable label, no usable fields  Can't tell yet; request a clearer image or manual entry.
Complete consistent synthetic label Details consistent; origin remains unconfirmed.
These cases use project fixtures and snapshots. QR/print disagreement can also reach the red fake category; inspect the evidence row before claiming a government listing.

8. TESTING
With the section 2 server running, open:
  http://localhost:18128/tests.html
  http://localhost:18128/auth-tests.html
  http://localhost:18128/package-tests.html
Desktop browser rerun on 3 December 2026: 26/26 screening checks, 8/8 signed-serial checks and 4/4 packaging checks passed. These tests cover software behaviour on fixtures; they do not measure field accuracy. The screening suite fixes its comparison date at 17 November 2026. To examine OCR separately, open /ocr-smoke.html. To run the repository Mesa tests from its root:
  py -m venv .venv
  .\.venv\Scripts\python.exe -m pip install -r simulation/requirements.txt
  .\.venv\Scripts\python.exe -m unittest discover -s simulation -p test_model.py
Record the input, expected outcome and evidence displayed when repeating a demonstration.

9. ANDROID AND OFFLINE OPERATION
The release folder contains the classroom APK and update manifest. The Android source can be opened in Android Studio; its Gradle project declares SDK 36. The APK packages the web assets. The browser version needs its initial assets loaded before offline use; desktop localhost still requires the local server for uncached requests. Updates require network access and Android confirmation. Physical-camera response, permissions and scan times must be measured on the target device. For USB testing, enable USB debugging, unlock the tablet, connect a data-capable cable and accept the computer authorization prompt.

10. TEAM
1.Basare Mallikarjun (BL.SC.U4AIE25026): selected the project topic; led conceptualisation and literature research & APP BUILDING.
2.Ashish Bijju Pillai (BL.SC.U4AIE25004): coding and interface design.
3.T Lekhana (BL.SC.U4AIE25058): application testing, analysis and suggested improvements.
Guide & evaluator: Sajitha Krishnan, Assistant Professor, Amrita Vishwa Vidyapeetham, Bengaluru.

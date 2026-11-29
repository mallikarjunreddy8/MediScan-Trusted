from pathlib import Path
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_CELL_VERTICAL_ALIGNMENT
from docx.enum.section import WD_SECTION
from docx.enum.style import WD_STYLE_TYPE
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

HERE = Path(__file__).resolve().parent
ASSETS = HERE / "assets"
OUT = HERE / "MediScan_Trusted_Project_Report_Final.docx"

doc = Document()
sec = doc.sections[0]
sec.page_width, sec.page_height = Inches(8.5), Inches(11)
sec.top_margin, sec.bottom_margin = Inches(.62), Inches(.62)
sec.left_margin, sec.right_margin = Inches(.72), Inches(.72)

styles = doc.styles
styles["Normal"].font.name = "Aptos"; styles["Normal"].font.size = Pt(10)
styles["Normal"].paragraph_format.space_after = Pt(4)
styles["Normal"].paragraph_format.line_spacing = 1.08
for name, size in (("Title", 25), ("Heading 1", 17), ("Heading 2", 13), ("Heading 3", 11)):
    styles[name].font.name = "Aptos Display"; styles[name].font.size = Pt(size)
    styles[name].font.color.rgb = RGBColor(0, 0, 0); styles[name].font.bold = True
    styles[name].paragraph_format.space_before = Pt(5); styles[name].paragraph_format.space_after = Pt(5)
if "Caption" not in styles:
    styles.add_style("Caption", WD_STYLE_TYPE.PARAGRAPH)
styles["Caption"].font.name = "Aptos"; styles["Caption"].font.size = Pt(8); styles["Caption"].font.italic = True
styles["Caption"].font.color.rgb = RGBColor(50, 60, 75)

def shade(cell, fill):
    tcPr = cell._tc.get_or_add_tcPr(); shd = OxmlElement("w:shd"); shd.set(qn("w:fill"), fill); tcPr.append(shd)

def set_cell_text(cell, text, bold=False, size=8.2, color=None):
    cell.text = ""
    p = cell.paragraphs[0]; p.paragraph_format.space_after = Pt(0)
    r = p.add_run(str(text)); r.bold = bold; r.font.name = "Aptos"; r.font.size = Pt(size)
    if color: r.font.color.rgb = RGBColor(*color)
    cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER

def table(headers, rows, widths=None, font_size=8.2):
    t = doc.add_table(rows=1, cols=len(headers)); t.alignment = WD_TABLE_ALIGNMENT.CENTER
    t.style = "Table Grid"
    for i, h in enumerate(headers):
        set_cell_text(t.rows[0].cells[i], h, True, font_size, (255,255,255)); shade(t.rows[0].cells[i], "163A69")
    for row in rows:
        cells = t.add_row().cells
        for i, val in enumerate(row):
            set_cell_text(cells[i], val, False, font_size)
            if len(t.rows) % 2 == 1: shade(cells[i], "F3F6FA")
    if widths:
        for row in t.rows:
            for i,w in enumerate(widths): row.cells[i].width = Inches(w)
    return t

def title(text, subtitle=None):
    p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run(text); r.bold = True; r.font.name = "Aptos Display"; r.font.size = Pt(25); r.font.color.rgb = RGBColor(11,30,63)
    if subtitle:
        p2=doc.add_paragraph(); p2.alignment=WD_ALIGN_PARAGRAPH.CENTER
        r=p2.add_run(subtitle); r.font.size=Pt(13); r.font.color.rgb=RGBColor(49,91,150)

def h(text, level=1): doc.add_heading(text, level=level)
def p(text="", bold_start=None, align=None):
    par=doc.add_paragraph();
    if align is not None: par.alignment=align
    if bold_start and text.startswith(bold_start):
        a,b=text.split(":",1); par.add_run(a+":").bold=True; par.add_run(b)
    else: par.add_run(text)
    return par
def bullets(items):
    for item in items: doc.add_paragraph(item, style="List Bullet")
def pic(name, width, caption):
    par=doc.add_paragraph(); par.alignment=WD_ALIGN_PARAGRAPH.CENTER
    par.add_run().add_picture(str(ASSETS/name), width=Inches(width))
    cp=doc.add_paragraph(caption, style="Caption"); cp.alignment=WD_ALIGN_PARAGRAPH.CENTER
def page(): doc.add_page_break()

# Header and page numbers
header=sec.header.paragraphs[0]; header.alignment=WD_ALIGN_PARAGRAPH.CENTER
run=header.add_run("MediScan Trusted — 22AIE201 Fundamentals of AI"); run.font.size=Pt(8); run.font.color.rgb=RGBColor(90,105,125)
footer=sec.footer.paragraphs[0]; footer.alignment=WD_ALIGN_PARAGRAPH.CENTER
footer.add_run("Page ").font.size=Pt(8)
fld=OxmlElement("w:fldSimple"); fld.set(qn("w:instr"), "PAGE"); footer._p.append(fld)

# 1 Cover
doc.add_paragraph("\n")
title("MEDISCAN TRUSTED", "Explainable Medicine-Package Screening with Signed Serial Verification and Multi-Agent Simulation")
doc.add_paragraph("\n")
p("PROJECT REPORT", align=WD_ALIGN_PARAGRAPH.CENTER).runs[0].bold=True
p("Submitted for the Final Project Evaluation", align=WD_ALIGN_PARAGRAPH.CENTER)
p("22AIE201 — Fundamentals of Artificial Intelligence", align=WD_ALIGN_PARAGRAPH.CENTER)
doc.add_paragraph("\n")
table(["Team member", "Registration number", "Primary responsibility"], [
    ("[Student 1 name]", "[ID]", "OCR and decision agent"),
    ("[Student 2 name]", "[ID]", "Signed registry and Android app"),
    ("[Student 3 name]", "[ID]", "Mesa simulation, testing and documentation"),
], [2.2,1.7,3.0], 9)
doc.add_paragraph("\n")
p("Department of Computer Science and Engineering", align=WD_ALIGN_PARAGRAPH.CENTER)
p("Amrita School of Computing, Bengaluru", align=WD_ALIGN_PARAGRAPH.CENTER)
p("November 2026", align=WD_ALIGN_PARAGRAPH.CENTER)
p("Private repository: https://github.com/mallikarjunreddy8/MediScan-Trusted", align=WD_ALIGN_PARAGRAPH.CENTER)

# 2 Declaration
page(); h("Declaration and project ownership")
p("We declare that this report describes the MediScan Trusted prototype implemented and tested by the team for the 22AIE201 final evaluation. Public datasets and software components are identified in the data-provenance and reference sections. Synthetic manufacturer and supply-chain records are visibly labelled and are not presented as real regulatory data.")
h("Guide certification",2)
p("This is to certify that the project titled “MediScan Trusted” is a record of work carried out by the above students under faculty guidance during the academic term.")
doc.add_paragraph("\n\n")
table(["Role", "Name / signature", "Date"], [("Faculty guide","[Name and signature]","[Date]"),("Evaluator","[Name and signature]","[Date]")], [2,3.2,1.4],9)
h("Individual contribution plan",2)
table(["Member", "Design and implementation", "Evaluation evidence"], [
    ("Student 1", "PaddleOCR integration, label parsing, expiry and CDSCO decision rules", "OCR cases and engine regression tests"),
    ("Student 2", "ECDSA signed serial, scan history, WebView and auto-update packaging", "Signature tests and APK inspection"),
    ("Student 3", "Mesa agents, synthetic experiments, data audit and report figures", "Simulation tests and repeated scenarios"),
], [1.1,3.6,2.0],8.5)
p("Before submission, replace every bracketed placeholder and adjust the contribution wording to match the work actually performed by each member.")
h("Submission and originality checklist",2)
table(["Item","Team action before printing"], [
    ("Authorship","Each member reads the full report and can explain the modules assigned above."),
    ("Evidence","Keep test outputs, screenshots, source data and build hashes with the submitted project."),
    ("Consistency","Use the same final PDF for AUMS upload and hard-copy submission."),
    ("Presentation","Carry the completed checklist, contribution sheet and accessible GitHub proof."),
], [1.35,5.35],8.4)

# 3 Abstract
page(); h("Abstract")
p("Medicine packaging can provide useful evidence—batch number, expiry, manufacturer licence and machine-readable codes—but a camera cannot directly test chemical contents. MediScan Trusted is a mobile-first screening prototype that keeps this distinction explicit. It reads one or two package photographs using PaddleOCR PP-OCRv5, parses printed batch and date fields, checks a local snapshot of public CDSCO fake and Not-of-Standard-Quality alerts, compares QR data with printed text, and searches the PMBI catalogue for exact same-composition alternatives. A second authenticity path demonstrates per-package serialisation: fictional manufacturer records are signed with ECDSA P-256, verified with a public key, and checked for recall status and repeated use. A reference-image module reports packaging similarity as supporting evidence only. A Mesa 3.5 supply-chain simulation models manufacturer, counterfeiter, distributor, pharmacy and scanner agents to study the specific case where a valid code is copied. The first copied code may pass, while later observations create duplicate-serial evidence. The browser modules pass 38 deterministic tests (26 decision, 8 signature, 4 packaging), and five Mesa invariants pass. The Android debug APK builds and verifies with Signature Scheme v2. Tests on the supplied supplement photographs showed why human confirmation remains necessary: combining two views recovered batch FA/26/250 and licence 12125999000194, but OCR proposed two expiry candidates, so the user selected the printed 02/2028. MediScan Trusted is therefore an explainable screening aid, not a laboratory or regulatory verdict.")
h("Keywords",2)
p("medicine screening; OCR; CDSCO; ECDSA; serialisation; counterfeit risk; Mesa; intelligent agents; explainable AI; Android")
h("Project deliverables",2)
bullets(["Mobile-first web application and Android APK.","Synthetic signed-serial registry and reproducible generator.","Mesa supply-chain model with repeatable scenario outputs.","Public-data snapshots, automated tests, architecture diagrams and this report."])
h("Research question and contribution",2)
p("Research question: how can a low-cost student system combine package text, public alerts and signed identifiers while communicating uncertainty honestly? The contribution is not a new medical diagnostic model. It is an evidence-fusion workflow in which every conclusion can be traced to a visible rule, record, signature check or duplicate observation.")
p("The implementation also demonstrates a negative result: an image classifier was excluded after duplicate leakage and source bias were discovered. Reporting that limitation is part of the scientific contribution because it prevents an impressive but invalid accuracy number from becoming the application’s authority.")

# 4 Contents
page(); h("Contents")
table(["Section", "Page"], [
    ("Declaration and project ownership","2"),("Abstract","3"),("Introduction and problem statement","5"),("Objectives, scope and requirements","6"),
    ("Literature survey — OCR and visual analysis","7"),("Literature survey — authentication, safety and agents","8"),("System architecture","9"),
    ("Methodology and decision design","10"),("Individual agent design and Mesa model","11"),("Data, implementation and dataset audit","12"),
    ("User interface and case study","13"),("Results and testing","14"),("Discussion, limitations and ethics","15"),("Conclusion, future work and references","16")
], [5.8,.7],9)
h("List of figures",2)
table(["Figure", "Description"], [("1","Evidence pipeline architecture"),("2","Mesa supply-chain agents"),("3","Dataset audit"),("4","Application screens"),("5","Synthetic Mesa scenario results")], [1,5.5],9)
h("List of tables",2)
p("Literature survey, functional requirements, module responsibilities, data provenance, image case study, browser tests, Mesa invariants and APK verification.")
h("Evaluation-criteria mapping",2)
table(["Required heading from evaluation sheet","Where addressed"], [
    ("Introduction","Section 1, page 5"),
    ("Literature Survey (10 papers)","Sections 3–4, pages 7–8; references [1]–[10]"),
    ("Objectives","Section 2, page 6"),
    ("System Architecture (Diagram)","Section 5 and Fig. 1, page 9"),
    ("Methodology: architecture + individual agents + UI","Sections 6, 7 and 9, pages 10, 11 and 13"),
    ("Results and Discussion with images/tables","Sections 10–11, pages 14–15"),
], [4.7,2.0],8.5)

# 5 Introduction
page(); h("1. Introduction and problem statement")
p("A buyer usually sees only the package. Visible details can reveal an expired product, an impossible date, a copied code or a batch already reported by a regulator. They cannot establish active ingredients or dosage. This creates two design requirements: use packaging evidence aggressively when it is decisive, and preserve uncertainty when it is not.")
h("1.1 Problem statement",2)
p("The project addresses the absence of a simple, explainable tool that combines printed-label reading, Indian public alert records, per-package serial verification and alternative-product search. Existing image-only classifiers can appear accurate while learning language, background or product identity rather than counterfeiting. A robust student prototype must therefore expose its evidence and avoid unsupported claims.")
h("1.2 Proposed solution",2)
bullets(["Read the front and data-bearing side of a strip or box.","Check batch, expiry, licence and QR/print consistency.","Search 6,890 CDSCO-derived fake and NSQ alert records in the bundled snapshot.","Verify a digitally signed unique serial in a clearly labelled synthetic registry.","Warn on recalled, altered, unknown or repeatedly observed serials.","Compare packaging with a trusted same-product reference without calling the result genuine or fake.","Find PMBI products only when composition, strength and dosage form agree.","Explain every result and refer unresolved cases to a pharmacist or laboratory."])
h("1.3 Significance for Fundamentals of AI",2)
p("The application is a hybrid intelligent system. Perception converts images into symbols; specialised agents query records or verify signatures; a deterministic decision agent fuses evidence; and a Mesa agent-based model explores behaviour that emerges when supply-chain actors interact.")
h("1.4 Stakeholders and practical use cases",2)
table(["Stakeholder","Practical question answered by the prototype"], [
    ("Consumer","Does the package show a listed alert, expiry problem, contradiction or repeated serial?"),
    ("Pharmacist","Which exact-composition catalogue entries can be compared when the requested brand is unavailable?"),
    ("Manufacturer demo","Can a package serial be verified without placing the signing key in the app?"),
    ("Evaluator / researcher","Can the rules, datasets, tests and simulated assumptions be inspected and reproduced?"),
], [1.65,5.05],8.4)

# 6 Objectives
page(); h("2. Objectives, scope and requirements")
h("2.1 Objectives",2)
table(["ID","Objective","Success evidence"], [
    ("O1","Extract batch, date and licence fields from phone photographs","Real-image case study and regression tests"),
    ("O2","Detect listed fake/NSQ batches and expiry problems","CDSCO snapshot plus known-batch tests"),
    ("O3","Demonstrate signed per-package serial verification","ECDSA P-256 test suite"),
    ("O4","Identify duplicate-serial risk without claiming the first scan is proof","Local history and Mesa experiment"),
    ("O5","Suggest exact same-composition catalogue options","PMBI matching with pharmacist warning"),
    ("O6","Deliver an installable Android prototype and reproducible report","Verified APK and documented build"),
], [.5,4.4,1.8],8.3)
h("2.2 Functional and non-functional requirements",2)
table(["Type","Requirement"], [
    ("Functional","Camera/upload, OCR, batch search, signed QR verification, duplicate history, packaging comparison, alternatives and shareable result."),
    ("Safety","No clean database result may be described as proof; unsupported codes remain neutral; supplement labels are identified."),
    ("Privacy","OCR and deterministic checks run locally; no login is required for the prototype."),
    ("Usability","Large controls, manual correction of OCR, visible evidence and mobile layout."),
    ("Reproducibility","Fixed Mesa seeds, public/synthetic data separation and automated tests."),
], [1.2,5.5],8.8)
h("2.3 Scope boundary",2)
p("The project does not perform chemical analysis, access live manufacturer systems, prescribe treatment or guarantee availability at a pharmacy. The signed registry and locations are synthetic demonstrations. Production deployment would require authorised APIs, secure key custody, consent-aware location handling and regulatory review.")
h("2.4 Acceptance criteria and team feasibility",2)
p("The prototype is considered complete when a user can scan or upload a package, correct OCR fields, receive an evidence-based explanation, verify classroom signed codes, observe duplicate warnings, compare a trusted reference and export or share the result. The work is intentionally divided into three understandable AI themes: perception and decision rules; cryptographic authenticity and mobile delivery; and agent-based modelling with evaluation.")
table(["Team stream","Main artefacts","Demonstration responsibility"], [
    ("Perception and decisions","OCR parser, alert lookup, decision tests","Explain extracted fields and why red flags have priority."),
    ("Trust and mobile","ECDSA registry, scan history, Android build","Show valid, altered and cloned-code cases."),
    ("Agents and evaluation","Mesa model, data audit, report figures","Explain emergence, assumptions and limitations."),
], [1.45,2.45,2.8],8.1)

# 7 Literature I
page(); h("3. Literature Survey (10 Papers) — OCR and visual analysis")
p("The survey connects scene-text recognition, medicine-image analysis and shortcut learning to the implemented design.")
table(["Paper","Method / result","Use in MediScan"], [
    ("Smith, 2007 — Tesseract OCR","Describes a modular OCR engine and recognition pipeline.","Baseline concept; medicine foil requires stronger scene-text handling."),
    ("Du et al., 2020 — PP-OCR","Lightweight detection, direction and recognition pipeline for practical OCR.","Supports a mobile-oriented OCR stack."),
    ("Li et al., 2022 — PP-OCRv3","Improves ultra-light OCR using detector and recogniser refinements.","Motivates modern lightweight recognition rather than document-only OCR."),
    ("Liao et al., 2020 — DBNet","Differentiable binarisation improves arbitrary-shape scene-text detection.","Relevant to rotated and low-contrast package text."),
    ("Shi, Bai and Yao, 2017 — CRNN","End-to-end sequence recognition combines convolutional features, recurrence and CTC.","Explains recognition of variable-length printed lines."),
], [1.8,2.5,2.4],7.8)
h("3.1 Visual evidence",2)
p("Puglia et al. used background removal, superpixels and colour/texture features to identify informative tablet regions. Their controlled tablet-level setting demonstrates the value of visual features, but it does not justify applying a binary classifier to unrelated brands or countries. MediScan therefore restricts visual analysis to comparison against a selected reference of the same product and labels the output as similarity evidence.")
h("3.2 Shortcut-learning risk",2)
p("Geirhos et al. describe shortcut learning: a model can minimise test error using unintended correlations. The earlier project dataset is a direct example because the class labels align with country, language, image style and duplicated files. The classifier was removed from app verdicts rather than presented as reliable AI.")
h("3.3 Synthesis of OCR design choices",2)
table(["Observed package problem","Literature-supported response","Implemented control"], [
    ("Rotated or curved text","Scene-text detection and orientation handling","Full-frame OCR plus rotated edge crops."),
    ("Reflective foil and low contrast","Lightweight detector/recogniser refinement","Multiple views and manual field correction."),
    ("Variable batch strings","Sequence recognition rather than fixed templates","Regex parsing with conservative OCR substitutions."),
    ("Visually convincing copies","Avoid unrelated-class appearance shortcuts","Reference comparison is same-product support only."),
], [1.9,2.55,2.25],8.0)

# 8 Literature II
page(); h("4. Literature Survey (10 Papers continued) — authentication, safety and agents")
table(["Paper","Main contribution","Design implication"], [
    ("Puglia et al., 2021","Image regions for counterfeit-tablet classification.","Use visual features only under controlled product matching."),
    ("Mackey and Nayyar, 2017","Reviews serialisation, mobile authentication, RFID and blockchain approaches.","Combine serial evidence with other checks; no single technology is sufficient."),
    ("Kovacs et al., 2014","Compares field and laboratory technologies for falsified/substandard medicines.","Route unresolved packages to laboratory or professional verification."),
    ("Geirhos et al., 2020","Explains unintended shortcuts in deep neural networks.","Audit labels, duplicates and source correlations before reporting accuracy."),
    ("ter Hoeven et al., 2025 — Mesa 3","Presents current Python agent-based modelling, AgentSet and data collection.","Use staged agent activation and reproducible scenario collection."),
], [1.9,2.45,2.35],7.8)
h("4.1 Research gap",2)
p("The literature provides strong components—OCR, visual features, serialisation, field screening and agent-based modelling—but a student-facing Indian prototype needs them integrated with explicit uncertainty. MediScan Trusted contributes this integration: public alert lookup, signed synthetic serials, duplicate evidence, same-composition search, a mobile interface and a simulation that makes the copied-code limitation measurable.")
h("4.2 Design decision derived from the survey",2)
p("A clean records check is weak negative evidence; a listed batch, expired date, invalid signature or QR/print contradiction is strong positive evidence of a problem. This asymmetry is encoded directly in the decision rules.")
h("4.3 Literature-to-implementation traceability",2)
table(["Finding across papers","Project response","Remaining limitation"], [
    ("Serialisation improves traceability but codes can be copied.","Verify ECDSA signature and aggregate repeated observations.","The first exact copy can still pass."),
    ("Field technologies have different strengths.","Fuse record, date, signature, duplicate and reference evidence.","No chemical composition test."),
    ("Agent models expose interaction effects.","Simulate issue, copying, distribution, dispensing and scanning.","Scenario parameters are illustrative."),
], [2.45,2.55,1.75],8.0)

# 9 Architecture
page(); h("5. System Architecture (Diagram)")
pic("architecture.png",7.0,"Fig. 1. MediScan Trusted evidence pipeline. Independent evidence agents feed an explainable decision agent.")
h("5.1 Data flow",2)
p("Input images remain in the browser/WebView. OCR text and decoded codes are converted to structured fields. Official-record, date, signature, duplicate and visual-reference checks create evidence rows with good, warning, bad or neutral tones. The decision agent applies red-flag precedence and otherwise reports consistency. Composition search is intentionally separated from authenticity so an alternative suggestion cannot change a safety result.")
h("5.2 Deployment architecture",2)
p("The web assets, OCR model archives and data snapshots are packaged inside an Android WebView. The update checker reads a hosted manifest, compares versionCode, downloads a newer APK, verifies SHA-256 and hands the file to Android’s installer. Android still requires user confirmation and a stable release signing key.")
h("5.3 Module responsibilities and trust boundaries",2)
table(["Module","Trusted input","Output / boundary"], [
    ("Perception agent","User images and manual corrections","Candidate fields; never an authenticity verdict."),
    ("Record agent","Bundled CDSCO-derived snapshot","Exact/possible alert evidence; absence is neutral."),
    ("Authenticity agent","Public key, signed payload and demo registry","Signature and registry consistency, not contents proof."),
    ("Decision agent","Normalised evidence rows","Human-readable status with red-flag precedence."),
], [1.55,2.55,2.6],8.0)

# 10 Methodology
page(); h("6. Methodology — Architecture, Individual Agents and User Interface")
h("6.1 Perception and correction",2)
p("The first image normally contains the product name and composition; the second contains batch, MFG and EXP. PaddleOCR reads the full image and targeted rotated edges. Regular expressions tolerate separators and common OCR substitutions. Candidate dates are shown to the user instead of silently choosing when more than one appears.")
h("6.2 Evidence rules",2)
table(["Evidence","Rule","Effect"], [
    ("CDSCO confirmed hit","Batch plus product words match a fake/NSQ record.","Immediate fake or substandard result."),
    ("Expiry","Parsed expiry is before the current month.","Immediate expired result."),
    ("Impossible date","MFG is future or not before expiry.","Manual confirmation; never automatic fake from OCR alone."),
    ("QR contradiction","Code batch/expiry conflicts with print.","Strong copied-code warning."),
    ("Signed serial","ECDSA signature and registry fields agree.","Verified digital record, not chemical proof."),
    ("Duplicate serial","Same serial observed previously or at incompatible demo nodes.","Possible cloned serial."),
    ("Packaging reference","32×32 luminance and mean-colour similarity.","Supporting match/review/mismatch only."),
], [1.35,3.55,1.8],8.2)
h("6.3 Signed code format",2)
p("The generator serialises fixed fields {version, issuer, serial, product, batch, manufacturing month, expiry month}, Base64URL-encodes the payload and signs the encoded bytes with ECDSA P-256/SHA-256. The app imports only the public JWK. Altering any signed byte makes verification fail. Copying the complete code keeps its signature valid, which is why scan history is required.")
h("6.4 Alternative search",2)
p("The matcher normalises composition text, dosage units and form. Exact or same-composition matches are separated from weaker search matches. The UI always asks the user to compare every ingredient and strength with a pharmacist.")
h("6.5 Explainable decision procedure",2)
table(["Order","Decision step","Human-facing behaviour"], [
    ("1","Validate image/typed input and expose OCR candidates.","User can correct batch and expiry before checking."),
    ("2","Evaluate decisive red flags: official hit, expiry, contradiction, bad signature.","State the evidence and recommended safe action."),
    ("3","Evaluate duplicate and visual-reference support.","Use possible/review wording, never chemical certainty."),
    ("4","If no decisive issue exists, report consistency only.","Remind the user that a database miss is not proof."),
    ("5","Run composition search separately.","Ask a pharmacist before substitution."),
], [.6,3.1,3.1],7.9)

# 11 Agent design
page(); h("7. Individual agent design and Mesa simulation")
pic("mesa-agents.png",7.05,"Fig. 2. Staged Mesa agents. The counterfeiter may copy a valid serial; scanners create duplicate evidence over time.")
table(["Agent","Percepts / state","Action"], [
    ("Manufacturer","Serial counter and production rate","Issues unique signed synthetic packages."),
    ("Counterfeiter","Known issued serials and injection probability","Copies a valid serial or invents an unsigned code."),
    ("Distributor","Transit inventory and pharmacy list","Routes packages to a random pharmacy."),
    ("Pharmacy","Local inventory and demand","Dispenses packages to its scanner."),
    ("Scanner","Public registry and global scan counts","Rejects invalid codes and records duplicate serials."),
], [1.3,2.65,2.75],8.3)
p("Activation is staged as manufacturer → counterfeiter → distributor → shuffled pharmacies. Mesa DataCollector stores cumulative observations after each step. Three injection rates are repeated 20 times for 40 steps using fixed seeds. The simulation examines mechanism behaviour; it does not estimate real counterfeit prevalence.")
h("7.1 Agent interaction scenarios",2)
table(["Scenario","Counterfeiter behaviour","Expected observable outcome"], [
    ("No injection","No copied or invented package enters the route.","No risky serial alert should appear."),
    ("Exact signed copy","A complete valid signed code is duplicated.","First observation may verify; later duplicate creates clone evidence."),
    ("Invented code","Unknown serial or unsigned payload is injected.","Registry/signature verification rejects it immediately."),
    ("Recalled serial","Registry marks the known serial recalled.","Status is high priority even when the signature is valid."),
], [1.25,2.75,2.75],8.0)
p("Each agent has limited local knowledge. The scanner does not know which physical package is original; it only observes signature validity, registry state and the global history exposed to the experiment. That limitation is deliberate because it mirrors why duplicate evidence is probabilistic rather than absolute proof.")

# 12 Data and implementation
page(); h("8. Data, implementation and dataset audit")
h("8.1 Data provenance",2)
table(["Dataset","Records","Boundary"], [
    ("CDSCO-derived alerts","49 fake + 6,841 NSQ entries","Public alert snapshot; absence is not proof."),
    ("PMBI catalogue","2,453 products in snapshot","Official catalogue; not live local stock."),
    ("Signed registry","5 fictional serials","Synthetic classroom demonstration only."),
    ("Mesa outputs","3 scenarios × 20 repetitions","Synthetic model outcomes only."),
], [1.45,2.25,3.0],8.5)
pic("dataset-audit.png",6.7,"Fig. 3. Audit that caused removal of the earlier image classifier from application verdicts.")
p("There were 2,224 files but only 646 unique hashes. Every validation and test file also appeared in training. No class-label hash conflicts were found, but source/country correlation remained. Consequently, the former 98.7% score is documented as an invalid evaluation, not a project result.")
h("8.2 Technology stack",2)
p("HTML/CSS/JavaScript, PaddleOCR JavaScript with PP-OCRv5 mobile archives, browser code readers, Web Crypto, Python 3.14, Mesa 3.5.4, Java Android WebView, Gradle 8.13 and Android SDK 36.")
h("8.3 Data governance and reproducibility",2)
table(["Control","Implementation"], [
    ("Provenance","Official snapshots, synthetic records and user-supplied images are labelled separately."),
    ("Secrets","The demonstration private key is generated locally and excluded by .gitignore."),
    ("Repeatability","Browser cases are deterministic; Mesa scenarios use recorded seeds and repetitions."),
    ("Auditability","APK hash, test counts, dataset counts and limitations are included in the repository and report."),
], [1.45,5.25],8.2)

# 13 UI and case study
page(); h("9. User interface and supplied-image case study")
table(["Screen","Observed purpose"], [("Home","Photo, typed batch, signed QR and package-reference entry points."),("Signed serial","Signature, registry, product and route evidence."),("Clone warning","Shows incompatible scan evidence without pretending the printed code is invalid."),("Known alert","Displays a high-priority CDSCO-listed fake-batch result.")], [1.5,5.2],8.5)
tbl=doc.add_table(rows=2,cols=2); tbl.alignment=WD_TABLE_ALIGNMENT.CENTER
imgs=[("app-home.png","Home"),("app-auth-verified.png","Signed serial"),("app-clone-warning.png","Clone warning"),("app-known-fake.png","Official fake-batch alert")]
for i,(name,label) in enumerate(imgs):
    cell=tbl.cell(i//2,i%2); par=cell.paragraphs[0]; par.alignment=WD_ALIGN_PARAGRAPH.CENTER
    par.add_run().add_picture(str(ASSETS/name),width=Inches(2.20)); cp=cell.add_paragraph(label); cp.alignment=WD_ALIGN_PARAGRAPH.CENTER; cp.style=styles["Caption"]
p("Supplied-image test: the two 21.27.35 files were exact duplicates. The wide view found expiry 02/2028 but not a reliable batch. The close view read batch FA/26/250 and licence 12125999000194 but proposed 12/2028. Combining both views produced both date candidates; after the user selected the printed 02/2028, no alert hit was found. The product was also identified as a dietary supplement marked not for medicinal use. The result is therefore visible-detail consistency, not proof of authenticity.")

# 14 Results
page(); h("10. Results and testing")
h("10.1 Automated browser tests",2)
table(["Suite","Passed","Coverage"], [("Decision engine","26/26","Official records, OCR noise, dates, QR consistency, supplement label, offline behaviour."),("Signed serial","8/8","Valid, altered, clone-risk, recall, unsupported, repeat, registry mismatch and public-key boundary."),("Packaging reference","4/4","Identical, translated, different-layout and non-authenticity wording."),("Total","38/38","Deterministic browser tests.")], [1.6,1.0,4.1],8.5)
h("10.2 Mesa tests",2)
p("Five invariant tests passed in 0.014 s: serial uniqueness, exact-copy detection after the second observation, unknown unsigned-code rejection, no alerts without counterfeit activity, and fixed-seed reproducibility.")
pic("mesa-results.png",5.75,"Fig. 5. Synthetic risky-serial detection across repeated Mesa scenarios. These percentages are not real diagnostic accuracy.")
h("10.3 Android verification",2)
table(["Check","Result"], [("Gradle build","Successful"),("Package","com.mediscan.trusted.debug, version 1.1.0-debug"),("Android support","API 24 minimum; API 36 target"),("Signature","APK Signature Scheme v2 verified"),("Final SHA-256","50D2856D3440026070B12F5A07A2D269C11AF063CD6C97EB107ACC9ADDB2DFCA"),("Device installation","Pending because no ADB phone was connected")], [2.1,4.6],8.2)
h("10.4 Interpretation of results",2)
p("The automated results establish internal consistency: known records trigger the intended rule, altered signatures fail, repeated serials are escalated and safety wording remains conservative. They do not establish clinical sensitivity, market prevalence or chemical authenticity. The Mesa chart reaches high detection in these synthetic high-activity scenarios because repeated observations eventually expose copied serials; it must not be quoted as real-world accuracy.")

# 15 Discussion
page(); h("11. Discussion, limitations and ethics")
h("11.1 What the prototype demonstrates",2)
p("The strongest results are mechanism-level: a listed official batch is detected; an altered signature fails; an exact copied code becomes suspicious after duplicate observations; ambiguous OCR asks the user; and visual comparison avoids an authenticity claim. This is more defensible than a high image-classification accuracy produced by leakage.")
h("11.2 Limitations",2)
bullets(["A perfect first copy of a valid package and code can pass until another scan creates duplicate evidence.","CDSCO alerts cover reported/tested batches, not every product in circulation.","OCR remains sensitive to blur, occlusion, reflective foil and stacked date printing.","A printed licence number is evidence that a field exists, not confirmation that the issuer owns it.","The signed registry and locations are synthetic; real deployment needs manufacturer and regulator integration.","The reference-image score is affected by viewpoint and lighting and cannot identify chemical contents.","Laboratory analysis remains necessary when authenticity or composition is disputed."])
h("11.3 Ethical and communication controls",2)
bullets(["Synthetic data are visibly labelled in UI, source and report.","No prescription or dosage advice is generated.","A database miss is never presented as proof.","The removed classifier and invalid former accuracy are documented.","The private signing key is excluded from the app and Git.","Location is selected only for the demonstration; no background tracking is implemented."])
h("11.4 Threats to validity",2)
p("Mesa parameters are illustrative; higher or lower demand changes whether both copies are observed. Browser tests verify rules, not population-level sensitivity. A physical-device test is still required for camera permissions, installation and auto-update behaviour.")
h("11.5 Practical risk-control matrix",2)
table(["Risk","Current control","Production requirement"], [
    ("Copied valid QR","Local duplicate history and Mesa demonstration","Authorised cross-device scan service with privacy policy."),
    ("False confidence from OCR","Candidate confirmation and conservative wording","Field accuracy study on representative packages."),
    ("Stale public records","Snapshot date and neutral database-miss wording","Authenticated periodic regulator updates."),
    ("Update tampering","Manifest version and APK SHA-256 verification","Stable release signing key and HTTPS-hosted releases."),
], [1.55,2.65,2.55],7.8)

# 16 Conclusion + refs
page(); h("12. Conclusion and future work")
p("MediScan Trusted demonstrates a practical, explainable medicine-package screening workflow suitable for a three-member second-year team. It combines modern OCR, public alert records, cryptographic serial verification, duplicate evidence, packaging-reference support, catalogue alternatives, Android delivery and a reproducible agent-based experiment. The project’s central conclusion is deliberately modest: packaging checks can find important problems, but they cannot replace authorised supply-chain records or laboratory analysis.")
h("12.1 Future work",2)
bullets(["Connect to an authorised manufacturer or ABDM/CDCI service when credentials are available.","Use a server-backed privacy policy for cross-device duplicate scans.","Create same-product, laboratory-confirmed packaging pairs with pharmacists and regulators.","Add signed key rotation, revocation and offline freshness metadata.","Complete physical Android tests and sign production releases with a backed-up private key.","Evaluate OCR field accuracy on a consented, deduplicated Indian packaging set."])
h("References",1)
refs=[
"[1] R. Smith, “An Overview of the Tesseract OCR Engine,” Proc. ICDAR, pp. 629–633, 2007.",
"[2] Y. Du et al., “PP-OCR: A Practical Ultra Lightweight OCR System,” arXiv:2009.09941, 2020.",
"[3] C. Li et al., “PP-OCRv3: More Attempts for the Improvement of Ultra Lightweight OCR System,” arXiv:2206.03001, 2022.",
"[4] M. Liao et al., “Real-Time Scene Text Detection with Differentiable Binarization,” Proc. AAAI, 2020.",
"[5] B. Shi, X. Bai and C. Yao, “An End-to-End Trainable Neural Network for Image-Based Sequence Recognition,” IEEE TPAMI, vol. 39, no. 11, pp. 2298–2304, 2017.",
"[6] F. do Prado Puglia et al., “Identifying the Most Relevant Tablet Regions in the Image Detection of Counterfeit Medicines,” J. Pharm. Biomed. Anal., vol. 205, 114336, 2021, doi:10.1016/j.jpba.2021.114336.",
"[7] T. K. Mackey and G. Nayyar, “A Review of Existing and Emerging Digital Technologies to Combat the Global Trade in Fake Medicines,” Expert Opin. Drug Saf., vol. 16, no. 5, pp. 587–602, 2017, doi:10.1080/14740338.2017.1313227.",
"[8] S. Kovacs et al., “Technologies for Detecting Falsified and Substandard Drugs in Low and Middle-Income Countries,” PLoS ONE, vol. 9, no. 3, e90601, 2014, doi:10.1371/journal.pone.0090601.",
"[9] R. Geirhos et al., “Shortcut Learning in Deep Neural Networks,” Nature Machine Intelligence, vol. 2, pp. 665–673, 2020.",
"[10] E. ter Hoeven et al., “Mesa 3: Agent-Based Modeling with Python in 2025,” Journal of Open Source Software, vol. 10, 7668, 2025, doi:10.21105/joss.07668.",
"[11] Central Drugs Standard Control Organisation, “Not of Standard Quality and Spurious Drugs—Public Database,” Government of India.",
"[12] Pharmaceuticals & Medical Devices Bureau of India, “Product Portfolio,” Government of India.",
"[13] Mesa Project, “Mesa 3.5 Documentation,” 2026.",
]
for ref in refs:
    rp=doc.add_paragraph(ref); rp.paragraph_format.left_indent=Inches(.18); rp.paragraph_format.first_line_indent=Inches(-.18); rp.paragraph_format.space_after=Pt(2); rp.runs[0].font.size=Pt(8.3)

doc.core_properties.title="MediScan Trusted Project Report"
doc.core_properties.subject="22AIE201 Fundamentals of AI final project"
doc.core_properties.keywords="MediScan, OCR, signed QR, Mesa, counterfeit medicine screening"
doc.save(OUT)
print(OUT)

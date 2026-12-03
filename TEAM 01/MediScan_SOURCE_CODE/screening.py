"""Extract label fields and produce evidence-based screening results."""

import calendar
from datetime import date
import re


def batch_key(value):
    return re.sub(r"[^A-Z0-9]", "", value.upper())


DATE = r"(?:\d{1,2}[./-]\d{1,2}[./-]\d{2,4}|\d{1,2}[./-]\d{2,4}|[A-Z]{3,9}[ ./-]?\d{2,4})"


def parse_date(value):
    value = re.sub(r"\s+", "", value.upper().strip())
    match = re.fullmatch(r"(?:(\d{1,2})[./-])?(\d{1,2})[./-](\d{2}|\d{4})", value)
    if match:
        day, month, year = match.groups()
        month = int(month)
    else:
        match = re.fullmatch(r"([A-Z]{3,9})[./-]?(\d{2}|\d{4})", value)
        if not match:
            return None
        name, year = match.groups()
        months = {calendar.month_name[n].upper(): n for n in range(1, 13)}
        months.update({calendar.month_abbr[n].upper(): n for n in range(1, 13)})
        month, day = months.get(name, 0), None
    year = int(year) + (2000 if len(year) == 2 else 0)
    try:
        parsed = date(year, month, int(day) if day else 1)
    except ValueError:
        return None
    return parsed if day else date(year, month, calendar.monthrange(year, month)[1])


def perception(label_text):
    """Convert transcribed or OCR text into candidate fields for review."""
    text = label_text.upper()

    def extract(pattern):
        match = re.search(pattern, text)
        return match.group(1) if match else ""

    return {
        "batch": extract(r"\b(?:(?:BATCH|LOT)\b\.?\s*(?:NO\b\.?)?|B\.?\s*NO\b\.?)\s*[:#-]?\s*([A-Z0-9][A-Z0-9/-]{2,})"),
        "expiry": extract(r"\b(?:EXPIRY|EXP|USE BEFORE)\.?\s*(?:DATE)?\s*[:.-]?\s*(" + DATE + ")"),
        "manufactured": extract(r"\b(?:MFG|MFD|MANUFACTURING)\.?\s*(?:DATE)?\s*[:.-]?\s*(" + DATE + ")"),
        "licence": extract(r"\bLIC(?:EN[CS]E)?\.?\s*(?:NO\.?)?\s*[:.-]?\s*([A-Z0-9][A-Z0-9/.-]{2,})"),
        "supplement": bool(re.search(r"DIETARY SUPPLEMENT|NOT FOR MEDICINAL USE|\bFSSAI\b", text)),
    }


def record_agent(batch, alerts):
    """Look up exact normalized batch identifiers and retain every matching record."""
    key = batch_key(batch)
    return [entry for entry in alerts if batch_key(entry["batch"]) == key] if len(key) >= 3 else []


def code_fields(code):
    """Read common decoded text and parenthesized GS1 batch/expiry fields."""
    gs1 = dict(re.findall(r"\((\d{2,4})\)([^()]+)", code))
    if gs1:
        expiry = gs1.get("17", "").strip()
        if re.fullmatch(r"\d{6}", expiry):
            year, month, day = expiry[:2], expiry[2:4], expiry[4:]
            expiry = f"{day}/{month}/{year}" if day != "00" else f"{month}/{year}"
        return gs1.get("10", "").strip(), parse_date(expiry)
    fields = perception(code.replace("=", ":"))
    return fields["batch"], parse_date(fields["expiry"])


def decision_agent(fields, records, *, expiry_override="", code="", today=None):
    """Explain observed warning signals without outputting an authenticity score."""
    today = today or date.today()
    expiry = parse_date(expiry_override or fields["expiry"])
    manufactured = parse_date(fields["manufactured"])
    code_batch, code_expiry = code_fields(code)
    batch = fields["batch"] or code_batch
    warnings, observations = [], []
    if records:
        warnings.append("A batch identifier matches an alert. Compare the product and manufacturer in the records.")
    elif len(batch_key(batch)) >= 3:
        observations.append("No exact batch match in the bundled alert snapshot.")
    else:
        observations.append("Provide a readable batch identifier to check alerts.")
    if not expiry:
        observations.append("Expiry is missing or unreadable.")
    elif not expiry_override and manufactured and (manufactured.replace(day=1) > today or manufactured.replace(day=1) > expiry):
        warnings.append("The extracted manufacturing and expiry dates need manual review.")
    elif expiry < today:
        warnings.append(f"Expiry date {expiry.isoformat()} has passed.")
    else:
        observations.append(f"Expiry date used for comparison: {expiry.isoformat()}.")
    if code_batch and fields["batch"] and batch_key(code_batch) != batch_key(fields["batch"]):
        warnings.append("The decoded batch differs from the printed batch.")
    if code_expiry and expiry and (code_expiry.year, code_expiry.month) != (expiry.year, expiry.month):
        warnings.append("The decoded expiry month differs from the printed expiry month.")
    if fields["supplement"]:
        observations.append("The label contains dietary supplement or food-licence wording.")
    return {"status": "Review needed" if warnings else "Checks complete with limited evidence",
            "fields": fields, "batch_checked": batch, "warnings": warnings,
            "observations": observations, "alert_records": records}

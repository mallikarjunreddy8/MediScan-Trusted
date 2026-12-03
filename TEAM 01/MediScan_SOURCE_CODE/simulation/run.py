"""Run reproducible Mesa experiments and write report-ready results."""
from __future__ import annotations

import csv
import json
from pathlib import Path
from statistics import mean, pstdev

from model import MedicineSupplyModel

HERE = Path(__file__).resolve().parent
OUT = HERE / "results"
STEPS = 40
REPEATS = 20
SCENARIOS = (0.05, 0.15, 0.30)


def main() -> None:
    OUT.mkdir(exist_ok=True)
    rows = []
    sample_history = None
    for clone_rate in SCENARIOS:
        summaries = []
        for run in range(REPEATS):
            model = MedicineSupplyModel(clone_rate=clone_rate, seed=1000 + run)
            for _ in range(STEPS):
                model.step()
            summaries.append(model.summary())
            if clone_rate == 0.15 and run == 0:
                sample_history = model.datacollector.get_model_vars_dataframe()
        metric = "serial_risk_detection_percent"
        rows.append({
            "clone_rate": clone_rate,
            "steps": STEPS,
            "repeats": REPEATS,
            "mean_packages_scanned": round(mean(x["packages_scanned"] for x in summaries), 2),
            "mean_counterfeit_packages_scanned": round(mean(x["counterfeit_scanned"] for x in summaries), 2),
            "mean_detection_percent": round(mean(x[metric] for x in summaries), 2),
            "detection_stddev": round(pstdev(x[metric] for x in summaries), 2),
            "mean_invalid_code_alerts": round(mean(x["invalid_code_alerts"] for x in summaries), 2),
            "mean_duplicate_alerts": round(mean(x["duplicate_alerts"] for x in summaries), 2),
        })

    with (OUT / "scenario_summary.csv").open("w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=rows[0].keys())
        writer.writeheader(); writer.writerows(rows)
    (OUT / "scenario_summary.json").write_text(json.dumps({
        "dataClass": "synthetic Mesa experiment",
        "steps": STEPS,
        "repeats": REPEATS,
        "results": rows,
    }, indent=2) + "\n", encoding="utf-8")
    if sample_history is not None:
        sample_history.to_csv(OUT / "sample_run_timeseries.csv", index_label="step")
    print(json.dumps(rows, indent=2))


if __name__ == "__main__":
    main()


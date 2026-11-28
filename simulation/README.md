# Mesa supply-chain simulation

This synthetic experiment models a manufacturer, counterfeiter, distributor, pharmacies and scanner agents. It studies exact-serial cloning: a copied signed QR can pass its first scan, but subsequent observations of the same serial create a clone-risk signal.

The simulation is not a claim about counterfeit prevalence or any real organization. Fixed seeds and repeated scenarios make the classroom results reproducible.

Run:

```text
python -m venv .venv
.venv\Scripts\python -m pip install -r simulation\requirements.txt
.venv\Scripts\python simulation\run.py
```

Outputs are written to `simulation/results/` for use in the report.


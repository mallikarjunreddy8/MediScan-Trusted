"""Synthetic medicine supply-chain model for the MediScan classroom project.

No record in this simulation represents a real company, pharmacy or medicine.
The model studies one question: what happens when a counterfeiter copies a
genuine signed serial and the packages are scanned at different points?
"""
from __future__ import annotations

from dataclasses import dataclass
import mesa


@dataclass(slots=True)
class MedicineUnit:
    package_id: str
    serial: str
    genuine: bool
    signature_valid: bool
    source: str


class ManufacturerAgent(mesa.Agent):
    """Issues new, unique and signed demonstration packages."""

    def step(self) -> None:
        for _ in range(self.model.production_per_step):
            self.model.serial_counter += 1
            serial = f"MSD-SIM-{self.model.serial_counter:07d}"
            unit = MedicineUnit(
                package_id=f"GEN-{self.model.serial_counter:07d}",
                serial=serial,
                genuine=True,
                signature_valid=True,
                source="synthetic manufacturer",
            )
            self.model.issued_serials.append(serial)
            self.model.transit.append(unit)


class CounterfeiterAgent(mesa.Agent):
    """Injects either a copied valid serial or an unsigned invented serial."""

    def step(self) -> None:
        if not self.model.issued_serials or self.random.random() >= self.model.clone_rate:
            return
        self.model.counterfeit_counter += 1
        copies_valid_code = self.random.random() < self.model.copy_probability
        if copies_valid_code:
            serial = self.random.choice(self.model.issued_serials)
        else:
            serial = f"UNKNOWN-{self.model.counterfeit_counter:06d}"
        self.model.transit.append(MedicineUnit(
            package_id=f"CFT-{self.model.counterfeit_counter:07d}",
            serial=serial,
            genuine=False,
            signature_valid=copies_valid_code,
            source="synthetic counterfeiter",
        ))


class DistributorAgent(mesa.Agent):
    """Moves packages from the shared transit pool to demonstration pharmacies."""

    def step(self) -> None:
        self.random.shuffle(self.model.transit)
        while self.model.transit:
            self.random.choice(self.model.pharmacies).inventory.append(self.model.transit.pop())


class PharmacyAgent(mesa.Agent):
    """Supplies a limited number of packages to its paired scanner each step."""

    def __init__(self, model: "MedicineSupplyModel", label: str):
        super().__init__(model)
        self.label = label
        self.inventory: list[MedicineUnit] = []
        self.scanner: ScannerAgent | None = None

    def step(self) -> None:
        self.random.shuffle(self.inventory)
        for _ in range(min(self.model.demand_per_step, len(self.inventory))):
            self.scanner.scan(self.inventory.pop())


class ScannerAgent(mesa.Agent):
    """Checks signatures and records duplicate serial observations."""

    def __init__(self, model: "MedicineSupplyModel", location: str):
        super().__init__(model)
        self.location = location

    def scan(self, unit: MedicineUnit) -> None:
        m = self.model
        m.packages_scanned += 1
        if unit.genuine:
            m.genuine_scanned += 1
        else:
            m.counterfeit_scanned += 1
            m.counterfeit_serials_seen.add(unit.serial)

        registered = unit.serial in m.issued_serials
        if not unit.signature_valid or not registered:
            m.invalid_code_alerts += 1
            if not unit.genuine:
                m.counterfeit_serials_detected.add(unit.serial)
            return

        earlier = m.scan_counts.get(unit.serial, 0)
        m.scan_counts[unit.serial] = earlier + 1
        if earlier:
            m.duplicate_alerts += 1
            m.risky_serials.add(unit.serial)
            if unit.serial in m.counterfeit_serials_seen:
                m.counterfeit_serials_detected.add(unit.serial)
        else:
            m.first_scan_accepted += 1


class MedicineSupplyModel(mesa.Model):
    """Coordinates staged activation and collects reproducible metrics."""

    def __init__(self, clone_rate: float = 0.25, copy_probability: float = 0.8,
                 production_per_step: int = 8, demand_per_step: int = 5,
                 seed: int | None = 42):
        super().__init__(seed=seed)
        self.clone_rate = clone_rate
        self.copy_probability = copy_probability
        self.production_per_step = production_per_step
        self.demand_per_step = demand_per_step
        self.serial_counter = 0
        self.counterfeit_counter = 0
        self.issued_serials: list[str] = []
        self.transit: list[MedicineUnit] = []
        self.scan_counts: dict[str, int] = {}
        self.risky_serials: set[str] = set()
        self.counterfeit_serials_seen: set[str] = set()
        self.counterfeit_serials_detected: set[str] = set()
        self.packages_scanned = 0
        self.genuine_scanned = 0
        self.counterfeit_scanned = 0
        self.invalid_code_alerts = 0
        self.duplicate_alerts = 0
        self.first_scan_accepted = 0

        ManufacturerAgent(self)
        CounterfeiterAgent(self)
        DistributorAgent(self)
        self.pharmacies: list[PharmacyAgent] = []
        for label in ("Campus Pharmacy", "Training Pharmacy", "Community Demo Store"):
            pharmacy = PharmacyAgent(self, label)
            scanner = ScannerAgent(self, label)
            pharmacy.scanner = scanner
            self.pharmacies.append(pharmacy)

        self.datacollector = mesa.DataCollector(model_reporters={
            "Packages scanned": "packages_scanned",
            "Counterfeit packages scanned": "counterfeit_scanned",
            "Invalid-code alerts": "invalid_code_alerts",
            "Duplicate-serial alerts": "duplicate_alerts",
            "Risky serials": lambda m: len(m.risky_serials),
            "Counterfeit serials seen": lambda m: len(m.counterfeit_serials_seen),
            "Counterfeit serials detected": lambda m: len(m.counterfeit_serials_detected),
        })
        self.datacollector.collect(self)

    def step(self) -> None:
        # Staged activation makes the supply-chain sequence explicit and teachable.
        self.agents_by_type[ManufacturerAgent].do("step")
        self.agents_by_type[CounterfeiterAgent].do("step")
        self.agents_by_type[DistributorAgent].do("step")
        self.agents_by_type[PharmacyAgent].shuffle_do("step")
        self.datacollector.collect(self)

    def summary(self) -> dict[str, float | int]:
        seen = len(self.counterfeit_serials_seen)
        detected = len(self.counterfeit_serials_detected)
        return {
            "packages_scanned": self.packages_scanned,
            "genuine_scanned": self.genuine_scanned,
            "counterfeit_scanned": self.counterfeit_scanned,
            "invalid_code_alerts": self.invalid_code_alerts,
            "duplicate_alerts": self.duplicate_alerts,
            "counterfeit_serials_seen": seen,
            "counterfeit_serials_detected": detected,
            "serial_risk_detection_percent": round(100 * detected / seen, 2) if seen else 0.0,
            "first_scan_accepted": self.first_scan_accepted,
        }


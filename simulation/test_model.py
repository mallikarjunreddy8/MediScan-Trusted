import unittest

from model import MedicineSupplyModel, MedicineUnit, ScannerAgent


class SupplyModelTests(unittest.TestCase):
    def test_manufacturer_serials_are_unique(self):
        model = MedicineSupplyModel(clone_rate=0, seed=7)
        for _ in range(5): model.step()
        self.assertEqual(len(model.issued_serials), len(set(model.issued_serials)))

    def test_exact_copy_is_detected_after_second_observation(self):
        model = MedicineSupplyModel(clone_rate=0, seed=7)
        scanner = next(a for a in model.agents if isinstance(a, ScannerAgent))
        serial = "MSD-SIM-TEST"
        model.issued_serials.append(serial)
        scanner.scan(MedicineUnit("GEN-X", serial, True, True, "manufacturer"))
        scanner.scan(MedicineUnit("CFT-X", serial, False, True, "counterfeiter"))
        self.assertIn(serial, model.risky_serials)
        self.assertIn(serial, model.counterfeit_serials_detected)

    def test_unknown_unsigned_code_is_rejected_immediately(self):
        model = MedicineSupplyModel(clone_rate=0, seed=7)
        scanner = next(a for a in model.agents if isinstance(a, ScannerAgent))
        scanner.scan(MedicineUnit("CFT-X", "UNKNOWN-X", False, False, "counterfeiter"))
        self.assertEqual(model.invalid_code_alerts, 1)

    def test_no_counterfeiter_activity_creates_no_security_alerts(self):
        model = MedicineSupplyModel(clone_rate=0, seed=7)
        for _ in range(10): model.step()
        self.assertEqual(model.invalid_code_alerts, 0)
        self.assertEqual(model.duplicate_alerts, 0)

    def test_fixed_seed_is_reproducible(self):
        def run():
            model = MedicineSupplyModel(clone_rate=.25, seed=33)
            for _ in range(12): model.step()
            return model.summary()
        self.assertEqual(run(), run())


if __name__ == "__main__":
    unittest.main()

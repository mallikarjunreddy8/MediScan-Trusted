"""Show the five supply-chain roles with a small in-memory example."""

from dataclasses import dataclass


@dataclass(frozen=True)
class Package:
    package_id: str
    serial: str


class Manufacturer:
    def __init__(self):
        self.serials = set()

    def issue(self):
        serial = f"DEMO-{len(self.serials) + 1:03d}"
        self.serials.add(serial)
        return Package("manufacturer-pack", serial)


class Counterfeiter:
    def copy(self, original):
        return Package("simulated-copy", original.serial)


class Pharmacy:
    def __init__(self, name):
        self.name = name
        self.inventory = []

    def receive(self, package):
        self.inventory.append(package)


class Distributor:
    def deliver(self, package, pharmacy):
        pharmacy.receive(package)


class Scanner:
    def __init__(self, registered_serials):
        self.registered_serials = registered_serials
        self.locations_by_serial = {}

    def scan(self, package, pharmacy):
        if package.serial not in self.registered_serials:
            return "unknown serial"
        locations = self.locations_by_serial.setdefault(package.serial, set())
        if pharmacy.name in locations:
            result = "repeat at the same pharmacy"
        elif locations:
            result = "same serial observed at another pharmacy"
        else:
            result = "first observation of a registered serial"
        locations.add(pharmacy.name)
        return result


def run():
    maker = Manufacturer()
    original = maker.issue()
    copied = Counterfeiter().copy(original)
    unknown = Package("unregistered-pack", "DEMO-999")
    distributor = Distributor()
    scanner = Scanner(maker.serials)
    pharmacy_a, pharmacy_b = Pharmacy("Pharmacy A"), Pharmacy("Pharmacy B")
    distributor.deliver(original, pharmacy_a)
    distributor.deliver(copied, pharmacy_b)
    distributor.deliver(unknown, pharmacy_b)
    for pharmacy in (pharmacy_a, pharmacy_b):
        for package in pharmacy.inventory:
            print(f"{pharmacy.name}: {package.package_id} / {package.serial} / {scanner.scan(package, pharmacy)}")


if __name__ == "__main__":
    run()

"""Host drops mid-game -> takeover -> host rejoins from a phone -> laptop returns -> game finishes (driver: shared/test/kit_failover.py).
    python3 mafia/test/failover.py [base_url]
"""
import sys
from pathlib import Path

HOOK, MAX = "__maf", 20
GUESTS = ["Anya", "Henry", "Freya", "Omar", "Lena", "Kofi"]
sys.argv[0] = __file__
exec(open(Path(__file__).resolve().parents[2] / "shared/test/kit_failover.py").read())

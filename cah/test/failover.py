from pathlib import Path
HOOK="__cah"
MAX=12
exec((Path(__file__).resolve().parents[2]/"shared/test/kit_failover.py").read_text())

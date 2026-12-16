"""مسارات وثوابت VEXORA AI LAB. كل شي محلي."""
import os, sys, pathlib
LAB = pathlib.Path(__file__).resolve().parents[1]; ROOT = LAB.parent
for p in (ROOT / "engine-v2" / "research", ROOT / "tests" / "strategy" / "research", ROOT / "engine-v3" / "research"):
    if str(p) not in sys.path: sys.path.insert(0, str(p))
DATA = pathlib.Path(os.environ.get("VX_LAB_DATA", str(pathlib.Path.home() / "VEXORA-AI-LAB")))
WEIGHTS = pathlib.Path(os.environ.get("VX_WEIGHTS", str(DATA / "weights")))
KRONOS = pathlib.Path(os.environ.get("VX_KRONOS", str(LAB / "vendor" / "kronos")))
NODE = os.environ.get("VX_NODE", "node")
TF_SEC = {"M1": 60, "M15": 900, "H1": 3600}

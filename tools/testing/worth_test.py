"""The time-saved sums (client_code/worth.py) against answers worked out by hand."""
import importlib.util
import pathlib

p = pathlib.Path(__file__).resolve().parents[2] / "client_code" / "worth.py"
spec = importlib.util.spec_from_file_location("worth", p)
W = importlib.util.module_from_spec(spec)
spec.loader.exec_module(W)

assert W.read("2,5") == 2.5 and W.read(" 7 ") == 7
assert W.read("") is None and W.read("ten") is None and W.read("-1") is None and W.read("nan") is None and W.read("inf") is None

r = W.saved(10, 6, 2, 10)          # best 10 x 4 = 40; careful 10 x (6 - 3) - 10 x 10% x 6 = 24
assert round(r["high"], 6) == 40 and round(r["low"], 6) == 24, r
assert r["answer"] == "About 24 to 40 minutes a week.", r
assert "24" in r["maths"] and "40" in r["maths"]
assert W.saved(10, 2, 2, 10)["answer"].startswith("No time saved")
assert W.saved(10, 2, 1.5, 10)["answer"].startswith("Between nothing and")
assert W.saved(None, 2, 1, 10)["low"] is None
assert W.time(1) == "1 minute" and W.time(120) == "2 hours"
print("ALL OK")

import pyhscodes, csv

try:
    rows = list(pyhscodes.hscodes.get_by_level("6"))
except Exception:
    rows = [c for c in pyhscodes.hscodes if len(str(c.hscode)) == 6]

with open("data/hs.csv", "w", newline="", encoding="utf-8") as f:
    w = csv.writer(f)
    w.writerow(["hscode", "description", "section"])
    for c in rows:
        w.writerow([c.hscode, c.description, c.section])

print("done,", len(rows), "codes")
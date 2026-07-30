import re
from pathlib import Path

s = Path(".output/public/assets/index-CFZmo61f.js").read_text(encoding="utf-8")
for pat in [
    r'method:"GET"[^)]*Gc\("([a-f0-9]{64})"\)',
    r'ai\(\{method:"GET"\}\)\.handler\(Gc\("([a-f0-9]{64})"\)\)',
]:
    m = re.search(pat, s)
    if m:
        print("GET hash:", m.group(1))
        break
else:
    print("GET hash not found")

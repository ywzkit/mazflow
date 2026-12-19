"""Tes regresi selector: setiap token selector di js/selectors.js harus ada di minimal satu dump DOM Flow.

Jalankan dari root repo:  python3 tests/test_selectors.py
Kalau Flow berubah dan selector gagal, perbarui dump di tests/fixtures/ (dari DOM terbaru) lalu perbaiki js/selectors.js.
"""
import glob
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def load_selectors():
    src = open(os.path.join(ROOT, "js", "selectors.js"), encoding="utf-8").read()
    start = src.index("const Selectors = {")
    body = src[start:src.index("};", start)]
    return {name: value for name, _, value in re.findall(r'^\s*(\w+):\s*(["\'])(.*?)\2', body, re.M)}

# Selector yang boleh tidak ada di dump (muncul hanya pada kondisi tertentu). Hanya dilaporkan sebagai peringatan.
OPTIONAL = {"alert"}

def tokens(selector):
    """Token yang wajib ada di DOM: tag flow-*, aria-label, data-attr, class, role, mat-menu-item, dll."""
    out = set(re.findall(r'\b(flow-[\w-]+|cdk-[\w-]+|mat-[\w-]+)\b', selector))
    out |= set(re.findall(r'aria-label="([^"]+)"', selector))
    out |= set(re.findall(r'role="([^"]+)"', selector))
    out |= set(re.findall(r'\[(data-[\w-]+)\]', selector))
    out |= {c for c in re.findall(r'\.([a-z][\w-]*)', selector)}
    return {t for t in out if t and not t.startswith("mat-icon")}

def main():
    fixtures = {os.path.basename(p): open(p, encoding="utf-8", errors="replace").read()
                for p in glob.glob(os.path.join(ROOT, "tests", "fixtures", "*.txt"))}
    if not fixtures:
        print("Tidak ada fixture di tests/fixtures/"); return 1
    failed = []
    selectors = load_selectors()
    for name, sel in sorted(selectors.items()):
        missing = []
        for tok in sorted(tokens(sel)):
            if not any(tok in text for text in fixtures.values()):
                missing.append(tok)
        if not missing:
            status = "OK  "
        elif name in OPTIONAL:
            status = "WARN"
        else:
            status = "FAIL"
            failed.append(name)
        print(f"{status} {name:<14} {sel[:70]}" + (f"  -> hilang: {missing}" if missing else ""))
    print(f"\n{len(selectors) - len(failed)}/{len(selectors)} selector cocok dengan fixture ({len(fixtures)} dump).")
    return 1 if failed else 0

if __name__ == "__main__":
    sys.exit(main())

#!/usr/bin/env python3
"""No text from the reference books may enter the repo (X-B-01).

Reads plain-text copies of the books from the folder in NEUROLOC_BOOKS (never in the repo; pages do not matter) and looks in
evidence/, docs/ (not the bibliography), RULES.md and the source code (REVIEW-FOR-AI.md is generated from evidence/, bibliography included) for any run of 9 words that also appears in a book. Prints the places, exits 1 if any.

    NEUROLOC_BOOKS=~/libros-txt python3 algo/scripts/book-overlap.py
"""
import glob, json, os, re, sys

N = 9
books = os.environ.get("NEUROLOC_BOOKS")
if not books:
    sys.exit("NEUROLOC_BOOKS is not set: nothing was checked")
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
words = lambda s: re.findall(r"[a-záéíóúüñ0-9]+", re.sub(r"(\w)-\s+(\w)", r"\1\2", re.sub(r"https?://\S+", " ", s.lower())))
seen = set()
files = glob.glob(os.path.join(os.path.expanduser(books), "*.txt"))
if not files:
    sys.exit("no .txt files in NEUROLOC_BOOKS")
for f in files:
    w = words(open(f, errors="ignore").read())
    seen.update(hash(tuple(w[i:i + N])) for i in range(len(w) - N + 1))

def texts():
    for f in sorted(glob.glob(os.path.join(root, "evidence", "*", "*.json"))):
        d = json.load(open(f))
        yield f, d["claim"]
        yield f, d.get("notes", "")
        for s in d["sources"]:
            yield f, s["says"]
            yield f, s.get("resolution", "")
    for f in sorted(glob.glob(os.path.join(root, "docs", "**", "*.md"), recursive=True)):
        if f.endswith(os.path.join("docs", "evidence", "index.md")): continue  # generated: titles of the works cited
        # paragraphs, not lines: a copied sentence may be wrapped
        for par in re.split(r"\n\s*\n", open(f).read()):
            yield f, par
    for pat in ("algo/RULES.md", "algo/src/**/*.ts", "ui/src/**/*.ts", "ui/src/**/*.tsx"):
        for f in sorted(glob.glob(os.path.join(root, pat), recursive=True)):
            for line in open(f):
                yield f, line

bad = 0
for f, t in texts():
    w = words(t)
    h = [i for i in range(len(w) - N + 1) if hash(tuple(w[i:i + N])) in seen]
    if h:
        bad += 1
        print(f"{os.path.relpath(f, root)}: {' '.join(w[h[0]:h[-1] + N])[:200]}")
print(f"{len(files)} books, {bad} overlaps")
sys.exit(1 if bad else 0)

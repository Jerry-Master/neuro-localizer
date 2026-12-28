// JSON Pointer and pointer-glob helpers, memoized. Rules, predicates and the ranking test the same few thousand pointers
// against the same few thousand globs on every exam: splitting them once instead of on every call halves localize()'s time.
// The caches only grow with distinct pointer/glob strings (bounded by the exam schema and the rule tables); MAX is a guard.

const MAX = 50_000;
const memo = <V>(f: (k: string) => V): ((k: string) => V) => {
  const m = new Map<string, V>();
  return (k) => {
    let v = m.get(k);
    if (v === undefined) { if (m.size >= MAX) m.clear(); m.set(k, (v = f(k))); }
    return v;
  };
};

/** "/a/b/c" → ["a", "b", "c"] (the text as is: a «#side» suffix stays in the last segment). */
export const segs = memo((p: string): string[] => p.split("/").slice(1));
/** A glob's segments without its «#side» suffix. */
export const globSegs = memo((g: string): string[] => g.split("#")[0].split("/").slice(1));

/** Glob over pointer segments: '*' = one segment, '**' = zero or more. */
export const globMatch = (pat: readonly string[], seg: readonly string[], i = 0, j = 0): boolean => {
  if (i === pat.length) return j === seg.length;
  if (pat[i] === "**") return globMatch(pat, seg, i + 1, j) || (j < seg.length && globMatch(pat, seg, i, j + 1));
  return j < seg.length && (pat[i] === "*" || pat[i] === seg[j]) && globMatch(pat, seg, i + 1, j + 1);
};

/** Glob (its «#side» suffix ignored) → anchored RegExp over the pointer; regex metacharacters in a segment are literal. */
export const globRe = memo((g: string): RegExp => new RegExp("^" + globSegs(g).map((s) => (s === "**" ? "(?:/[^/]+)*" : s === "*" ? "/[^/]+" : "/" + s.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))).join("") + "$"));

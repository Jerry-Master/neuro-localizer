// Spinal segment utilities (cord segments, not vertebral levels).
export const SEGMENTS: readonly string[] = [
  "C1", "C2", "C3", "C4", "C5", "C6", "C7", "C8",
  "T1", "T2", "T3", "T4", "T5", "T6", "T7", "T8", "T9", "T10", "T11", "T12",
  "L1", "L2", "L3", "L4", "L5", "S1", "S2", "S3", "S4", "S5", "Co1",
];
export const segIndex = (s: string): number => SEGMENTS.indexOf(s);
export const segShift = (s: string, n: number): string => {
  const i = Math.min(Math.max(segIndex(s) + n, 0), SEGMENTS.length - 1);
  return SEGMENTS[i];
};
export const segRange = (a: string, b: string): string[] => SEGMENTS.slice(segIndex(a), segIndex(b) + 1);
export const isSegment = (s: string): boolean => segIndex(s) >= 0;
/** Lower-case registry token (c5, t10, co1). */
export const segToken = (s: string): string => s.toLowerCase();

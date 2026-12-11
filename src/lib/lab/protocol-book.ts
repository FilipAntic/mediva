/**
 * Numbers missing between the lowest and highest protocol number of one location and year. Mediva never
 * deletes protocols, so a gap can only come from data imported from Biohem; the book shows it to the inspector.
 */
export function findNumberGaps(numbers: readonly number[]): number[] {
  if (numbers.length === 0) return [];
  const present = new Set(numbers);
  const min = Math.min(...numbers);
  const max = Math.max(...numbers);
  const gaps: number[] = [];
  for (let n = min; n <= max; n++) if (!present.has(n)) gaps.push(n);
  return gaps;
}

/** "3, 7–9, 12" */
export function formatNumberRanges(numbers: readonly number[], format: (n: number) => string = String): string {
  const parts: string[] = [];
  let start: number | null = null;
  let prev: number | null = null;
  const flush = () => {
    if (start === null || prev === null) return;
    parts.push(start === prev ? format(start) : `${format(start)}–${format(prev)}`);
  };
  for (const n of [...numbers].sort((a, b) => a - b)) {
    if (prev !== null && n === prev + 1) {
      prev = n;
      continue;
    }
    flush();
    start = n;
    prev = n;
  }
  flush();
  return parts.join(", ");
}

// Line diff for the Approve screen (LCS). Rendered as escaped text, never HTML.
export type DiffLine = { kind: 'same' | 'add' | 'del'; text: string };

export function lineDiff(oldText: string | null, newText: string | null): DiffLine[] {
  const a = oldText === null ? [] : oldText.split('\n');
  const b = newText === null ? [] : newText.split('\n');
  if (a.length * b.length > 4_000_000) {
    return [...a.map((t) => ({ kind: 'del' as const, text: t })), ...b.map((t) => ({ kind: 'add' as const, text: t }))];
  }
  const dp: number[][] = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const out: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { out.push({ kind: 'same', text: a[i] }); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) out.push({ kind: 'del', text: a[i++] });
    else out.push({ kind: 'add', text: b[j++] });
  }
  while (i < a.length) out.push({ kind: 'del', text: a[i++] });
  while (j < b.length) out.push({ kind: 'add', text: b[j++] });
  return out;
}

export function diffStats(lines: DiffLine[]): { added: number; removed: number } {
  return { added: lines.filter((l) => l.kind === 'add').length, removed: lines.filter((l) => l.kind === 'del').length };
}

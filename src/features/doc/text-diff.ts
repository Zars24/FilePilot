// Line/word diff for the text comparison tool. LCS on lines, then a word-level
// LCS inside replaced line pairs. Pure, so it is unit tested.

export type DiffKind = "same" | "added" | "removed";

export type DiffLine = {
  kind: DiffKind;
  text: string;
  /** For changed lines: word-level segments. */
  words?: { kind: DiffKind; text: string }[];
};

export type DiffStats = { added: number; removed: number; unchanged: number };

function splitLines(text: string): string[] {
  return text.replace(/\r\n?/g, "\n").split("\n");
}

function lcsMatrix(a: readonly string[], b: readonly string[]): number[][] {
  const table: number[][] = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      table[i][j] = a[i] === b[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }
  return table;
}

/** Word-level segments for one removed/added pair. Falls back to whole lines. */
function wordDiff(left: string, right: string): { removed: { kind: DiffKind; text: string }[]; added: { kind: DiffKind; text: string }[] } {
  const a = left.split(/(\s+)/).filter((s) => s !== "");
  const b = right.split(/(\s+)/).filter((s) => s !== "");
  const table = lcsMatrix(a, b);
  const removed: { kind: DiffKind; text: string }[] = [];
  const added: { kind: DiffKind; text: string }[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      removed.push({ kind: "same", text: a[i] });
      added.push({ kind: "same", text: b[j] });
      i++;
      j++;
    } else if (table[i + 1][j] >= table[i][j + 1]) {
      removed.push({ kind: "removed", text: a[i++] });
    } else {
      added.push({ kind: "added", text: b[j++] });
    }
  }
  while (i < a.length) removed.push({ kind: "removed", text: a[i++] });
  while (j < b.length) added.push({ kind: "added", text: b[j++] });
  return { removed, added };
}

export function diffText(left: string, right: string): { lines: DiffLine[]; stats: DiffStats } {
  const a = splitLines(left);
  const b = splitLines(right);
  const table = lcsMatrix(a, b);
  const lines: DiffLine[] = [];
  const stats: DiffStats = { added: 0, removed: 0, unchanged: 0 };

  let i = 0;
  let j = 0;
  let pendingRemoved: number[] = [];
  let pendingAdded: number[] = [];

  const flush = () => {
    // Pair up adjacent removed/added blocks so word changes stay readable.
    const pairs = Math.min(pendingRemoved.length, pendingAdded.length);
    for (let k = 0; k < pairs; k++) {
      const leftText = a[pendingRemoved[k]];
      const rightText = b[pendingAdded[k]];
      const diff = wordDiff(leftText, rightText);
      lines.push({ kind: "removed", text: leftText, words: diff.removed });
      lines.push({ kind: "added", text: rightText, words: diff.added });
      stats.removed++;
      stats.added++;
    }
    for (let k = pairs; k < pendingRemoved.length; k++) {
      lines.push({ kind: "removed", text: a[pendingRemoved[k]] });
      stats.removed++;
    }
    for (let k = pairs; k < pendingAdded.length; k++) {
      lines.push({ kind: "added", text: b[pendingAdded[k]] });
      stats.added++;
    }
    pendingRemoved = [];
    pendingAdded = [];
  };

  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      flush();
      lines.push({ kind: "same", text: a[i] });
      stats.unchanged++;
      i++;
      j++;
    } else if (table[i + 1][j] >= table[i][j + 1]) {
      pendingRemoved.push(i++);
    } else {
      pendingAdded.push(j++);
    }
  }
  while (i < a.length) pendingRemoved.push(i++);
  while (j < b.length) pendingAdded.push(j++);
  flush();

  return { lines, stats };
}

export function diffToUnified(lines: readonly DiffLine[], leftName: string, rightName: string): string {
  const out = [`--- ${leftName}`, `+++ ${rightName}`];
  for (const line of lines) {
    if (line.kind === "same") out.push(`  ${line.text}`);
    else if (line.kind === "removed") out.push(`- ${line.text}`);
    else out.push(`+ ${line.text}`);
  }
  return out.join("\n");
}
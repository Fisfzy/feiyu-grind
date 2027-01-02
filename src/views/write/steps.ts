/** Preserve every step, including overlong ones, so WorkView can flag them for editing. */
export function placed(lines: readonly string[], at: number, added: readonly string[]): { lines: string[]; at: number } {
  const next = [...lines];
  const row = Math.max(0, Math.min(at, lines.length));
  if (!added.length) return { lines: next, at: row };
  const empty = !lines[row]?.trim();
  const insert = empty ? row : row + 1;
  next.splice(insert, empty ? 1 : 0, ...added);
  return { lines: next, at: insert + added.length - 1 };
}

export function insertSteps(input: HTMLTextAreaElement, added: readonly string[]): void {
  const row = input.value.slice(0, input.selectionStart).split('\n').length - 1;
  const next = placed(input.value.split('\n'), row, added);
  input.value = next.lines.join('\n');
  const end = next.lines.slice(0, next.at + 1).join('\n').length;
  input.setSelectionRange(end, end);
}

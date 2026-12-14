/**
 * Self-assessment marks. Every mark is kept as one record, so the history
 * stays and a block shows its latest mark.
 */
import { follow } from "../../marginalia/model.ts";

// Records keep only the value, so the wording can change without touching the history.
export const grades = [
  { value: 1, symbol: "×", label: "わからない" },
  { value: 2, symbol: "△", label: "あやしい" },
  { value: 3, symbol: "○", label: "わかる" },
  { value: 4, symbol: "◎", label: "説明できる" },
] as const;

export type Grade = (typeof grades)[number]["value"];

export const gradeOf = (grade: Grade) => grades.find(({ value }) => value === grade)!;

/** One mark: the block id it was given under, the grade and when (ms since the epoch). */
export type Mark = { id: string; grade: Grade; at: number };

/**
 * Marks by the id each block has now, oldest first. Marks given under an id
 * that was later renamed follow it; marks of retired ids are left out.
 */
export function groupMarks<T extends Mark>(marks: T[], ids: { renamed: Record<string, string>; retired: string[] }) {
  const retired = new Set(ids.retired);
  const groups = new Map<string, T[]>();
  for (const mark of [...marks].sort((a, b) => a.at - b.at)) {
    const id = follow(ids, mark.id);
    if (id === undefined || retired.has(id)) continue;
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id)!.push(mark);
  }
  return groups;
}

const sameMark = (a: Mark, b: Mark) => a.id === b.id && a.grade === b.grade && a.at === b.at;

/** The marks of `incoming` that `existing` does not have yet. */
export const newMarks = (existing: Mark[], incoming: Mark[]) =>
  incoming.filter((mark, index) => !existing.some((other) => sameMark(other, mark))
    && incoming.findIndex((other) => sameMark(other, mark)) === index);

/**
 * Marks that no block shows: given under an id that is retired, or that is
 * neither in use nor renamed to one in use.
 */
export function orphanMarks<T extends Mark>(marks: T[], ids: { renamed: Record<string, string>; retired: string[] }, current: Set<string>) {
  const retired = new Set(ids.retired);
  return marks.filter((mark) => {
    const id = follow(ids, mark.id);
    return id === undefined || retired.has(id) || !current.has(id);
  });
}

const exportFormat = "marginalia-marks";

/** A file of marks to keep or move to another browser. */
export const exportMarks = (marks: Mark[], now = Date.now()) => JSON.stringify({
  format: exportFormat,
  version: 1,
  exportedAt: new Date(now).toISOString(),
  marks: marks.map(({ id, grade, at }) => ({ id, grade, at })),
}, null, 2);

/** Reads a file written by exportMarks; throws with a message on anything else. */
export function parseMarks(text: string): Mark[] {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("JSON として読めません");
  }
  const file = data as { format?: unknown; version?: unknown; marks?: unknown };
  if (file?.format !== exportFormat || file.version !== 1 || !Array.isArray(file.marks)) {
    throw new Error("評価履歴の書き出しファイルではありません");
  }
  return file.marks.map((mark: unknown, index) => {
    const { id, grade, at } = (mark ?? {}) as Record<string, unknown>;
    if (typeof id !== "string" || !grades.some(({ value }) => value === grade) || typeof at !== "number" || !Number.isFinite(at)) {
      throw new Error(`${index + 1} 件目の記録が正しくありません`);
    }
    return { id, grade: grade as Grade, at };
  });
}

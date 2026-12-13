/**
 * Self-assessment marks. Every mark is kept as one record, so the history
 * stays and a block shows its latest mark.
 */
import { follow } from "../../wiki/model.ts";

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
export function groupMarks(marks: Mark[], ids: { renamed: Record<string, string>; retired: string[] }) {
  const retired = new Set(ids.retired);
  const groups = new Map<string, Mark[]>();
  for (const mark of [...marks].sort((a, b) => a.at - b.at)) {
    const id = follow(ids, mark.id);
    if (id === undefined || retired.has(id)) continue;
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id)!.push(mark);
  }
  return groups;
}

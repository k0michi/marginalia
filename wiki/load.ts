import { existsSync, readFileSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { parse as parseYaml } from "yaml";
import { analyze, parseNote, type Analysis } from "./analyze.ts";
import { WikiError, type Problem } from "./errors.ts";
import { findAnchor, type Note, type NoteMeta, type Reference, type WikiIndex } from "./model.ts";

export type Wiki = {
  index: WikiIndex;
  notes: Map<string, Note>;
  /** KaTeX macros shared by every note. */
  macros: Record<string, string>;
  /** Resolves a slug, title or alias to a slug. */
  resolve(name: string): string | undefined;
};

export const contentPaths = (root: string) => ({
  dir: path.join(root, "content"),
  notes: path.join(root, "content", "notes"),
  bibliography: path.join(root, "content", "bibliography.yaml"),
  macros: path.join(root, "content", "macros.yaml"),
});

export const slugOf = (file: string) => path.basename(file, ".mdx");

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const normalize = (name: string) => name.normalize("NFKC").trim().toLowerCase();

/** Reads every note, builds the index and reports all problems at once. */
export async function loadWiki(root: string): Promise<Wiki> {
  const paths = contentPaths(root);
  const problems: Problem[] = [];
  const relative = (file: string) => path.relative(root, file);

  const bibliography = readBibliography(paths.bibliography, relative(paths.bibliography), problems);
  const macros = readMacros(paths.macros, relative(paths.macros), problems);

  const files = (existsSync(paths.notes) ? await readdir(paths.notes) : []).filter((file) => file.endsWith(".mdx")).sort();
  const sources = await Promise.all(files.map(async (file) => {
    const absolute = path.join(paths.notes, file);
    const name = relative(absolute);
    const analysis = analyzeFile(await readFile(absolute, "utf8"), name);
    problems.push(...analysis.problems);
    if (!slugPattern.test(slugOf(file))) problems.push({ file: name, message: "File name must be lowercase kebab-case" });
    return { slug: slugOf(file), file: name, analysis, meta: readMeta(analysis.frontmatter, name, problems) };
  }));

  // Every slug, title and alias names exactly one note.
  const names = new Map<string, string>();
  for (const { slug, file, meta } of sources) {
    for (const name of new Set([slug, meta.title, ...meta.aliases].map(normalize))) {
      const other = names.get(name);
      if (other && other !== slug) problems.push({ file, message: `Name "${name}" is also used by ${other}` });
      else names.set(name, slug);
    }
  }
  const resolve = (name: string) => names.get(normalize(name));

  const notes = new Map<string, Note>(sources.map(({ slug, analysis, meta }) => [slug, {
    slug,
    ...meta,
    headings: analysis.headings,
    blocks: analysis.blocks,
    links: [],
    citations: [],
  }]));

  for (const { slug, file, analysis, meta } of sources) {
    const note = notes.get(slug)!;
    note.requires = meta.requires.flatMap((name) => {
      const target = resolve(name);
      if (!target) problems.push({ file, message: `Unknown prerequisite "${name}"` });
      else if (target === slug) problems.push({ file, message: "A note cannot require itself" });
      else return [target];
      return [];
    });
    note.links = [...new Set(resolveLinks(note, analysis, notes, resolve, file, problems))];
    if (meta.paper && !Object.hasOwn(bibliography, meta.paper)) {
      problems.push({ file, message: `Unknown paper "${meta.paper}"` });
    }
    const cited = analysis.citations.flatMap(({ key, line }) => {
      if (Object.hasOwn(bibliography, key)) return [key];
      problems.push({ file, line, message: `Unknown citation key "${key}"` });
      return [];
    });
    note.citations = [...new Set([...(meta.paper ? [meta.paper] : []), ...cited])];
  }

  problems.push(...findCycles(notes, (slug) => sources.find((source) => source.slug === slug)!.file));
  if (problems.length > 0) throw new WikiError(problems);

  const index: WikiIndex = { notes: [...notes.values()], bibliography };
  return { index, notes, macros, resolve };
}

function analyzeFile(source: string, file: string): Analysis {
  try {
    return analyze(parseNote(source), file);
  } catch (error) {
    const { message, line } = error as Error & { line?: number };
    return { frontmatter: {}, headings: [], blocks: [], links: [], citations: [], problems: [{ file, line, message }] };
  }
}

function resolveLinks(
  note: Note,
  analysis: Analysis,
  notes: Map<string, Note>,
  resolve: (name: string) => string | undefined,
  file: string,
  problems: Problem[],
) {
  return analysis.links.flatMap(({ target, anchor, line }) => {
    const slug = target ? resolve(target) : note.slug;
    if (!slug) {
      problems.push({ file, line, message: `Unknown note "${target}"` });
      return [];
    }
    if (anchor !== undefined && !findAnchor(notes.get(slug)!, anchor)) {
      problems.push({ file, line, message: `No anchor #${anchor} in ${slug}` });
    }
    return slug === note.slug ? [] : [slug];
  });
}

function findCycles(notes: Map<string, Note>, fileOf: (slug: string) => string): Problem[] {
  const problems: Problem[] = [];
  const state = new Map<string, "visiting" | "done">();
  const visit = (slug: string, trail: string[]) => {
    if (state.get(slug) === "done") return;
    if (state.get(slug) === "visiting") {
      const cycle = [...trail.slice(trail.indexOf(slug)), slug];
      problems.push({ file: fileOf(slug), message: `Prerequisite cycle: ${cycle.join(" → ")}` });
      return;
    }
    state.set(slug, "visiting");
    for (const next of notes.get(slug)!.requires) visit(next, [...trail, slug]);
    state.set(slug, "done");
  };
  for (const slug of notes.keys()) visit(slug, []);
  return problems;
}

const noteKeys = new Set(["title", "aliases", "tags", "requires", "paper"]);

function readMeta(data: unknown, file: string, problems: Problem[]): NoteMeta {
  const report = (message: string) => problems.push({ file, message });
  const record = isRecord(data) ? data : (report("Frontmatter must be a mapping"), {});
  for (const key of Object.keys(record)) if (!noteKeys.has(key)) report(`Unknown frontmatter field "${key}"`);

  const strings = (key: string) => {
    const value = record[key] ?? [];
    if (Array.isArray(value) && value.every((item) => typeof item === "string")) return value as string[];
    report(`"${key}" must be a list of strings`);
    return [];
  };
  const title = record.title;
  if (typeof title !== "string" || !title.trim()) report(`"title" is required`);
  if (record.paper !== undefined && typeof record.paper !== "string") report(`"paper" must be a string`);

  return {
    title: typeof title === "string" ? title : "",
    aliases: strings("aliases"),
    tags: strings("tags"),
    requires: strings("requires"),
    paper: typeof record.paper === "string" ? record.paper : undefined,
  };
}

const referenceFields = { author: "string", title: "string", year: "number", venue: "string", url: "string", doi: "string", arxiv: "string" } as const;
const requiredFields = ["author", "title", "year"];

function readBibliography(absolute: string, file: string, problems: Problem[]): Record<string, Reference> {
  const data = readYamlFile(absolute, file, problems);
  const bibliography: Record<string, Reference> = {};
  for (const [key, entry] of Object.entries(data)) {
    const report = (message: string) => problems.push({ file, message: `${key}: ${message}` });
    if (!isRecord(entry)) {
      report("entry must be a mapping");
      continue;
    }
    for (const [field, value] of Object.entries(entry)) {
      const expected = referenceFields[field as keyof typeof referenceFields];
      if (!expected) report(`unknown field "${field}"`);
      else if (typeof value !== expected) report(`"${field}" must be a ${expected}`);
    }
    for (const field of requiredFields) if (!(field in entry)) report(`"${field}" is required`);
    bibliography[key] = entry as Reference;
  }
  return bibliography;
}

function readMacros(absolute: string, file: string, problems: Problem[]): Record<string, string> {
  const data = readYamlFile(absolute, file, problems);
  for (const [name, value] of Object.entries(data)) {
    if (!name.startsWith("\\") || typeof value !== "string") problems.push({ file, message: `Invalid macro ${name}` });
  }
  return data as Record<string, string>;
}

/** Reads an optional YAML mapping; a missing file is an empty mapping. */
function readYamlFile(absolute: string, file: string, problems: Problem[]): Record<string, unknown> {
  if (!existsSync(absolute)) return {};
  try {
    const data = parseYaml(readFileSync(absolute, "utf8")) ?? {};
    if (isRecord(data)) return data;
    problems.push({ file, message: "Must be a mapping" });
  } catch (error) {
    problems.push({ file, message: (error as Error).message });
  }
  return {};
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

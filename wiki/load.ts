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
  /** Finds where a term is defined. */
  resolveTerm(name: string): { slug: string; id: string } | undefined;
};

export const contentPaths = (root: string) => ({
  dir: path.join(root, "content"),
  notes: path.join(root, "content", "notes"),
  bibliography: path.join(root, "content", "bibliography.yaml"),
  macros: path.join(root, "content", "macros.yaml"),
});

/**
 * `a/b.mdx` is the note `a/b`, and `a/index.mdx` is the note `a`,
 * the parent of every note in the folder `a`.
 */
export function slugOf(notesDir: string, file: string) {
  const slug = path.relative(notesDir, file).split(path.sep).join("/").replace(/\.mdx$/, "");
  return slug === "index" ? "" : slug.replace(/\/index$/, "");
}

export const parentOf = (slug: string) => (slug.includes("/") ? slug.slice(0, slug.lastIndexOf("/")) : undefined);

const segmentPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const normalize = (name: string) => name.normalize("NFKC").trim().toLowerCase();

/** Reads every note, builds the index and reports all problems at once. */
export async function loadWiki(root: string): Promise<Wiki> {
  const paths = contentPaths(root);
  const problems: Problem[] = [];
  const relative = (file: string) => path.relative(root, file);

  const bibliography = readBibliography(paths.bibliography, relative(paths.bibliography), problems);
  const macros = readMacros(paths.macros, relative(paths.macros), problems);

  const files = (existsSync(paths.notes) ? await readdir(paths.notes, { recursive: true }) : [])
    .filter((file) => file.endsWith(".mdx")).sort();
  const sources = await Promise.all(files.map(async (file) => {
    const absolute = path.join(paths.notes, file);
    const name = relative(absolute);
    const slug = slugOf(paths.notes, absolute);
    const analysis = analyzeFile(await readFile(absolute, "utf8"), name);
    problems.push(...analysis.problems);
    if (!slug.split("/").every((segment) => segmentPattern.test(segment))) {
      problems.push({ file: name, message: "Folder and file names must be lowercase kebab-case" });
    }
    return { slug, file: name, analysis, meta: readMeta(analysis.frontmatter, name, problems) };
  }));

  const fileOf = new Map<string, string>();
  for (const { slug, file } of sources) {
    const other = fileOf.get(slug);
    if (other) problems.push({ file, message: `Same note as ${other}` });
    else fileOf.set(slug, file);
  }
  for (const { slug, file } of sources) {
    const parent = parentOf(slug);
    if (parent !== undefined && !fileOf.has(parent)) {
      problems.push({ file, message: `The folder needs a note of its own: content/notes/${parent}/index.mdx` });
    }
  }

  // Every slug, title and alias names exactly one note.
  const names = new Map<string, string>();
  for (const { slug, file, meta } of sources) {
    for (const name of new Set([slug, meta.title, ...meta.aliases].map(normalize))) {
      const other = names.get(name);
      if (other && other !== slug) problems.push({ file, message: `Name "${name}" is also used by ${other}` });
      else names.set(name, slug);
    }
  }
  // The last part of a path also names a note when no other note shares it.
  const lastParts = Map.groupBy(sources, ({ slug }) => normalize(slug.slice(slug.lastIndexOf("/") + 1)));
  for (const [name, owners] of lastParts) {
    if (owners.length === 1 && !names.has(name)) names.set(name, owners[0].slug);
  }
  const resolve = (name: string) => names.get(normalize(name));

  const notes = new Map<string, Note>(sources.map(({ slug, analysis, meta }) => [slug, {
    slug,
    parent: parentOf(slug),
    ...meta,
    headings: analysis.headings,
    blocks: analysis.blocks,
    links: [],
    citations: [],
    terms: analysis.terms,
    wanted: [],
  }]));

  // Every name of a term is defined once in the whole wiki.
  const termNames = new Map<string, { slug: string; id: string }>();
  for (const { slug, file, analysis } of sources) {
    for (const term of analysis.terms) {
      for (const name of new Set(term.names.map(normalize))) {
        const other = termNames.get(name);
        if (other) problems.push({ file, line: term.line, message: `Term "${name}" is also defined in ${other.slug}` });
        else termNames.set(name, { slug, id: term.id });
      }
    }
  }
  const resolveTerm = (name: string) => termNames.get(normalize(name));

  for (const { slug, file, analysis, meta } of sources) {
    const note = notes.get(slug)!;
    note.requires = meta.requires.flatMap((name) => {
      const target = resolve(name);
      if (!target) problems.push({ file, message: `Unknown prerequisite "${name}"` });
      else if (target === slug) problems.push({ file, message: "A note cannot require itself" });
      else return [target];
      return [];
    });
    const termLinks = analysis.termRefs.flatMap(({ term, wanted, line }) => {
      const found = resolveTerm(term);
      if (wanted && found) problems.push({ file, line, message: `"${term}" is defined in ${found.slug}; write [=${term}=]` });
      if (!wanted && !found) problems.push({ file, line, message: `Undefined term "${term}"; write [=?${term}=] until it is defined` });
      return found && found.slug !== slug ? [found.slug] : [];
    });
    note.wanted = [...new Set(analysis.termRefs.filter(({ wanted }) => wanted).map(({ term }) => term))];
    note.links = [...new Set([...resolveLinks(note, analysis, notes, resolve, file, problems), ...termLinks])];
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

  problems.push(...findCycles(notes, (slug) => fileOf.get(slug)!));
  if (problems.length > 0) throw new WikiError(problems);

  const index: WikiIndex = { notes: [...notes.values()], bibliography };
  return { index, notes, macros, resolve, resolveTerm };
}

function analyzeFile(source: string, file: string): Analysis {
  try {
    return analyze(parseNote(source), file);
  } catch (error) {
    const { message, line } = error as Error & { line?: number };
    return {
      frontmatter: {}, headings: [], blocks: [], links: [], citations: [], terms: [], termRefs: [],
      problems: [{ file, line, message }],
    };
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

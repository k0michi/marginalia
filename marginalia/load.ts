import { existsSync, readFileSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { parse as parseYaml } from "yaml";
import { analyze, parseNote, type Analysis } from "./analyze.ts";
import { MarginaliaError, type Problem } from "./errors.ts";
import { checkLedger, follow, readLedger, type CurrentIds, type Ledger } from "./ids.ts";
import { unlinkedTerms, type LintTerm } from "./lint.ts";
import { findAnchor, type BlockRef, type LeanDeclaration, type Note, type NoteMeta, type Reference, type Typeset, type MarginaliaIndex } from "./model.ts";
import { mathProblems } from "./typeset.ts";
import { readLean } from "./lean.ts";
import { leanHash, leanModules, type LeanModule } from "./leanNotes.ts";

export type Marginalia = {
  index: MarginaliaIndex;
  notes: Map<string, Note>;
  /** KaTeX macros shared by every note. */
  macros: Record<string, string>;
  /** Resolves a slug, title or alias to a slug. */
  resolve(name: string): string | undefined;
  /** Finds where a term is defined. */
  resolveTerm(name: string): TermTarget | undefined;
  /** Suggestions that need judgement and do not fail the build; `npm run lint` lists them. */
  warnings: Problem[];
  /** The Lean modules made from the notes' Lean code, for `npm run lean`. */
  leanModules: LeanModule[];
};

/** Where a term is defined: its anchor and the block it is defined in, if any. */
export type TermTarget = { slug: string; id: string; block?: string };

export const contentPaths = (root: string) => ({
  dir: path.join(root, "content"),
  notes: path.join(root, "content", "notes"),
  bibliography: path.join(root, "content", "bibliography.yaml"),
  macros: path.join(root, "content", "macros.yaml"),
  ids: path.join(root, "content", "ids.yaml"),
  lean: path.join(root, "lean", "build", "blocks.json"),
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
/**
 * `ledger: false` skips comparing block ids with content/ids.yaml, for the
 * script that updates it. `lean: false` skips reading what Lean checked, for
 * the script that runs Lean.
 */
export async function loadMarginalia(root: string, options: { ledger?: boolean; lean?: boolean } = {}): Promise<Marginalia> {
  const paths = contentPaths(root);
  const problems: Problem[] = [];
  const relative = (file: string) => path.relative(root, file);

  const bibliography = readBibliography(paths.bibliography, relative(paths.bibliography), problems);
  const macros = readMacros(paths.macros, relative(paths.macros), problems);
  const ledger = readLedger(paths.ids, relative(paths.ids), problems);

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

  // Every slug, title and alias names exactly one note; a title with math also does without its `$`.
  const names = new Map<string, string>();
  for (const { slug, file, meta } of sources) {
    for (const name of new Set([slug, meta.title, meta.title.replaceAll("$", ""), ...meta.aliases].map(normalize))) {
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
    blocks: analysis.blocks.map((block) => ({ ...block })),
    links: [],
    citations: [],
    citationCounts: {},
    terms: analysis.terms.map(({ owner, section, ...term }) => withBlock(term, blockIdAt(analysis, owner))),
    wanted: [],
    uses: [],
  }]));

  // Every name of a term is defined once in all the notes.
  const termNames = new Map<string, TermTarget>();
  for (const { slug, file } of sources) {
    for (const term of notes.get(slug)!.terms) {
      for (const name of new Set(term.names.map(normalize))) {
        const other = termNames.get(name);
        if (other) problems.push({ file, line: term.line, message: `Term "${name}" is also defined in ${other.slug}` });
        else termNames.set(name, withBlock({ slug, id: term.id }, term.block));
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
    note.links = [...new Set([...resolveLinks(note, analysis, notes, resolve, file, problems, ledger), ...termLinks])];
    if (meta.paper && !Object.hasOwn(bibliography, meta.paper)) {
      problems.push({ file, message: `Unknown paper "${meta.paper}"` });
    }
    const cited = analysis.citations.flatMap(({ key, line }) => {
      if (Object.hasOwn(bibliography, key)) return [key];
      problems.push({ file, line, message: `Unknown citation key "${key}"` });
      return [];
    });
    note.citations = [...new Set([...(meta.paper ? [meta.paper] : []), ...cited])];
    for (const key of cited) note.citationCounts[key] = (note.citationCounts[key] ?? 0) + 1;
  }

  for (const { slug, analysis } of sources) collectUses(notes.get(slug)!, analysis, notes, resolve, resolveTerm);

  problems.push(...findCycles(
    [...notes.keys()],
    (slug) => notes.get(slug)!.requires,
    (cycle) => ({ file: fileOf.get(cycle[0])!, message: `Prerequisite cycle: ${cycle.join(" → ")}` }),
  ));
  // Block ids are unique in all the notes: progress is stored under the id alone.
  const blockIds: CurrentIds = new Map();
  for (const { slug, file } of sources) {
    for (const block of notes.get(slug)!.blocks) {
      if (block.id === undefined || block.generated) continue;
      const other = blockIds.get(block.id);
      if (other) problems.push({ file, line: block.line, message: `Block id "${block.id}" is also used in ${other.file}` });
      else blockIds.set(block.id, { file, line: block.line });
    }
  }
  if (ledger && options.ledger !== false) problems.push(...checkLedger(ledger, blockIds, relative(paths.ids)));
  const modules = leanModules(sources.map(({ slug, file, analysis }) =>
    ({ slug, file, requires: notes.get(slug)!.requires, fences: analysis.lean })), problems);
  const lean = readLean(paths.lean, relative(paths.lean), blockIds, problems, modules.length > 0 && options.lean !== false ? leanHash(modules) : undefined);
  addLeanUses(notes, lean);
  const blockKey = ({ slug, id }: BlockRef) => `${slug}#${id}`;
  const blocks = new Map([...notes.values()].flatMap((note) =>
    note.blocks.flatMap((block) => block.id ? [[blockKey({ slug: note.slug, id: block.id }), { note, block }] as const] : [])));
  problems.push(...findCycles(
    [...blocks.keys()],
    (key) => (blocks.get(key)!.block.uses ?? []).map(blockKey),
    (cycle) => {
      const { note, block } = blocks.get(cycle[0])!;
      return { file: fileOf.get(note.slug)!, line: block.line, message: `Circular use: ${cycle.join(" → ")}` };
    },
  ));

  // Note and block titles may contain inline math, typeset here so that a TeX error fails the build.
  const math: Record<string, Typeset> = {};
  for (const { slug, file } of sources) {
    const note = notes.get(slug)!;
    for (const message of mathProblems(note.title, macros, math)) problems.push({ file, message });
    for (const block of note.blocks) {
      if (block.title === undefined) continue;
      for (const message of mathProblems(block.title, macros, math)) problems.push({ file, line: block.line, message });
    }
  }

  if (problems.length > 0) throw new MarginaliaError(problems);

  const lintTerms: LintTerm[] = [...notes.values()].flatMap((note) =>
    note.terms.map((term) => ({ key: `${note.slug}#${term.id}`, names: term.names, block: term.block, slug: note.slug })));
  const termKey = (name: string) => {
    const target = resolveTerm(name);
    return target && `${target.slug}#${target.id}`;
  };
  const warnings = sources.flatMap(({ slug, file, analysis }) => unlinkedTerms(file, slug, analysis, lintTerms, termKey));

  const index: MarginaliaIndex = {
    notes: [...notes.values()],
    math,
    bibliography,
    ids: { renamed: ledger?.renamed ?? {}, retired: ledger?.retired ?? [] },
  };
  return { index, notes, macros, resolve, resolveTerm, warnings, leanModules: modules };
}

function analyzeFile(source: string, file: string): Analysis {
  try {
    return analyze(parseNote(source), file);
  } catch (error) {
    const { message, line } = error as Error & { line?: number };
    return {
      frontmatter: {}, headings: [], blocks: [], links: [], citations: [], terms: [], termRefs: [], prose: [], lean: [],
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
  ledger?: Ledger,
) {
  return analysis.links.flatMap(({ target, anchor, line }) => {
    const slug = target ? resolve(target) : note.slug;
    if (!slug) {
      problems.push({ file, line, message: `Unknown note "${target}"` });
      return [];
    }
    const found = anchor === undefined ? undefined : findAnchor(notes.get(slug)!, anchor);
    if (anchor !== undefined && !found) {
      const renamed = ledger && Object.hasOwn(ledger.renamed, anchor) ? `; it was renamed to #${follow(ledger, anchor)}` : "";
      problems.push({ file, line, message: `No anchor #${anchor} in ${slug}${renamed}` });
    }
    if (found?.type === "block" && found.block.generated) {
      problems.push({ file, line, message: `#${anchor} in ${slug} is numbered automatically and changes with the numbering; give the block an id to link to it` });
    }
    return slug === note.slug ? [] : [slug];
  });
}

// Leaves the key out rather than storing undefined.
const withBlock = <T extends object>(value: T, block?: string): T & { block?: string } =>
  (block === undefined ? value : { ...value, block });

const blockIdAt = (analysis: Analysis, index?: number) => (index === undefined ? undefined : analysis.blocks[index].id);

/**
 * Records every reference to a block or a term. A numbered block uses the
 * blocks that it or its proof links to, and the blocks that define the
 * terms it references.
 */
function collectUses(
  note: Note,
  analysis: Analysis,
  notes: Map<string, Note>,
  resolve: (name: string) => string | undefined,
  resolveTerm: (name: string) => TermTarget | undefined,
) {
  type Found = { to: BlockRef; block?: string; line?: number; owner?: number; section?: string };
  const found: Found[] = [
    ...analysis.links.flatMap(({ target, anchor, line, owner, section }): Found[] => {
      const slug = target ? resolve(target) : note.slug;
      const at = slug && anchor !== undefined ? findAnchor(notes.get(slug)!, anchor) : undefined;
      if (at?.type === "block" && at.block.number !== undefined) return [{ to: { slug: slug!, id: anchor! }, block: anchor, line, owner, section }];
      if (at?.type === "term") return [{ to: { slug: slug!, id: anchor! }, block: at.term.block, line, owner, section }];
      return [];
    }),
    ...analysis.termRefs.flatMap(({ term, wanted, line, owner, section }): Found[] => {
      const at = wanted ? undefined : resolveTerm(term);
      return at ? [{ to: { slug: at.slug, id: at.id }, block: at.block, line, owner, section }] : [];
    }),
  ].sort((a, b) => (a.line ?? 0) - (b.line ?? 0));

  const uses = new Map<number, Map<string, BlockRef>>();
  for (const { to, block, owner, section } of found) {
    const from = blockIdAt(analysis, owner);
    // A definition that mentions its own terms does not use itself.
    if (to.slug === note.slug && from !== undefined && (to.id === from || block === from)) continue;
    note.uses.push(from !== undefined ? { to, from } : section !== undefined ? { to, section } : { to });
    if (owner === undefined || block === undefined) continue;
    if (!uses.has(owner)) uses.set(owner, new Map());
    uses.get(owner)!.set(`${to.slug}#${block}`, { slug: to.slug, id: block });
  }
  for (const [owner, targets] of uses) note.blocks[owner].uses = [...targets.values()];
}

/**
 * Adds the uses Lean found: a block uses the blocks whose declarations its own
 * declaration mentions. They count like links, in the block's uses and in the
 * note's, so they appear in the "使う / 使われる" lists and the block graph.
 */
function addLeanUses(notes: Map<string, Note>, lean: Record<string, LeanDeclaration>) {
  const at = new Map([...notes.values()].flatMap((note) =>
    note.blocks.flatMap((block) => (block.id && !block.generated ? [[block.id, { note, block }] as const] : []))));
  for (const [id, { uses }] of Object.entries(lean)) {
    const { note, block } = at.get(id)!;
    for (const used of uses) {
      const to = { slug: at.get(used)!.note.slug, id: used };
      if (!(block.uses ??= []).some((ref) => ref.slug === to.slug && ref.id === to.id)) block.uses.push(to);
      note.uses.push({ to, from: id });
    }
  }
}

/** Reports one problem for each cycle found by following `next` from every node. */
function findCycles(nodes: string[], next: (node: string) => string[], problem: (cycle: string[]) => Problem): Problem[] {
  const problems: Problem[] = [];
  const state = new Map<string, "visiting" | "done">();
  const visit = (node: string, trail: string[]) => {
    if (state.get(node) === "done") return;
    if (state.get(node) === "visiting") {
      problems.push(problem([...trail.slice(trail.indexOf(node)), node]));
      return;
    }
    state.set(node, "visiting");
    for (const following of next(node)) visit(following, [...trail, node]);
    state.set(node, "done");
  };
  for (const node of nodes) visit(node, []);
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

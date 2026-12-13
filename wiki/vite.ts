import mdx from "@mdx-js/rollup";
import path from "node:path";
import rehypeKatex from "rehype-katex";
import type { VFile } from "vfile";
import type { Plugin, ViteDevServer } from "vite";
import { markdownPlugins } from "./analyze.ts";
import { contentPaths, loadWiki, slugOf, type Wiki } from "./load.ts";
import { remarkWiki } from "./remark.ts";

const virtualId = "virtual:wiki";
const resolvedId = `\0${virtualId}`;

/**
 * Builds the wiki index, serves it as `virtual:wiki` and compiles notes.
 * In development any change under `content/` rebuilds the index and reloads the page.
 */
export function wiki({ root = process.cwd() } = {}): Plugin[] {
  const paths = contentPaths(root);
  let current: Wiki | undefined;
  let failure: unknown;
  let serving = false;
  const getWiki = () => {
    if (failure) throw failure;
    if (!current) throw new Error("The wiki index has not been built");
    return current;
  };
  // rehype-katex reads its options on every run, so macros can be filled in after loading.
  const katex = { macros: {} as Record<string, string> };
  // A build fails on broken content; the dev server keeps running and shows the error instead.
  const load = async () => {
    try {
      current = await loadWiki(root);
      failure = undefined;
    } catch (error) {
      failure = error;
      if (!serving) throw error;
      return;
    }
    for (const key of Object.keys(katex.macros)) delete katex.macros[key];
    Object.assign(katex.macros, current.macros);
  };

  const compiler = mdx({
    remarkPlugins: [...markdownPlugins, [remarkWiki, { getWiki, slugOf: (file: string) => slugOf(paths.notes, file) }]],
    rehypePlugins: [[rehypeKatex, katex], rehypeFailOnMathErrors],
  });

  return [
    {
      name: "wiki",
      enforce: "pre",
      configResolved(config) {
        serving = config.command === "serve";
      },
      async buildStart() {
        if (!current) await load();
      },
      resolveId(id) {
        if (id === virtualId) return resolvedId;
      },
      load(id) {
        if (id === resolvedId) return `export default ${JSON.stringify(getWiki().index)};`;
      },
      configureServer(server) {
        server.watcher.add(paths.dir);
        const reload = async (file: string) => {
          if (!file.startsWith(paths.dir + path.sep)) return;
          await load();
          invalidateAll(server);
          if (failure) server.ws.send({ type: "error", err: { message: String((failure as Error).message), stack: "", plugin: "wiki" } });
          else server.ws.send({ type: "full-reload" });
        };
        server.watcher.on("add", reload).on("change", reload).on("unlink", reload);
      },
    },
    // @mdx-js/rollup is typed against Rollup; Vite (Rolldown) runs it unchanged.
    { ...(compiler as Plugin), enforce: "pre" },
  ];
}

// Numbering and link text in one note depend on other notes, so everything is recompiled.
function invalidateAll(server: ViteDevServer) {
  for (const environment of Object.values(server.environments)) {
    environment.moduleGraph.invalidateAll();
  }
}

// rehype-katex renders invalid TeX in red and only warns; a typo in a formula should stop the build.
function rehypeFailOnMathErrors() {
  return (_tree: unknown, file: VFile) => {
    const problem = file.messages.find((message) => message.source === "rehype-katex");
    if (!problem) return;
    const cause = problem.cause instanceof Error ? `: ${problem.cause.message}` : "";
    file.fail(`${problem.reason}${cause}`, problem.place);
  };
}

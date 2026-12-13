import mdx from "@mdx-js/rollup";
import path from "node:path";
import rehypeKatex from "rehype-katex";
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
  const getWiki = () => {
    if (!current) throw new Error("The wiki index has not been built");
    return current;
  };
  // rehype-katex reads its options on every run, so macros can be filled in after loading.
  const katex = { macros: {} as Record<string, string>, strict: "error" as const };
  const load = async () => {
    current = await loadWiki(root);
    for (const key of Object.keys(katex.macros)) delete katex.macros[key];
    Object.assign(katex.macros, current.macros);
  };

  const compiler = mdx({
    remarkPlugins: [...markdownPlugins, [remarkWiki, { getWiki, slugOf }]],
    rehypePlugins: [[rehypeKatex, katex]],
  });

  return [
    {
      name: "wiki",
      enforce: "pre",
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
          try {
            await load();
          } catch (error) {
            server.ws.send({ type: "error", err: { message: (error as Error).message, stack: "" } });
            return;
          }
          invalidateAll(server);
          server.ws.send({ type: "full-reload" });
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

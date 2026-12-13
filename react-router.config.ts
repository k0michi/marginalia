import type { Config } from "@react-router/dev/config";
import { loadWiki } from "./wiki/load.ts";

export default {
  basename: process.env.BASE_PATH ?? "/",
  ssr: false,
  async prerender() {
    const { index } = await loadWiki(process.cwd());
    return ["/", "/graph", "/graph/blocks", "/terms", "/marks", "/about", ...index.notes.map(({ slug }) => `/notes/${slug}`)];
  },
} satisfies Config;

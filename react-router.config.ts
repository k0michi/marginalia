import type { Config } from "@react-router/dev/config";
import { loadMarginalia } from "./marginalia/load.ts";

export default {
  basename: process.env.BASE_PATH ?? "/",
  ssr: false,
  async prerender() {
    const { index } = await loadMarginalia(process.cwd());
    return ["/", "/graph", "/graph/blocks", "/terms", "/marks", "/about", ...index.notes.map(({ slug }) => `/notes/${slug}`)];
  },
} satisfies Config;

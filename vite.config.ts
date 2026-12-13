import { fileURLToPath } from "node:url";
import { reactRouter } from "@react-router/dev/vite";
import { defineConfig } from "vite";
import { wiki } from "./wiki/vite.ts";

export default defineConfig({
  base: process.env.BASE_PATH ?? "/",
  resolve: { alias: { "~": fileURLToPath(new URL("app", import.meta.url)) } },
  plugins: [wiki(), reactRouter()],
});

import { fileURLToPath } from "node:url";
import { reactRouter } from "@react-router/dev/vite";
import { defineConfig } from "vite";
import { marginalia } from "./marginalia/vite.ts";

export default defineConfig({
  base: process.env.BASE_PATH ?? "/",
  resolve: { alias: { "~": fileURLToPath(new URL("app", import.meta.url)) } },
  plugins: [marginalia(), reactRouter()],
});

import { index, route, type RouteConfig } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("notes/:slug", "routes/note.tsx"),
] satisfies RouteConfig;

import { index, route, type RouteConfig } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("graph", "routes/graph.tsx"),
  route("terms", "routes/terms.tsx"),
  route("notes/*", "routes/note.tsx"),
] satisfies RouteConfig;

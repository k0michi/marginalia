import { index, route, type RouteConfig } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("graph", "routes/graph.tsx"),
  route("graph/blocks", "routes/graph-blocks.tsx"),
  route("terms", "routes/terms.tsx"),
  route("marks", "routes/marks.tsx"),
  route("about", "routes/about.tsx"),
  route("notes/*", "routes/note.tsx"),
] satisfies RouteConfig;

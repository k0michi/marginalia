import { DependencyGraph, GraphTabs } from "~/components/DependencyGraph";
import { notes } from "~/marginalia";
import { pageTitle } from "~/site";

export const meta = () => [{ title: pageTitle("依存グラフ") }];

export default function Graph() {
  return <div className="page page-graph">
    <h1>依存グラフ</h1>
    <GraphTabs />
    <p className="note-meta">矢印は「前提 → それを使うノート」。</p>
    <DependencyGraph notes={notes} />
  </div>;
}

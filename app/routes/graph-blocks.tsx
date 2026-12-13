import { BlockGraph, GraphTabs } from "~/components/DependencyGraph";

export const meta = () => [{ title: "定理と定義の依存グラフ | 数学 Wiki" }];

export default function GraphBlocks() {
  return <div className="page">
    <h1>依存グラフ</h1>
    <GraphTabs />
    <p className="note-meta">矢印は「使われる側 → 使う側」。定理の証明で使ったもの、定義で参照した語の定義も含む。</p>
    <BlockGraph />
  </div>;
}

import { Link } from "react-router";
import { pageTitle, repository, siteName, sourceUrl } from "~/site";

export const meta = () => [{ title: pageTitle("このサイトについて") }];

export default function About() {
  return <div className="page about">
    <h1>このサイトについて</h1>
    <p>{siteName} は、個人的な数学 DeepWiki です。読者に向けた記事ではなく、持ち主が自分の理解のために書いているノートです。定義・定理・ノートが互いにどう依存しているかを、リンクとグラフでたどれるようにしています。</p>

    <h2>使い方</h2>
    <ul>
      <li><Link to="/">索引</Link>：すべてのノートの一覧。タイトル・別名・タグで絞り込めます</li>
      <li><Link to="/terms">用語</Link>：定義された語と、まだ定義していない語</li>
      <li><Link to="/graph">依存グラフ</Link>：ノートとブロックの依存関係</li>
      <li><Link to="/marks">評価履歴</Link>：ブロックごとの自己評価。このブラウザの中にだけ保存され、どこにも送信されません</li>
    </ul>

    <h2>免責</h2>
    <p>内容の正確さや完全さは保証しません。誤りや未確認の主張を含むことがあります。このサイトの内容を利用したことによって生じたいかなる結果についても、作者は責任を負いません。</p>

    <h2>ライセンス</h2>
    <p>ノートとソースコードは <a href="https://creativecommons.org/publicdomain/zero/1.0/deed.ja">CC0 1.0</a> のもとで公開しています。作者は著作権を放棄しており、許可なく自由に複製・改変・再配布できます（<a href={sourceUrl("LICENSE")}>LICENSE</a>）。ただし、引用・参照している論文や書籍の権利は、それぞれの著作者にあります。</p>

    <h2>ソース</h2>
    <p><a href={repository}>{repository.replace("https://", "")}</a></p>
  </div>;
}

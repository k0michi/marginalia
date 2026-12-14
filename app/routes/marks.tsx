import { useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import { deleteMark, importMarks, useAllMarks, type StoredMark } from "~/lib/markStore";
import { exportMarks, gradeOf, grades, groupMarks, orphanMarks, parseMarks, type Grade } from "~/lib/marks";
import { pageTitle } from "~/site";
import { allBlocks, blockLabel, idLedger, notePath } from "~/marginalia";
import { MathText } from "~/components/MathText";

export const meta = () => [{ title: pageTitle("評価履歴") }];

// Only blocks with ids written in the notes can be marked.
const markable = allBlocks.filter(({ block }) => !block.generated);
const current = new Set(markable.map(({ block }) => block.id!));

const time = new Intl.DateTimeFormat("ja", { dateStyle: "medium", timeStyle: "short" });
const day = (at: number) => new Date(at).toISOString().slice(0, 10);

type Filter = "all" | Grade | "none";

export default function Marks() {
  const marks = useAllMarks();
  const [filter, setFilter] = useState<Filter>("all");
  const groups = useMemo(() => marks && groupMarks(marks, idLedger), [marks]);
  const orphans = useMemo(() => marks && orphanMarks(marks, idLedger, current), [marks]);

  const rows = markable.map((entry) => ({ ...entry, history: groups?.get(entry.block.id!) ?? [] }));
  const latest = (history: StoredMark[]) => history.at(-1)?.grade;
  const count = (wanted: Filter) => rows.filter(({ history }) => matches(latest(history), wanted)).length;
  const shown = rows.filter(({ history }) => matches(latest(history), filter));

  return <div className="page">
    <h1>評価履歴</h1>
    <p className="note-meta">自己評価はこのブラウザの中にだけ保存されます。書き出したファイルを別のブラウザで読み込めば移せます。</p>
    <Backup marks={marks} />
    {marks === undefined ? <p className="note-meta">読み込み中…</p> : <>
      <div className="tag-filter marks-filter" role="group" aria-label="最新の評価で絞り込む">
        {(["all", ...grades.map(({ value }) => value), "none"] as Filter[]).map((value) =>
          <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)}>
            {value === "all" ? "すべて" : value === "none" ? "未評価" : `${gradeOf(value).symbol} ${gradeOf(value).label}`}
            <span className="count">{count(value)}</span>
          </button>)}
      </div>
      {shown.length === 0
        ? <p className="note-meta">該当するブロックはありません。</p>
        : <ul className="marks-list">{shown.map(({ note, block, history }) => {
          const last = history.at(-1);
          return <li key={block.id}>
            <details>
              <summary>
                <span className={`marks-state grade-${last?.grade ?? 0}`}>{last ? gradeOf(last.grade).symbol : "–"}</span>
                <span className="marks-block">
                  <Link to={notePath(note.slug, block.id)}>{blockLabel(block)}{block.title && <> <MathText text={block.title} /></>}</Link>
                  <span className="marks-note"><MathText text={note.title} /></span>
                </span>
                <span className="marks-meta">{history.length > 0 ? `${history.length} 回・${time.format(last!.at)}` : "未評価"}</span>
              </summary>
              {history.length === 0
                ? <p className="note-meta">まだ評価していません。ノートの見出しの右端から評価できます。</p>
                : <History marks={[...history].reverse()} />}
            </details>
          </li>;
        })}</ul>}
      {orphans && orphans.length > 0 && <section aria-labelledby="orphans">
        <h2 id="orphans">孤立した記録 <span className="count">{orphans.length}</span></h2>
        <p className="note-meta">廃止された id や、どのノートにもない id の記録です。どのブロックにも表示されません。</p>
        <History marks={[...orphans].reverse()} showId />
      </section>}
    </>}
  </div>;
}

function matches(grade: Grade | undefined, filter: Filter) {
  return filter === "all" || (filter === "none" ? grade === undefined : grade === filter);
}

function History({ marks, showId }: { marks: StoredMark[]; showId?: boolean }) {
  return <ol className="marks-history">{marks.map((mark) => <li key={String(mark.key)} className={`grade-${mark.grade}`}>
    <span className="mark-symbol">{gradeOf(mark.grade).symbol}</span>
    <span>{gradeOf(mark.grade).label}</span>
    {showId && <code>{mark.id}</code>}
    <time dateTime={new Date(mark.at).toISOString()}>{time.format(mark.at)}</time>
    <button type="button" className="marks-delete" onClick={() => {
      if (confirm(`${time.format(mark.at)} の「${gradeOf(mark.grade).label}」を削除しますか？元に戻せません。`)) void deleteMark(mark.key);
    }}>削除</button>
  </li>)}</ol>;
}

/** Writes every mark to a file, and reads one back in. */
function Backup({ marks }: { marks: StoredMark[] | undefined }) {
  const input = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<string>();

  const save = () => {
    const url = URL.createObjectURL(new Blob([exportMarks(marks ?? [])], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `marginalia-marks-${day(Date.now())}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };
  const load = async (file: File) => {
    try {
      const incoming = parseMarks(await file.text());
      const added = await importMarks(incoming);
      setStatus(`${added} 件を読み込みました${incoming.length > added ? `（${incoming.length - added} 件はすでにありました）` : ""}。`);
    } catch (error) {
      setStatus(`読み込めませんでした：${(error as Error).message}`);
    }
  };

  return <div className="marks-backup">
    <button type="button" onClick={save} disabled={marks === undefined}>書き出す</button>
    <button type="button" onClick={() => input.current?.click()} disabled={marks === undefined}>読み込む</button>
    <input ref={input} type="file" accept="application/json,.json" hidden onChange={(event) => {
      const file = event.target.files?.[0];
      event.target.value = "";
      if (file) void load(file);
    }} />
    {status && <span className="note-meta" role="status">{status}</span>}
  </div>;
}

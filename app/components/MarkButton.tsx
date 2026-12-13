import { useRef, useState } from "react";
import { addMark, useMarks } from "~/lib/markStore";
import { gradeOf, grades } from "~/lib/marks";
import { useDismiss } from "~/lib/useDismiss";

const time = new Intl.DateTimeFormat("ja", { dateStyle: "short", timeStyle: "short" });

/** The latest self-assessment of a block, and a panel to add one and see the recent ones. */
export function MarkButton({ id }: { id: string }) {
  const marks = useMarks(id);
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLSpanElement>(null);
  useDismiss(open, () => setOpen(false), container);
  const latest = marks?.at(-1);
  const grade = latest && gradeOf(latest.grade);

  return <span className="mark" ref={container}>
    <button type="button" className={`mark-button grade-${latest?.grade ?? 0}`} aria-expanded={open}
      aria-label={`自己評価：${grade ? grade.label : "未評価"}`} title={grade ? `${grade.label}（${time.format(latest!.at)}）` : "未評価"}
      onClick={() => setOpen(!open)}>
      {grade ? grade.symbol : "–"}
    </button>
    {open && <span className="mark-panel" role="group" aria-label="自己評価">
      <span className="mark-grades">
        {grades.map(({ value, symbol, label }) => <button key={value} type="button" className={`grade-${value}`}
          onClick={() => {
            void addMark(id, value);
            setOpen(false);
          }}>
          <span className="mark-symbol">{symbol}</span>{label}
        </button>)}
      </span>
      {marks && marks.length > 0 && <span className="mark-history">
        {marks.slice(-5).reverse().map((mark) => <span key={mark.at} className={`grade-${mark.grade}`}>
          <span className="mark-symbol">{gradeOf(mark.grade).symbol}</span>
          <time dateTime={new Date(mark.at).toISOString()}>{time.format(mark.at)}</time>
        </span>)}
      </span>}
    </span>}
  </span>;
}

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useDismiss } from "~/lib/useDismiss";

/**
 * Colour scheme and text size, kept in localStorage and set as data-theme and
 * data-text-size on <html>. "system" and "medium" are the defaults and
 * leave the attribute off.
 */
const settings = {
  theme: { attribute: "theme", storageKey: "theme", fallback: "system", values: ["system", "light", "dark", "paper"] },
  textSize: { attribute: "textSize", storageKey: "text-size", fallback: "medium", values: ["small", "medium", "large"] },
} as const;

type Theme = (typeof settings.theme.values)[number];
type TextSize = (typeof settings.textSize.values)[number];
type Setting = (typeof settings)[keyof typeof settings];

/** Runs before the page paints so a stored choice never flashes the default. */
export const displayScript = `try{${Object.values(settings).map(({ attribute, storageKey, fallback, values }) =>
  `var v=localStorage.getItem(${JSON.stringify(storageKey)});if(v!==${JSON.stringify(fallback)}&&${JSON.stringify(values)}.indexOf(v)>=0)document.documentElement.dataset.${attribute}=v;`).join("")}}catch(e){}`;

function apply(setting: Setting, value: string) {
  const data = document.documentElement.dataset;
  if (value === setting.fallback) delete data[setting.attribute];
  else data[setting.attribute] = value;
  try {
    if (value === setting.fallback) localStorage.removeItem(setting.storageKey);
    else localStorage.setItem(setting.storageKey, value);
  } catch {
    // Storage can be unavailable; the choice then lasts for this page only.
  }
}

const current = <T extends string>(setting: Setting) =>
  (document.documentElement.dataset[setting.attribute] ?? setting.fallback) as T;

const themes: { value: Theme; label: string }[] = [
  { value: "system", label: "自動" },
  { value: "light", label: "ライト" },
  { value: "dark", label: "ダーク" },
  { value: "paper", label: "紙" },
];
const textSizes: { value: TextSize; label: string }[] = [
  { value: "small", label: "小" },
  { value: "medium", label: "中" },
  { value: "large", label: "大" },
];

export function DisplaySettings() {
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState<Theme>("system");
  const [textSize, setTextSize] = useState<TextSize>("medium");
  const container = useRef<HTMLDivElement>(null);
  useDismiss(open, () => setOpen(false), container);
  // The stored choice was applied by displayScript before hydration.
  useEffect(() => {
    setTheme(current<Theme>(settings.theme));
    setTextSize(current<TextSize>(settings.textSize));
  }, []);

  const label = themes.find(({ value }) => value === theme)!.label;
  return <div className="display" ref={container}>
    <button type="button" className="icon-button" aria-expanded={open} aria-haspopup="true"
      aria-label={`表示設定（配色：${label}）`} title="表示設定" onClick={() => setOpen(!open)}>
      <ThemeIcon theme={theme} />
    </button>
    {open && <div className="display-panel" role="group" aria-label="表示設定">
      <Options legend="配色" options={themes} selected={theme} onSelect={(value) => {
        apply(settings.theme, value);
        setTheme(value);
      }} icon={(value) => <ThemeIcon theme={value} size={14} />} />
      <Options legend="文字サイズ" options={textSizes} selected={textSize} onSelect={(value) => {
        apply(settings.textSize, value);
        setTextSize(value);
      }} />
    </div>}
  </div>;
}

function Options<T extends string>({ legend, options, selected, onSelect, icon }: {
  legend: string;
  options: { value: T; label: string }[];
  selected: T;
  onSelect: (value: T) => void;
  icon?: (value: T) => ReactNode;
}) {
  return <fieldset>
    <legend>{legend}</legend>
    <div className="display-options">
      {options.map(({ value, label }) => <button key={value} type="button" aria-pressed={selected === value} onClick={() => onSelect(value)}>
        {icon?.(value)}{label}
      </button>)}
    </div>
  </fieldset>;
}

function ThemeIcon({ theme, size = 18 }: { theme: Theme; size?: number }) {
  const common = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
  if (theme === "light") return <svg {...common}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>;
  if (theme === "dark") return <svg {...common}><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" /></svg>;
  if (theme === "paper") return <svg {...common}><path d="M6 3h9l4 4v14H6z" /><path d="M15 3v4h4M9 12h7M9 16h7" /></svg>;
  return <svg {...common}><rect x="3" y="4" width="18" height="12" /><path d="M8 20h8M12 16v4" /></svg>;
}

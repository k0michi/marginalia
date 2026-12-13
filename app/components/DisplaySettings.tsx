import { useEffect, useRef, useState, type ReactNode } from "react";
import { applyPaperTexture } from "~/lib/paperTexture";
import { useDismiss } from "~/lib/useDismiss";

/**
 * Colour scheme, background and text size, kept in localStorage and set as
 * data-theme, data-background and data-text-size on <html>. The defaults
 * leave the attribute off.
 */
const settings = {
  theme: { attribute: "theme", storageKey: "theme", fallback: "system", values: ["system", "light", "dark"] },
  background: { attribute: "background", storageKey: "background", fallback: "plain", values: ["plain", "paper"] },
  textSize: { attribute: "textSize", storageKey: "text-size", fallback: "medium", values: ["small", "medium", "large"] },
} as const;

type Theme = (typeof settings.theme.values)[number];
type Background = (typeof settings.background.values)[number];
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
];
const backgrounds: { value: Background; label: string }[] = [
  { value: "plain", label: "なし" },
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
  const [background, setBackground] = useState<Background>("plain");
  const [textSize, setTextSize] = useState<TextSize>("medium");
  const container = useRef<HTMLDivElement>(null);
  useDismiss(open, () => setOpen(false), container);
  // The stored choice was applied by displayScript before hydration.
  useEffect(() => {
    setTheme(current<Theme>(settings.theme));
    setBackground(current<Background>(settings.background));
    setTextSize(current<TextSize>(settings.textSize));
  }, []);
  // The texture is drawn in the browser, so only once paper is chosen.
  useEffect(() => {
    if (background === "paper") void applyPaperTexture();
  }, [background]);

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
      <Options legend="背景" options={backgrounds} selected={background} onSelect={(value) => {
        apply(settings.background, value);
        setBackground(value);
      }} />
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
  return <svg {...common}><rect x="3" y="4" width="18" height="12" /><path d="M8 20h8M12 16v4" /></svg>;
}

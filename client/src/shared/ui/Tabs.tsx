export function Tabs<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string; count?: number }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-1">
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          className={`flex h-8 items-center gap-2 rounded-lg px-3 text-sm transition-colors duration-150 ${
            value === o.value ? 'bg-card font-medium text-ink shadow-[0_1px_2px_rgba(0,0,0,0.06)] ring-1 ring-line' : 'text-ink-2 hover:text-ink'
          }`}
        >
          {o.label}
          {o.count !== undefined && <span className="font-mono text-xs text-ink-3 tabular">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

import { useState } from 'react';

export interface ActivityPoint {
  day: string;
  created: number;
  published: number;
  failed: number;
}

const H = 200;
const fmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' });

/** 14-day bar chart: published (accent) next to drafts created (neutral), failed as a red cap. */
export function ActivityChart({ data }: { data: ActivityPoint[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(4, ...data.map((d) => Math.max(d.created, d.published + d.failed)));
  const ticks = [0, Math.round(max / 2), max];
  const active = hover ?? data.length - 1;
  const point = data[active];

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs text-ink-3">{point ? fmt.format(new Date(point.day)) : ''}</p>
          <div className="mt-2 flex gap-6 text-sm">
            <span className="flex items-center gap-2">
              <span className="size-2 rounded-sm bg-pencil" /> Published <span className="font-medium tabular">{point?.published ?? 0}</span>
            </span>
            <span className="flex items-center gap-2">
              <span className="size-2 rounded-sm bg-[#d4d4d8]" /> Drafts <span className="font-medium tabular">{point?.created ?? 0}</span>
            </span>
            <span className="flex items-center gap-2">
              <span className="size-2 rounded-sm bg-bad" /> Failed <span className="font-medium tabular">{point?.failed ?? 0}</span>
            </span>
          </div>
        </div>
      </div>

      <div className="relative flex" style={{ height: H }}>
        <div className="flex w-8 flex-col justify-between pb-6 text-right font-mono text-[11px] text-ink-3">
          {[...ticks].reverse().map((t) => (
            <span key={t} className="-translate-y-1/2 leading-none">{t}</span>
          ))}
        </div>
        <div className="relative ml-3 flex-1">
          <div className="absolute inset-x-0 top-0 bottom-6 flex flex-col justify-between">
            {ticks.map((t) => (
              <div key={t} className="border-t border-dashed border-line" />
            ))}
          </div>
          <div className="absolute inset-x-0 top-0 bottom-6 flex items-end gap-[6px]" onMouseLeave={() => setHover(null)}>
            {data.map((d, i) => {
              const h = (v: number) => `${(v / max) * 100}%`;
              return (
                <div key={d.day} onMouseEnter={() => setHover(i)} className={`flex h-full flex-1 items-end justify-center gap-[3px] rounded-md transition-colors ${i === active ? 'bg-raised' : ''}`}>
                  <div className="w-[38%] rounded-t-[3px] bg-[#d4d4d8]" style={{ height: h(d.created) }} />
                  <div className="flex w-[38%] flex-col justify-end" style={{ height: '100%' }}>
                    {d.failed > 0 && <div className="w-full rounded-t-[3px] bg-bad" style={{ height: h(d.failed) }} />}
                    <div className={`w-full bg-pencil ${d.failed ? '' : 'rounded-t-[3px]'}`} style={{ height: h(d.published) }} />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="absolute inset-x-0 bottom-0 flex gap-[6px] font-mono text-[11px] text-ink-3">
            {data.map((d, i) => (
              <span key={d.day} className="flex-1 text-center">
                {i % 2 === data.length % 2 ? new Date(d.day).getDate() : ''}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

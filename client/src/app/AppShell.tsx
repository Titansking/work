import { useEffect, useState } from 'react';
import { LayoutGrid, ListChecks, PenLine, Rows3 } from 'lucide-react';
import { NavLink, Outlet } from 'react-router-dom';
import { getReviewer, setReviewer } from '../shared/api/http';
import { dashboardApi } from '../features/dashboard/model/dashboard.api';

const NAV = [
  { to: '/', label: 'Overview', icon: LayoutGrid, end: true },
  { to: '/compose', label: 'New post', icon: PenLine },
  { to: '/posts', label: 'Posts', icon: Rows3 },
  { to: '/jobs', label: 'Jobs', icon: ListChecks },
];

function Brand() {
  return (
    <div className="flex items-center gap-2">
      <svg width="20" height="20" viewBox="0 0 32 32" aria-hidden>
        <rect width="32" height="32" rx="8" fill="#171717" />
        <path d="M9 22.5c4-1 9.5-1 14 0" stroke="#5b7fe6" strokeWidth="2.2" fill="none" strokeLinecap="round" />
        <rect x="9" y="9" width="14" height="2.4" rx="1.2" fill="#fafafa" />
        <rect x="9" y="14" width="9" height="2.4" rx="1.2" fill="#a1a1a6" />
      </svg>
      <span className="text-[16px] font-semibold tracking-[-0.01em]">Postdesk</span>
    </div>
  );
}

function SystemStatus() {
  const [health, setHealth] = useState<{ ai: string; publisher: string } | null>(null);
  useEffect(() => {
    dashboardApi.health().then(setHealth).catch(() => setHealth(null));
  }, []);
  const aiReady = health && health.ai !== 'not-configured';
  return (
    <dl className="space-y-2 font-mono text-xs">
      <div className="flex items-center justify-between">
        <dt className="text-ink-3">AI</dt>
        <dd className="flex items-center gap-2 text-ink-2">
          <span className={`size-1.5 rounded-full ${aiReady ? 'bg-good' : 'bg-bad'}`} />
          {health ? (aiReady ? health.ai.split(':')[0] : 'not set') : '…'}
        </dd>
      </div>
      <div className="flex items-center justify-between">
        <dt className="text-ink-3">Publisher</dt>
        <dd className="text-ink-2">Mock · FB, IG</dd>
      </div>
    </dl>
  );
}

export function AppShell() {
  const [reviewer, setName] = useState(getReviewer);

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      <aside className="border-b border-line bg-[#f4f4f5] px-4 py-4 lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:border-r lg:border-b-0 lg:py-6">
        <div className="px-2">
          <Brand />
        </div>
        <nav className="mt-4 flex gap-1 overflow-x-auto lg:mt-8 lg:flex-col">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex h-9 shrink-0 items-center gap-3 rounded-lg px-2 text-sm transition-colors duration-150 ${
                  isActive ? 'bg-card font-medium text-ink shadow-[0_1px_2px_rgba(0,0,0,0.06)] ring-1 ring-line' : 'text-ink-2 hover:bg-[rgb(23_23_23/0.04)] hover:text-ink'
                }`
              }
            >
              <Icon size={16} strokeWidth={1.5} className="text-ink-3" />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto hidden space-y-6 px-2 lg:block">
          <label className="block">
            <span className="mb-2 block text-xs text-ink-3">Reviewing as</span>
            <input
              className="h-8 w-full rounded-lg border border-line-strong bg-card px-2 text-sm focus:border-pencil focus:outline-none"
              value={reviewer}
              maxLength={60}
              onChange={(e) => {
                setName(e.target.value);
                setReviewer(e.target.value);
              }}
            />
          </label>
          <SystemStatus />
        </div>
      </aside>
      <main className="mx-auto w-full max-w-[1440px] px-4 py-8 sm:px-8 lg:py-12">
        <Outlet />
      </main>
    </div>
  );
}

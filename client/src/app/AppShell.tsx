import { useEffect, useState } from 'react';
import { LayoutGrid, ListChecks, PenLine, Rows3 } from 'lucide-react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { Brand } from './Brand';
import { ThemeToggle } from '../shared/ui/theme';
import { useAuth } from '../features/auth/viewmodel/AuthProvider';
import { dashboardApi } from '../features/dashboard/model/dashboard.api';

const NAV = [
  { to: '/', label: 'Overview', icon: LayoutGrid, end: true },
  { to: '/compose', label: 'New post', icon: PenLine },
  { to: '/posts', label: 'Posts', icon: Rows3 },
  { to: '/jobs', label: 'Jobs', icon: ListChecks },
];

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

const CRUMBS: Record<string, string> = { '': 'Overview', compose: 'New post', posts: 'Posts', jobs: 'Jobs' };

function TopBar() {
  const parts = useLocation().pathname.split('/').filter(Boolean);
  const crumbs = parts.length === 0 ? [{ to: '/', label: 'Overview' }] : parts.map((p, i) => ({
    to: '/' + parts.slice(0, i + 1).join('/'),
    label: CRUMBS[p] ?? 'Post',
  }));
  return (
    <header className="sticky top-0 z-10 flex h-14 items-center justify-between gap-4 border-b border-line bg-topbar px-4 backdrop-blur sm:px-8">
      <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-sm">
        <span className="text-ink-3">Workspace</span>
        {crumbs.map((c, i) => (
          <span key={c.to} className="flex min-w-0 items-center gap-2">
            <span className="text-ink-3">/</span>
            {i === crumbs.length - 1 ? (
              <span className="truncate font-medium">{c.label}</span>
            ) : (
              <Link to={c.to} className="text-ink-2 transition-colors hover:text-ink">{c.label}</Link>
            )}
          </span>
        ))}
      </nav>
      <div className="flex items-center gap-3">
        <span className="hidden items-center gap-2 rounded-md border border-line bg-card px-2 py-1 font-mono text-[11px] text-ink-2 sm:flex">
          <span className="size-1.5 rounded-full bg-warn" />
          Sandbox · mock publishing
        </span>
        <ThemeToggle />
      </div>
    </header>
  );
}

export function AppShell() {
  const { user, logout } = useAuth();
  const initials = (user?.name ?? 'U').split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('');

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      <aside className="border-b border-line bg-sidebar px-4 py-4 lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:border-r lg:border-b-0 lg:py-6">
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
                  isActive ? 'bg-card font-medium text-ink shadow-[0_1px_2px_rgba(0,0,0,0.06)] ring-1 ring-line' : 'text-ink-2 hover:bg-hover hover:text-ink'
                }`
              }
            >
              <Icon size={16} strokeWidth={1.5} className="text-ink-3" />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto hidden space-y-6 px-2 lg:block">
          <div className="flex items-center gap-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-medium text-page">{initials}</span>
            <div className="min-w-0 flex-1 leading-tight">
              <p className="truncate text-sm font-medium">{user?.name}</p>
              <p className="truncate text-xs text-ink-3">{user?.email}</p>
            </div>
            <button onClick={logout} aria-label="Sign out" title="Sign out" className="rounded-md p-1.5 text-ink-3 transition-colors hover:bg-hover hover:text-ink">
              <LogOut size={16} strokeWidth={1.5} />
            </button>
          </div>
          <SystemStatus />
        </div>
      </aside>
      <div className="min-w-0">
        <TopBar />
        <main className="mx-auto w-full max-w-[1440px] px-4 py-8 sm:px-8 lg:py-10">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

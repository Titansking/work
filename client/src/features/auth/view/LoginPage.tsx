import { LogIn } from 'lucide-react';
import { Navigate } from 'react-router-dom';
import { Brand } from '../../../app/Brand';
import { Button, ErrorNote, Field, inputClass } from '../../../shared/ui/ui';
import { ThemeToggle } from '../../../shared/ui/theme';
import { useAuth } from '../viewmodel/AuthProvider';
import { DEMO, useLoginViewModel } from '../viewmodel/useLoginViewModel';

export function LoginPage() {
  const { user } = useAuth();
  const vm = useLoginViewModel();
  if (user) return <Navigate to="/" replace />;

  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex h-16 items-center justify-between px-6">
        <Brand />
        <ThemeToggle />
      </header>
      <main className="flex flex-1 items-center justify-center px-4 pb-16">
        <div className="enter w-full max-w-[400px]">
          <h1 className="font-display text-[32px] leading-[1.15] tracking-[-0.01em]">Sign in to Postdesk</h1>
          <p className="mt-2 text-sm text-ink-2">Draft, review and schedule Facebook and Instagram posts</p>

          <form
            className="mt-8 space-y-4 rounded-2xl border border-line bg-card p-6"
            onSubmit={(e) => {
              e.preventDefault();
              vm.submit();
            }}
          >
            <Field label="Email">
              <input className={inputClass} type="email" autoComplete="email" required value={vm.email} onChange={(e) => vm.setEmail(e.target.value)} />
            </Field>
            <Field label="Password">
              <input className={inputClass} type="password" autoComplete="current-password" required value={vm.password} onChange={(e) => vm.setPassword(e.target.value)} />
            </Field>
            <ErrorNote message={vm.error} />
            <Button type="submit" variant="primary" className="w-full" busy={vm.busy} icon={<LogIn size={16} strokeWidth={1.5} />}>
              Sign in
            </Button>
          </form>

          <div className="mt-4 flex items-center justify-between gap-4 rounded-xl border border-dashed border-line-strong px-4 py-3 text-sm">
            <div className="min-w-0">
              <p className="font-medium">Demo account</p>
              <p className="truncate font-mono text-xs text-ink-3">
                {DEMO.email} · {DEMO.password}
              </p>
            </div>
            <Button variant="ghost" onClick={vm.useDemo} className="shrink-0">
              Use demo
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
}

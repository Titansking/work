import { RotateCcw, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button, Card, CardHeader, Empty, ErrorNote, PageHeader, Spinner, StatusBadge } from '../../../shared/ui/ui';
import { Tabs } from '../../../shared/ui/Tabs';
import { formatDateTime, timeAgo } from '../../../shared/lib/format';
import { useJobsViewModel } from '../viewmodel/useJobsViewModel';
import type { JobStatus, PublishJob } from '../../posts/model/post.types';

const STATUSES: JobStatus[] = ['queued', 'scheduled', 'processing', 'published', 'failed'];

function JobDetail({ job, onClose, onRetry, retrying }: { job: PublishJob; onClose: () => void; onRetry: () => void; retrying: boolean }) {
  const rows: [string, string][] = [
    ['Platform', job.platform],
    ['Attempts', `${job.attempts} of ${job.maxAttempts}`],
    ['Scheduled', formatDateTime(job.scheduledAt)],
    ['Published', formatDateTime(job.publishedAt)],
    ['External id', job.externalId ?? '—'],
    ['Idempotency key', job.idempotencyKey],
  ];
  return (
    <Card className="lg:sticky lg:top-8">
      <CardHeader
        title="Job details"
        action={
          <button onClick={onClose} aria-label="Close" className="rounded-md p-1 text-ink-3 transition-colors hover:bg-raised hover:text-ink">
            <X size={16} strokeWidth={1.5} />
          </button>
        }
      />
      <div className="space-y-5 p-5">
        <div className="flex items-center justify-between">
          <Link to={`/posts/${job.postId}`} className="text-sm font-medium hover:underline">
            {job.post?.topic ?? 'Open post'}
          </Link>
          <StatusBadge status={job.status} />
        </div>
        <dl className="space-y-2 text-sm">
          {rows.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4">
              <dt className="text-ink-3">{k}</dt>
              <dd className="truncate text-right font-mono text-xs leading-5 capitalize">{v}</dd>
            </div>
          ))}
        </dl>
        {job.lastError && <ErrorNote message={job.lastError} />}
        {job.status === 'failed' && (
          <Button className="w-full" busy={retrying} onClick={onRetry} icon={<RotateCcw size={16} strokeWidth={1.5} />}>
            Retry job
          </Button>
        )}
        <div>
          <p className="mb-3 text-sm font-medium">Log</p>
          <ol className="space-y-2 border-l border-line pl-4">
            {job.logs.map((l, i) => (
              <li key={i} className="text-xs">
                <span className="font-mono text-ink-3">{new Date(l.at).toLocaleTimeString()}</span>
                <p className={l.level === 'error' ? 'text-bad' : 'text-ink-2'}>{l.message}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </Card>
  );
}

export function JobsPage() {
  const vm = useJobsViewModel();
  return (
    <div className="enter">
      <PageHeader title="Publishing jobs" subtitle="One job per post and platform. Failed attempts retry automatically with exponential backoff, up to three times" />
      <div className="mb-4">
        <Tabs
          value={vm.filter}
          onChange={vm.setFilter}
          options={[{ value: 'all' as const, label: 'All', count: vm.total }, ...STATUSES.map((s) => ({ value: s, label: s[0].toUpperCase() + s.slice(1), count: vm.counts[s] ?? 0 }))]}
        />
      </div>
      <div className="mb-4">
        <ErrorNote message={vm.error} />
      </div>
      <div className={`grid gap-6 ${vm.selected ? 'lg:grid-cols-[minmax(0,1fr)_380px]' : ''}`}>
        <Card className="overflow-hidden self-start">
          {vm.loading ? (
            <Spinner />
          ) : vm.jobs.length === 0 ? (
            <Empty title="No jobs">Approve a post and publish it to see jobs here</Empty>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="border-b border-line text-left text-xs text-ink-3">
                    <th className="px-5 py-3 font-normal">Post</th>
                    <th className="px-5 py-3 font-normal">Platform</th>
                    <th className="px-5 py-3 font-normal">Status</th>
                    <th className="px-5 py-3 text-right font-normal">Attempts</th>
                    <th className="px-5 py-3 text-right font-normal">Updated</th>
                  </tr>
                </thead>
                <tbody>
                  {vm.jobs.map((j) => (
                    <tr
                      key={j.id}
                      onClick={() => vm.select(j.id)}
                      className={`cursor-pointer border-b border-line transition-colors last:border-0 hover:bg-raised ${vm.selected?.id === j.id ? 'bg-raised' : ''}`}
                    >
                      <td className="max-w-xs truncate px-5 py-3">{j.post?.topic}</td>
                      <td className="px-5 py-3 capitalize text-ink-2">{j.platform}</td>
                      <td className="px-5 py-3">
                        <StatusBadge status={j.status} />
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-xs tabular">
                        {j.attempts}/{j.maxAttempts}
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-xs text-ink-3">{timeAgo(j.updatedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
        {vm.selected && <JobDetail job={vm.selected} onClose={() => vm.select(null)} onRetry={() => vm.retry(vm.selected!.id)} retrying={vm.retrying} />}
      </div>
    </div>
  );
}

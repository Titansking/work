import { Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button, Card, CardHeader, Empty, ErrorNote, PageHeader, Spinner, StatusBadge } from '../../../shared/ui/ui';
import { timeAgo } from '../../../shared/lib/format';
import { useDashboardViewModel } from '../viewmodel/useDashboardViewModel';
import type { JobStatus } from '../../posts/model/post.types';

const PIPELINE: { status: JobStatus; label: string; color: string }[] = [
  { status: 'published', label: 'Published', color: '#16a34a' },
  { status: 'scheduled', label: 'Scheduled', color: '#2f55c4' },
  { status: 'queued', label: 'Queued', color: '#a3a3a3' },
  { status: 'processing', label: 'Processing', color: '#b45309' },
  { status: 'failed', label: 'Failed', color: '#dc2626' },
];

function Stat({ label, value, note }: { label: string; value: number; note: string }) {
  return (
    <Card className="p-5">
      <p className="text-sm text-ink-2">{label}</p>
      <p className="mt-3 text-[32px] leading-none font-medium tabular">{value}</p>
      <p className="mt-3 text-xs text-ink-3">{note}</p>
    </Card>
  );
}

export function DashboardPage() {
  const { stats, error, loading, jobTotal, successRate } = useDashboardViewModel();
  if (loading) return <Spinner />;
  if (!stats) return <ErrorNote message={error} />;

  return (
    <div className="enter space-y-6">
      <PageHeader
        title="Overview"
        subtitle="Content in review and what the publishing queue is doing right now"
        action={
          <Link to="/compose">
            <Button variant="primary" icon={<Plus size={16} strokeWidth={1.5} />}>
              New post
            </Button>
          </Link>
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Total posts" value={stats.totalPosts} note={`${stats.posts.draft} in review · ${stats.posts.approved} approved`} />
        <Stat label="Scheduled" value={stats.scheduledPosts} note="Waiting for their publish time" />
        <Stat label="Published" value={stats.publishedPosts} note={successRate === null ? 'No finished jobs yet' : `${successRate}% of finished jobs`} />
        <Stat label="Failed jobs" value={stats.failedJobs} note="After all automatic retries" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <Card>
          <CardHeader title="Publishing pipeline" meta={`${jobTotal} jobs`} />
          <div className="p-5">
            {jobTotal === 0 ? (
              <Empty title="Nothing in the queue">Approved posts appear here once they are sent to publishing</Empty>
            ) : (
              <>
                <div className="flex h-3 overflow-hidden rounded-full bg-raised">
                  {PIPELINE.map((p) =>
                    stats.jobs[p.status] ? (
                      <div
                        key={p.status}
                        style={{ width: `${(stats.jobs[p.status] / jobTotal) * 100}%`, background: p.color }}
                        className="transition-[width] duration-500"
                        title={`${p.label}: ${stats.jobs[p.status]}`}
                      />
                    ) : null,
                  )}
                </div>
                <ul className="mt-6 divide-y divide-line">
                  {PIPELINE.map((p) => (
                    <li key={p.status} className="flex h-11 items-center justify-between text-sm">
                      <span className="flex items-center gap-3">
                        <span className="size-2 rounded-full" style={{ background: p.color }} />
                        {p.label}
                      </span>
                      <span className="flex items-center gap-4">
                        <span className="w-12 text-right font-mono text-xs text-ink-3 tabular">
                          {Math.round((stats.jobs[p.status] / jobTotal) * 100)}%
                        </span>
                        <span className="w-8 text-right font-medium tabular">{stats.jobs[p.status]}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader title="Recent jobs" action={<Link to="/jobs" className="text-sm text-pencil hover:underline">All jobs</Link>} />
          {stats.recentJobs.length === 0 ? (
            <Empty title="No jobs yet" />
          ) : (
            <ul className="divide-y divide-line">
              {stats.recentJobs.map((j) => (
                <li key={j.id}>
                  <Link to={`/posts/${j.postId}`} className="flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-raised">
                    <span className="min-w-0">
                      <span className="block truncate text-sm">{j.post?.topic}</span>
                      <span className="font-mono text-xs text-ink-3 capitalize">
                        {j.platform} · {timeAgo(j.updatedAt)}
                      </span>
                    </span>
                    <StatusBadge status={j.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}

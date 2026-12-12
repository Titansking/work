import { Plus } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Button, Card, Empty, ErrorNote, PageHeader, Spinner, StatusBadge } from '../../../shared/ui/ui';
import { Tabs } from '../../../shared/ui/Tabs';
import { timeAgo } from '../../../shared/lib/format';
import { usePostsViewModel } from '../viewmodel/usePostsViewModel';

export function PostsPage() {
  const vm = usePostsViewModel();
  const navigate = useNavigate();

  return (
    <div className="enter">
      <PageHeader
        title="Posts"
        subtitle="Every draft with its review status and where it was published"
        action={
          <Link to="/compose">
            <Button variant="primary" icon={<Plus size={16} strokeWidth={1.5} />}>
              New post
            </Button>
          </Link>
        }
      />
      <div className="mb-4">
        <Tabs
          value={vm.filter}
          onChange={vm.setFilter}
          options={[
            { value: 'all', label: 'All' },
            { value: 'draft', label: 'Drafts' },
            { value: 'approved', label: 'Approved' },
            { value: 'rejected', label: 'Rejected' },
          ]}
        />
      </div>
      <ErrorNote message={vm.error} />
      <Card className="overflow-hidden">
        {vm.loading ? (
          <Spinner />
        ) : vm.posts.length === 0 ? (
          <Empty title="No posts here yet">
            <Link to="/compose" className="text-pencil hover:underline">
              Write the first one
            </Link>
          </Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs text-ink-3">
                  <th className="px-5 py-3 font-normal">Post</th>
                  <th className="px-5 py-3 font-normal">Review</th>
                  <th className="px-5 py-3 font-normal">Publishing</th>
                  <th className="px-5 py-3 text-right font-normal">Updated</th>
                </tr>
              </thead>
              <tbody>
                {vm.posts.map((p) => (
                  <tr key={p.id} onClick={() => navigate(`/posts/${p.id}`)} className="cursor-pointer border-b border-line transition-colors last:border-0 hover:bg-raised">
                    <td className="max-w-md px-5 py-4">
                      <p className="truncate font-medium">{p.topic}</p>
                      <p className="mt-1 truncate text-ink-3">{p.businessName} · {p.caption}</p>
                    </td>
                    <td className="px-5 py-4">
                      <StatusBadge status={p.status} />
                    </td>
                    <td className="px-5 py-4">
                      {p.jobs.length ? (
                        <div className="flex flex-col gap-1">
                          {p.jobs.map((j) => (
                            <span key={j.id} className="flex items-center gap-2">
                              <span className="w-16 text-xs text-ink-3 capitalize">{j.platform}</span>
                              <StatusBadge status={j.status} />
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-ink-3">Not sent</span>
                      )}
                    </td>
                    <td className="px-5 py-4 text-right font-mono text-xs text-ink-3">{timeAgo(p.updatedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

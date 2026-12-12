import { ArrowLeft, Check, CircleAlert, Pencil, RefreshCw, Send, TriangleAlert, X } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { Button, Card, CardHeader, ErrorNote, Field, Skeleton, StatusBadge, inputClass } from '../../../shared/ui/ui';
import { ConfirmDialog } from '../../../shared/ui/ConfirmDialog';
import { cap, formatDateTime, timeAgo } from '../../../shared/lib/format';
import { usePostDetailViewModel } from '../viewmodel/usePostDetailViewModel';
import { PostPreview } from './PostPreview';
import type { ApprovalEvent } from '../model/post.types';

const actionLabel: Record<ApprovalEvent['action'], string> = {
  generated: 'Generated',
  regenerated: 'Regenerated',
  edited: 'Edited',
  approved: 'Approved',
  rejected: 'Rejected',
  publish_requested: 'Sent to publishing',
};

export function PostDetailPage() {
  const { id = '' } = useParams();
  const vm = usePostDetailViewModel(id);
  const { post } = vm;

  if (!post)
    return vm.error ? (
      <ErrorNote message={vm.error} />
    ) : (
      <div className="space-y-6">
        <Skeleton className="h-10 w-80" />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
          <Skeleton className="h-[480px] rounded-2xl" />
          <Skeleton className="h-[480px] rounded-2xl" />
        </div>
      </div>
    );

  const issues = [...post.validation.blocking, ...post.validation.warnings];
  const content = vm.editing
    ? { ...post, caption: vm.draft.caption, cta: vm.draft.cta, hashtags: vm.draft.hashtags.split(/[\s,]+/).filter(Boolean) }
    : post;

  return (
    <div className="enter">
      <Link to="/posts" className="inline-flex items-center gap-2 text-sm text-ink-3 transition-colors hover:text-ink">
        <ArrowLeft size={16} strokeWidth={1.5} />
        Posts
      </Link>
      <div className="flex flex-wrap items-end justify-between gap-4 pt-4 pb-8">
        <div>
          <h1 className="font-display text-[32px] leading-[1.15] tracking-[-0.01em]">{post.topic}</h1>
          <p className="mt-2 text-sm text-ink-2">
            {post.businessName} · for {post.targetAudience} · <span className="capitalize">{post.tone}</span>
          </p>
        </div>
        <StatusBadge status={post.status} />
      </div>

      <ConfirmDialog
        open={vm.confirm === 'publish'}
        title={vm.mode === 'now' ? 'Publish this post now?' : 'Schedule this post?'}
        confirmLabel={vm.mode === 'now' ? 'Publish now' : 'Schedule'}
        busy={vm.busy === 'publish'}
        onConfirm={vm.publish}
        onCancel={() => vm.setConfirm(null)}
      >
        It goes to {post.platforms.map((p) => p[0].toUpperCase() + p.slice(1)).join(' and ')}
        {vm.mode === 'schedule' ? ` on ${new Date(vm.scheduledAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}` : ''}. The content is locked
        after this and can no longer be edited.
      </ConfirmDialog>
      <ConfirmDialog
        open={vm.confirm === 'reject'}
        title="Reject this post?"
        confirmLabel="Reject post"
        danger
        busy={vm.busy === 'reject'}
        onConfirm={vm.reject}
        onCancel={() => vm.setConfirm(null)}
      >
        The rejection and your note are recorded in the history. Editing or regenerating sends it back to draft.
      </ConfirmDialog>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="space-y-6">
          <div className={`grid gap-6 ${post.platforms.length > 1 ? 'xl:grid-cols-2' : ''}`}>
            {post.platforms.map((p) => (
              <div key={p}>
                <p className="mb-2 font-mono text-xs text-ink-3">{cap(p)} preview</p>
                <PostPreview platform={p} content={content} issues={vm.editing ? [] : issues} />
              </div>
            ))}
          </div>

          {vm.editing && (
            <Card>
              <CardHeader title="Edit content" meta="Edits are re-checked and need a new approval" />
              <div className="space-y-4 p-5">
                <Field label="Caption">
                  <textarea className={`${inputClass} min-h-36 leading-relaxed`} value={vm.draft.caption} onChange={(e) => vm.setDraft({ ...vm.draft, caption: e.target.value })} />
                </Field>
                <Field label="Hashtags" hint="Separated by spaces">
                  <input className={inputClass} value={vm.draft.hashtags} onChange={(e) => vm.setDraft({ ...vm.draft, hashtags: e.target.value })} />
                </Field>
                <Field label="Call to action">
                  <input className={inputClass} value={vm.draft.cta} onChange={(e) => vm.setDraft({ ...vm.draft, cta: e.target.value })} />
                </Field>
                <div className="flex justify-end gap-2">
                  <Button variant="ghost" onClick={() => vm.setEditing(false)}>
                    Cancel
                  </Button>
                  <Button variant="primary" busy={vm.busy === 'save'} onClick={vm.saveEdit}>
                    Save changes
                  </Button>
                </div>
              </div>
            </Card>
          )}
        </div>

        <aside className="space-y-6">
          <Card>
            <CardHeader title="Claim check" meta={`${post.validation.blocking.length} blocking · ${post.validation.warnings.length} to review`} />
            <div className="p-5">
              {issues.length === 0 ? (
                <p className="flex items-center gap-2 text-sm text-ink-2">
                  <Check size={16} strokeWidth={1.5} className="text-good" />
                  Every claim matches the business details
                </p>
              ) : (
                <ul className="space-y-3">
                  {issues.map((i, n) => (
                    <li key={n} className="flex gap-3 text-sm">
                      {i.severity === 'blocking' ? (
                        <CircleAlert size={16} strokeWidth={1.5} className="mt-0.5 shrink-0 text-bad" />
                      ) : (
                        <TriangleAlert size={16} strokeWidth={1.5} className="mt-0.5 shrink-0 text-warn" />
                      )}
                      <span>
                        <span className="font-medium">“{i.match}”</span>
                        <span className="block text-ink-2">{i.message}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {post.generationMeta && (
                <p className="mt-4 border-t border-line pt-4 font-mono text-xs text-ink-3">
                  {post.generationMeta.provider} · {post.generationMeta.revisions} auto revision{post.generationMeta.revisions === 1 ? '' : 's'}
                </p>
              )}
            </div>
          </Card>

          {!vm.locked && (
            <Card>
              <CardHeader title="Review" />
              <div className="space-y-4 p-5">
                <div className="flex gap-2">
                  <input className={inputClass} placeholder="Instructions for a new draft" value={vm.instructions} onChange={(e) => vm.setInstructions(e.target.value)} maxLength={500} />
                  <Button busy={vm.busy === 'regenerate'} onClick={vm.regenerate} icon={<RefreshCw size={16} strokeWidth={1.5} />} className="shrink-0">
                    Regenerate
                  </Button>
                </div>
                <Button variant="ghost" onClick={vm.startEdit} icon={<Pencil size={16} strokeWidth={1.5} />} disabled={vm.editing}>
                  Edit manually
                </Button>
                <div className="space-y-3 border-t border-line pt-4">
                  <input className={inputClass} placeholder="Review note (optional)" value={vm.note} onChange={(e) => vm.setNote(e.target.value)} maxLength={500} />
                  <div className="flex gap-2">
                    <Button
                      variant="primary"
                      className="flex-1"
                      busy={vm.busy === 'approve'}
                      disabled={post.status !== 'draft' || post.validation.blocking.length > 0 || vm.editing}
                      onClick={vm.approve}
                      icon={<Check size={16} strokeWidth={1.5} />}
                    >
                      Approve
                    </Button>
                    <Button variant="danger" className="flex-1" disabled={post.status === 'rejected'} onClick={() => vm.setConfirm('reject')} icon={<X size={16} strokeWidth={1.5} />}>
                      Reject
                    </Button>
                  </div>
                  {post.validation.blocking.length > 0 && <p className="text-xs text-ink-3">Fix the marked claims before approving</p>}
                  {post.status === 'rejected' && <p className="text-xs text-ink-3">Edit or regenerate to send it back to draft</p>}
                </div>
              </div>
            </Card>
          )}

          <Card>
            <CardHeader title="Publish" meta="Mock provider" />
            <div className="space-y-4 p-5">
              {post.jobs.length > 0 ? (
                <ul className="space-y-3">
                  {post.jobs.map((j) => (
                    <li key={j.id} className="flex items-center justify-between gap-3 text-sm">
                      <span className="capitalize">{j.platform}</span>
                      <span className="flex items-center gap-3">
                        <span className="font-mono text-xs text-ink-3 tabular">
                          {j.status === 'scheduled' ? formatDateTime(j.scheduledAt) : `${j.attempts}/${j.maxAttempts}`}
                        </span>
                        <StatusBadge status={j.status} />
                      </span>
                    </li>
                  ))}
                  <li>
                    <Link to="/jobs" className="text-sm text-pencil hover:underline">
                      Job details
                    </Link>
                  </li>
                </ul>
              ) : post.status !== 'approved' ? (
                <p className="text-sm text-ink-2">Publishing unlocks after the post is approved</p>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-1 rounded-lg bg-raised p-1">
                    {(['now', 'schedule'] as const).map((m) => (
                      <button
                        key={m}
                        onClick={() => vm.setMode(m)}
                        className={`h-8 rounded-md text-sm transition-colors ${vm.mode === m ? 'bg-card font-medium shadow-[0_1px_2px_rgba(0,0,0,0.06)]' : 'text-ink-2'}`}
                      >
                        {m === 'now' ? 'Publish now' : 'Schedule'}
                      </button>
                    ))}
                  </div>
                  {vm.mode === 'schedule' && (
                    <input type="datetime-local" className={inputClass} min={vm.minSchedule} value={vm.scheduledAt} onChange={(e) => vm.setScheduledAt(e.target.value)} />
                  )}
                  <Button variant="primary" className="w-full" onClick={() => vm.setConfirm('publish')} icon={<Send size={16} strokeWidth={1.5} />}>
                    {vm.mode === 'now' ? `Publish to ${post.platforms.length} platform${post.platforms.length > 1 ? 's' : ''}` : 'Schedule post'}
                  </Button>
                </>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader title="History" meta={post.history.length} />
            <ol className="space-y-4 p-5">
              {post.history.map((h) => (
                <li key={h.id} className="relative pl-5 text-sm">
                  <span className="absolute top-[7px] left-0 size-1.5 rounded-full bg-ink-3" />
                  <p>
                    <span className="font-medium">{actionLabel[h.action]}</span> <span className="text-ink-2">by {h.actor}</span>
                  </p>
                  {h.note && <p className="mt-1 text-ink-2">“{h.note}”</p>}
                  <p className="mt-1 font-mono text-xs text-ink-3">{timeAgo(h.createdAt)}</p>
                </li>
              ))}
            </ol>
          </Card>
        </aside>
      </div>
    </div>
  );
}

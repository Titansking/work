import { useCallback, useEffect, useState } from 'react';
import { postsApi } from '../model/posts.api';
import type { Post } from '../model/post.types';
import { formatDateTime, toLocalInput } from '../../../shared/lib/format';
import { useToast } from '../../../shared/ui/toast';

type Action = 'regenerate' | 'save' | 'approve' | 'reject' | 'publish' | null;

export function usePostDetailViewModel(id: string) {
  const [post, setPost] = useState<Post | null>(null);
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();
  const [confirm, setConfirm] = useState<'publish' | 'reject' | null>(null);
  const [busy, setBusy] = useState<Action>(null);

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({ caption: '', hashtags: '', cta: '' });
  const [instructions, setInstructions] = useState('');
  const [note, setNote] = useState('');
  const [mode, setMode] = useState<'now' | 'schedule'>('now');
  const [scheduledAt, setScheduledAt] = useState(() => toLocalInput(new Date(Date.now() + 10 * 60_000)));

  const load = useCallback(async () => {
    try {
      setPost(await postsApi.get(id));
    } catch (e) {
      setError((e as Error).message);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  // Keep job statuses live while publishing is in flight.
  const inFlight = post?.jobs.some((j) => j.status !== 'published' && j.status !== 'failed') ?? false;
  useEffect(() => {
    if (!inFlight) return;
    const t = setInterval(load, 2500);
    return () => clearInterval(t);
  }, [inFlight, load]);

  async function run(action: Action, fn: () => Promise<Post | void>, success?: string) {
    setBusy(action);
    try {
      const result = await fn();
      if (result) setPost(result);
      else await load();
      if (success) toast('success', success);
      return true;
    } catch (e) {
      toast('error', (e as Error).message);
      return false;
    } finally {
      setBusy(null);
      setConfirm(null);
    }
  }

  const startEdit = () => {
    if (!post) return;
    setDraft({ caption: post.caption, hashtags: post.hashtags.join(' '), cta: post.cta });
    setEditing(true);
  };

  const saveEdit = async () => {
    const hashtags = draft.hashtags.split(/[\s,]+/).filter(Boolean);
    const ok = await run('save', () => postsApi.edit(id, { caption: draft.caption, hashtags, cta: draft.cta }), 'Saved. Changes need a fresh approval');
    if (ok) setEditing(false);
  };

  const regenerate = async () => {
    const ok = await run('regenerate', () => postsApi.regenerate(id, instructions), 'New draft generated');
    if (ok) setInstructions('');
  };

  const approve = async () => {
    if (await run('approve', () => postsApi.approve(id, note), 'Approved. Ready to publish')) setNote('');
  };
  const reject = async () => {
    if (await run('reject', () => postsApi.reject(id, note), 'Rejected')) setNote('');
  };

  const publish = () =>
    run(
      'publish',
      async () => {
        const res = await postsApi.publish(
          id,
          mode === 'now' ? { mode: 'now' } : { mode: 'schedule', scheduledAt: new Date(scheduledAt).toISOString() },
        );
        if (!res.created.length && res.duplicates.length) toast('success', 'Already sent to publishing. No duplicate jobs created');
      },
      mode === 'now' ? 'Queued for publishing' : `Scheduled for ${formatDateTime(new Date(scheduledAt).toISOString())}`,
    );

  const locked = (post?.jobs.length ?? 0) > 0;

  return {
    post,
    error,
    confirm,
    setConfirm,
    busy,
    locked,
    editing,
    setEditing,
    draft,
    setDraft,
    startEdit,
    saveEdit,
    instructions,
    setInstructions,
    regenerate,
    note,
    setNote,
    approve,
    reject,
    mode,
    setMode,
    scheduledAt,
    setScheduledAt,
    publish,
    minSchedule: toLocalInput(new Date(Date.now() + 60_000)),
  };
}

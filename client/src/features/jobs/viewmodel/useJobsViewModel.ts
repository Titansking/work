import { useState } from 'react';
import { usePolling } from '../../../shared/api/usePolling';
import { jobsApi } from '../model/jobs.api';
import type { JobStatus } from '../../posts/model/post.types';

export function useJobsViewModel() {
  const [filter, setFilter] = useState<JobStatus | 'all'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { data, error: loadError, loading, refresh } = usePolling(() => jobsApi.list(), 2500);

  const all = data ?? [];
  const jobs = filter === 'all' ? all : all.filter((j) => j.status === filter);
  const counts = all.reduce<Record<string, number>>((acc, j) => ({ ...acc, [j.status]: (acc[j.status] ?? 0) + 1 }), {});
  const selected = all.find((j) => j.id === selectedId) ?? null;

  async function retry(id: string) {
    setRetrying(true);
    setError(null);
    try {
      await jobsApi.retry(id);
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setRetrying(false);
    }
  }

  return { jobs, total: all.length, counts, filter, setFilter, selected, select: setSelectedId, retry, retrying, error: error ?? loadError, loading };
}

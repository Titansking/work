import { usePolling } from '../../../shared/api/usePolling';
import { dashboardApi } from '../model/dashboard.api';

export function useDashboardViewModel() {
  const { data, error, loading } = usePolling(dashboardApi.stats, 3000);
  const jobTotal = data ? Object.values(data.jobs).reduce((a, b) => a + b, 0) : 0;
  const successRate = data && data.jobs.published + data.jobs.failed > 0
    ? Math.round((data.jobs.published / (data.jobs.published + data.jobs.failed)) * 100)
    : null;
  return { stats: data, error, loading, jobTotal, successRate };
}

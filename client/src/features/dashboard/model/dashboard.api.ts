import { http } from '../../../shared/api/http';
import type { JobStatus, PostStatus, PublishJob } from '../../posts/model/post.types';

export interface DashboardStats {
  totalPosts: number;
  posts: Record<PostStatus, number>;
  jobs: Record<JobStatus, number>;
  scheduledPosts: number;
  publishedPosts: number;
  failedJobs: number;
  recentJobs: PublishJob[];
  activity: { day: string; created: number; published: number; failed: number }[];
}

export const dashboardApi = {
  stats: () => http<DashboardStats>('/dashboard'),
  health: () => http<{ ok: boolean; ai: string; publisher: string }>('/health'),
};

import { http, post } from '../../../shared/api/http';
import type { JobStatus, PublishJob } from '../../posts/model/post.types';

export const jobsApi = {
  list: (status?: JobStatus) => http<PublishJob[]>(`/jobs${status ? `?status=${status}` : ''}`),
  get: (id: string) => http<PublishJob>(`/jobs/${id}`),
  retry: (id: string) => post<PublishJob>(`/jobs/${id}/retry`),
};

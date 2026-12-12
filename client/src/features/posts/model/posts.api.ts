import { http, post, put } from '../../../shared/api/http';
import type { GenerateInput, Post, PostStatus, PublishJob } from './post.types';

export const postsApi = {
  list: (status?: PostStatus) => http<Post[]>(`/posts${status ? `?status=${status}` : ''}`),
  get: (id: string) => http<Post>(`/posts/${id}`),
  generate: (input: GenerateInput) => post<Post>('/posts/generate', input),
  regenerate: (id: string, instructions?: string) => post<Post>(`/posts/${id}/regenerate`, { instructions: instructions || undefined }),
  edit: (id: string, body: { caption: string; hashtags: string[]; cta: string }) => put<Post>(`/posts/${id}`, body),
  approve: (id: string, note?: string) => post<Post>(`/posts/${id}/approve`, { note: note || undefined }),
  reject: (id: string, note?: string) => post<Post>(`/posts/${id}/reject`, { note: note || undefined }),
  publish: (id: string, body: { mode: 'now' } | { mode: 'schedule'; scheduledAt: string }) =>
    post<{ created: PublishJob[]; duplicates: PublishJob[] }>(`/posts/${id}/publish`, body),
};

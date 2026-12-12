import { useState } from 'react';
import { usePolling } from '../../../shared/api/usePolling';
import { postsApi } from '../model/posts.api';
import type { PostStatus } from '../model/post.types';

export function usePostsViewModel() {
  const [filter, setFilter] = useState<PostStatus | 'all'>('all');
  const { data, error, loading } = usePolling(() => postsApi.list(filter === 'all' ? undefined : filter), 5000);
  return { posts: data ?? [], error, loading, filter, setFilter };
}

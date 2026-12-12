import { describe, expect, it } from 'vitest';
import { fakePostRepo, makePost } from '../../test/fakes.js';
import { PostService } from './post.service.js';

describe('PostService approval workflow', () => {
  it('approves a clean draft and records history', async () => {
    const { repo, events } = fakePostRepo([makePost()]);
    const post = await new PostService(repo, null).approve('post-1', 'asha');
    expect(post.status).toBe('approved');
    expect(events).toEqual([{ postId: 'post-1', action: 'approved' }]);
  });

  it('refuses approval while blocking claim issues exist', async () => {
    const p = makePost({ validation: { blocking: [{ rule: 'guarantee', match: 'guaranteed' }], warnings: [] } });
    const { repo } = fakePostRepo([p]);
    await expect(new PostService(repo, null).approve('post-1', 'asha')).rejects.toMatchObject({ status: 422 });
    expect(p.status).toBe('draft');
  });

  it('editing an approved post sends it back to draft and re-validates', async () => {
    const p = makePost({ status: 'approved' });
    const { repo } = fakePostRepo([p]);
    await new PostService(repo, null).edit('post-1', { caption: 'Best in Pune, guaranteed!', hashtags: ['#chai'], cta: 'Visit' }, 'asha');
    expect(p.status).toBe('draft');
    expect((p.validation as { blocking: unknown[] }).blocking.length).toBeGreaterThan(0);
  });

  it('locks content once publishing has started', async () => {
    const p = makePost({ status: 'approved', jobs: [{ id: 'job-1' } as never] });
    const { repo } = fakePostRepo([p]);
    await expect(new PostService(repo, null).reject('post-1', 'asha')).rejects.toMatchObject({ status: 409 });
  });

  it('returns 503 when generation is requested without an AI key', async () => {
    const { repo } = fakePostRepo([makePost()]);
    await expect(new PostService(repo, null).regenerate('post-1', undefined, 'asha')).rejects.toMatchObject({ status: 503 });
  });
});

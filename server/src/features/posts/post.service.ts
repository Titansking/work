import type { Prisma } from '@prisma/client';
import { AppError, conflict, notFound } from '../../shared/errors.js';
import { contentText, validateClaims, type ValidationResult } from '../generation/claimValidator.js';
import { runContentGraph, type BriefInput } from '../generation/contentGraph.js';
import type { LlmClient } from '../generation/llm.js';
import type { PostRepository, PostWithRelations } from './post.repository.js';
import type { EditInput, GenerateInput } from './post.schema.js';

/** Runs the content graph and turns provider failures (rate limits, bad JSON) into a 502. */
async function generateContent(llm: LlmClient, brief: BriefInput): ReturnType<typeof runContentGraph> {
  try {
    return await generateContent(llm, brief);
  } catch (err) {
    console.error('[ai]', err);
    throw new AppError(502, `AI provider error: ${(err as Error).message.slice(0, 200)}`);
  }
}

const snapshot = (p: { caption: string; hashtags: string[]; cta: string }) => ({
  caption: p.caption,
  hashtags: p.hashtags,
  cta: p.cta,
});

export class PostService {
  private posts: PostRepository;
  private llm: LlmClient | null;

  constructor(posts: PostRepository, llm: LlmClient | null) {
    this.posts = posts;
    this.llm = llm;
  }

  private requireLlm(): LlmClient {
    if (!this.llm) throw new AppError(503, 'AI provider not configured. Set GROQ_API_KEY.');
    return this.llm;
  }

  async get(id: string): Promise<PostWithRelations> {
    const post = await this.posts.findById(id);
    if (!post) throw notFound('Post');
    return post;
  }

  list(status?: 'draft' | 'approved' | 'rejected') {
    return this.posts.list({ status });
  }

  /** Content can change only before any publish job exists for the post. */
  private assertEditable(post: PostWithRelations) {
    if (post.jobs.length > 0) throw conflict('Post already sent to publishing and can no longer be changed.');
  }

  async generate(input: GenerateInput, actor: string) {
    const llm = this.requireLlm();
    const { draft, validation, revisions } = await generateContent(llm, input);
    const post = await this.posts.create({
      ...input,
      ...draft,
      validation: validation as unknown as Prisma.InputJsonValue,
      generationMeta: { provider: llm.provider, revisions },
    });
    await this.posts.addEvent(post.id, 'generated', actor, undefined, snapshot(draft));
    return this.get(post.id);
  }

  async regenerate(id: string, instructions: string | undefined, actor: string) {
    const post = await this.get(id);
    this.assertEditable(post);
    const llm = this.requireLlm();
    const brief: BriefInput = { ...post, instructions };
    const { draft, validation, revisions } = await generateContent(llm, brief);
    await this.posts.update(id, {
      ...draft,
      status: 'draft',
      validation: validation as unknown as Prisma.InputJsonValue,
      generationMeta: { provider: llm.provider, revisions, instructions },
    });
    await this.posts.addEvent(id, 'regenerated', actor, instructions, snapshot(draft));
    return this.get(id);
  }

  async edit(id: string, input: EditInput, actor: string) {
    const post = await this.get(id);
    this.assertEditable(post);
    // Manual edits are re-checked with the deterministic rules; AI review warnings are dropped
    // because they described the previous text.
    const rules = validateClaims(contentText(input), post.businessDetails);
    const validation: ValidationResult = { blocking: rules.blocking, warnings: rules.warnings };
    await this.posts.update(id, {
      ...input,
      status: 'draft', // any change needs a fresh approval
      validation: validation as unknown as Prisma.InputJsonValue,
    });
    await this.posts.addEvent(id, 'edited', actor, undefined, snapshot(input));
    return this.get(id);
  }

  async approve(id: string, actor: string, note?: string) {
    const post = await this.get(id);
    if (post.status !== 'draft') throw conflict(`Only draft posts can be approved (current: ${post.status}).`);
    const validation = post.validation as unknown as ValidationResult;
    if (validation.blocking.length > 0) {
      throw new AppError(422, 'Post contains unsupported claims. Edit or regenerate before approving.', validation.blocking);
    }
    await this.posts.update(id, { status: 'approved' });
    await this.posts.addEvent(id, 'approved', actor, note, snapshot(post));
    return this.get(id);
  }

  async reject(id: string, actor: string, note?: string) {
    const post = await this.get(id);
    this.assertEditable(post);
    if (post.status === 'rejected') throw conflict('Post is already rejected.');
    await this.posts.update(id, { status: 'rejected' });
    await this.posts.addEvent(id, 'rejected', actor, note, snapshot(post));
    return this.get(id);
  }
}

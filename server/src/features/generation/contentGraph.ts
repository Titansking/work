import { Annotation, END, START, StateGraph } from '@langchain/langgraph';
import type { LlmClient } from './llm.js';
import { contentText, validateClaims, type ValidationResult } from './claimValidator.js';

export interface BriefInput {
  businessName: string;
  businessDetails: string;
  topic: string;
  targetAudience: string;
  tone: string;
  platforms: string[];
  instructions?: string;
}

export interface Draft {
  caption: string;
  hashtags: string[];
  cta: string;
}

const State = Annotation.Root({
  input: Annotation<BriefInput>,
  draft: Annotation<Draft>,
  validation: Annotation<ValidationResult>,
  revisions: Annotation<number>,
});
type S = typeof State.State;

const MAX_REVISIONS = 1;

const SYSTEM = `You are a social media copywriter for small businesses.
Write for Facebook and Instagram. Only state facts that appear in the business details.
Never invent statistics, awards, rankings, guarantees, prices, discounts or health/financial outcomes.
Respond with JSON: {"caption": string (max 150 words, may use line breaks and up to 3 emojis), "hashtags": string[] (6-10 items, each starting with #, no spaces), "cta": string (one short sentence)}.`;

const briefPrompt = (i: BriefInput) => `Business: ${i.businessName}
Business details (the ONLY facts you may use): ${i.businessDetails}
Topic: ${i.topic}
Target audience: ${i.targetAudience}
Tone: ${i.tone}
Platforms: ${i.platforms.join(', ')}${i.instructions ? `\nExtra instructions: ${i.instructions}` : ''}`;

const REVIEW_SYSTEM = `You are a compliance reviewer. Compare the social post with the business facts.
List every claim in the post that is NOT supported by the facts (invented numbers, awards, rankings, guarantees, prices, outcomes).
Respond with JSON: {"issues": [{"claim": string, "reason": string}]}. Return an empty list if everything is supported.`;

const normalizeDraft = (d: Partial<Draft>): Draft => ({
  caption: String(d.caption ?? '').trim(),
  cta: String(d.cta ?? '').trim(),
  hashtags: (Array.isArray(d.hashtags) ? d.hashtags : [])
    .map((h) => `#${String(h).replace(/^#+/, '').replace(/\s+/g, '')}`)
    .filter((h) => h.length > 1)
    .slice(0, 12),
});

export function buildContentGraph(llm: LlmClient) {
  const generate = async (s: S): Promise<Partial<S>> => {
    const draft = await llm.json<Partial<Draft>>(SYSTEM, briefPrompt(s.input));
    return { draft: normalizeDraft(draft), revisions: 0 };
  };

  const validate = async (s: S): Promise<Partial<S>> => {
    const rules = validateClaims(contentText(s.draft), s.input.businessDetails);
    const review = await llm.json<{ issues?: { claim: string; reason: string }[] }>(
      REVIEW_SYSTEM,
      `Business facts: ${s.input.businessDetails}\n\nPost:\n${contentText(s.draft)}`,
    );
    const aiWarnings = (review.issues ?? []).map((i) => ({
      rule: 'ai-review',
      match: i.claim,
      message: i.reason,
      severity: 'warning' as const,
    }));
    return { validation: { blocking: rules.blocking, warnings: [...rules.warnings, ...aiWarnings] } };
  };

  const revise = async (s: S): Promise<Partial<S>> => {
    const problems = [...s.validation.blocking, ...s.validation.warnings]
      .map((i) => `- "${i.match}": ${i.message}`)
      .join('\n');
    const draft = await llm.json<Partial<Draft>>(
      SYSTEM,
      `${briefPrompt(s.input)}\n\nRewrite this post and remove or soften these unsupported claims:\n${problems}\n\nPost:\n${JSON.stringify(s.draft)}`,
    );
    return { draft: normalizeDraft(draft), revisions: s.revisions + 1 };
  };

  const needsRevision = (s: S) =>
    s.revisions < MAX_REVISIONS && (s.validation.blocking.length > 0 || s.validation.warnings.length > 0)
      ? 'revise'
      : END;

  return new StateGraph(State)
    .addNode('generate', generate)
    .addNode('validate', validate)
    .addNode('revise', revise)
    .addEdge(START, 'generate')
    .addEdge('generate', 'validate')
    .addConditionalEdges('validate', needsRevision, ['revise', END])
    .addEdge('revise', 'validate')
    .compile();
}

export async function runContentGraph(llm: LlmClient, input: BriefInput) {
  const out = await buildContentGraph(llm).invoke({ input });
  return { draft: out.draft, validation: out.validation, revisions: out.revisions };
}

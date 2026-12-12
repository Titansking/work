export type Platform = 'facebook' | 'instagram';
export type Tone = 'professional' | 'friendly' | 'witty' | 'inspirational' | 'urgent';
export type PostStatus = 'draft' | 'approved' | 'rejected';
export type JobStatus = 'queued' | 'scheduled' | 'processing' | 'published' | 'failed';

export interface ClaimIssue {
  rule: string;
  match: string;
  message: string;
  severity: 'blocking' | 'warning';
}

export interface Validation {
  blocking: ClaimIssue[];
  warnings: ClaimIssue[];
}

export interface ApprovalEvent {
  id: string;
  action: 'generated' | 'regenerated' | 'edited' | 'approved' | 'rejected' | 'publish_requested';
  actor: string;
  note: string | null;
  createdAt: string;
}

export interface JobLog {
  at: string;
  level: 'info' | 'error';
  message: string;
}

export interface PublishJob {
  id: string;
  postId: string;
  platform: Platform;
  idempotencyKey: string;
  status: JobStatus;
  scheduledAt: string | null;
  attempts: number;
  maxAttempts: number;
  lastError: string | null;
  externalId: string | null;
  publishedAt: string | null;
  logs: JobLog[];
  createdAt: string;
  updatedAt: string;
  post?: { id: string; businessName: string; topic: string; status: PostStatus };
}

export interface Post {
  id: string;
  businessName: string;
  businessDetails: string;
  topic: string;
  targetAudience: string;
  tone: Tone;
  platforms: Platform[];
  caption: string;
  hashtags: string[];
  cta: string;
  status: PostStatus;
  validation: Validation;
  generationMeta: { provider: string; revisions: number; instructions?: string } | null;
  createdAt: string;
  updatedAt: string;
  history: ApprovalEvent[];
  jobs: PublishJob[];
}

export interface GenerateInput {
  businessName: string;
  businessDetails: string;
  topic: string;
  targetAudience: string;
  tone: Tone;
  platforms: Platform[];
}

export const TONES: Tone[] = ['friendly', 'professional', 'witty', 'inspirational', 'urgent'];

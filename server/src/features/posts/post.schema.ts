import { z } from 'zod';

const platform = z.enum(['facebook', 'instagram']);
export const tone = z.enum(['professional', 'friendly', 'witty', 'inspirational', 'urgent']);

export const generateSchema = z.object({
  businessName: z.string().trim().min(2).max(100),
  businessDetails: z.string().trim().min(10).max(2000),
  topic: z.string().trim().min(3).max(300),
  targetAudience: z.string().trim().min(3).max(300),
  tone,
  platforms: z.array(platform).min(1).max(2).transform((p) => [...new Set(p)]),
});

export const regenerateSchema = z.object({
  instructions: z.string().trim().max(500).optional(),
});

export const editSchema = z.object({
  caption: z.string().trim().min(1).max(2200),
  hashtags: z
    .array(z.string().trim().regex(/^#?[\p{L}\p{N}_]+$/u, 'Hashtags cannot contain spaces or symbols'))
    .max(30)
    .transform((h) => h.map((t) => (t.startsWith('#') ? t : `#${t}`))),
  cta: z.string().trim().min(1).max(200),
});

export const reviewSchema = z.object({
  note: z.string().trim().max(500).optional(),
});

export type GenerateInput = z.infer<typeof generateSchema>;
export type EditInput = z.infer<typeof editSchema>;

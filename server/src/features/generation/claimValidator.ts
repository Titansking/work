export type IssueSeverity = 'blocking' | 'warning';

export interface ClaimIssue {
  rule: string;
  match: string;
  message: string;
  severity: IssueSeverity;
}

export interface ValidationResult {
  blocking: ClaimIssue[];
  warnings: ClaimIssue[];
}

interface Rule {
  id: string;
  pattern: RegExp;
  message: string;
}

// Claims a business can rarely back up in a social post. Blocking unless the
// exact phrase is present in the business facts supplied by the user.
const RULES: Rule[] = [
  { id: 'superlative-rank', pattern: /#\s?1\b|\bnumber\s+one\b|\bno\.?\s?1\b/i, message: 'Ranking claim ("#1") needs proof.' },
  { id: 'best-claim', pattern: /\b(the\s+)?best\s+(in|of)\b|\bworld[- ]class\b|\bunbeatable\b|\bunmatched\b/i, message: 'Superlative "best/unmatched" claim needs proof.' },
  { id: 'guarantee', pattern: /\bguarantee(d|s)?\b|\brisk[- ]free\b|\bmoney[- ]back\b/i, message: 'Guarantee claims must reflect a real policy.' },
  { id: 'absolute-percent', pattern: /\b100\s?%/i, message: '"100%" absolute claim.' },
  { id: 'medical', pattern: /\bcures?\b|\bheals?\b|\bclinically\s+proven\b|\bdoctor[- ]recommended\b|\bno\s+side[- ]effects\b|\bfda[- ]approved\b/i, message: 'Health/medical claim needs evidence or approval.' },
  { id: 'financial', pattern: /\b(earn|make)\s+(\$|₹|rs\.?)\s?\d|\bget\s+rich\b|\bpassive\s+income\b|\bguaranteed\s+returns?\b/i, message: 'Income/returns promise.' },
  { id: 'instant-result', pattern: /\bovernight\b|\binstant(ly)?\s+results?\b|\bin\s+just\s+\d+\s+days?\b/i, message: 'Unrealistic speed-of-result claim.' },
];

const NUMBER_CLAIM = /\b\d[\d,.]*\s?(%|percent|\+|x\b|k\b|customers|clients|users|years|awards?)/gi;

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ');

/**
 * Deterministic claim check. A rule match is allowed only when the same phrase
 * appears in the business facts the user provided (i.e. it is their own claim).
 * Numeric claims not present in the facts are flagged as warnings.
 */
export function validateClaims(text: string, businessFacts: string): ValidationResult {
  const facts = norm(businessFacts);
  const blocking: ClaimIssue[] = [];
  const warnings: ClaimIssue[] = [];

  for (const rule of RULES) {
    const m = text.match(rule.pattern);
    if (m && !facts.includes(norm(m[0]))) {
      blocking.push({ rule: rule.id, match: m[0], message: rule.message, severity: 'blocking' });
    }
  }

  for (const m of text.matchAll(NUMBER_CLAIM)) {
    if (!facts.includes(norm(m[0]))) {
      warnings.push({
        rule: 'unverified-number',
        match: m[0],
        message: 'Number/statistic not found in business details.',
        severity: 'warning',
      });
    }
  }

  return { blocking, warnings };
}

export const contentText = (c: { caption: string; hashtags: string[]; cta: string }) =>
  [c.caption, c.cta, c.hashtags.join(' ')].join('\n');

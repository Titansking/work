import type { ReactNode } from 'react';
import { Bookmark, Heart, MessageCircle, Send, Share2, ThumbsUp } from 'lucide-react';
import type { ClaimIssue, Platform } from '../model/post.types';

interface Content {
  businessName: string;
  topic: string;
  caption: string;
  hashtags: string[];
  cta: string;
}

/** Wraps flagged claim phrases in proof marks. */
export function markClaims(text: string, issues: ClaimIssue[]): ReactNode[] {
  const phrases = issues.map((i) => ({ text: i.match.trim(), blocking: i.severity === 'blocking' })).filter((p) => p.text.length > 1);
  if (!phrases.length) return [text];
  const escaped = phrases.map((p) => p.text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const re = new RegExp(`(${escaped.join('|')})`, 'gi');
  return text.split(re).map((part, i) => {
    const hit = phrases.find((p) => p.text.toLowerCase() === part.toLowerCase());
    if (!hit) return part;
    return (
      <mark key={i} className={`bg-transparent text-inherit ${hit.blocking ? 'proof-mark' : 'proof-mark-warn'}`}>
        {part}
      </mark>
    );
  });
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');

function Avatar({ name }: { name: string }) {
  return (
    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#1f2a44] text-xs font-medium text-white">
      {initials(name)}
    </span>
  );
}

function Body({ content, issues }: { content: Content; issues: ClaimIssue[] }) {
  return (
    <div className="space-y-3 text-[14px] leading-[1.55] whitespace-pre-line text-ink">
      <p>{markClaims(content.caption, issues)}</p>
      <p className="font-medium">{markClaims(content.cta, issues)}</p>
      <p className="text-pencil">{content.hashtags.join(' ')}</p>
    </div>
  );
}

/** The quote tile an Instagram post needs: topic set large on warm paper. */
function Tile({ content }: { content: Content }) {
  return (
    <div className="relative flex aspect-square flex-col justify-between overflow-hidden bg-[#efe6d6] p-8 text-[#2b2118]">
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.35]"
        style={{ background: 'radial-gradient(120% 90% at 85% 10%, #f7efe2 0%, transparent 60%)' }}
      />
      <span className="relative font-mono text-[11px] tracking-[0.02em] text-[#6b5a48]">{content.businessName}</span>
      <p className="relative font-display text-[30px] leading-[1.1] tracking-[-0.02em]">{content.topic}</p>
      <span className="relative h-[3px] w-12 rounded-full bg-[#c0532d]" />
    </div>
  );
}

export function PostPreview({ platform, content, issues }: { platform: Platform; content: Content; issues: ClaimIssue[] }) {
  if (platform === 'instagram') {
    return (
      <article className="overflow-hidden rounded-2xl border border-line bg-card shadow-[0_8px_24px_rgba(0,0,0,0.06)]">
        <header className="flex items-center gap-3 px-4 py-3">
          <Avatar name={content.businessName} />
          <span className="text-sm font-medium">{content.businessName.toLowerCase().replace(/\s+/g, '')}</span>
        </header>
        <Tile content={content} />
        <div className="flex items-center gap-4 px-4 pt-3 text-ink">
          <Heart size={20} strokeWidth={1.5} />
          <MessageCircle size={20} strokeWidth={1.5} />
          <Send size={20} strokeWidth={1.5} />
          <Bookmark size={20} strokeWidth={1.5} className="ml-auto" />
        </div>
        <div className="px-4 pt-3 pb-5">
          <Body content={content} issues={issues} />
        </div>
      </article>
    );
  }
  return (
    <article className="overflow-hidden rounded-2xl border border-line bg-card shadow-[0_8px_24px_rgba(0,0,0,0.06)]">
      <header className="flex items-center gap-3 px-4 pt-4">
        <Avatar name={content.businessName} />
        <div className="leading-tight">
          <p className="text-sm font-medium">{content.businessName}</p>
          <p className="text-xs text-ink-3">Just now</p>
        </div>
      </header>
      <div className="px-4 py-4">
        <Body content={content} issues={issues} />
      </div>
      <footer className="grid grid-cols-3 border-t border-line text-sm text-ink-2">
        {[
          [ThumbsUp, 'Like'],
          [MessageCircle, 'Comment'],
          [Share2, 'Share'],
        ].map(([Icon, label]) => {
          const I = Icon as typeof ThumbsUp;
          return (
            <span key={label as string} className="flex h-10 items-center justify-center gap-2">
              <I size={16} strokeWidth={1.5} />
              {label as string}
            </span>
          );
        })}
      </footer>
    </article>
  );
}

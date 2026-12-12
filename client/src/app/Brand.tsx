export function Brand() {
  return (
    <div className="flex items-center gap-2">
      <svg width="20" height="20" viewBox="0 0 32 32" aria-hidden>
        <rect width="32" height="32" rx="8" fill="var(--color-ink)" />
        <path d="M9 22.5c4-1 9.5-1 14 0" stroke="#5b7fe6" strokeWidth="2.2" fill="none" strokeLinecap="round" />
        <rect x="9" y="9" width="14" height="2.4" rx="1.2" fill="var(--color-page)" />
        <rect x="9" y="14" width="9" height="2.4" rx="1.2" fill="#a1a1a6" />
      </svg>
      <span className="text-[16px] font-semibold tracking-[-0.01em]">Postdesk</span>
    </div>
  );
}

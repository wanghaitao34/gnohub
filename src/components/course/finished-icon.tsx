/** A filled tick for a finished lesson, with a label for screen readers. */
export function FinishedIcon({ label, className = "" }: { label: string; className?: string }) {
  return (
    <span className={`text-accent shrink-0 ${className}`} title={label}>
      <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
        <circle cx="10" cy="10" r="9" fill="currentColor" />
        <path d="M6 10.2l2.7 2.7L14.2 7.4" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="sr-only">{label}</span>
    </span>
  );
}

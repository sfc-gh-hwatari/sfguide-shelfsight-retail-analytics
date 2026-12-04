export function Logo({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <defs>
        <linearGradient id="ss-logo" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5fd3f8" />
          <stop offset="1" stopColor="#1590c4" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="38" height="38" rx="11" fill="url(#ss-logo)" />
      <rect x="9" y="22" width="5" height="9" rx="1.5" fill="#fff" opacity=".75" />
      <rect x="17.5" y="15" width="5" height="16" rx="1.5" fill="#fff" opacity=".9" />
      <rect x="26" y="9" width="5" height="22" rx="1.5" fill="#fff" />
      <path d="M8 31.5h24" stroke="#063550" strokeWidth="1.6" strokeLinecap="round" opacity=".55" />
    </svg>
  );
}

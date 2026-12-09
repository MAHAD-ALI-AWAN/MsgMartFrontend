// The opening screen: the app's icon comes to life while the page gets ready.
// The shapes match public/icon-512.png; the colours follow the chosen theme.
export function Splash() {
  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-6 text-shade-100" role="status" aria-label="Loading MsgMart">
      <div className="relative">
        <span aria-hidden className="splash-glow absolute -inset-6 rounded-full bg-brand-500/40 blur-2xl" />
        <span aria-hidden className="splash-ring absolute inset-0 rounded-[2rem] border-2 border-brand-400/60" />
        <svg viewBox="0 0 512 512" aria-hidden className="splash-tile relative size-28 rounded-[2rem] shadow-2xl">
          <defs>
            <linearGradient id="splash-bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="var(--color-brand-400)" />
              <stop offset=".55" stopColor="var(--color-brand-600)" />
              <stop offset="1" stopColor="var(--color-brand-700)" />
            </linearGradient>
          </defs>
          <rect width="512" height="512" fill="url(#splash-bg)" />
          <path className="splash-handle" pathLength={1} d="M201 190v-24a55 55 0 0 1 110 0v24" fill="none" stroke="#fff" strokeWidth="24" strokeLinecap="round" />
          <path className="splash-bag" d="M171 178h170c17 0 31 13 33 30l19 155c3 24-16 45-40 45H222l-76 38c-9 4-18-4-14-13l13-31c-17-6-28-24-26-43l19-151c2-17 16-30 33-30z" fill="#fff" />
          {[200, 256, 312].map((x, index) => (
            <circle key={x} className="splash-dot" style={{ animationDelay: `${0.6 + index * 0.15}s` }} cx={x} cy="292" r="23" fill="var(--color-brand-600)" />
          ))}
        </svg>
      </div>
      <div className="splash-name text-center">
        <p className="text-2xl font-bold tracking-tight text-white">
          Msg<span className="text-brand-400">Mart</span>
        </p>
        <p className="mt-1 text-xs tracking-wide text-shade-400">Chat. Compare. Shop.</p>
      </div>
    </div>
  );
}

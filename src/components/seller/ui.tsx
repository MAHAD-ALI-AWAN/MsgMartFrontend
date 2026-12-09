// Small pieces shared by the seller console's tabs.
export function Message({ error }: { error: string }) {
  return error ? <p role="alert" className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">{error}</p> : null;
}

export const small = "h-9 rounded-xl border border-shade-700 bg-shade-950/60 px-2 text-sm text-white";

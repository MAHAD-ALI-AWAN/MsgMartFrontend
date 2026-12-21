"use client";

// A shop pays to show one of its reels to more buyers. The money goes into an ad wallet first, a promotion is paid from it before it runs,
// and it is spent per thing a person does (follow, message, like, share...) until the budget is gone. What is not spent comes back.
import { useCallback, useEffect, useState } from "react";
import { Loader2, Megaphone, Wallet } from "lucide-react";
import { Card } from "@/components/PageShell";
import { field, primary } from "@/components/ToolFields";
import { Button } from "@/components/ui/button";
import { askAdRefund, changeAd, checkAdWallet, myAds, promoteReel, reelFileUrl, reelUrl, topUpAds, type AdRates, type AdRefund, type MyAd, type MyReel } from "@/lib/reels";
import { Message } from "./ui";

const WORDS: Record<MyAd["status"], string> = { pending: "Waiting for MsgMart", live: "Running", paused: "Paused", ended: "Finished", rejected: "Not approved" };
const GOALS: Array<[keyof AdRates, string, string]> = [["follow", "Followers", "follows you"], ["message", "Messages", "writes to your inbox"], ["like", "Likes", "likes the reel"], ["comment", "Comments", "comments on it"], ["share", "Shares", "shares it"], ["click", "Opens", "opens your product or shop"]];
const AGES: Array<[string, number | undefined, number | undefined]> = [["All ages", undefined, undefined], ["13 - 17", 13, 17], ["18 - 24", 18, 24], ["25 - 34", 25, 34], ["35 - 44", 35, 44], ["45+", 45, 80]];
const DAILY = [500, 1000, 2000, 5000];
const DAYS = [1, 3, 7, 14];
const pkr = (value: number) => `PKR ${value.toLocaleString("en-US")}`;

export function Promote({ reels }: { reels: MyReel[] }) {
  const [data, setData] = useState<{ balance: number; refundable: number; refunds: AdRefund[]; minBudget: number; rates: AdRates; ads: MyAd[] } | null>(null);
  const [reelId, setReelId] = useState("");
  const [perDay, setPerDay] = useState(500);
  const [days, setDays] = useState(3);
  const [link, setLink] = useState("");
  const [goals, setGoals] = useState<string[]>(["follow", "like", "message"]);
  const [age, setAge] = useState(0);
  const [place, setPlace] = useState<"all" | "country" | "city">("all");
  const [audience, setAudience] = useState<"all" | "interested">("all");
  const [add, setAdd] = useState("");
  const [back, setBack] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => myAds().then(setData, (problem: Error) => setError(problem.message)), []);
  useEffect(() => {
    void load();
  }, [load]);

  // Back from the payment page: ask the server whether the money arrived.
  useEffect(() => {
    const again = () => {
      if (document.visibilityState !== "visible") return;
      // Back from the payment page: stop the spinner, forget the amount and look at the balance.
      setBusy(false);
      setAdd("");
      void checkAdWallet().then(load, () => undefined);
    };
    document.addEventListener("visibilitychange", again);
    window.addEventListener("focus", again);
    window.addEventListener("pageshow", again);
    return () => {
      document.removeEventListener("visibilitychange", again);
      window.removeEventListener("focus", again);
      window.removeEventListener("pageshow", again);
    };
  }, [load]);

  const choices = reels.filter((reel) => reel.status === "live" && !data?.ads.some((ad) => ad.reelId === reel.id && ["pending", "live", "paused"].includes(ad.status)));

  async function pay(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const result = await topUpAds(Math.round(Number(add)));
      window.location.assign(result.url);
      // If the page stays (the phone opens the payment elsewhere), do not spin for ever.
      window.setTimeout(() => setBusy(false), 4000);
    } catch (problem) {
      setError((problem as Error).message);
      setBusy(false);
    }
  }

  const total = perDay * days;
  const short = data ? total > data.balance : false;

  async function refund(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await askAdRefund(Math.round(Number(back)));
      setBack("");
      await load();
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function send(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await promoteReel(Number(reelId), total, perDay, { link: link.trim(), audience, goals, place, minAge: AGES[age][1], maxAge: AGES[age][2] });
      setReelId("");
      setLink("");
      await load();
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function act(ad: MyAd, action: "pause" | "resume" | "end") {
    if (action === "end" && !window.confirm("Stop this promotion? What is not spent goes back to your ad balance.")) return;
    try {
      await changeAd(ad.id, action);
      await load();
    } catch (problem) {
      setError((problem as Error).message);
    }
  }

  return (
    <div className="space-y-4">
      <Card title="Ad balance" description="Add money first: a promotion is paid for from here before it runs, and what it does not spend comes back to this balance." icon={Wallet}>
        <div className="space-y-3">
          <p className="text-2xl font-semibold text-white">{pkr(data?.balance ?? 0)}</p>
          <form onSubmit={(event) => void pay(event)} className="flex gap-2">
            <input type="number" min={data?.minBudget ?? 1} value={add} onChange={(event) => setAdd(event.target.value)} placeholder={`Amount (from ${data?.minBudget ?? 500})`} className={field} required />
            <Button type="submit" disabled={busy} className="h-11 shrink-0 rounded-full bg-brand-600 px-5 text-white hover:bg-brand-500">
              {busy ? <Loader2 className="size-4 animate-spin" /> : "Add by card"}
            </Button>
          </form>
          {data && data.refundable > 0 && (
            <form onSubmit={(event) => void refund(event)} className="space-y-2 border-t border-shade-800 pt-3">
              <p className="text-xs text-shade-300">Money you added by card and have not spent can go back to your card ({pkr(data.refundable)} now). MsgMart sends it back by hand, usually within a few working days.</p>
              <div className="flex gap-2">
                <input type="number" min={100} max={data.refundable} value={back} onChange={(event) => setBack(event.target.value)} placeholder="Amount to get back" className={field} required />
                <Button type="submit" disabled={busy} className="h-11 shrink-0 rounded-full border border-shade-700 bg-transparent px-5 text-white hover:bg-shade-800">Get it back</Button>
              </div>
            </form>
          )}
          {data && data.refunds.length > 0 && (
            <ul className="space-y-1 text-xs text-shade-300">
              {data.refunds.map((row) => (
                <li key={row.id} className="flex justify-between">
                  <span>{pkr(row.amount)} back to card</span>
                  <span className={row.status === "paid" ? "text-emerald-300" : row.status === "rejected" ? "text-amber-300" : ""}>{row.status === "pending" ? "Waiting" : row.status === "paid" ? "Sent" : `Not sent${row.note ? `: ${row.note}` : " (back in your balance)"}`}</span>
                </li>
              ))}
            </ul>
          )}
          <Message error={error} />
        </div>
      </Card>

      <Card title="Promote a reel" description="Show a reel to more buyers in Reels, marked Sponsored. MsgMart approves it first." icon={Megaphone}>
        <div className="space-y-5">
          <form onSubmit={(event) => void send(event)} className="space-y-5">
            <section className="space-y-2">
              <h3 className="text-sm font-semibold text-white">1. Pick a reel</h3>
              {choices.length ? (
                <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
                  {choices.map((reel) => {
                    const on = String(reel.id) === reelId;
                    return (
                      <button key={reel.id} type="button" onClick={() => setReelId(String(reel.id))} aria-pressed={on} className={`relative h-40 w-24 shrink-0 overflow-hidden rounded-2xl border-2 bg-black ${on ? "border-brand-400" : "border-transparent"}`}>
                        <video src={`${reel.video ? reelUrl(reel.video) : reelFileUrl(reel.file)}#t=0.1`} preload="metadata" muted playsInline className="size-full object-cover" />
                        <span className="absolute inset-x-0 bottom-0 line-clamp-2 bg-black/60 p-1 text-left text-[10px] text-white">{reel.caption || `Reel ${reel.id}`}</span>
                        {on && <span className="absolute right-1 top-1 flex size-5 items-center justify-center rounded-full bg-brand-500 text-xs text-white">✓</span>}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-shade-400">Post a reel first.</p>
              )}
            </section>

            <section className="space-y-2">
              <h3 className="text-sm font-semibold text-white">2. What do you want?</h3>
              <p className="text-[11px] text-shade-400">Pick one or more. You pay only for these, once per person.</p>
              <div className="grid grid-cols-2 gap-2">
                {GOALS.map(([key, title, note]) => {
                  const on = goals.includes(key);
                  return (
                    <button key={key} type="button" aria-pressed={on} onClick={() => setGoals(on ? goals.filter((item) => item !== key) : [...goals, key])} className={`rounded-2xl border p-3 text-left ${on ? "border-brand-400 bg-brand-500/20" : "border-shade-700"}`}>
                      <span className="flex items-center justify-between text-sm text-white">{title}<span className="text-[11px] text-shade-300">{data ? pkr(data.rates[key]) : ""}</span></span>
                      <span className="block text-[11px] text-shade-400">Someone {note}</span>
                    </button>
                  );
                })}
              </div>
              {!goals.length && <p className="text-xs text-amber-300">Pick at least one.</p>}
            </section>

            <section className="space-y-2">
              <h3 className="text-sm font-semibold text-white">3. Who should see it</h3>
              <p className="text-[11px] text-shade-400">Age</p>
              <div className="grid grid-cols-3 gap-2">
                {AGES.map(([title], index) => (
                  <button key={title} type="button" aria-pressed={age === index} onClick={() => setAge(index)} className={`rounded-full border py-2 text-xs ${age === index ? "border-brand-400 bg-brand-500/20 text-white" : "border-shade-700 text-shade-300"}`}>{title}</button>
                ))}
              </div>
              <p className="pt-1 text-[11px] text-shade-400">Place (your own country and city, from your profile)</p>
              <div className="grid grid-cols-3 gap-2">
                {([["all", "Everywhere"], ["country", "My country"], ["city", "My city"]] as const).map(([value, title]) => (
                  <button key={value} type="button" aria-pressed={place === value} onClick={() => setPlace(value)} className={`rounded-full border py-2 text-xs ${place === value ? "border-brand-400 bg-brand-500/20 text-white" : "border-shade-700 text-shade-300"}`}>{title}</button>
                ))}
              </div>
              <p className="pt-1 text-[11px] text-shade-400">Interests</p>
              <div className="grid grid-cols-2 gap-2">
                {([["all", "Everyone", "Most people"], ["interested", "Interested people", "Fewer, better matched"]] as const).map(([value, title, note]) => (
                  <button key={value} type="button" onClick={() => setAudience(value)} aria-pressed={audience === value} className={`rounded-2xl border p-3 text-left ${audience === value ? "border-brand-400 bg-brand-500/20" : "border-shade-700"}`}>
                    <span className="block text-sm text-white">{title}</span>
                    <span className="block text-[11px] text-shade-400">{note}</span>
                  </button>
                ))}
              </div>
              <input type="url" value={link} onChange={(event) => setLink(event.target.value)} placeholder="Website link (optional) for a Learn more button" className={field} />
            </section>

            <section className="space-y-2">
              <h3 className="text-sm font-semibold text-white">4. Daily budget</h3>
              <div className="grid grid-cols-4 gap-2">
                {DAILY.map((value) => (
                  <button key={value} type="button" onClick={() => setPerDay(value)} aria-pressed={perDay === value} className={`rounded-full border py-2 text-sm ${perDay === value ? "border-brand-400 bg-brand-500/20 text-white" : "border-shade-700 text-shade-300"}`}>
                    {value.toLocaleString("en-US")}
                  </button>
                ))}
              </div>
              <h3 className="pt-1 text-sm font-semibold text-white">5. For how long</h3>
              <div className="grid grid-cols-4 gap-2">
                {DAYS.map((value) => (
                  <button key={value} type="button" onClick={() => setDays(value)} aria-pressed={days === value} className={`rounded-full border py-2 text-sm ${days === value ? "border-brand-400 bg-brand-500/20 text-white" : "border-shade-700 text-shade-300"}`}>
                    {value} {value === 1 ? "day" : "days"}
                  </button>
                ))}
              </div>
            </section>

            <section className="space-y-1 rounded-2xl border border-shade-800 bg-shade-900/70 p-3 text-sm">
              <p className="flex justify-between text-shade-300"><span>Total budget</span><span className="font-semibold text-white">{pkr(total)}</span></p>
              <p className="flex justify-between text-shade-300"><span>Ad balance</span><span className={short ? "text-amber-300" : "text-white"}>{pkr(data?.balance ?? 0)}</span></p>
              <p className="pt-1 text-[11px] text-shade-400">You pay only when someone does something, once per person
                {data ? `: ${GOALS.filter(([key]) => goals.includes(key)).map(([key, title]) => `${title.toLowerCase()} ${pkr(data.rates[key])}`).join(", ")}.` : "."} What is not spent comes back to your balance.</p>
              {short && <p className="text-xs text-amber-300">Add {pkr(total - (data?.balance ?? 0))} more to your balance above first.</p>}
            </section>

            <Button type="submit" disabled={busy || !reelId || !goals.length || short || total < (data?.minBudget ?? 0)} className={primary}>
              {busy ? <Loader2 className="size-4 animate-spin" /> : <Megaphone className="size-4" />}
              Promote for {pkr(total)}
            </Button>
            <Message error={error} />
          </form>
          {data && data.ads.length > 0 && (
            <ul className="space-y-2">
              {data.ads.map((ad) => (
                <li key={ad.id} className="space-y-1 rounded-2xl border border-shade-800 bg-shade-900/70 p-3 text-xs text-shade-300">
                  <p className="flex items-center gap-2 text-white">
                    <span className="line-clamp-1 flex-1">{ad.caption || `Reel ${ad.reelId}`}</span>
                    <span className="rounded-full bg-shade-800 px-2 py-0.5">{WORDS[ad.status]}</span>
                  </p>
                  <p>
                    Spent {pkr(ad.spent)} of {pkr(ad.budget)} · today {ad.spentToday} of {ad.dailyCap} · seen by {ad.impressions}{ad.impressions > 0 && ` · ${Math.round((Object.values(ad.got).reduce((sum, n) => sum + n, 0) / ad.impressions) * 100)}% acted`}
                  </p>
                  <p>
                    {ad.got.follow ?? 0} followers · {ad.got.message ?? 0} messages · {ad.got.like ?? 0} likes · {ad.got.comment ?? 0} comments · {ad.got.share ?? 0} shares · {ad.got.click ?? 0} opens
                  </p>
                  {ad.status === "rejected" && ad.note && <p className="text-amber-300">{ad.note}</p>}
                  <p className="flex gap-3">
                    {ad.status === "live" && <button type="button" className="text-brand-300" onClick={() => void act(ad, "pause")}>Pause</button>}
                    {ad.status === "paused" && <button type="button" className="text-brand-300" onClick={() => void act(ad, "resume")}>Resume</button>}
                    {["pending", "live", "paused"].includes(ad.status) && <button type="button" className="text-rose-300" onClick={() => void act(ad, "end")}>Stop</button>}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Card>
    </div>
  );
}

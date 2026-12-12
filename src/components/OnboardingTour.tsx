"use client";

// A short tour of the app, shown once: the first time it is opened after install.
import { useState, useSyncExternalStore } from "react";
import { Cloud, Lock, MessageCircle, PlayCircle, ShoppingBag, Sparkles, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

const KEY = "msgmart:onboarded";

const STEPS: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: MessageCircle, title: "Private chats", text: "Message friends and groups, send photos, voice notes and files, and call them. Chats are end-to-end encrypted: only you and the other person can read them." },
  { icon: Sparkles, title: "Your AI shopper", text: "Ask the MsgMart assistant for any product. It finds real prices from shops and stores, compares them and can lock a deal for you." },
  { icon: ShoppingBag, title: "Shops and orders", text: "Chat with a shop, add things to your cart, pay safely and follow your order until it reaches you." },
  { icon: PlayCircle, title: "Reels and live", text: "Watch short videos from creators, follow them, and watch live shows. Tap a tagged product to buy it." },
  { icon: Lock, title: "Lock what is private", text: "Swipe a chat to lock it, archive it or delete it. Turn on App lock in Settings to open MsgMart with a PIN or your fingerprint." },
  { icon: Cloud, title: "Back up your chats", text: "Turn on chat backup in Settings. If you change phones you can bring your chats back with your backup password." },
];

const subscribe = () => () => undefined;
const seen = () => localStorage.getItem(KEY) === "1";

export function OnboardingTour() {
  const done = useSyncExternalStore(subscribe, seen, () => true);
  const [closed, setClosed] = useState(false);
  const [step, setStep] = useState(0);
  if (done || closed) return null;

  const finish = () => {
    localStorage.setItem(KEY, "1");
    setClosed(true);
  };
  const { icon: Icon, title, text } = STEPS[step];
  const last = step === STEPS.length - 1;

  return (
    <div role="dialog" aria-label="Welcome to MsgMart" className="fixed inset-0 z-[90] flex flex-col bg-shade-950 px-6 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] text-shade-100">
      <div className="flex h-10 justify-end">
        {!last && <button type="button" onClick={finish} className="px-2 text-sm text-shade-400">Skip</button>}
      </div>
      <div key={step} className="flex flex-1 animate-in flex-col items-center justify-center gap-5 text-center duration-300 fade-in slide-in-from-right-6">
        <span className="flex size-24 items-center justify-center rounded-full bg-brand-600/20 text-brand-300"><Icon className="size-12" /></span>
        <h2 className="text-2xl font-semibold text-white">{title}</h2>
        <p className="max-w-sm text-sm leading-relaxed text-shade-300">{text}</p>
      </div>
      <div className="mb-5 flex justify-center gap-2">
        {STEPS.map((_, index) => <span key={index} className={`h-2 rounded-full transition-all ${index === step ? "w-6 bg-brand-500" : "w-2 bg-shade-700"}`} />)}
      </div>
      <div className="flex gap-3">
        {step > 0 && <Button type="button" variant="outline" onClick={() => setStep(step - 1)} className="h-12 flex-1 border-shade-700 bg-shade-900 text-shade-200">Back</Button>}
        <Button type="button" onClick={() => (last ? finish() : setStep(step + 1))} className="h-12 flex-[2] bg-brand-600 text-base text-white hover:bg-brand-500">{last ? "Get started" : "Next"}</Button>
      </div>
    </div>
  );
}

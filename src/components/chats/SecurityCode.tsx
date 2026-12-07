"use client";

import { useState } from "react";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

/** Lets two people confirm that nobody sits between them. */
export function SecurityCode({ load, name }: { load: () => Promise<string>; name: string }) {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");

  async function show() {
    setOpen(true);
    setCode("");
    setCode(await load().catch(() => "Not available right now"));
  }

  return (
    <>
      <Button type="button" variant="ghost" size="icon" onClick={show} aria-label="Security code" className="size-8 text-emerald-400 hover:text-emerald-300">
        <Lock className="size-4" />
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-sm border-zinc-800 bg-zinc-950 text-zinc-100">
          <DialogHeader>
            <DialogTitle className="text-base text-white">Security code</DialogTitle>
            <DialogDescription className="text-sm text-zinc-400">
              {`Compare these numbers with ${name}, in person or on a call. If they match, only you two can read this chat. They change when either of you moves to a new device.`}
            </DialogDescription>
          </DialogHeader>
          <p className="rounded-xl bg-zinc-900 p-4 text-center font-mono text-lg tracking-wider text-white">{code || "..."}</p>
        </DialogContent>
      </Dialog>
    </>
  );
}

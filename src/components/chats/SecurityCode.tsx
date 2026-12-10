"use client";

import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

/** Lets two people confirm that nobody sits between them. */
export function SecurityCode({ load, name, onClose }: { load: () => Promise<string>; name: string; onClose: () => void }) {
  const [code, setCode] = useState("");

  // Read once, when the dialog opens.
  useEffect(() => {
    let current = true;
    load()
      .catch(() => "Not available right now")
      .then((value) => current && setCode(value));
    return () => {
      current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
      <Dialog open onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="max-w-sm border-shade-800 bg-shade-950 text-shade-100">
          <DialogHeader>
            <DialogTitle className="text-base text-white">Security code</DialogTitle>
            <DialogDescription className="text-sm text-shade-400">
              {`Compare these numbers with ${name}, in person or on a call. If they match, only you two can read this chat. They change when either of you moves to a new device.`}
            </DialogDescription>
          </DialogHeader>
          <p className="rounded-xl bg-shade-900 p-4 text-center font-mono text-lg tracking-wider text-white">{code || "..."}</p>
        </DialogContent>
      </Dialog>
  );
}

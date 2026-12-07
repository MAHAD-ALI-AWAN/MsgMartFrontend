"use client";

import { useReducer, useSyncExternalStore } from "react";
import { BellRing } from "lucide-react";
import { Button } from "@/components/ui/button";
import { askToNotify, notifyPermission, showNotification } from "@/lib/notify";

const noSubscription = () => () => undefined;

export function NotificationToggle() {
  const permission = useSyncExternalStore(noSubscription, notifyPermission, () => "default" as const);
  const [, refresh] = useReducer((count: number) => count + 1, 0);

  async function turnOn() {
    if ((await askToNotify()) === "granted") {
      void showNotification("Notifications are on", "You will be told when a watched price drops.", "/alerts");
    }
    refresh();
  }

  if (permission === "default") {
    return (
      <Button type="button" onClick={turnOn} className="mt-4 bg-emerald-600 text-white hover:bg-emerald-500">
        <BellRing className="mr-1.5 size-4" />
        Turn on notifications
      </Button>
    );
  }
  const note = {
    granted: "Notifications are on.",
    denied: "Notifications are blocked. Allow them in your browser's site settings.",
    unsupported: "This browser cannot show notifications.",
  }[permission];
  return <p className="mt-4 text-xs text-zinc-400">{note}</p>;
}

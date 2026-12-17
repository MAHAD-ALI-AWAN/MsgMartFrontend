"use client";

import { apiFetch } from "@/lib/api-client";
import { useEffect, useState } from "react";
import { ReceiptText } from "lucide-react";
import { getAccessToken } from "@/lib/session";

/** The photo is fetched with the sign-in, which a plain image address cannot send. */
export function ReceiptPhoto({ url, name }: { url: string; name: string }) {
  const [src, setSrc] = useState("");

  useEffect(() => {
    let address = "";
    let stopped = false;
    apiFetch(url, { headers: { Authorization: `Bearer ${getAccessToken()}` } })
      .then((response) => (response.ok ? response.blob() : Promise.reject(new Error("not found"))))
      .then((blob) => {
        if (stopped) return;
        address = URL.createObjectURL(blob);
        setSrc(address);
      })
      .catch(() => undefined);
    return () => {
      stopped = true;
      URL.revokeObjectURL(address);
    };
  }, [url]);

  if (!src) return <ReceiptText className="ml-auto size-5 text-shade-500" aria-label="Receipt loading" />;
  return (
    <a href={src} target="_blank" rel="noopener" className="ml-auto" aria-label={`Receipt for ${name}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="Receipt" className="size-12 rounded-lg border border-shade-700 object-cover" />
    </a>
  );
}

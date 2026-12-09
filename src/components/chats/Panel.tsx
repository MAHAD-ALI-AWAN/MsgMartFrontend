import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";

/** The left column for tabs other than Chats. */
export function Panel({ title, onBack, children, className, hidden }: {
  title: string;
  /** Holds people's names or chats: the click log records only "(private)" here. */
  hidden?: boolean;
  onBack?: () => void;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <aside data-area={title.toLowerCase()} data-private={hidden ? title.toLowerCase() : undefined} className={cn("flex min-h-0 w-full min-w-0 flex-1 flex-col border-r border-shade-800/80 bg-shade-950/90 md:w-[330px] md:flex-none lg:w-[360px]", className)}>
      <div className="flex h-14 shrink-0 items-center gap-2 border-b border-shade-800/80 bg-shade-900/80 px-4">
        {onBack && (
          <button type="button" onClick={onBack} aria-label="Back" className="-ml-1 rounded-full p-1 text-shade-300 hover:bg-shade-800">
            <ArrowLeft className="size-5" />
          </button>
        )}
        <h2 className="text-base font-semibold text-white">{title}</h2>
      </div>
      <div className="thin-scrollbar min-h-0 flex-1 overflow-y-auto">{children}</div>
    </aside>
  );
}

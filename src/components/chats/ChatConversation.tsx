import type { ChatThreadItem } from "@/data/chats";
import { cn } from "@/lib/utils";
import { ChatHeader } from "./ChatHeader";
import { MessageComposer } from "./MessageComposer";
import { MessageList } from "./MessageList";
import { ObservabilityPanel } from "./ObservabilityPanel";
import { QuickReplies } from "./QuickReplies";

interface ChatConversationProps {
  thread: ChatThreadItem;
  isAiTyping: boolean;
  syncingMessageIds: Record<string, boolean>;
  messageText: string;
  onMessageTextChange: (value: string) => void;
  onSendMessage: (e: React.FormEvent<HTMLFormElement>) => void;
  onQuickReply: (text: string) => void;
  onBack: () => void;
  onReset: () => void;
  className?: string;
}

export function ChatConversation({
  thread,
  isAiTyping,
  syncingMessageIds,
  messageText,
  onMessageTextChange,
  onSendMessage,
  onQuickReply,
  onBack,
  onReset,
  className,
}: ChatConversationProps) {
  return (
    <section
      className={cn(
        "relative min-w-0 flex-1 flex-col overflow-hidden bg-[#0b1014]",
        className
      )}
    >
      <ChatHeader
        thread={thread}
        isAiTyping={isAiTyping}
        onBack={onBack}
        onReset={onReset}
      />

      {thread.isAi && (
        <div className="shrink-0 border-b border-zinc-800/80 bg-zinc-950/60 p-2">
          <ObservabilityPanel compact />
        </div>
      )}

      <MessageList
        thread={thread}
        isAiTyping={isAiTyping}
        syncingMessageIds={syncingMessageIds}
        onSendText={onQuickReply}
      />

      <QuickReplies replies={thread.quickReplies} onSelect={onQuickReply} />

      <MessageComposer
        value={messageText}
        onChange={onMessageTextChange}
        onSubmit={onSendMessage}
        voice={Boolean(thread.isAi)}
        placeholder={
          thread.isAi
            ? "Ask for a product or price..."
            : `Message ${thread.title}`
        }
      />
    </section>
  );
}

"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { CallScreen } from "@/components/chats/CallScreen";
import { ChatActionsProvider } from "@/components/chats/ChatActionsContext";
import { ChatConversation } from "@/components/chats/ChatConversation";
import { ChatSidebar } from "@/components/chats/ChatSidebar";
import { CheckoutDialog } from "@/components/chats/CheckoutDialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useChats } from "@/hooks/use-chats";
import { useSession } from "@/lib/session";
import { cn } from "@/lib/utils";

function ChatsHubContent() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q")?.trim() ?? "";

  const chats = useChats(initialQuery);
  const session = useSession();
  const { peer, activeThread } = chats;
  const person = activeThread.peerId && !activeThread.request ? activeThread : undefined;

  return (
    <ChatActionsProvider value={chats.actions}>
      <div className="flex flex-1 flex-col overflow-x-hidden bg-zinc-950 text-zinc-100">
        <main className="mx-auto flex w-full max-w-6xl min-w-0 flex-1 px-0 py-0 sm:px-6 sm:py-5">
          <div className="flex h-[calc(100dvh-0rem)] min-h-[520px] w-full min-w-0 overflow-hidden border-zinc-800/90 bg-zinc-900/60 sm:h-[calc(100dvh-2.5rem)] sm:rounded-2xl sm:border sm:shadow-2xl">
            <ChatSidebar
              className={cn(chats.mobileShowChat ? "hidden md:flex" : "flex")}
              threads={chats.threads}
              filteredThreads={chats.filteredThreads}
              activeThreadId={chats.activeThread.id}
              searchQuery={chats.searchQuery}
              onSearchChange={chats.setSearchQuery}
              activeFilter={chats.activeFilter}
              onFilterChange={chats.setActiveFilter}
              onSelectThread={chats.selectThread}
              onResetActiveChat={() => chats.resetThread(chats.activeThread.id)}
              secureStatus={peer.secure.status}
              onUseHere={peer.secure.moveHere}
              onStartChat={chats.startPeerChat}
            />

            <ChatConversation
              className={cn(chats.mobileShowChat ? "flex" : "hidden md:flex")}
              thread={chats.activeThread}
              isAiTyping={chats.isAiTyping}
              syncingMessageIds={chats.syncingMessageIds}
              messageText={chats.messageText}
              onMessageTextChange={(value) => {
                chats.setMessageText(value);
                if (person && value) peer.secure.sendTyping(person.peerId!);
              }}
              onSendMessage={chats.handleSendMessage}
              onQuickReply={chats.sendTextToActiveThread}
              onBack={() => chats.setMobileShowChat(false)}
              onReset={() => chats.resetThread(chats.activeThread.id)}
              loadSecurityCode={() => peer.secure.securityCode(activeThread.peerId!)}
              peer={
                activeThread.peerId
                  ? {
                      statusLine: peer.statusLine,
                      uploadNote: peer.uploadNote,
                      replyText: peer.replyText,
                      onCancelReply: peer.cancelReply,
                      onFile: (file) => void peer.sendFile(activeThread, file),
                      onCall:
                        person && peer.secure.status === "ready"
                          ? (video) => void peer.calls.start(person.peerId!, person.title, video)
                          : undefined,
                    }
                  : undefined
              }
              onDecide={(action) => void chats.decideRequest(chats.activeThread, action)}
            />
          </div>
        </main>

        <CallScreen calls={peer.calls} />

        <CheckoutDialog
          target={chats.checkoutTarget}
          defaultPhone={session?.phone}
          onClose={chats.closeCheckout}
          onSubmit={chats.placeOrder}
        />
      </div>
    </ChatActionsProvider>
  );
}

function ChatsSkeleton() {
  return (
    <div className="flex flex-1 flex-col bg-zinc-950">
      <div className="mx-auto flex w-full max-w-6xl flex-1 px-0 py-0 sm:px-6 sm:py-5">
        <div className="flex h-[calc(100dvh-0rem)] min-h-[520px] w-full overflow-hidden border-zinc-800/90 bg-zinc-900/60 sm:h-[calc(100dvh-2.5rem)] sm:rounded-2xl sm:border">
          <div className="hidden w-80 shrink-0 space-y-3 border-r border-zinc-800 p-4 md:block">
            <Skeleton className="h-9 w-full" />
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="size-10 rounded-full" />
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="h-3 w-2/3" />
                  <Skeleton className="h-3 w-full" />
                </div>
              </div>
            ))}
          </div>
          <div className="flex-1 space-y-3 p-4">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-10 w-2/3" />
            <Skeleton className="ml-auto h-10 w-1/2" />
            <Skeleton className="h-24 w-3/4" />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ChatsPage() {
  return (
    <Suspense fallback={<ChatsSkeleton />}>
      <ChatsHubContent />
    </Suspense>
  );
}

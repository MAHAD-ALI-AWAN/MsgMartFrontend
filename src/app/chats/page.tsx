"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ChatActionsProvider } from "@/components/chats/ChatActionsContext";
import { ChatConversation } from "@/components/chats/ChatConversation";
import { ChatSidebar } from "@/components/chats/ChatSidebar";
import { CheckoutDialog } from "@/components/chats/CheckoutDialog";
import { CallsPanel } from "@/components/chats/CallsPanel";
import { NavRail, type MainTab } from "@/components/chats/NavRail";
import { SettingsPanel } from "@/components/chats/SettingsPanel";
import { StatusPanel } from "@/components/chats/StatusPanel";
import { useMessaging } from "@/components/messaging/MessagingProvider";
import { ForwardDialog, GroupInfo, NewGroup } from "@/components/chats/PickDialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useChats } from "@/hooks/use-chats";
import { useNow } from "@/hooks/use-now";
import { isPeople, preview } from "@/lib/e2ee/apply";
import { liveStatuses, type Status } from "@/lib/e2ee/statuses";
import { useSession } from "@/lib/session";
import { cn } from "@/lib/utils";

function ChatsHubContent() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q")?.trim() ?? "";

  const chats = useChats(initialQuery);
  const session = useSession();
  const { peer, activeThread } = chats;
  const person = activeThread.peerId && !activeThread.request ? activeThread : undefined;
  const [infoFor, setInfoFor] = useState("");
  const ready = peer.secure.status === "ready";
  const messaging = useMessaging();
  const now = useNow();
  const [tab, setTab] = useState<MainTab>("chats");

  const openChat = (threadId: string) => {
    setTab("chats");
    chats.selectThread(threadId);
  };
  /** A reply to a status is an ordinary message that quotes it. */
  function replyToStatus(authorId: number, status: Status, text: string) {
    const thread = chats.threads.find((item) => item.peerId === authorId);
    if (!thread) return;
    openChat(thread.id);
    void peer.replyWith(thread, text, `Status: ${status.text || (status.media ? preview({ text: "", media: status.media }) : "")}`.slice(0, 200));
  }

  const badges = {
    chats: chats.threads.filter((thread) => isPeople(thread) && thread.unreadCount > 0).length,
    status: liveStatuses(messaging.statuses, now).filter((status) => status.authorId !== 0 && !status.seen).length,
    settings: messaging.devices.filter((device) => !device.approved).length,
  };

  return (
    <ChatActionsProvider value={chats.actions}>
      <div className="flex flex-1 flex-col overflow-x-hidden bg-zinc-950 text-zinc-100">
        <main className="mx-auto flex w-full max-w-6xl min-w-0 flex-1 px-0 py-0 sm:px-6 sm:py-5">
          <div className="flex h-[calc(100dvh-0rem)] min-h-[520px] w-full min-w-0 overflow-hidden border-zinc-800/90 bg-zinc-900/60 sm:h-[calc(100dvh-2.5rem)] sm:rounded-2xl sm:border sm:shadow-2xl">
            <div className={cn("min-h-0 w-full min-w-0 flex-col-reverse md:w-auto md:shrink-0 md:flex-row", chats.mobileShowChat ? "hidden md:flex" : "flex")}>
              <NavRail tab={tab} onChange={setTab} badges={badges} />
              {tab === "status" && <StatusPanel onReply={replyToStatus} />}
              {tab === "calls" && (
                <CallsPanel
                  onOpen={openChat}
                  onCall={(thread, video) => peer.startCall(thread, video)}
                />
              )}
              {tab === "settings" && <SettingsPanel onOpen={openChat} />}
            {tab === "chats" && <ChatSidebar
              className="flex min-h-0 flex-1 md:w-[330px] md:flex-none lg:w-[360px]"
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
              linkCode={peer.secure.code}
              onUseOnly={() => void peer.secure.useOnlyThis()}
              onRelink={peer.secure.relink}
              onStartChat={chats.startPeerChat}
              newGroup={
                ready && (
                  <NewGroup
                    contacts={peer.contacts}
                    onCreate={async (name, memberIds) => {
                      try {
                        chats.selectThread(await peer.createGroup(name, memberIds));
                      } catch (error) {
                        return error instanceof Error ? error.message : "The group could not be created.";
                      }
                    }}
                  />
                )
              }
            />}
            </div>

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
                isPeople(activeThread)
                  ? {
                      statusLine: peer.statusLine,
                      uploadNote: peer.uploadNote,
                      replyText: peer.replyText,
                      onCancelReply: peer.cancelReply,
                      editing: Boolean(peer.editingId),
                      onCancelEdit: chats.cancelEdit,
                      onToggle: (key) => chats.toggleThread(activeThread.id, key),
                      onGroupInfo: activeThread.groupId ? () => setInfoFor(activeThread.id) : undefined,
                      onTimer: (seconds) => peer.setTimer(activeThread, seconds),
                      onBlock: person ? () => void chats.decideRequest(activeThread, "block") : undefined,
                      onFile: (file) => void peer.sendFile(activeThread, file),
                      onCall:
                        ready && !activeThread.request && !activeThread.left
                          ? (video) => peer.startCall(activeThread, video)
                          : undefined,
                    }
                  : undefined
              }
              onDecide={(action) => void chats.decideRequest(chats.activeThread, action)}
            />
          </div>
        </main>

        <ForwardDialog
          open={Boolean(chats.forwarding)}
          chats={chats.threads.filter((thread) => isPeople(thread) && !thread.request && !thread.left)}
          onClose={chats.closeForward}
          onPick={(target) => {
            const message = chats.forwarding!;
            chats.closeForward();
            chats.selectThread(target.id);
            void peer.forward(message, target);
          }}
        />

        {activeThread.groupId && (
          <GroupInfo
            open={infoFor === activeThread.id}
            onClose={() => setInfoFor("")}
            thread={activeThread}
            myId={peer.secure.myId}
            contacts={peer.contacts}
            onChange={(action, extra) => peer.changeGroup(activeThread.groupId!, action, extra)}
          />
        )}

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

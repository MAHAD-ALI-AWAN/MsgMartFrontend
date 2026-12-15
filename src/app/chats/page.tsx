"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ChatActionsProvider } from "@/components/chats/ChatActionsContext";
import { ChatConversation } from "@/components/chats/ChatConversation";
import { ChatSidebar } from "@/components/chats/ChatSidebar";
import { CheckoutDialog } from "@/components/chats/CheckoutDialog";
import { CallsPanel } from "@/components/chats/CallsPanel";
import { NavRail, type MainTab } from "@/components/chats/NavRail";
import { ComposePanel, type ComposeStep } from "@/components/chats/ComposePanel";
import { SettingsPanel, type Section } from "@/components/chats/SettingsPanel";
import { StatusPanel } from "@/components/chats/StatusPanel";
import { ToolsPanel } from "@/components/chats/ToolsPanel";
import { GroupOrder, GroupPicker } from "@/components/store/GroupOrder";
import { StoreChat, storeChatKey } from "@/components/store/StoreChat";
import { useMessaging } from "@/components/messaging/MessagingProvider";
import { ChatLockGate, hasChatPin } from "@/components/chats/ChatLockGate";
import { ContactInfo } from "@/components/chats/ContactInfo";
import { DeleteGroupDialog, ForwardDialog, GroupInfo } from "@/components/chats/PickDialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useChats } from "@/hooks/use-chats";
import { useNow } from "@/hooks/use-now";
import { isPeople, preview } from "@/lib/e2ee/apply";
import { liveStatuses, type Status } from "@/lib/e2ee/statuses";
import { writeStored } from "@/lib/local-store";
import { useSession } from "@/lib/session";
import { cn } from "@/lib/utils";

const TABS: MainTab[] = ["chats", "status", "calls", "tools", "settings"];

function ChatsHubContent() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q")?.trim() ?? "";

  const chats = useChats(initialQuery);
  const { selectThread } = chats;
  // A shop's link or QR poster (/chats/?shop=12) opens that shop's chat once the shops are listed.
  const linkedShop = Number(searchParams.get("shop"));
  useEffect(() => {
    if (!Number.isInteger(linkedShop) || linkedShop <= 0) return;
    sessionStorage.setItem("msgmart:open-thread", `shop-${linkedShop}`);
    const url = new URL(window.location.href);
    url.searchParams.delete("shop");
    window.history.replaceState(null, "", url);
  }, [linkedShop]);
  // A search result from another shop opens that shop's chat.
  useEffect(() => {
    const open = (event: Event) => {
      const shopId = Number((event as CustomEvent<number>).detail);
      selectThread(shopId > 0 ? `shop-${shopId}` : "msgmart-store");
    };
    window.addEventListener("msgmart:open-shop", open);
    return () => window.removeEventListener("msgmart:open-shop", open);
  }, [selectThread]);
  const session = useSession();
  const { peer, activeThread } = chats;
  const person = activeThread.peerId && !activeThread.request ? activeThread : undefined;
  const [infoFor, setInfoFor] = useState("");
  // The search belongs to the chat it was opened in.
  const [search, setSearch] = useState<{ id: string; text: string } | null>(null);
  const [deletingId, setDeletingId] = useState("");
  // Locked chats: the PIN box (with what to do once opened), and whether they are showing now.
  const [gate, setGate] = useState<(() => void) | null>(null);
  const [lockedView, setLockedView] = useState(false);
  /** The group whose shared cart is open, or the choice of one. */
  const [orderFor, setOrderFor] = useState("");
  const [pickingGroup, setPickingGroup] = useState(false);
  const ready = peer.secure.status === "ready";
  const messaging = useMessaging();
  const now = useNow();
  // The open tab is kept in the address, so coming back from a page lands on it again.
  const [tab, setTab] = useState<MainTab>(() => TABS.find((item) => item === searchParams.get("tab")) ?? "chats");
  useEffect(() => {
    const url = new URL(window.location.href);
    if (tab === "chats") url.searchParams.delete("tab");
    else url.searchParams.set("tab", tab);
    if (url.href !== window.location.href) window.history.replaceState(null, "", url);
  }, [tab]);
  const [compose, setCompose] = useState<ComposeStep | null>(null);
  /** Settings opened at a section, from elsewhere; the key reopens it there. */
  const [settingsAt, setSettingsAt] = useState<{ section: Section | null; key: number }>({ section: null, key: 0 });

  // The phone's back button first closes what is open on this screen.
  const { mobileShowChat, setMobileShowChat } = chats;
  useEffect(() => {
    const back = (event: Event) => {
      if (infoFor) setInfoFor("");
      else if (mobileShowChat) setMobileShowChat(false);
      else if (compose) setCompose(null);
      else if (tab !== "chats") setTab("chats");
      else return;
      event.preventDefault();
    };
    window.addEventListener("msgmart:back", back);
    return () => window.removeEventListener("msgmart:back", back);
  }, [infoFor, mobileShowChat, setMobileShowChat, compose, tab]);

  const openChat = (threadId: string) => {
    setTab("chats");
    setCompose(null);
    chats.selectThread(threadId);
  };
  const changeTab = (next: MainTab) => {
    setCompose(null);
    if (next === "settings") setSettingsAt((prev) => ({ section: null, key: prev.key + 1 }));
    setTab(next);
  };
  /** A reply to a status is an ordinary message that quotes it. */
  function replyToStatus(authorId: number, status: Status, text: string) {
    const thread = chats.threads.find((item) => item.peerId === authorId);
    if (!thread) return;
    openChat(thread.id);
    void peer.replyWith(thread, text, `Status: ${status.text || (status.media ? preview({ text: "", media: status.media }) : "")}`.slice(0, 200));
  }

  const groups = chats.threads.filter((thread) => thread.groupId && !thread.left);
  const ordering = groups.find((thread) => thread.id === orderFor);

  /** The seller's shop whose chat is open; 0 for MsgMart Store. */
  const shopId = chats.activeThread.shopId ?? 0;
  // A group that was left can only be removed, which is what Delete does.
  const resetStore = () => writeStored(storeChatKey(messaging.userKey, shopId), []);
  const resetActiveChat = () =>
    chats.activeThread.isStore
      ? resetStore()
      : chats.activeThread.left ? setDeletingId(chats.activeThread.id) : chats.resetThread(chats.activeThread.id);

  // Locked chats close again when the app goes out of sight.
  useEffect(() => {
    const watch = () => document.hidden && setLockedView(false);
    document.addEventListener("visibilitychange", watch);
    return () => document.removeEventListener("visibilitychange", watch);
  }, []);

  /** Locking a chat needs a PIN to exist; the first time it is set here. */
  function toggleWithLock(id: string, key: "pinned" | "archived" | "locked") {
    const target = chats.threads.find((thread) => thread.id === id);
    if (key === "locked" && target && !target.locked && !hasChatPin(messaging.userKey)) {
      setGate(() => () => chats.toggleThread(id, "locked"));
      return;
    }
    chats.toggleThread(id, key);
  }

  function closeLocked() {
    setLockedView(false);
    // A locked chat must not stay open once they are hidden again.
    if (chats.activeThread.locked) {
      chats.selectThread("ai-shopper");
      chats.setMobileShowChat(false);
    }
  }

  const badges = {
    chats: chats.threads.filter((thread) => isPeople(thread) && !thread.locked && thread.unreadCount > 0).length,
    status: liveStatuses(messaging.statuses, now).filter((status) => status.authorId !== 0 && !status.seen).length,
    // This device waiting to be linked shows as one thing to do.
    settings: peer.secure.status === "pending" || peer.secure.status === "removed" ? 1 : messaging.devices.filter((device) => !device.approved).length,
  };

  return (
    <ChatActionsProvider value={chats.actions}>
      <div className="flex flex-1 flex-col overflow-x-hidden text-shade-100">
        {peer.secure.storageFull && (
          <p role="alert" className="bg-amber-500/15 px-4 py-2 text-center text-xs text-amber-200">
            This device is out of storage, so new messages are not being saved. Delete some chats to free space.
          </p>
        )}
        <main className="mx-auto flex w-full max-w-6xl min-w-0 flex-1 px-0 py-0 sm:px-6 sm:py-5">
          <div className="flex h-[calc(100dvh-0rem)] min-h-[520px] w-full min-w-0 overflow-hidden border-shade-800/90 bg-shade-900/60 sm:h-[calc(100dvh-2.5rem)] sm:rounded-2xl sm:border sm:shadow-2xl">
            <div className={cn("min-h-0 w-full min-w-0 flex-col-reverse md:w-auto md:shrink-0 md:flex-row", chats.mobileShowChat ? "hidden md:flex" : "flex")}>
              <NavRail tab={tab} onChange={changeTab} badges={badges} />
              {tab === "status" && <StatusPanel onReply={replyToStatus} />}
              {tab === "calls" && (
                <CallsPanel
                  onOpen={openChat}
                  onCall={(thread, video) => peer.startCall(thread, video)}
                />
              )}
              {tab === "tools" && <ToolsPanel />}
              {tab === "settings" && <SettingsPanel key={settingsAt.key} start={settingsAt.section} onOpen={openChat} />}
            {tab === "chats" && compose && (
              <ComposePanel
                step={compose}
                onStep={setCompose}
                onClose={() => setCompose(null)}
                status={peer.secure.status}
                contacts={peer.contacts}
                onOpen={openChat}
                onStartChat={chats.startPeerChat}
                onCreateGroup={async (name, memberIds, avatar) => {
                  try {
                    chats.selectThread(await peer.createGroup(name, memberIds, avatar));
                    chats.setMobileShowChat(true);
                  } catch (error) {
                    return error instanceof Error ? error.message : "The group could not be created.";
                  }
                }}
                onLinkDevice={() => {
                  setCompose(null);
                  setSettingsAt((prev) => ({ section: "devices", key: prev.key + 1 }));
                  setTab("settings");
                }}
              />
            )}
            {tab === "chats" && !compose && <ChatSidebar
              className="flex min-h-0 flex-1 md:w-[330px] md:flex-none lg:w-[360px]"
              threads={chats.threads}
              filteredThreads={chats.filteredThreads}
              activeThreadId={chats.activeThread.id}
              searchQuery={chats.searchQuery}
              onSearchChange={chats.setSearchQuery}
              activeFilter={chats.activeFilter}
              onFilterChange={chats.setActiveFilter}
              onSelectThread={chats.selectThread}
              onResetActiveChat={resetActiveChat}
              onToggleThread={toggleWithLock}
              lockedView={lockedView}
              onOpenLocked={() => setGate(() => () => setLockedView(true))}
              onCloseLocked={closeLocked}
              onDeleteThread={chats.resetThread}
              onStartChat={chats.startPeerChat}
              onNewChat={() => setCompose("chat")}
              onNewGroup={() => setCompose(ready ? "members" : "chat")}
            />}
            </div>

            {activeThread.isStore ? (
              <StoreChat key={shopId} shopId={shopId} className={cn(chats.mobileShowChat ? "flex" : "hidden md:flex")} onBack={() => chats.setMobileShowChat(false)} onReset={resetStore} onGroupOrder={() => setPickingGroup(true)} />
            ) : <ChatConversation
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
              onPhotoSearch={(file) => void chats.searchByPhoto(file)}
              onBack={() => chats.setMobileShowChat(false)}
              search={search?.id === activeThread.id ? search.text : undefined}
              onSearchChange={(text) => setSearch(text === null ? null : { id: activeThread.id, text })}
              onReset={resetActiveChat}
              peer={
                isPeople(activeThread)
                  ? {
                      statusLine: peer.statusLine,
                      uploadNote: peer.uploadNote,
                      sending: peer.sending,
                      onCancelSending: peer.cancelSending,
                      replyText: peer.replyText,
                      onCancelReply: peer.cancelReply,
                      editing: Boolean(peer.editingId),
                      onCancelEdit: chats.cancelEdit,
                      onInfo: activeThread.peerId || activeThread.groupId ? () => setInfoFor(activeThread.id) : undefined,
                      onFile: (file) => void peer.sendFile(activeThread, file),
                      onCall:
                        ready && !activeThread.request && !activeThread.left && !activeThread.blocked
                          ? (video) => peer.startCall(activeThread, video)
                          : undefined,
                    }
                  : undefined
              }
              onDecide={(action) => void chats.decideRequest(chats.activeThread, action)}
            />}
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

        <GroupPicker
          open={pickingGroup}
          groups={groups}
          onClose={() => setPickingGroup(false)}
          onPick={(thread) => {
            setPickingGroup(false);
            setOrderFor(thread.id);
          }}
        />

        {ordering && <GroupOrder key={`order-${ordering.id}`} thread={ordering} canTell={ready} onClose={() => setOrderFor("")} onTell={(text) => void peer.sendText(ordering, text)} />}

        {(activeThread.peerId || activeThread.groupId) && infoFor === activeThread.id && (
          <ContactInfo
            thread={activeThread}
            onClose={() => setInfoFor("")}
            onSearch={() => {
              setInfoFor("");
              setSearch({ id: activeThread.id, text: "" });
            }}
            onToggle={(key) => chats.toggleThread(activeThread.id, key)}
            onLock={() => { setInfoFor(""); toggleWithLock(activeThread.id, "locked"); }}
            onTimer={(seconds) => peer.setTimer(activeThread, seconds)}
            onBlock={() => void chats.decideRequest(activeThread, "block")}
            onUnblock={() => void chats.decideRequest(activeThread, "unblock")}
            onClear={() => {
              setInfoFor("");
              chats.clearThread(activeThread.id);
            }}
            onReset={() => {
              setInfoFor("");
              chats.resetThread(activeThread.id);
            }}
            onCall={
              ready && !activeThread.request && !activeThread.left && !activeThread.blocked
                ? (video) => {
                    setInfoFor("");
                    peer.startCall(activeThread, video);
                  }
                : undefined
            }
            onGroupOrder={
              activeThread.groupId && !activeThread.left
                ? () => {
                    setInfoFor("");
                    setOrderFor(activeThread.id);
                  }
                : undefined
            }
            group={
              activeThread.groupId ? (
                <GroupInfo
                  thread={activeThread}
                  myId={peer.secure.myId}
                  contacts={peer.contacts}
                  onChange={(action, extra) => peer.changeGroup(activeThread.groupId!, action, extra)}
                  onDelete={() => {
                    setInfoFor("");
                    setDeletingId(activeThread.id);
                  }}
                />
              ) : undefined
            }
            loadSecurityCode={() => peer.secure.securityCode(activeThread.peerId!)}
          />
        )}

        {activeThread.groupId && (
          <DeleteGroupDialog
            key={activeThread.id}
            open={deletingId === activeThread.id}
            onClose={() => setDeletingId("")}
            thread={activeThread}
            myId={peer.secure.myId}
            onDelete={async (action) => {
              if (action) await peer.changeGroup(activeThread.groupId!, action);
              setDeletingId("");
              chats.resetThread(activeThread.id);
            }}
          />
        )}

        <ChatLockGate open={gate !== null} userKey={messaging.userKey} onClose={() => setGate(null)} onOpen={() => { const next = gate; setGate(null); next?.(); }} />

        <CheckoutDialog
          target={chats.checkoutTarget}
          defaultPhone={session?.phoneSet ? session.phone : undefined}
          onClose={chats.closeCheckout}
          onSubmit={chats.placeOrder}
        />
      </div>
    </ChatActionsProvider>
  );
}

function ChatsSkeleton() {
  return (
    <div className="flex flex-1 flex-col">
      <div className="mx-auto flex w-full max-w-6xl flex-1 px-0 py-0 sm:px-6 sm:py-5">
        <div className="flex h-[calc(100dvh-0rem)] min-h-[520px] w-full overflow-hidden border-shade-800/90 bg-shade-900/60 sm:h-[calc(100dvh-2.5rem)] sm:rounded-2xl sm:border">
          <div className="hidden w-80 shrink-0 space-y-3 border-r border-shade-800 p-4 md:block">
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

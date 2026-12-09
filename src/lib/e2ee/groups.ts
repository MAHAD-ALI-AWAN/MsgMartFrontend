// Keeps group chats and names in step with what the server says.
import type { ChatThreadItem, GroupMember } from "@/data/chats";
import { newGroupThread } from "./apply";

export interface GroupInfo {
  groupId: string;
  name: string;
  /** A small JPEG as a data URL, or empty. */
  avatar?: string;
  adminId: number;
  members: GroupMember[];
}

export interface Profile {
  userId: number;
  name: string;
  avatar: string;
}

export function applyGroups(threads: ChatThreadItem[], groups: GroupInfo[]): ChatThreadItem[] {
  const byId = new Map(groups.map((group) => [group.groupId, group]));
  const describe = (thread: ChatThreadItem, group: GroupInfo): ChatThreadItem => ({
    ...thread,
    title: group.name,
    avatarInitials: group.name.slice(0, 2).toUpperCase(),
    avatar: group.avatar?.startsWith("data:image/jpeg;base64,") ? group.avatar : undefined,
    adminId: group.adminId,
    members: group.members,
    left: false,
  });
  const next = threads.map((thread) => {
    if (!thread.groupId) return thread;
    const group = byId.get(thread.groupId);
    byId.delete(thread.groupId);
    return group ? describe(thread, group) : { ...thread, left: true };
  });
  return [...next, ...[...byId.values()].map((group) => describe(newGroupThread(group.groupId, group.name), group))];
}

/** Shows people by the name and photo they chose, or else their number. */
export function applyProfiles(threads: ChatThreadItem[], profiles: Profile[]): ChatThreadItem[] {
  return threads.map((thread) => {
    if (!thread.peerId) return thread;
    const profile = profiles.find((item) => item.userId === thread.peerId);
    const phone = thread.phone ?? thread.title;
    const title = profile?.name || phone;
    const avatar = profile?.avatar.startsWith("data:image/jpeg;base64,") ? profile.avatar : undefined;
    if (title === thread.title && avatar === thread.avatar && thread.phone) return thread;
    return { ...thread, phone, title, avatar, avatarInitials: profile?.name ? profile.name.slice(0, 2).toUpperCase() : phone.slice(-2) };
  });
}

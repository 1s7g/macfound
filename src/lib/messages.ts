import { PostStatus } from "@/generated/prisma/enums";
import { db } from "@/lib/db";

/**
 * Direct messages, always anchored to a post.
 *
 * This is not a general chat app: a conversation exists to resolve one specific
 * item. Anchoring keeps intent obvious, keeps moderation scoped ("this thread
 * is about that post"), and means the unique constraint on (post, initiator)
 * can stop a dozen parallel threads about the same backpack.
 */

/** The other participant, from the viewer's perspective. */
export function otherParticipant<U>(
  conversation: { postAuthorId: string; postAuthor: U; initiator: U },
  viewerId: string,
): U {
  return conversation.postAuthorId === viewerId
    ? conversation.initiator
    : conversation.postAuthor;
}

/** When the viewer last deleted this chat for themselves, if ever. */
function clearedAtFor(
  conversation: { postAuthorId: string; postAuthorClearedAt: Date | null; initiatorClearedAt: Date | null },
  viewerId: string,
): Date | null {
  return conversation.postAuthorId === viewerId
    ? conversation.postAuthorClearedAt
    : conversation.initiatorClearedAt;
}

/**
 * Open the thread between a viewer and a post's author, creating it if needed.
 *
 * Idempotent by design — "message them" from three different places must land
 * in the same thread, not create three.
 */
export async function openConversation(postId: string, viewerId: string) {
  const post = await db.post.findUnique({
    where: { id: postId },
    select: { id: true, authorId: true, title: true, status: true },
  });

  if (!post || post.status === PostStatus.REMOVED) return { error: "That post no longer exists." } as const;
  if (post.authorId === viewerId) {
    return { error: "That's your own post." } as const;
  }

  const conversation = await db.conversation.upsert({
    where: { postId_initiatorId: { postId: post.id, initiatorId: viewerId } },
    update: {},
    create: { postId: post.id, postAuthorId: post.authorId, initiatorId: viewerId },
    select: { id: true },
  });

  return { conversationId: conversation.id } as const;
}

/** Conversations the viewer is part of, most recently active first. */
export async function listConversations(viewerId: string) {
  const conversations = await db.conversation.findMany({
    where: {
      OR: [{ postAuthorId: viewerId }, { initiatorId: viewerId }],
      // A thread with no messages is just a button someone clicked.
      messages: { some: {} },
    },
    select: {
      id: true,
      postAuthorId: true,
      postAuthorClearedAt: true,
      initiatorClearedAt: true,
      createdAt: true,
      post: { select: { id: true, title: true, type: true, status: true } },
      postAuthor: { select: { id: true, name: true } },
      initiator: { select: { id: true, name: true } },
      messages: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { body: true, createdAt: true, senderId: true },
      },
      _count: {
        select: {
          messages: { where: { readAt: null, senderId: { not: viewerId } } },
        },
      },
    },
  });

  return conversations
    // A chat the viewer deleted stays gone until someone writes in it again.
    .filter((conversation) => {
      const cleared = clearedAtFor(conversation, viewerId);
      const last = conversation.messages[0];
      return !cleared || (last !== undefined && last.createdAt > cleared);
    })
    .map((conversation) => ({
      id: conversation.id,
      post: conversation.post,
      other: otherParticipant(conversation, viewerId),
      lastMessage: conversation.messages[0] ?? null,
      unread: conversation._count.messages,
      lastActivity: conversation.messages[0]?.createdAt ?? conversation.createdAt,
    }))
    // Sorting in memory: "most recent message" isn't a column, and the list is
    // small enough per user that a raw query would be premature.
    .sort((a, b) => b.lastActivity.getTime() - a.lastActivity.getTime());
}

/** A thread, or null if the viewer isn't a participant. */
export async function getConversation(conversationId: string, viewerId: string) {
  const conversation = await db.conversation.findUnique({
    where: { id: conversationId },
    select: {
      id: true,
      postAuthorId: true,
      initiatorId: true,
      postAuthorClearedAt: true,
      initiatorClearedAt: true,
      post: {
        select: {
          id: true,
          title: true,
          type: true,
          status: true,
          authorId: true,
          category: true,
          images: { select: { url: true }, orderBy: { position: "asc" }, take: 1 },
        },
      },
      postAuthor: { select: { id: true, name: true } },
      initiator: { select: { id: true, name: true } },
      messages: {
        orderBy: { createdAt: "asc" },
        select: { id: true, body: true, senderId: true, createdAt: true, readAt: true },
      },
    },
  });

  if (!conversation) return null;

  // Authorisation lives here rather than in the page: every caller gets it.
  const isParticipant =
    conversation.postAuthorId === viewerId || conversation.initiatorId === viewerId;
  if (!isParticipant) return null;

  // Messages from before the viewer deleted the chat are theirs to forget;
  // the other person still sees the whole thread.
  const cleared = clearedAtFor(conversation, viewerId);
  const messages = cleared
    ? conversation.messages.filter((message) => message.createdAt > cleared)
    : conversation.messages;

  return { ...conversation, messages, other: otherParticipant(conversation, viewerId) };
}

/**
 * Delete a chat for the viewer only.
 *
 * Their copy goes: it leaves their Messages list and its history is hidden from
 * them. The other person keeps theirs — one side can't erase the other's record
 * of a conversation. Anything unread is marked read first, so a deleted chat
 * can't leave a stuck badge behind.
 *
 * Once both people have deleted it and nothing has been said since, nobody can
 * see any of it, so the thread itself is removed.
 */
export async function deleteConversationForViewer(conversationId: string, viewerId: string) {
  const conversation = await db.conversation.findUnique({
    where: { id: conversationId },
    select: {
      id: true,
      postAuthorId: true,
      initiatorId: true,
      postAuthorClearedAt: true,
      initiatorClearedAt: true,
    },
  });
  if (!conversation) return false;
  const isAuthor = conversation.postAuthorId === viewerId;
  if (!isAuthor && conversation.initiatorId !== viewerId) return false;

  const now = new Date();
  await db.$transaction([
    db.message.updateMany({
      where: { conversationId, senderId: { not: viewerId }, readAt: null },
      data: { readAt: now },
    }),
    db.conversation.update({
      where: { id: conversationId },
      data: isAuthor ? { postAuthorClearedAt: now } : { initiatorClearedAt: now },
    }),
  ]);

  const otherCleared = isAuthor ? conversation.initiatorClearedAt : conversation.postAuthorClearedAt;
  if (otherCleared) {
    const since = await db.message.count({ where: { conversationId, createdAt: { gt: otherCleared } } });
    if (since === 0) await db.conversation.delete({ where: { id: conversationId } });
  }
  return true;
}

/** Mark the other side's messages as read. Safe to call on every thread view. */
export async function markConversationRead(conversationId: string, viewerId: string) {
  await db.message.updateMany({
    where: { conversationId, senderId: { not: viewerId }, readAt: null },
    data: { readAt: new Date() },
  });
}

/** Total unread messages across all threads, for the header badge. */
export async function unreadMessageCount(viewerId: string): Promise<number> {
  return db.message.count({
    where: {
      readAt: null,
      senderId: { not: viewerId },
      conversation: {
        OR: [{ postAuthorId: viewerId }, { initiatorId: viewerId }],
      },
    },
  });
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Header } from "@/components/Header";
import { CategoryIcon, ChevronRightGlyph, Icon } from "@/components/icons";
import { campusDayKey, campusDayLabel, campusTime } from "@/lib/dates";
import { getConversation, markConversationRead } from "@/lib/messages";
import { markReadForHref } from "@/lib/notifications";
import { requireUser } from "@/lib/session";
import { DeleteChatButton } from "./DeleteChatButton";
import { MessageComposer } from "./MessageComposer";
import { ScrollToLatest } from "./ScrollToLatest";

export const metadata: Metadata = { title: "Conversation · MacFound" };

export default async function ConversationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser(`/messages/${id}`);

  // Returns null for non-participants, so this is the authorisation check too.
  const conversation = await getConversation(id, user.id);
  if (!conversation) notFound();

  await Promise.all([
    markConversationRead(id, user.id),
    markReadForHref(user.id, `/messages/${id}`),
  ]);

  const isFound = conversation.post.type === "FOUND";
  const otherName = conversation.other.name ?? "A student";
  const lastMessage = conversation.messages.at(-1);
  const status = STATUS_LABELS[conversation.post.status];

  // Group messages under a divider per Toronto calendar day.
  const now = new Date();
  const days: { key: string; label: string; messages: typeof conversation.messages }[] = [];
  for (const message of conversation.messages) {
    const key = campusDayKey(message.createdAt);
    const last = days[days.length - 1];
    if (last && last.key === key) last.messages.push(message);
    else days.push({ key, label: campusDayLabel(message.createdAt, now), messages: [message] });
  }

  return (
    <>
      <Header
        user={user}
        mobile={{
          back: { href: "/messages", label: "Messages" },
          title: otherName,
          action: <DeleteChatButton conversationId={conversation.id} compact />,
          tabs: false,
        }}
      />

      <main id="main" className="mx-auto flex w-full max-w-2xl flex-col px-4 py-4 md:py-6">
        <Link
          href="/messages"
          className="hidden text-sm text-subtle transition hover:text-ink md:inline"
        >
          ← All messages
        </Link>

        <div className="border-b border-line pb-4 md:mt-3">
          <div className="hidden items-center justify-between gap-3 md:flex">
            <h1 className="truncate text-lg font-semibold tracking-tight text-ink">{otherName}</h1>
            <DeleteChatButton conversationId={conversation.id} />
          </div>

          {/* What this chat is about, as a card rather than a sentence: the
              item, whether it was lost or found, and where it stands. */}
          <Link
            href={`/posts/${conversation.post.id}`}
            className="flex items-center gap-3 rounded-card border border-line bg-raised p-2.5 transition-colors hover:border-brand-border active:bg-sunken md:mt-3"
          >
            {conversation.post.images[0] ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={conversation.post.images[0].url}
                alt=""
                className="h-11 w-11 shrink-0 rounded-[10px] object-cover"
              />
            ) : (
              <span
                aria-hidden
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] bg-sunken text-muted"
              >
                <CategoryIcon category={conversation.post.category} className="h-5 w-5" />
              </span>
            )}
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-medium text-ink">
                {conversation.post.title}
              </span>
              <span className="block text-sm text-muted">
                <span className={isFound ? "text-success" : "text-warning"}>
                  {isFound ? "Found" : "Lost"}
                </span>
                {status && ` · ${status}`}
              </span>
            </span>
            <Icon className="h-4 w-4 text-subtle">
              <ChevronRightGlyph />
            </Icon>
          </Link>
        </div>

        {/* On a phone the composer is pinned over the bottom of the page, so
            the safety tip goes up top where it will actually be seen. */}
        <p className="mt-3 rounded-control bg-sunken px-3 py-2 text-xs leading-relaxed text-muted md:hidden">
          Meet somewhere public. Don&rsquo;t share your address or send money.
        </p>

        {conversation.messages.length === 0 ? (
          <p className="mt-6 rounded-card border border-dashed border-line-strong bg-raised p-6 text-center text-sm leading-relaxed text-muted phone:border-0 phone:bg-transparent phone:py-12">
            No messages yet. Say hello and arrange the handoff.
          </p>
        ) : (
          <div className="mt-2">
            {days.map((day) => (
              <section key={day.key} aria-label={day.label}>
                {/* A day divider, like any messaging app, so a reply that came
                    three days later doesn't read as if it came a minute later. */}
                <h2 className="my-4 text-center text-xs font-medium text-subtle">
                  <span className="rounded-full bg-sunken px-2.5 py-1">{day.label}</span>
                </h2>
                <ul className="space-y-3">
                  {day.messages.map((message) => {
                    const mine = message.senderId === user.id;
                    return (
                      <li key={message.id} className={mine ? "flex justify-end" : "flex justify-start"}>
                        <div
                          className={`max-w-[80%] rounded-2xl px-4 py-2.5 ${
                            mine
                              ? "rounded-br-sm bg-brand text-white"
                              : "rounded-bl-sm border border-line bg-raised text-ink"
                          }`}
                        >
                          <p className="whitespace-pre-wrap text-sm leading-relaxed">{message.body}</p>
                          <p className={`mt-1 text-[11px] ${mine ? "text-white/70" : "text-subtle"}`}>
                            <time dateTime={message.createdAt.toISOString()}>{campusTime(message.createdAt)}</time>
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        )}

        <MessageComposer conversationId={conversation.id} />
        <ScrollToLatest lastId={lastMessage?.id} lastIsMine={lastMessage?.senderId === user.id} />

        <p className="mt-6 hidden border-t border-line pt-4 text-xs leading-relaxed text-subtle md:block">
          Meet somewhere public to hand an item over. Don&rsquo;t share your
          address or send money to anyone claiming to have your item.
        </p>
      </main>
    </>
  );
}

/** Shown only when the post is no longer open — an open post needs no label. */
const STATUS_LABELS: Record<string, string | undefined> = {
  OPEN: undefined,
  RESOLVED: "Reunited",
  EXPIRED: "Closed",
  REMOVED: "Removed",
};

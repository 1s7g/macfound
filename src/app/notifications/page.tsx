import type { Metadata } from "next";

import { Header } from "@/components/Header";
import { formatDay } from "@/components/PostCard";
import {
  BellGlyph,
  CheckGlyph,
  Icon,
  MessagesGlyph,
  SearchGlyph,
  XGlyph,
} from "@/components/icons";
import { EmptyState, PageHeader } from "@/components/ui";
import { asPayload, listNotifications, notificationLine } from "@/lib/notifications";
import { requireUser } from "@/lib/session";
import { markAllNotificationsRead, openNotification } from "./actions";

const NOTIFICATION_GLYPHS = {
  MATCH_FOUND: <SearchGlyph />,
  NEW_COMMENT: <MessagesGlyph />,
  NEW_MESSAGE: <MessagesGlyph />,
  CLAIM_SUBMITTED: <BellGlyph />,
  CLAIM_APPROVED: <CheckGlyph />,
  CLAIM_REJECTED: <XGlyph />,
} as const;

export const metadata: Metadata = { title: "Notifications · MacFound" };

export default async function NotificationsPage() {
  const user = await requireUser("/notifications");
  const notifications = groupMessages(await listNotifications(user.id));

  return (
    <>
      <Header
        user={user}
        mobile={{
          title: "Notifications",
          action: notifications.length > 0 && (
            <form action={markAllNotificationsRead}>
              <button type="submit" className="h-10 px-1 text-sm font-medium text-brand-text">
                Clear all
              </button>
            </form>
          ),
        }}
      />

      <main id="main" className="mx-auto w-full max-w-4xl px-4 py-5 md:py-6">
        <PageHeader
          title="Notifications"
          desktopOnly
          action={
            notifications.length > 0 && (
              <form action={markAllNotificationsRead}>
                <button
                  type="submit"
                  className="rounded-control px-2.5 py-1.5 text-sm text-subtle transition hover:bg-sunken hover:text-ink"
                >
                  Clear all
                </button>
              </form>
            )
          }
        />

        {notifications.length === 0 ? (
          <div className="md:mt-5">
            <EmptyState title="You’re all caught up." />
          </div>
        ) : (
          <ul className="divide-y divide-line md:mt-5 overflow-hidden rounded-card border border-line bg-raised">
            {notifications.map((n) => (
              <li key={n.id}>
                {/* Opening one clears it; see openNotification. */}
                <form action={openNotification}>
                  <input type="hidden" name="id" value={n.id} />
                  <button
                    type="submit"
                    className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-sunken"
                  >
                    <Icon className="h-5 w-5 shrink-0 text-brand-text">{NOTIFICATION_GLYPHS[n.type]}</Icon>
                    <span className="min-w-0 flex-1 truncate text-[15px] text-ink">
                      {notificationLine(n.type, n.payload, n.count)}
                    </span>
                    <span className="shrink-0 text-xs text-subtle">{formatDay(n.createdAt)}</span>
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}

/** Several unread messages in one chat are one row with a count, not a stack. */
function groupMessages(rows: Awaited<ReturnType<typeof listNotifications>>) {
  const grouped: (Omit<(typeof rows)[number], "payload"> & {
    payload: ReturnType<typeof asPayload>;
    count: number;
  })[] = [];

  for (const row of rows) {
    const payload = asPayload(row.payload);
    const same =
      row.type === "NEW_MESSAGE" &&
      grouped.find((g) => g.type === "NEW_MESSAGE" && g.payload.href === payload.href);
    if (same) same.count += 1;
    else grouped.push({ ...row, payload, count: 1 });
  }
  return grouped;
}

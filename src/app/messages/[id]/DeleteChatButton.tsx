"use client";

import { useEffect, useState } from "react";
import { createPortal, useFormStatus } from "react-dom";

import { Icon, TrashGlyph } from "@/components/icons";
import { Button } from "@/components/ui";
import { deleteChat } from "../actions";

/**
 * "Delete chat", with a confirmation that says exactly what happens.
 *
 * The confirmation is the point: deleting can't be undone, and "for you only"
 * isn't something people assume — they need to know the other person keeps
 * their copy. On a phone it rises as a bottom sheet, on desktop it's a small
 * centred dialog; same content either way.
 */
export function DeleteChatButton({
  conversationId,
  otherName,
  compact,
}: {
  conversationId: string;
  otherName: string;
  /** Icon only, for the phone's top bar. */
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      {compact ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Delete chat"
          className="-mr-2 flex h-10 w-10 items-center justify-center rounded-control text-muted"
        >
          <Icon className="h-5 w-5">
            <TrashGlyph />
          </Icon>
        </button>
      ) : (
        <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(true)}>
          <Icon className="h-4 w-4">
            <TrashGlyph />
          </Icon>
          Delete chat
        </Button>
      )}

      {/* Portalled to <body>: the phone's top bar uses backdrop-blur, and a
          backdrop-filter makes its box the containing block for anything
          position: fixed inside it — the dialog was trapped in the bar. */}
      {open &&
        createPortal(
          <ConfirmDialog
            conversationId={conversationId}
            otherName={otherName}
            onClose={() => setOpen(false)}
          />,
          document.body,
        )}
    </>
  );
}

function ConfirmDialog({
  conversationId,
  otherName,
  onClose,
}: {
  conversationId: string;
  otherName: string;
  onClose: () => void;
}) {
  // A dialog: Escape closes it, and the page behind doesn't scroll.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal
      aria-labelledby="delete-chat-title"
      className="fixed inset-0 z-50 flex items-end justify-center md:items-center"
    >
      <button type="button" aria-label="Cancel" onClick={onClose} className="absolute inset-0 bg-black/40" />

      <div className="relative w-full rounded-t-2xl border-t border-line bg-raised px-5 pt-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-raised md:max-w-sm md:rounded-2xl md:border md:pb-5">
        <h2 id="delete-chat-title" className="text-lg font-semibold text-ink">
          Delete this chat?
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-muted">
          It&rsquo;s removed for you only — {otherName} keeps their copy. If they
          message you again, the chat comes back with just the new messages.
        </p>

        <form action={deleteChat} className="mt-5 flex flex-col-reverse gap-2 md:flex-row md:justify-end">
          <input type="hidden" name="conversationId" value={conversationId} />
          <Button type="button" variant="secondary" onClick={onClose} className="phone:h-11">
            Cancel
          </Button>
          <ConfirmButton />
        </form>
      </div>
    </div>
  );
}

function ConfirmButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="danger" disabled={pending} className="phone:h-11">
      {pending ? "Deleting…" : "Delete chat"}
    </Button>
  );
}

"use client";

import { useEffect, useRef } from "react";

/** Within this many pixels of the bottom counts as reading the latest message. */
const NEAR_BOTTOM_PX = 200;

/**
 * Opens a chat at its newest message, and follows new ones as they arrive.
 *
 * Someone who has scrolled up to reread is left where they are when a reply
 * lands; sending a message always goes to the bottom.
 */
export function ScrollToLatest({ lastId, lastIsMine }: { lastId?: string; lastIsMine: boolean }) {
  const shownId = useRef<string | undefined>(undefined);
  const height = useRef(0);

  useEffect(() => {
    const page = document.documentElement;
    const isNew = lastId !== shownId.current;
    const opening = shownId.current === undefined;
    // Measured against the height before this message was added.
    const wasNearBottom = height.current - window.innerHeight - window.scrollY < NEAR_BOTTOM_PX;

    if (isNew && (opening || lastIsMine || wasNearBottom)) {
      window.scrollTo({ top: page.scrollHeight, behavior: "instant" });
    }
    shownId.current = lastId;
    height.current = page.scrollHeight;
  }, [lastId, lastIsMine]);

  return null;
}

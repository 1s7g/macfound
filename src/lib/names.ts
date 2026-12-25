import { randomInt } from "node:crypto";

/**
 * Display names: what other students see instead of a MacID.
 *
 * A MacID plus "@mcmaster.ca" is someone's email address and their login name,
 * so it must never be shown to other users. New accounts get a friendly random
 * name, which can be changed on /me.
 *
 * Words are picked so that every pairing is harmless: no colours that double as
 * descriptions of people, and no animals that double as insults. The same lists
 * are in the display_names migration, which renamed the accounts that existed
 * before this; that copy is history and doesn't need to follow changes here.
 */
const FIRST = [
  "Amber", "Brave", "Breezy", "Bright", "Calm", "Cheerful", "Clever", "Copper", "Coral", "Cosmic",
  "Crimson", "Curious", "Daring", "Eager", "Emerald", "Friendly", "Gentle", "Golden", "Happy", "Indigo",
  "Jolly", "Kind", "Lively", "Lucky", "Maroon", "Merry", "Mighty", "Nimble", "Polite", "Quiet",
  "Rapid", "Scarlet", "Silver", "Sunny", "Swift", "Teal", "Trusty", "Violet", "Wise", "Witty",
];
const SECOND = [
  "Alpaca", "Badger", "Bear", "Bison", "Chipmunk", "Crane", "Deer", "Dolphin", "Eagle", "Elk",
  "Falcon", "Ferret", "Finch", "Fox", "Gecko", "Hawk", "Hedgehog", "Heron", "Kestrel", "Koala",
  "Lion", "Llama", "Lynx", "Marten", "Moose", "Newt", "Otter", "Owl", "Panda", "Penguin",
  "Puffin", "Rabbit", "Raccoon", "Robin", "Seal", "Sparrow", "Squirrel", "Swan", "Tiger", "Turtle",
];

export function randomName(): string {
  return `${FIRST[randomInt(FIRST.length)]} ${SECOND[randomInt(SECOND.length)]}`;
}

export const NAME_MAX = 20;

// Names that would let someone pose as the site or the university. The first
// list is matched anywhere, ignoring spaces; the second only as whole words, so
// that "Stafford" is still a name.
const RESERVED_ANYWHERE = ["macfound", "mcmaster", "campussafety", "moderator", "admin"];
const RESERVED_WORDS = ["mod", "staff", "support", "official", "security"];

export type NameResult = { ok: true; name: string } | { ok: false; error: string };

/** Check a name someone typed for themselves. */
export function checkName(input: string, email: string): NameResult {
  const name = input.normalize("NFKC").trim().replace(/\s+/g, " ");

  if (name.length < 2) return { ok: false, error: "Use at least 2 letters." };
  if (name.length > NAME_MAX) return { ok: false, error: `Keep it under ${NAME_MAX + 1} characters.` };
  // No digits: most MacIDs have them, and so do phone and student numbers.
  if (!/^\p{L}[\p{L}\p{M} .'’-]*$/u.test(name)) {
    return { ok: false, error: "Use letters only, like a first name or nickname." };
  }

  const plain = name.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
  const letters = plain.replace(/[^\p{L}]/gu, "");
  const macId = email.split("@")[0].toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

  if (letters === macId) {
    return { ok: false, error: "That's your MacID. Pick something else to keep your email private." };
  }
  if (
    RESERVED_ANYWHERE.some((word) => letters.includes(word)) ||
    plain.split(/[^\p{L}]+/u).some((word) => RESERVED_WORDS.includes(word))
  ) {
    return { ok: false, error: "That name isn't available. Try another." };
  }
  return { ok: true, name };
}

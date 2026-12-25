-- Display names used to be the MacID (the part of the email before the @), which
-- gave away the person's address. Give every such account a random name instead.
-- Data only; no schema change. New accounts get theirs from src/lib/names.ts.

CREATE TEMP TABLE "_new_names" AS
WITH names AS (
  SELECT a || ' ' || b AS name, row_number() OVER (ORDER BY random()) AS n
  FROM unnest(ARRAY['Amber', 'Brave', 'Breezy', 'Bright', 'Calm', 'Cheerful', 'Clever', 'Copper', 'Coral', 'Cosmic', 'Crimson', 'Curious', 'Daring', 'Eager', 'Emerald', 'Friendly', 'Gentle', 'Golden', 'Happy', 'Indigo', 'Jolly', 'Kind', 'Lively', 'Lucky', 'Maroon', 'Merry', 'Mighty', 'Nimble', 'Polite', 'Quiet', 'Rapid', 'Scarlet', 'Silver', 'Sunny', 'Swift', 'Teal', 'Trusty', 'Violet', 'Wise', 'Witty']) AS a
  CROSS JOIN unnest(ARRAY['Alpaca', 'Badger', 'Bear', 'Bison', 'Chipmunk', 'Crane', 'Deer', 'Dolphin', 'Eagle', 'Elk', 'Falcon', 'Ferret', 'Finch', 'Fox', 'Gecko', 'Hawk', 'Hedgehog', 'Heron', 'Kestrel', 'Koala', 'Lion', 'Llama', 'Lynx', 'Marten', 'Moose', 'Newt', 'Otter', 'Owl', 'Panda', 'Penguin', 'Puffin', 'Rabbit', 'Raccoon', 'Robin', 'Seal', 'Sparrow', 'Squirrel', 'Swan', 'Tiger', 'Turtle']) AS b
), people AS (
  SELECT "id", "name" AS old_name, row_number() OVER (ORDER BY "id") AS n
  FROM "User"
  WHERE "name" IS NULL OR lower("name") = lower(split_part("email", '@', 1))
)
SELECT people."id", people.old_name, names.name AS new_name
FROM people
JOIN names ON names.n = ((people.n - 1) % 1600) + 1;

UPDATE "User" u SET "name" = t.new_name FROM "_new_names" t WHERE t."id" = u."id";

-- Notifications keep a copy of the sender's name. Swap in the new one, and drop
-- any left over from accounts that have since been deleted.
UPDATE "Notification" x
SET "payload" = jsonb_set(x."payload", '{actorName}', to_jsonb(t.new_name))
FROM "_new_names" t
WHERE x."payload" ->> 'actorName' = t.old_name;

UPDATE "Notification"
SET "payload" = "payload" - 'actorName'
WHERE "payload" ? 'actorName'
  AND "payload" ->> 'actorName' NOT IN (SELECT "name" FROM "User" WHERE "name" IS NOT NULL);

DROP TABLE "_new_names";

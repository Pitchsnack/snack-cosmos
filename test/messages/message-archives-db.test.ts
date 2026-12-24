import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

const a = "00000000-0000-4000-8000-0000000000a1";
const b = "00000000-0000-4000-8000-0000000000b1";
const thread = "p:00000000-0000-4000-8000-0000000000d1";
const other = "p:00000000-0000-4000-8000-0000000000d2";
let db: PGlite;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    GRANT USAGE ON SCHEMA auth TO authenticated;
    CREATE TABLE public.marketplace_messages(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), thread_key text NOT NULL, sender_id uuid NOT NULL, body text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now());
  `);
  await db.exec(
    readFileSync(
      new URL("../../drizzle/migrations/0182_message_archives.sql", import.meta.url),
      "utf8",
    ).replace(/--> statement-breakpoint/g, ""),
  );
});
afterAll(async () => db.close());
beforeEach(async () => {
  await db.exec(
    `RESET ROLE; DELETE FROM message_archives; DELETE FROM message_archive_skips; DELETE FROM marketplace_messages;`,
  );
});

const as = async (uid: string) => {
  await db.exec(
    `RESET ROLE; SELECT set_config('request.jwt.claim.sub','${uid}',false); SET ROLE authenticated;`,
  );
};
const keys = async () =>
  (
    await db.query<{ user_id: string; thread_key: string }>(
      "SELECT user_id, thread_key FROM message_archives ORDER BY 1,2",
    )
  ).rows;

describe("message archives in the database", () => {
  it("a new message from either side unarchives the chat for everyone, and only that chat", async () => {
    await db.exec(`INSERT INTO message_archives(user_id, thread_key, reason) VALUES
      ('${a}','${thread}','user'),('${b}','${thread}','deal_paid'),('${a}','${other}','user');
      INSERT INTO message_archive_skips VALUES ('${a}','${thread}','inactive_90d'),('${a}','${thread}','deal_paid');`);
    await db.exec(
      `INSERT INTO marketplace_messages(thread_key, sender_id) VALUES ('${thread}','${b}')`,
    );
    expect(await keys()).toEqual([{ user_id: a, thread_key: other }]);
    // 90 quiet days can count again; an undone deal reason stays undone.
    const { rows } = await db.query("SELECT reason FROM message_archive_skips");
    expect(rows).toEqual([{ reason: "deal_paid" }]);
  });

  it("sending a message in an archived chat unarchives it for the sender too", async () => {
    await db.exec(`INSERT INTO message_archives(user_id, thread_key) VALUES ('${a}','${thread}')`);
    await db.exec(
      `INSERT INTO marketplace_messages(thread_key, sender_id) VALUES ('${thread}','${a}')`,
    );
    expect(await keys()).toEqual([]);
  });

  it("each person reads, adds and removes only their own rows", async () => {
    await db.exec(`INSERT INTO message_archives(user_id, thread_key) VALUES ('${b}','${thread}')`);
    await as(a);
    expect(await keys()).toEqual([]);
    await db.exec(`INSERT INTO message_archives(user_id, thread_key) VALUES ('${a}','${thread}')`);
    expect(await keys()).toEqual([{ user_id: a, thread_key: thread }]);
    await expect(
      db.exec(`INSERT INTO message_archives(user_id, thread_key) VALUES ('${b}','${other}')`),
    ).rejects.toThrow(/row-level security/);
    await expect(
      db.exec(
        `INSERT INTO message_archives(user_id, thread_key, reason) VALUES ('${a}','${other}','deal_paid')`,
      ),
    ).rejects.toThrow(/row-level security/);
    await db.exec(`DELETE FROM message_archives`);
    await db.exec(`RESET ROLE`);
    // Only A's own row went; B's archive is untouched.
    expect(await keys()).toEqual([{ user_id: b, thread_key: thread }]);
  });

  it("Help desk chats can't be archived, and the undo memory is closed to the browser", async () => {
    await expect(
      db.exec(`INSERT INTO message_archives(user_id, thread_key) VALUES ('${a}','a:${a}')`),
    ).rejects.toThrow(/check constraint/);
    await as(a);
    await expect(db.exec(`SELECT * FROM message_archive_skips`)).rejects.toThrow(
      /permission denied/,
    );
    await expect(db.exec(`UPDATE message_archives SET reason='user'`)).rejects.toThrow(
      /permission denied/,
    );
  });
});

import { describe, expect, it } from "vitest";
import {
  setArchived,
  syncArchives,
  type ArchiveThread,
} from "../../src/lib/message-archives.server";

type Row = Record<string, any>;
/** A small in-memory stand-in for the service client: just the calls the archive code makes. */
function fakeDb(seed: Record<string, Row[]>) {
  const tables: Record<string, Row[]> = {
    message_archives: [],
    message_archive_skips: [],
    marketplace_message_reads: [],
    deal_pipelines: [],
    deal_withdrawals: [],
    ...seed,
  };
  const PK: Record<string, string[]> = {
    message_archives: ["user_id", "thread_key"],
    message_archive_skips: ["user_id", "thread_key", "reason"],
    marketplace_message_reads: ["user_id", "thread_key"],
  };
  const from = (name: string) => {
    const filters: ((r: Row) => boolean)[] = [];
    let mode: "select" | "delete" = "select";
    const q: any = {
      select: () => q,
      delete: () => ((mode = "delete"), q),
      eq: (k: string, v: any) => (filters.push((r) => r[k] === v), q),
      in: (k: string, v: any[]) => (filters.push((r) => v.includes(r[k])), q),
      maybeSingle: async () => ({
        data: tables[name]!.filter((r) => filters.every((f) => f(r)))[0] ?? null,
        error: null,
      }),
      upsert: async (rows: Row | Row[], opts?: { ignoreDuplicates?: boolean }) => {
        for (const row of Array.isArray(rows) ? rows : [rows]) {
          const i = tables[name]!.findIndex((r) => PK[name]!.every((k) => r[k] === row[k]));
          if (i === -1) tables[name]!.push({ ...row });
          else if (!opts?.ignoreDuplicates) tables[name]![i] = { ...tables[name]![i], ...row };
        }
        return { error: null };
      },
      then: (ok: any, no: any) => {
        const hit = tables[name]!.filter((r) => filters.every((f) => f(r)));
        if (mode === "delete") tables[name] = tables[name]!.filter((r) => !hit.includes(r));
        return Promise.resolve({ data: mode === "delete" ? null : hit, error: null }).then(ok, no);
      },
    };
    return q;
  };
  return { from, tables };
}

const me = "u-me",
  colleague = "u-colleague";
const NOW = Date.parse("2026-12-24T00:00:00Z");
const t = (key: string, x: Partial<ArchiveThread> = {}): ArchiveThread => ({
  key,
  unread: 0,
  lastAt: "2026-12-20T00:00:00Z",
  startAt: "2026-06-01T00:00:00Z",
  dealId: key.slice(2),
  ...x,
});
const deals = [
  { id: "live", status: "active", ended_at: null, payment_at: null },
  { id: "gone", status: "ended", ended_at: "2026-12-21T00:00:00Z", payment_at: null },
  { id: "expired", status: "expired", ended_at: null, payment_at: null },
  { id: "paid", status: "active", ended_at: null, payment_at: "2026-12-22T00:00:00Z" },
];
const seed = () =>
  fakeDb({ deal_pipelines: deals.map((d) => ({ ...d })), deal_withdrawals: [{ deal_id: "gone" }] });

describe("automatic archive", () => {
  it("archives withdrawn, ended, paid and 90-days-quiet chats, each with its reason, and leaves live ones", async () => {
    const db = seed();
    const out = await syncArchives(
      db,
      me,
      [
        t("p:live"),
        t("p:gone"),
        t("p:expired"),
        t("p:paid"),
        t("p:quiet", { dealId: "live", lastAt: "2026-09-20T00:00:00Z" }),
        t("p:silent", { dealId: "live", lastAt: null, startAt: "2026-09-01T00:00:00Z" }),
        t("p:new-nda", { dealId: "live", lastAt: null, startAt: "2026-12-01T00:00:00Z" }),
        t(`a:${me}`, { dealId: null, lastAt: "2026-01-01T00:00:00Z" }),
      ],
      NOW,
    );
    expect(Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.reason]))).toEqual({
      "p:gone": "deal_withdrawn",
      "p:expired": "deal_ended",
      "p:paid": "deal_paid",
      "p:quiet": "inactive_90d",
      "p:silent": "inactive_90d",
    });
    expect(db.tables["message_archives"]!.every((r) => r.user_id === me)).toBe(true);
  });

  it("never archives a chat with unread messages, and a message after payment keeps the chat", async () => {
    const db = seed();
    const out = await syncArchives(
      db,
      me,
      [t("p:gone", { unread: 1 }), t("p:paid", { lastAt: "2026-12-23T00:00:00Z" })],
      NOW,
    );
    expect(out).toEqual({});
  });

  it("is per person: a colleague's archive is neither returned nor touched", async () => {
    const db = seed();
    await setArchived(db, colleague, "p:live", true);
    expect(await syncArchives(db, me, [t("p:live")], NOW)).toEqual({});
    await setArchived(db, me, "p:live", true);
    await setArchived(db, me, "p:live", false);
    expect(db.tables["message_archives"]).toEqual([
      expect.objectContaining({ user_id: colleague, thread_key: "p:live", reason: "user" }),
    ]);
  });

  it("archiving by hand marks the chat read; unarchiving an automatic archive is not undone by the next pass", async () => {
    const db = seed();
    await setArchived(db, me, "p:live", true);
    expect(db.tables["marketplace_message_reads"]).toEqual([
      expect.objectContaining({ user_id: me, thread_key: "p:live" }),
    ]);
    expect((await syncArchives(db, me, [t("p:live")], NOW))["p:live"]?.reason).toBe("user");

    expect((await syncArchives(db, me, [t("p:paid")], NOW))["p:paid"]?.reason).toBe("deal_paid");
    await setArchived(db, me, "p:paid", false);
    expect(await syncArchives(db, me, [t("p:paid")], NOW)).toEqual({});
    // The colleague never undid it, so theirs is still archived automatically.
    expect((await syncArchives(db, colleague, [t("p:paid")], NOW))["p:paid"]?.reason).toBe(
      "deal_paid",
    );
  });

  it("drops an archive row older than the chat's newest message", async () => {
    const db = seed();
    db.tables["message_archives"]!.push({
      user_id: me,
      thread_key: "p:live",
      reason: "user",
      archived_at: "2026-12-19T00:00:00Z",
    });
    expect(await syncArchives(db, me, [t("p:live")], NOW)).toEqual({});
    expect(db.tables["message_archives"]).toEqual([]);
  });

  it("refuses to archive Help desk", async () => {
    await expect(setArchived(seed(), me, `a:${me}`, true)).rejects.toThrow("can't be archived");
  });
});

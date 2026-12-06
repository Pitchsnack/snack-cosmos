import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { verificationDb, facts, REGISTER } from "./automatic-verification-db";
import { ID } from "../plans/report-groups-db";

describe("Every register save makes Company verification", () => {
  it("makes six checks on save, preserves identical refreshes, and rechecks changed stored facts", async () => {
    const t = await verificationDb();
    try {
      await t.db.exec(`
        ALTER TABLE startups ADD COLUMN registered_capital text, ADD COLUMN registered_date text, ADD COLUMN registered_status text;
        ALTER TABLE dbd_company_records ADD COLUMN source text, ADD COLUMN source_note text, ADD COLUMN raw_payload jsonb, ADD COLUMN retrieved_at timestamptz, ADD COLUMN retrieved_by uuid, ADD COLUMN entered_by_name text, ADD COLUMN updated_at timestamptz;
        CREATE TABLE advisor_firms(registration_no text,dbd_name text,dbd_status text,dbd_registered_on date,dbd_capital numeric,dbd_checked_at timestamptz);
        CREATE TABLE dbd_fetch_logs(registration_number text,action text,result text,actor_id uuid,source text,old_retrieved_at timestamptz,new_retrieved_at timestamptz,note text);
        CREATE FUNCTION dbd_materialize(uuid,text,jsonb) RETURNS void LANGUAGE sql AS $$ SELECT $$;
      `);
      const original = readFileSync(
        new URL("../../drizzle/migrations/0114_dbd_fetch_once_store.sql", import.meta.url),
        "utf8",
      );
      const start = original.indexOf("CREATE OR REPLACE FUNCTION public.dbd_store_save(");
      const end = original.indexOf("END $$;", start);
      if (start < 0 || end < 0) throw new Error("Real register save definition missing");
      await t.db.exec(original.slice(start, end + "END $$;".length));
      await t.db.query(
        "INSERT INTO startups(id,registered_number,registered_name) VALUES($1,$2,'Petmyli Co., Ltd.')",
        [ID.co1, REGISTER],
      );
      await t.db.query(
        "INSERT INTO startup_founders(startup_id,full_name) VALUES($1,'Piangpleng Khajornwit')",
        [ID.co1],
      );
      await t.db.exec(
        readFileSync(
          new URL(
            "../../drizzle/migrations/0168_verification_on_every_register_save.sql",
            import.meta.url,
          ),
          "utf8",
        ),
      );
      expect((await t.one("SELECT count(*) n FROM company_verifications")).n).toBe(0);
      const data = facts();
      data.statements[0] = { fiscal_year: new Date().getUTCFullYear() - 1 };
      const save = () =>
        t.db.query(
          "SELECT dbd_store_save($1,$2,'refresh','dbd','Company register',$3,'{}','Test Admin')",
          [ID.control, REGISTER, data],
        );
      await save();
      const before = await t.one("SELECT status,checked_at::text FROM company_verifications");
      expect(before.status).toBe("certified");
      expect((await t.one("SELECT count(*) n FROM company_verification_checks")).n).toBe(6);
      await save();
      expect(await t.one("SELECT status,checked_at::text FROM company_verifications")).toEqual(
        before,
      );
      data.directors = [];
      await save();
      expect((await t.one("SELECT status FROM company_verifications")).status).toBe("needs_fix");
      expect(
        (await t.one("SELECT result FROM company_verification_checks WHERE key=5")).result,
      ).toBe("mismatch");
      expect((await t.one("SELECT count(*) n FROM plan_usage")).n).toBe(0);
    } finally {
      await t.db.close();
    }
  }, 60_000);
});

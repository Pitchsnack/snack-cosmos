import { describe, it, expect } from "vitest";
import { verificationDb, facts, REGISTER } from "./automatic-verification-db";
import { ID } from "../plans/report-groups-db";

// These checks run against local in-memory Postgres, never the live database.
describe("Automatic register verification", () => {
  async function calculate(change: (f: ReturnType<typeof facts>) => void = () => {}) {
    const t = await verificationDb();
    try {
      const f = facts();
      change(f);
      const q = await t.db.query<{ result: { matches: boolean[] } }>(
        "SELECT verification_calculate($1,$2,$3,$4,'2026-12-04') result",
        [REGISTER, f, ["PETMYLI, COMPANY LIMITED"], ["Piangpleng Khajornwit"]],
      );
      return q.rows[0]?.result.matches;
    } finally {
      await t.db.close();
    }
  }
  it("check 1 requires the stored registration to match", async () => {
    expect(
      (
        await calculate((f) => {
          f.info.registration_number = "0105567088680";
        })
      )?.[0],
    ).toBe(false);
  });
  it("check 2 ignores case, spaces, punctuation and company suffixes", async () => {
    expect((await calculate())?.[1]).toBe(true);
    const t = await verificationDb();
    try {
      expect(
        (
          await t.one(
            "SELECT verification_normal_name('บริษัท เพ็ทมีลี่ จำกัด')=verification_normal_name('เพ็ทมีลี่') ok",
          )
        ).ok,
      ).toBe(true);
    } finally {
      await t.db.close();
    }
  });
  it("check 3 requires active status and the latest completed financial year", async () => {
    expect(
      (
        await calculate((f) => {
          f.info.legal_entity_status_th = "Dissolved";
        })
      )?.[2],
    ).toBe(false);
    expect(
      (
        await calculate((f) => {
          f.statements[0] = { fiscal_year: 2024 };
        })
      )?.[2],
    ).toBe(false);
    expect((await calculate())?.[2]).toBe(true);
  });
  it("check 4 matches whenever registered capital is on record, without shares or par", async () => {
    expect(
      (
        await calculate((f) => {
          delete (f.info as Partial<typeof f.info>).shares;
          delete (f.info as Partial<typeof f.info>).par_value;
        })
      )?.[3],
    ).toBe(true);
    expect(
      (
        await calculate((f) => {
          delete (f.info as Partial<typeof f.info>).registered_capital_thb;
        })
      )?.[3],
    ).toBe(false);
  });
  it("check 5 requires both directors and a signing rule", async () => {
    expect(
      (
        await calculate((f) => {
          f.info.authorized_signatory_th = "";
        })
      )?.[4],
    ).toBe(false);
    expect(
      (
        await calculate((f) => {
          f.directors = [];
        })
      )?.[4],
    ).toBe(false);
  });
  it("check 6 compares either director language and ignores titles", async () => {
    expect((await calculate())?.[5]).toBe(true);
    expect(
      (
        await calculate((f) => {
          f.directors[0] = { name_th: "นายคนอื่น", name_en: "Mr. Someone Else" };
        })
      )?.[5],
    ).toBe(false);
    const t = await verificationDb();
    try {
      expect(
        (
          await t.one(
            "SELECT verification_normal_name('นางสาวเพียงเพลง ขจรวิทย์',true)=verification_normal_name('เพียงเพลงขจรวิทย์',true) ok",
          )
        ).ok,
      ).toBe(true);
    } finally {
      await t.db.close();
    }
  });
  it("certifies all six, preserves identical reruns, rechecks changed names/founders", async () => {
    const t = await verificationDb();
    try {
      const f = facts();
      f.statements[0] = { fiscal_year: new Date().getUTCFullYear() - 1 };
      delete (f.info as Partial<typeof f.info>).registration_number;
      await t.db.query("INSERT INTO dbd_company_records VALUES($1,$2)", [REGISTER, f]);
      await t.db.query(
        "INSERT INTO startups(id,registered_number,registered_name) VALUES($1,$2,'Petmyli Co., Ltd.')",
        [ID.co1, REGISTER],
      );
      await t.db.query(
        "INSERT INTO startup_founders(startup_id,full_name) VALUES($1,'Piangpleng Khajornwit')",
        [ID.co1],
      );
      await t.db.query("SELECT make_register_verification($1)", [ID.co1]);
      const before = await t.one(
        "SELECT status,checked_at::text,record_details FROM company_verifications",
      );
      expect(before.status).toBe("certified");
      await t.db.query(
        "UPDATE dbd_company_records SET data=jsonb_set(data,'{info,retrieved_at}','\"2026-12-05\"') WHERE registration_number=$1",
        [REGISTER],
      );
      expect(
        (await t.one("SELECT count(*) n FROM company_verification_checks WHERE result='match'")).n,
      ).toBe(6);
      expect(
        (await t.one("SELECT registration_verified_at IS NOT NULL badge FROM startups")).badge,
      ).toBe(true);
      await t.db.query("SELECT make_register_verification($1)", [ID.co1]);
      expect(
        await t.one("SELECT status,checked_at::text,record_details FROM company_verifications"),
      ).toEqual(before);
      await t.db.exec("UPDATE startups SET registered_name='Different Company'");
      expect((await t.one("SELECT status FROM company_verifications")).status).toBe("needs_fix");
      expect(
        (await t.one("SELECT registration_verified_at IS NULL no_badge FROM startups")).no_badge,
      ).toBe(true);
      await t.db.exec(
        "UPDATE startups SET registered_name='Petmyli Co., Ltd.'; UPDATE startup_founders SET full_name='Someone Else'",
      );
      expect(
        (await t.one("SELECT result FROM company_verification_checks WHERE key=6")).result,
      ).toBe("mismatch");
      await t.db.exec("UPDATE startup_founders SET full_name='Piangpleng Khajornwit'");
      expect((await t.one("SELECT status FROM company_verifications")).status).toBe("certified");
      expect((await t.one("SELECT count(*) n FROM plan_usage")).n).toBe(0);
    } finally {
      await t.db.close();
    }
  });
  it("leaves existing analyst certification alone until a register run", async () => {
    const t = await verificationDb();
    try {
      await t.db.query("INSERT INTO startups(id,registered_name) VALUES($1,'Old Name')", [ID.co1]);
      await t.db.query(
        "INSERT INTO company_verifications(company_id,status) VALUES($1,'certified')",
        [ID.co1],
      );
      await t.db.query(
        "INSERT INTO startup_founders(startup_id,full_name) VALUES($1,'New Founder')",
        [ID.co1],
      );
      expect((await t.one("SELECT status FROM company_verifications")).status).toBe("certified");
    } finally {
      await t.db.close();
    }
  });
  it("refuses Shareholders seller and buyer RPC orders without consuming allowances", async () => {
    const t = await verificationDb();
    try {
      await expect(t.order(ID.control, ID.co1, "shareholders")).rejects.toThrow("Not available");
      await expect(
        t.open(ID.control, await t.deal(ID.control, ID.co1), "shareholders"),
      ).rejects.toThrow("Not available");
      expect((await t.one("SELECT count(*) n FROM plan_usage")).n).toBe(0);
      expect((await t.one("SELECT count(*) n FROM report_orders")).n).toBe(0);
      expect((await t.one("SELECT count(*) n FROM buyer_report_access")).n).toBe(0);
    } finally {
      await t.db.close();
    }
  });
});

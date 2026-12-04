import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { reportDb } from "../plans/report-groups-db";

export async function verificationDb() {
  const t = await reportDb();
  const root = new URL("../../", import.meta.url).pathname;
  const dir = join(root, "drizzle/migrations");
  const file = readdirSync(dir).find((f) => f.includes("automatic_register_verification"));
  if (!file) throw new Error("Automatic verification migration is missing");
  const sql = readFileSync(join(dir, file), "utf8");
  await t.db.exec(`
    CREATE TABLE startups(id uuid PRIMARY KEY, registered_number text, registered_name text, startup_name text, thai_name text, english_name text, registration_verified_at timestamptz);
    CREATE TABLE startup_founders(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),startup_id uuid,full_name text);
    CREATE TABLE dbd_company_records(registration_number text PRIMARY KEY,data jsonb);
    ALTER TABLE company_verifications ADD COLUMN id uuid DEFAULT gen_random_uuid() UNIQUE, ADD COLUMN record_details jsonb DEFAULT '{}', ADD COLUMN checked_at timestamptz;
    ALTER TABLE plans ADD COLUMN verification_recheck_business_days integer;
    ALTER TABLE verification_orders ADD COLUMN refund_requested_at timestamptz;
    CREATE TABLE company_verification_checks(id uuid DEFAULT gen_random_uuid(),verification_id uuid,key integer,result text,values jsonb,source_label text,recorded_at timestamptz DEFAULT now(),UNIQUE(verification_id,key));
    CREATE TABLE verification_usage(company_id uuid,returned_at timestamptz);
    CREATE FUNCTION dbd_norm_reg(s text) RETURNS text LANGUAGE sql AS $$ SELECT CASE WHEN s ~ '^\\d{13}$' THEN s END $$;
    CREATE FUNCTION verification_start_included(id uuid) RETURNS void LANGUAGE sql AS $$ SELECT $$;
  `);
  await t.db.exec(
    readFileSync(join(dir, "0101_verification_validation_and_badge_guard.sql"), "utf8").split(
      "CREATE OR REPLACE FUNCTION public.verification_pipeline_valid",
    )[0] ?? "",
  );
  await t.db.exec(`
    CREATE TRIGGER verification_check_validate BEFORE INSERT OR UPDATE ON company_verification_checks FOR EACH ROW EXECUTE FUNCTION verification_validate();
    CREATE TRIGGER verification_checks_changed AFTER INSERT OR UPDATE OR DELETE ON company_verification_checks FOR EACH ROW EXECUTE FUNCTION verification_checks_changed();
  `);
  await t.db.exec(sql);
  const repeatFile = readdirSync(dir).find((f) => f.includes("verification_fact_fingerprint"));
  if (!repeatFile) throw new Error("Fact fingerprint migration is missing");
  await t.db.exec(readFileSync(join(dir, repeatFile), "utf8"));
  const regFile = readdirSync(dir).find((f) => f.includes("verification_canonical_registration"));
  if (!regFile) throw new Error("Canonical registration migration is missing");
  await t.db.exec(readFileSync(join(dir, regFile), "utf8"));
  const capitalFile = readdirSync(dir).find((f) => f.includes("verification_capital_only"));
  if (!capitalFile) throw new Error("Capital-only migration is missing");
  await t.db.exec(readFileSync(join(dir, capitalFile), "utf8"));
  return t;
}

export const REGISTER = "0105567088689";
export const facts = () => ({
  info: {
    registration_number: REGISTER,
    legal_name_th: "บริษัท เพ็ทมีลี่ จำกัด",
    legal_name_en: "Petmyli Co., Ltd.",
    legal_entity_status_th: "ยังดำเนินกิจการอยู่",
    registered_capital_thb: 2000000,
    shares: 20000,
    par_value: 100,
    authorized_signatory_th: "กรรมการสองคนลงลายมือชื่อร่วมกัน",
  },
  directors: [{ name_th: "นางสาวเพียงเพลง ขจรวิทย์", name_en: "Ms. Piangpleng Khajornwit" }],
  statements: [{ fiscal_year: 2025 }],
});

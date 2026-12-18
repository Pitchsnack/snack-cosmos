import { describe, expect, it, vi } from "vitest";
import {
  projectControlCompany,
  projectProfileCompany,
  websiteToSave,
} from "@/lib/my-profile-company";

const startup = {
  id: "s1",
  startup_name: "Brand Co",
  startup_name_th: null,
  registered_name: "Brand Company Limited",
  registered_number: "0105555000001",
  year_founded: 2012,
  company_type: "SME",
  website_url: "brand.co",
  business_address: "9 Rama IV, Pathum Wan, Bangkok 10330",
  business_address_th: null,
};

describe("My Profile Company part: where each value comes from", () => {
  it("uses the company record's registered name and address when there is a record", () => {
    const c = projectProfileCompany(startup, {
      legal_name_en: "BRAND COMPANY LIMITED",
      legal_name_th: "บริษัท แบรนด์ จำกัด",
      head_office_address_th: "9 ถนนพระรามที่ 4",
    });
    expect(c).toMatchObject({
      name: "BRAND COMPANY LIMITED",
      nameTh: "บริษัท แบรนด์ จำกัด",
      address: "9 ถนนพระรามที่ 4",
      addressTh: "9 ถนนพระรามที่ 4",
    });
  });
  it("falls back to the business profile's Registered Name, then its Company Name, and its address", () => {
    expect(projectProfileCompany(startup, null)).toMatchObject({
      name: "Brand Company Limited",
      address: "9 Rama IV, Pathum Wan, Bangkok 10330",
    });
    expect(projectProfileCompany({ ...startup, registered_name: null }, null)?.name).toBe(
      "Brand Co",
    );
  });
  it("reads the number, year, type and website from the business profile, never the record", () => {
    const c = projectProfileCompany(startup, {
      registration_number: "999",
      website: "other.example",
    });
    expect(c).toMatchObject({
      registrationNumber: "0105555000001",
      yearFounded: 2012,
      companyType: "SME",
      website: "brand.co",
    });
  });
  it("leaves missing values empty so the page shows Not added", () => {
    const c = projectProfileCompany({ id: "s2", startup_name: null }, null);
    expect(c).toMatchObject({
      name: null,
      registrationNumber: null,
      address: null,
      yearFounded: null,
      companyType: null,
      website: null,
    });
  });
});

describe("My Profile Company part: the website save", () => {
  it("stores an emptied website as empty and refuses a value that is not a web address", () => {
    expect(websiteToSave("  ")).toBeNull();
    expect(websiteToSave(" brand.co ")).toBe("brand.co");
    expect(() => websiteToSave("not a site")).toThrow();
  });

  it("refuses a business that is not the caller's, and writes only website_url on the caller's own", async () => {
    vi.resetModules();
    vi.doMock("@/lib/control-clients.server", () => ({
      sellerStartupIdsFor: async () => ["mine"],
      controlUserIds: async () => new Set(),
    }));
    vi.doMock("@/lib/workspace-scope.server", () => ({
      scopeStartupIds: async (_u: string, ids: string[]) => ids,
    }));
    const rows = [{ id: "mine" }];
    const chain = {
      select: () => chain,
      in: () => chain,
      is: () => chain,
      order: () => chain,
      then: (r: (v: unknown) => void) => r({ data: rows }),
    };
    vi.doMock("@/integrations/supabase/client.server", () => ({
      supabaseAdmin: { from: () => chain },
    }));
    const { saveMyProfileCompanyWebsite } = await import("@/lib/my-profile-company.server");
    const writes: unknown[] = [];
    const user = {
      from: (t: string) => ({
        update: (patch: unknown) => ({
          eq: (_c: string, id: string) => ({
            select: async () => {
              writes.push([t, patch, id]);
              return { data: [{ id }], error: null };
            },
          }),
        }),
      }),
    };
    await expect(saveMyProfileCompanyWebsite(user, "u1", "someone-else", "x.co")).rejects.toThrow();
    expect(writes).toEqual([]);
    await saveMyProfileCompanyWebsite(user, "u1", "mine", "x.co");
    expect(writes).toEqual([["startups", { website_url: "x.co", updated_by: "u1" }, "mine"]]);
  });
});

describe("Control My Profile uses its own account registration, never a client", () => {
  async function setup(registration: unknown, info: unknown, ownRows: unknown[] = []) {
    vi.resetModules();
    const reads: [string, string, unknown][] = [];
    const sb = {
      from: (table: string) => {
        const value =
          table === "signup_answers"
            ? registration
            : table === "dbd_company_records"
              ? { data: { info } }
              : ownRows;
        const chain = {
          select: () => chain,
          eq: (column: string, v: unknown) => {
            reads.push([table, column, v]);
            return chain;
          },
          is: () => chain,
          maybeSingle: async () => ({ data: value, error: null }),
          then: (resolve: (v: unknown) => void) => resolve({ data: value, error: null }),
        };
        return chain;
      },
    };
    vi.doMock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: sb }));
    vi.doMock("@/lib/control-clients.server", () => ({
      controlUserIds: async () => new Set(["control"]),
      sellerStartupIdsFor: async () => {
        throw new Error("Must not read managed clients");
      },
    }));
    vi.doMock("@/lib/workspace-scope.server", () => ({
      scopeStartupIds: async () => {
        throw new Error("Must not read selected workspace");
      },
    }));
    return { ...(await import("@/lib/my-profile-company.server")), reads };
  }

  it("shows empty Company fields without a registered Control account, even with a client requested", async () => {
    const { loadMyProfileCompany, reads } = await setup(null, null);
    expect(await loadMyProfileCompany("control", "client")).toEqual({
      companies: [],
      company: null,
    });
    expect(reads).toEqual([["signup_answers", "user_id", "control"]]);
  });

  it("does not use an unconfirmed registration", async () => {
    const { loadMyProfileCompany } = await setup({ reg_no: "123", registered_at: null }, null);
    expect((await loadMyProfileCompany("control")).company).toBeNull();
  });

  it("uses the account's register company and ignores every selected client", async () => {
    const { loadMyProfileCompany, reads } = await setup(
      { reg_no: "123", registered_at: "2026-01-01", role: "advisor" },
      {
        legal_name_en: "PitchSnack Registered Company",
        legal_name_th: "บริษัท พิทช์สแน็ค",
        registration_date: "2020-05-10",
        head_office_address_th: "registered address",
        legal_entity_type_th: "Limited company",
      },
    );
    const first = await loadMyProfileCompany("control", "client-a");
    expect(first).toEqual(await loadMyProfileCompany("control", "client-b"));
    expect(first.companies).toEqual([]);
    expect(first.company).toMatchObject({
      name: "PitchSnack Registered Company",
      registrationNumber: "123",
      yearFounded: 2020,
      address: "registered address",
      companyType: "Limited company",
      websiteEditable: false,
    });
    expect(reads.every(([table]) => table !== "startups")).toBe(true);
  });

  it("leaves missing register facts empty instead of using client facts", () => {
    expect(projectControlCompany("control", "123", null, null)).toMatchObject({
      name: null,
      nameTh: null,
      registrationNumber: "123",
      yearFounded: null,
      address: null,
      addressTh: null,
      companyType: null,
      website: null,
      websiteEditable: false,
    });
  });

  it("refuses saving a managed client's website from Control My Profile", async () => {
    const { saveMyProfileCompanyWebsite } = await setup(null, null);
    const from = vi.fn();
    await expect(
      saveMyProfileCompanyWebsite({ from }, "control", "client", "x.co"),
    ).rejects.toThrow("You can't change this company");
    expect(from).not.toHaveBeenCalled();
  });
});

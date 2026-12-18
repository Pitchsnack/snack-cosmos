import { describe, expect, it, vi } from "vitest";
import {
  projectAdvisorCompany,
  projectBuyerCompany,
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

describe("Buyer and Advisor My Profile Company part", () => {
  const info = {
    legal_name_en: "REGISTERED LIMITED",
    legal_name_th: "บริษัท จดทะเบียน จำกัด",
    head_office_address_th: "1 ถนนสีลม",
    website: "register.example",
    registration_date: "1999-01-01",
  };
  const investor = {
    id: "inv1",
    investor_name: "Fund Co",
    registration_no: "0105555000002",
    year_founded: 2015,
    website_url: "fund.co",
    business_address: "2 Sathorn, Bangkok",
  };
  const firm = {
    id: "firm1",
    name: "Advisory Co",
    registration_no: "0105555000003",
    year_founded: 2018,
    website: "advisory.co",
    addr_street: "3 Wireless Road",
    addr_province: "Bangkok",
    addr_postal: "10330",
  };

  it("reads a buyer's name and address from the company record, else the investor profile, with no Company type", () => {
    expect(projectBuyerCompany(investor, info)).toMatchObject({
      kind: "buyer",
      name: "REGISTERED LIMITED",
      nameTh: "บริษัท จดทะเบียน จำกัด",
      address: "1 ถนนสีลม",
      registrationNumber: "0105555000002",
      yearFounded: 2015,
      website: "fund.co",
      companyType: null,
    });
    expect(projectBuyerCompany(investor, null)).toMatchObject({
      name: "Fund Co",
      address: "2 Sathorn, Bangkok",
    });
  });

  it("reads an advisor's name and address from the company record, else the firm", () => {
    expect(projectAdvisorCompany(firm, info)).toMatchObject({
      kind: "advisor",
      name: "REGISTERED LIMITED",
      address: "1 ถนนสีลม",
      registrationNumber: "0105555000003",
      yearFounded: 2018,
      website: "advisory.co",
      companyType: null,
    });
    expect(projectAdvisorCompany(firm, null)).toMatchObject({
      name: "Advisory Co",
      address: "3 Wireless Road, Bangkok 10330",
    });
  });

  async function setup(opts: {
    control?: boolean;
    profile?: unknown;
    investor?: unknown;
    firms?: unknown[];
  }) {
    vi.resetModules();
    const reads: string[] = [];
    const writes: unknown[] = [];
    const sb = {
      from: (table: string) => {
        const value =
          table === "buyer_profiles"
            ? (opts.profile ?? null)
            : table === "investors"
              ? (opts.investor ?? null)
              : table === "advisor_firms"
                ? (opts.firms ?? [])
                : null;
        let patch: unknown;
        const filters: unknown[] = [];
        const chain = {
          select: () => chain,
          eq: (c: string, v: unknown) => {
            filters.push([c, v]);
            return chain;
          },
          order: () => chain,
          limit: () => chain,
          update: (x: unknown) => {
            patch = x;
            return chain;
          },
          maybeSingle: async () => ({ data: value, error: null }),
          then: (resolve: (v: unknown) => void) => {
            if (patch) {
              writes.push([table, patch, filters]);
              return resolve({ data: [{ id: "x" }], error: null });
            }
            reads.push(table);
            return resolve({ data: value, error: null });
          },
        };
        if (!patch) reads.push(table);
        return chain;
      },
    };
    vi.doMock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: sb }));
    vi.doMock("@/lib/control-clients.server", () => ({
      controlUserIds: async () => new Set(opts.control ? ["u1"] : []),
      sellerStartupIdsFor: async () => [],
    }));
    vi.doMock("@/lib/workspace-scope.server", () => ({
      scopeStartupIds: async (_u: string, ids: string[]) => ids,
    }));
    return { ...(await import("@/lib/my-profile-company.server")), reads, writes };
  }

  it("gives an Individual Investor no Company part and reads no company", async () => {
    const { loadMyProfileCompany, reads } = await setup({
      profile: { investor_id: "inv1", buyer_relation: "individual" },
      investor,
    });
    expect(await loadMyProfileCompany("u1", null, "buyer")).toEqual({
      companies: [],
      company: null,
      individual: true,
    });
    expect(reads).not.toContain("investors");
    expect(reads).not.toContain("dbd_company_records");
  });

  it("shows a buyer with a company its own primary investor profile", async () => {
    const { loadMyProfileCompany } = await setup({
      profile: { investor_id: "inv1", buyer_relation: "corporate" },
      investor,
    });
    const r = await loadMyProfileCompany("u1", "someone-else", "buyer");
    expect(r.individual).toBeUndefined();
    expect(r.company).toMatchObject({ id: "inv1", kind: "buyer", name: "Fund Co" });
  });

  it("shows an advisor their own firm", async () => {
    const { loadMyProfileCompany } = await setup({ firms: [firm] });
    expect((await loadMyProfileCompany("u1", null, "advisor")).company).toMatchObject({
      id: "firm1",
      kind: "advisor",
      website: "advisory.co",
    });
  });

  it("saves only the website on the buyer's own investor profile and refuses any other", async () => {
    const { saveMyProfileSideWebsite, writes } = await setup({
      profile: { investor_id: "inv1", buyer_relation: "agent" },
      investor,
    });
    await expect(saveMyProfileSideWebsite("u1", "buyer", "other", "x.co")).rejects.toThrow(
      "You can't change this company",
    );
    await expect(saveMyProfileSideWebsite("u1", "buyer", "inv1", "not a site")).rejects.toThrow();
    expect(writes).toEqual([]);
    await saveMyProfileSideWebsite("u1", "buyer", "inv1", "x.co");
    expect(writes).toEqual([
      ["investors", { website_url: "x.co", updated_by: "u1" }, [["id", "inv1"]]],
    ]);
  });

  it("saves only the website on the advisor's own firm and refuses any other", async () => {
    const { saveMyProfileSideWebsite, writes } = await setup({ firms: [firm] });
    await expect(saveMyProfileSideWebsite("u1", "advisor", "other", "x.co")).rejects.toThrow();
    expect(writes).toEqual([]);
    await saveMyProfileSideWebsite("u1", "advisor", "firm1", "");
    expect(writes).toEqual([
      [
        "advisor_firms",
        { website: null },
        [
          ["id", "firm1"],
          ["owner_user_id", "u1"],
        ],
      ],
    ]);
  });

  it("an Individual Investor and Control can save no company website", async () => {
    const a = await setup({
      profile: { investor_id: "inv1", buyer_relation: "individual" },
      investor,
    });
    await expect(a.saveMyProfileSideWebsite("u1", "buyer", "inv1", "x.co")).rejects.toThrow();
    const b = await setup({ control: true, firms: [firm] });
    await expect(b.saveMyProfileSideWebsite("u1", "advisor", "firm1", "x.co")).rejects.toThrow();
    expect([...a.writes, ...b.writes]).toEqual([]);
  });
});

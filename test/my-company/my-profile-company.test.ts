import { describe, expect, it, vi } from "vitest";
import { projectProfileCompany, websiteToSave } from "@/lib/my-profile-company";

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

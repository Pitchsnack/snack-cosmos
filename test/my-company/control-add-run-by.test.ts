import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { runByForCreator, createdRunBy } from "@/lib/managed-create.server";

const src = (f: string) => readFileSync(`src/lib/${f}`, "utf8");
const now = new Date("2026-12-14T00:00:00Z");

describe("+ Add run_by rule", () => {
  it("Control Admin gets Managed by PitchSnack with prepared_by", () => {
    expect(runByForCreator("admin", true, "u1", now)).toEqual({
      run_by: "pitchsnack",
      prepared_by: "u1",
      prepared_at: now.toISOString(),
    });
  });
  it("Admin not in Control gets Prepared by PitchSnack", () => {
    expect(runByForCreator("admin", false, "u2", now)?.run_by).toBe("none");
  });
  it("founders and buyers keep the owner default", () => {
    expect(runByForCreator("seller", false, "u3")).toBeNull();
    expect(runByForCreator("buyer", true, "u3")).toBeNull();
    expect(runByForCreator("advisor", false, "u3")).toBeNull();
  });
  it("Control is read through the caller's session", async () => {
    const sb = { rpc: async (n: string) => ({ data: n === "is_control" }) };
    expect((await createdRunBy(sb, "u1", "admin"))?.run_by).toBe("pitchsnack");
    expect(await createdRunBy(sb, "u1", "seller")).toBeNull();
  });
});

describe("each + Add writes the rule into its insert", () => {
  it("seller, buyer and advisor + Add use createdRunBy", () => {
    expect(src("seller-setup.functions.ts")).toMatch(
      /createdRunBy[\s\S]*from\("startups"\)\.insert\(\{\s*\.\.\.\(runBy \?\? \{\}\)/,
    );
    expect(src("buyer-investor.functions.ts")).toMatch(
      /createdRunBy[\s\S]*from\("investors"\)\.insert\(\{\s*\.\.\.\(runBy \?\? \{\}\)/,
    );
    expect(src("advisor-firm.functions.ts")).toMatch(/runBy\?\.run_by === "pitchsnack" \? runBy/);
  });
  it("Directory adds never write pitchsnack", () => {
    expect(src("startups.functions.ts")).not.toMatch(/run_by:\s*"pitchsnack"/);
    expect(src("investors.functions.ts")).not.toMatch(/run_by:\s*"pitchsnack"/);
  });
  it("handover: managed profiles aren't blocked; Stop sets none; claim sets owner", () => {
    const h = src("profile-handover.functions.ts");
    expect(h).toMatch(/t\?\.run_by === "owner"\) throw/);
    expect(h).toMatch(/update\(\{ run_by: "none", updated_by:context.userId \}\)/);
    expect(h).toMatch(/if\(stopError\)throw new Error\(stopError.message\)/);
    expect(src("profile-handover.server.ts")).toMatch(/run_by: "owner"/);
  });
});

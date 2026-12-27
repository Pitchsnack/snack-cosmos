import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { PROFILE_COLUMNS } from "@/lib/profile-columns";
describe("Control client authorization boundaries", () => {
  it("Control /my-startups follows the current tab instead of hard-coding seller", () => {
    const source = readFileSync("src/routes/_authenticated/my-startups.index.tsx", "utf8");
    expect(source).toContain("const { persona } = usePersona()");
    expect(source).toContain("<ControlCompany kind={persona} />");
    expect(source).not.toContain('<ControlCompany kind="seller" />');
  });
  it("client controls never import a browser or privileged database client", () => {
    for (const file of readdirSync("src/components/control").filter((f) => f.endsWith(".tsx"))) {
      const source = readFileSync(`src/components/control/${file}`, "utf8");
      expect(source, file).not.toMatch(/from\s+["'][^"']*integrations\/supabase\/client/);
    }
  });
  it("every exposed client action authenticates its caller", () => {
    const source = readFileSync("src/lib/control-client-groups.functions.ts", "utf8");
    const actions = source.split("export const ").slice(1);
    expect(actions.length).toBeGreaterThanOrEqual(5);
    for (const action of actions)
      expect(action.split(".handler")[0]).toContain(".middleware([requireSupabaseAuth])");
  });
  it("ordinary profile projections omit all private grouping fields", () => {
    for (const columns of Object.values(PROFILE_COLUMNS))
      expect(
        columns
          .split(",")
          .some((c) =>
            ["client_profile_kind", "client_profile_id", "client_started_at"].includes(c),
          ),
      ).toBe(false);
  });
});

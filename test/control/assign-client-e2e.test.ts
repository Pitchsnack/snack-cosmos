import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const SCRIPT_PATH = "test/control/assign_client_e2e.py";
const RESULTS_FILE = "/tmp/browser/assign-client-e2e/results.json";
const REQUIRED_SHOTS = [
  "step2",
  "step3",
  "step4",
  "step5",
  "step6",
  "step7",
  "step8",
  "step9",
  "step14",
] as const;

type StepResult = {
  step: number;
  name: string;
  ok: boolean;
  detail: string;
};

type E2eReport = {
  steps: StepResult[];
  screenshots: Record<string, string>;
  auditRows: Array<Record<string, unknown>>;
};

describe("Assign to client end-to-end on real Control › My Company", () => {
  it("keeps the 16-step live browser script and required screenshot captures", () => {
    expect(existsSync(SCRIPT_PATH)).toBe(true);
    const source = readFileSync(SCRIPT_PATH, "utf8");
    for (const key of REQUIRED_SHOTS) {
      expect(source).toContain(`screenshots["${key}"]`);
    }
    expect(source).toContain("def run_control()");
    expect(source).toContain("def run_normal_user()");
  });

  it.runIf(process.env["RUN_CONTROL_E2E"] === "1" || existsSync(RESULTS_FILE))(
    "verifies all 16 end-to-end checks, 9 real screenshots, and audit rows",
    () => {
      if (process.env["RUN_CONTROL_E2E"] === "1") {
        const proc = spawnSync("python3", [SCRIPT_PATH, "control"], {
          encoding: "utf8",
          timeout: 300_000,
        });
        if (proc.status !== 0) {
          throw new Error(
            `E2E script failed (exit ${proc.status}):\n${proc.stdout}\n${proc.stderr}`,
          );
        }
      }
      const report = JSON.parse(readFileSync(RESULTS_FILE, "utf8")) as E2eReport;
      expect(report.steps).toHaveLength(16);
      for (const s of report.steps) {
        expect(s.ok, `Step ${s.step} (${s.name}): ${s.detail}`).toBe(true);
      }
      for (const key of REQUIRED_SHOTS) {
        expect(existsSync(report.screenshots[key] ?? ""), `Missing screenshot ${key}`).toBe(true);
      }
      expect(report.auditRows.length).toBeGreaterThanOrEqual(8);
    },
    300_000,
  );
});
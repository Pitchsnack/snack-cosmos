import { vi } from "vitest";
// Existing suites exercise their original (non-client-group) surfaces. New Control behavior
// is mounted separately in control-workspace-ui.test.tsx, not replaced by these stand-ins.
vi.mock("@/hooks/use-control-clients", () => ({
  useControlClients: () => ({ enabled: false }),
  useRefreshControlClients: () => async () => {},
}));
vi.mock("@/components/control/client-controls", () => ({
  ClientControls: () => null,
  ControlTabCount: () => null,
}));
vi.mock("@/components/control/control-company", () => ({ ControlCompany: () => null }));

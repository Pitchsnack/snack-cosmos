// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const navigateMock = vi.fn(() => Promise.resolve());
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, ...rest }: any) => <a {...rest}>{children}</a>,
  useNavigate: () => navigateMock,
  useRouterState: ({ select }: any) => select({ location: { pathname: "/marketplace/businesses-wanted" } }),
}));
vi.mock("@/i18n/language", () => ({
  useTranslation: () => ({ language: "en", t: (s: string) => s }),
}));

import { PipelineReviewAlert } from "@/components/pipeline/review-alert";
import type { PipelineRow } from "@/lib/pipeline.functions";

const css = readFileSync(resolve(process.cwd(), "src/styles/pipeline-workspace.css"), "utf8");
const headerSrc = readFileSync(resolve(process.cwd(), "src/components/workspace-header.tsx"), "utf8");

function makeLoiRow(id: string, name: string): PipelineRow {
  return {
    id,
    status: "open",
    ndaExpiresAt: null,
    loiFrom: "buyer",
    loiSentAt: "2026-12-27T10:00:00Z",
    loiAcceptedAt: null,
    loiRevision: 1,
    loiAmount: 10_000_000,
    loiExclusivityDays: 60,
    loiChangesRequestedAt: null,
    loiChanges: null,
    loiSendConsent: null,
    counterparty: { name },
  } as unknown as PipelineRow;
}

describe("PipelineReviewAlert click-through and header sidebar guard", () => {
  let container: HTMLDivElement;
  let host: HTMLDivElement;
  let root: Root | null = null;

  beforeEach(() => {
    (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement("div");
    host = document.createElement("div");
    host.id = "pipeline-review-host";
    document.body.append(host, container);
  });

  afterEach(() => {
    act(() => {
      root?.unmount();
    });
    root = null;
    container.remove();
    host.remove();
  });

  it("keeps #pipeline-review-host and .pipeline-review-alert pointer-events:none while interactive parts stay auto", () => {
    expect(css).toMatch(/#pipeline-review-host\{[^}]*pointer-events:none/);
    expect(css).toMatch(/\.pipeline-review-alert\{[^}]*pointer-events:none/);
    expect(css).not.toMatch(/\.pipeline-review-alert\{[^}]*pointer-events:auto/);
    expect(css).toMatch(/\.pipeline-review-tag\{[^}]*pointer-events:auto/);
    expect(css).toMatch(/\.pipeline-review-full\{[^}]*pointer-events:auto/);
  });

  it("folded pill still opens the full alert when clicked", () => {
    const rows = [makeLoiRow("deal-1", "Buyer One"), makeLoiRow("deal-2", "Buyer Two")];
    act(() => {
      root = createRoot(container);
      root.render(<PipelineReviewAlert rows={rows} invitations={[]} seller={true} />);
    });

    // Starts open, fold it via the "less" button
    const lessBtn = host.querySelector<HTMLButtonElement>(".pipeline-review-less");
    expect(lessBtn).not.toBeNull();
    act(() => {
      lessBtn!.click();
    });

    const section = host.querySelector("section.pipeline-review-alert");
    expect(section?.getAttribute("data-folded")).toBe("true");
    const tag = host.querySelector(".pipeline-review-tag");
    expect(tag?.textContent).toContain("2 LOIs to review");

    // Click the folded pill's chevron toggle to reopen the full alert
    const toggle = host.querySelector<HTMLButtonElement>(".pipeline-review-tag-toggle");
    expect(toggle).not.toBeNull();
    act(() => {
      toggle!.click();
    });
    expect(section?.getAttribute("data-folded")).toBe("false");
    expect(host.querySelector(".pipeline-review-full")).not.toBeNull();
  });

  it("marks WorkspaceHeader with data-keep-sidebar so header clicks never collapse the sidebar", () => {
    expect(headerSrc).toMatch(/<header[\s\S]*?data-keep-sidebar/);
    const header = document.createElement("header");
    header.setAttribute("data-keep-sidebar", "");
    const btn = document.createElement("button");
    btn.textContent = "Workspace";
    header.appendChild(btn);
    document.body.appendChild(header);

    let collapsed = false;
    const onClickCapture = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest("[data-keep-sidebar]")) return;
      collapsed = true;
    };
    document.addEventListener("click", onClickCapture, true);
    btn.click();
    document.removeEventListener("click", onClickCapture, true);
    header.remove();

    expect(collapsed).toBe(false);
  });
});
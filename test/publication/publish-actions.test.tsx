/* eslint-disable @typescript-eslint/no-explicit-any -- Dynamic RPC and query-builder test doubles. */
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  PublicationActions,
  PublicationNotice,
  type PublicationController,
} from "@/components/approvals/use-publication-data";
import type { PublishDataState } from "@/lib/company-data-publishing";
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@tanstack/react-start", () => ({
  useServerFn: (fn: unknown) => fn,
  createServerFn: () => {
    const b = { middleware: () => b, inputValidator: () => b, handler: () => () => null };
    return b;
  },
}));
let host: HTMLDivElement, root: ReturnType<typeof createRoot>;
beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});
describe("Shared publication actions", () => {
  it.each([
    ["missing", ["Cancel", "Publish without data", "Extract data"]],
    ["extracting", ["Close", "Verify and publish"]],
    ["extracted", ["Cancel", "Verify and publish"]],
    ["failed", ["Cancel", "Publish without data", "Try again"]],
    ["stored", ["Cancel", "Verify and publish"]],
    ["non_thai", ["Cancel", "Verify and publish"]],
    ["individual", ["Cancel", "Verify and publish"]],
  ] as [PublishDataState, string[]][])(
    "renders %s without publishing during extraction",
    (state, labels) => {
      const publish = vi.fn(),
        extract = vi.fn();
      const control: PublicationController = {
        state,
        error: "Register unavailable",
        unavailable: [],
        advisor: false,
        loading: false,
        canExtract: true,
        extract,
      };
      act(() =>
        root.render(
          <>
            <PublicationNotice control={control} />
            <PublicationActions
              control={control}
              pending={false}
              onClose={vi.fn()}
              onPublish={publish}
            />
          </>,
        ),
      );
      const buttons = [...host.querySelectorAll("button")];
      expect(buttons.map((button) => button.textContent)).toEqual(labels);
      if (state === "extracting") expect(buttons[1]?.disabled).toBe(true);
      const fetchButton = buttons.find((button) =>
        ["Extract data", "Try again"].includes(button.textContent ?? ""),
      );
      if (fetchButton) {
        act(() => fetchButton.click());
        expect(extract).toHaveBeenCalledOnce();
        expect(publish).not.toHaveBeenCalled();
      }
      if (state === "stored") expect(host.querySelector("[role=status]")).toBeNull();
    },
  );
  it("offers the bypass but never extraction to someone who cannot extract", () => {
    const control: PublicationController = {
      state: "missing",
      error: "",
      unavailable: [],
      advisor: false,
      loading: false,
      canExtract: false,
      extract: vi.fn(),
    };
    const publish = vi.fn();
    act(() =>
      root.render(
        <PublicationActions
          control={control}
          pending={false}
          onClose={vi.fn()}
          onPublish={publish}
        />,
      ),
    );
    expect([...host.querySelectorAll("button")].map((button) => button.textContent)).toEqual([
      "Cancel",
      "Publish without data",
    ]);
    act(() => host.querySelectorAll("button")[1]?.click());
    expect(publish).toHaveBeenCalledWith(true);
  });
});

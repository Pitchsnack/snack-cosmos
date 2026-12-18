// @vitest-environment happy-dom
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "../../src/components/ui/dialog";
import { PopupClose } from "../../src/components/marketplace/popup-close";

vi.mock("@/i18n/language", () => ({ useTranslation: () => ({ language: "en" }) }));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | undefined;
let host: HTMLDivElement | undefined;
function Example() {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger>Open profile</DialogTrigger>
      <DialogContent aria-describedby={undefined} className="[&>button.absolute]:hidden">
        <DialogTitle>Profile</DialogTitle>
        <div>
          <button>Request NDA</button>
          <PopupClose />
        </div>
      </DialogContent>
    </Dialog>
  );
}
async function open() {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => root?.render(<Example />));
  const trigger = host.querySelector("button")!;
  trigger.focus();
  await act(async () => trigger.click());
  expect(document.querySelector('[role="dialog"]')).not.toBeNull();
  return trigger;
}
afterEach(async () => {
  await act(async () => root?.unmount());
  host?.remove();
  root = undefined;
});

describe("header close preserves shared dialog dismissal", () => {
  it("closes with the header × and restores focus", async () => {
    const trigger = await open();
    await act(async () =>
      (document.querySelector('button[aria-label="Close"]') as HTMLButtonElement).click(),
    );
    await vi.waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeNull());
    await vi.waitFor(() => expect(document.activeElement).toBe(trigger));
  });
  it("closes with Escape and restores focus", async () => {
    const trigger = await open();
    await act(async () =>
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })),
    );
    await vi.waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeNull());
    await vi.waitFor(() => expect(document.activeElement).toBe(trigger));
  });
  it("closes on an outside pointer click and restores focus", async () => {
    const trigger = await open();
    // DismissableLayer installs its outside-pointer listener on the next task.
    await act(async () => {
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
    });
    await act(async () =>
      document.body.dispatchEvent(
        new PointerEvent("pointerdown", { bubbles: true, pointerType: "mouse", button: 0 }),
      ),
    );
    await vi.waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeNull());
    await vi.waitFor(() => expect(document.activeElement).toBe(trigger));
  });
});

import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { InvestorPrescreeningPill } from "@/components/marketplace/investor-prescreening-pill";

vi.mock("@/i18n/language", () => ({ useTranslation: () => ({ language: "en" }) }));
let root: Root;
let host: HTMLDivElement;
let opened: ReturnType<typeof vi.fn>;
beforeEach(async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  host = document.createElement("div");
  document.body.append(host);
  opened = vi.fn();
  root = createRoot(host);
  await act(async () => {
    root.render(
      <div onClick={opened}>
        <InvestorPrescreeningPill />
      </div>,
    );
  });
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.restoreAllMocks();
});
function button() {
  const b = host.querySelector("button");
  if (!b) throw new Error("Missing pre-screening pill");
  return b;
}
async function pointer(type: string, pointerType: string) {
  await act(async () => {
    button().dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType }));
  });
}
it("opens on mouse hover and closes when the mouse leaves without opening the listing", async () => {
  await pointer("pointerover", "mouse");
  expect(button().getAttribute("aria-expanded")).toBe("true");
  await pointer("pointerout", "mouse");
  expect(button().getAttribute("aria-expanded")).toBe("false");
  expect(opened).not.toHaveBeenCalled();
});
it("opens on keyboard-visible focus and closes on blur", async () => {
  const b = button();
  const matches = b.matches.bind(b);
  vi.spyOn(b, "matches").mockImplementation(
    (selector) => selector === ":focus-visible" || matches(selector),
  );
  await act(async () => b.focus());
  expect(b.getAttribute("aria-expanded")).toBe("true");
  await act(async () => b.blur());
  expect(b.getAttribute("aria-expanded")).toBe("false");
});
it("touch taps toggle the information without bubbling to the listing", async () => {
  await pointer("pointerover", "touch");
  expect(button().getAttribute("aria-expanded")).toBe("false");
  await act(async () => button().click());
  expect(button().getAttribute("aria-expanded")).toBe("true");
  await act(async () => button().click());
  expect(button().getAttribute("aria-expanded")).toBe("false");
  expect(opened).not.toHaveBeenCalled();
});

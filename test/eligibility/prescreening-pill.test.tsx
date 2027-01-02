import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { InvestorPrescreeningPill } from "@/components/marketplace/investor-prescreening-pill";
import { StandardBrowseCard } from "@/components/marketplace/standard-browse-card";
import { StandardCardOwnerExtras } from "@/components/marketplace/standard-card-owner-extras";

vi.mock("@/i18n/language", () => ({
  useTranslation: () => ({ language: "en", t: (text: string) => text }),
}));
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

async function renderCard(sealed: boolean, withActions = false, ndaBadges = false) {
  await act(async () => {
    root.render(
      <StandardCardOwnerExtras.Provider
        value={
          withActions
            ? { afterName: null, footer: <button onClick={opened}>Edit information</button> }
            : null
        }
      >
        <StandardBrowseCard
          title="Listing title"
          ndaBadges={ndaBadges}
          refNo="PS-123"
          cover={(children) => <div>{children}</div>}
          figures={[{ label: "Revenue", value: "Not stated" }]}
          fit={{ label: "Asking price" }}
          textRow={{ label: "Sector" }}
          footerDate="Last seen today"
          onOpen={opened}
          sealed={sealed ? { label: "Investor pre-screening", note: "Under review" } : null}
        />
      </StandardCardOwnerExtras.Provider>,
    );
  });
}

it("puts the only pre-screening pill in the footer, retaining cover notes and Show more", async () => {
  await renderCard(true);
  expect(host.querySelector(".standard-card-cover .er-prescreening-pill")).toBeNull();
  expect(host.querySelectorAll(".er-prescreening-pill")).toHaveLength(1);
  expect(host.querySelector(".standard-card-foot > .er-prescreening-pill")?.textContent).toBe(
    "Investor pre-screening",
  );
  expect(host.querySelector(".er-cover-pills")?.textContent).toBe("Under review");
  const toggle = host.querySelector<HTMLButtonElement>(".standard-card-toggle");
  if (!toggle) throw new Error("Missing Show more");
  await act(async () => toggle.click());
  expect(toggle.getAttribute("aria-expanded")).toBe("true");
  expect(opened).not.toHaveBeenCalled();
  await act(async () => host.querySelector<HTMLButtonElement>(".er-prescreening-pill")?.click());
  expect(opened).not.toHaveBeenCalled();
  await act(async () => host.querySelector<HTMLElement>(".standard-card-description")?.click());
  expect(opened).toHaveBeenCalledTimes(1);
});

it("retains Control footer actions alongside the moved pill", async () => {
  await renderCard(true, true);
  const pill = host.querySelector<HTMLButtonElement>(".er-prescreening-pill");
  expect(pill?.className).toContain("er-prescreening-crown");
  expect(pill?.getAttribute("aria-label")).toBe("Investor pre-screening");
  expect(pill?.querySelector("span")?.className).toContain("sr-only");
  const action = Array.from(
    host.querySelectorAll<HTMLButtonElement>(".standard-card-foot button"),
  ).find((b) => b.textContent === "Edit information");
  if (!action) throw new Error("Missing Edit information");
  await act(async () => action.click());
  expect(opened).toHaveBeenCalledTimes(1);
});

it("keeps the full pill when a black card has no Control footer actions", async () => {
  await renderCard(true);
  const pill = host.querySelector<HTMLButtonElement>(".er-prescreening-pill");
  expect(pill?.className).not.toContain("er-prescreening-crown");
  expect(pill?.getAttribute("aria-label")).toBeNull();
  expect(pill?.querySelector("span")?.className ?? "").not.toContain("sr-only");
});

it("leaves ordinary cards without a pre-screening pill and retains their last-seen footer", async () => {
  await renderCard(false);
  expect(host.querySelector(".er-stealth-card")).toBeNull();
  expect(host.querySelector(".er-prescreening-pill")).toBeNull();
  expect(host.querySelector(".standard-card-last-login")?.textContent).toBe("Last seen today");
});

it("uses the gold crown on Required NDA for a sealed card, not an ordinary one", async () => {
  await renderCard(true, false, true);
  expect(
    host.querySelector(".standard-card-status .lucide-crown.er-required-crown"),
  ).not.toBeNull();
  expect(host.querySelector(".standard-card-status")?.textContent).toBe("Required NDA");
  await renderCard(false, false, true);
  expect(host.querySelector(".standard-card-status .lucide-crown")).toBeNull();
  expect(host.querySelector(".standard-card-status .lucide-lock")).not.toBeNull();
});

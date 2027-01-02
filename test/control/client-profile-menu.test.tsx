// @vitest-environment happy-dom
import { act, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { CompanyProfileExtras } from "@/components/common/company-menu-extra";
import { ProfilePanelIdentity } from "@/components/my-business/profile-panel-head";
import { CompanyMenu } from "@/components/common/company-menu";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("@/components/common/delete-draft", () => ({
  useDraftDeleteState: () => ({ data: undefined }),
  DeleteDraftDialog: () => null,
  DeleteDraftMenuItem: () => null,
}));
vi.mock("@/components/ui/dropdown-menu", () => ({
  DropdownMenu: ({ children }: { children: ReactNode }) => <>{children}</>,
  DropdownMenuTrigger: ({ children }: { children: ReactNode }) => <>{children}</>,
  DropdownMenuContent: ({ children }: { children: ReactNode }) => <div role="menu">{children}</div>,
  DropdownMenuSeparator: () => <hr />,
  DropdownMenuItem: ({
    children,
    onSelect,
    className,
  }: {
    children: ReactNode;
    onSelect?: () => void;
    className?: string;
  }) => (
    <button role="menuitem" className={className} onClick={onSelect}>
      {children}
    </button>
  ),
}));

describe("Control open-profile client tools", () => {
  it.each(["seller", "buyer", "advisor"])(
    "%s: main and secondary labels follow the reference; no-client/non-Control has none",
    (role) => {
      for (const clientLabel of [
        "★ Client profile",
        "Client: Main company",
        "★ โปรไฟล์หลักของลูกค้า",
        "ลูกค้า: บริษัทหลัก",
        null,
      ]) {
        const host = document.createElement("div");
        host.innerHTML = renderToStaticMarkup(
          <CompanyProfileExtras.Provider
            value={{ clientLabel, removeLabel: "Remove from portfolio…", onRemove: null }}
          >
            <ProfilePanelIdentity title={role} meta="Type" reference="REF-1" />
          </CompanyProfileExtras.Provider>,
        );
        const line = host.querySelector(".control-profile-client-line");
        expect(line?.textContent ?? null).toBe(clientLabel);
        if (line) {
          expect(line.previousElementSibling?.textContent).toBe("REF-1");
          expect(line.getAttribute("title")).toBe(clientLabel);
          expect(line.querySelector("button,a")).toBeNull();
        }
      }
      expect(renderToStaticMarkup(<ProfilePanelIdentity title={role} meta="Type" />)).not.toContain(
        "control-profile-client-line",
      );
    },
  );

  it.each(["Remove from portfolio…", "นำออกจากพอร์ต…"])(
    "%s is last, separated, and invokes the existing removal callback only on selection",
    async (removeLabel) => {
      const remove = vi.fn();
      const host = document.createElement("div");
      const root = createRoot(host);
      await act(async () =>
        root.render(
          <CompanyProfileExtras.Provider
            value={{ clientLabel: "★ Client profile", removeLabel, onRemove: remove }}
          >
            <CompanyMenu name="Company" onEdit={vi.fn()}>
              <span>Other menu item</span>
            </CompanyMenu>
          </CompanyProfileExtras.Provider>,
        ),
      );
      const menu = host.querySelector('[role="menu"]')!;
      const item = menu.lastElementChild as HTMLButtonElement;
      expect(item.textContent).toBe(removeLabel);
      expect(item.previousElementSibling?.tagName).toBe("HR");
      expect(item.className).toBe("control-profile-remove");
      expect(remove).not.toHaveBeenCalled();
      await act(async () => item.click());
      expect(remove).toHaveBeenCalledOnce();
      await act(async () => root.unmount());
    },
  );

  it("no-client and non-Control menus have no removal item", () => {
    expect(renderToStaticMarkup(<CompanyMenu name="Company" onEdit={vi.fn()} />)).not.toContain(
      "control-profile-remove",
    );
    expect(
      renderToStaticMarkup(
        <CompanyProfileExtras.Provider
          value={{ clientLabel: null, removeLabel: "Remove from portfolio…", onRemove: null }}
        >
          <CompanyMenu name="Company" onEdit={vi.fn()} />
        </CompanyProfileExtras.Provider>,
      ),
    ).not.toContain("control-profile-remove");
  });
});

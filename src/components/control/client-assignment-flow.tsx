import { useRef, useState } from "react";
import { Check, Loader2, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  isClientRoot,
  rootKey,
  profileKey,
  type ClientProfile,
  type ClientWorkspace,
} from "@/lib/control-client-groups";

type Change = {
  profile: ClientProfile;
  to: ClientProfile | null;
  newClient?: boolean;
  restoreRoot?: ClientProfile;
};
const key = (p: ClientProfile) => profileKey(p.kind, p.id);
export type FlowProps = { profile: ClientProfile; workspace: ClientWorkspace; onClose: () => void };
type AssignmentInput = {
  data: {
    kind: ClientProfile["kind"];
    id: string;
    targetKind: ClientProfile["kind"] | null;
    targetId: string | null;
    newClient?: boolean;
    replacementKind?: ClientProfile["kind"];
    replacementId?: string;
  };
};
export function ClientAssignmentFlow({
  profile,
  workspace,
  onClose,
  language,
  save,
  refresh,
}: FlowProps & {
  language: string;
  save: (input: AssignmentInput) => Promise<unknown>;
  refresh: () => Promise<unknown>;
}) {
  const c = (en: string, th: string) => (language === "th" ? th : en);
  const [profiles, setProfiles] = useState(workspace.profiles);
  const [step, setStep] = useState<"pick" | "confirm" | "completed" | "more" | "remove">(
    rootKey(profile) ? "remove" : "pick",
  );
  const [target, setTarget] = useState(rootKey(profile) ?? "");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [batch, setBatch] = useState<ClientProfile[]>([profile]);
  const [removing, setRemoving] = useState(profile);
  const [returnStep, setReturnStep] = useState<"pick" | "completed">("pick");
  const [confirmBack, setConfirmBack] = useState<"pick" | "more">("pick");
  const [latest, setLatest] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const history = useRef<Change[]>([]);
  const [replacement, setReplacement] = useState("");
  const picking = batch[0] ?? profile;
  const destination =
    target === "new"
      ? picking
      : (profiles.find((p) => key(p) === target) ??
        workspace.groups.find((g) => g.key === target)?.root);
  const group = workspace.groups.find((g) => g.key === (destination ? key(destination) : target));
  const lead =
    workspace.members.find((m) => m.id === group?.leadId)?.name ??
    c("Not set yet", "ยังไม่ได้กำหนด");
  const members = destination
    ? profiles.filter((p) => rootKey(p) === key(destination) && !isClientRoot(p))
    : [];
  const ordered = [...members].sort(
    (a, b) => Number(latest.includes(key(b))) - Number(latest.includes(key(a))),
  );
  const unassigned = profiles.filter((p) => p.kind === profile.kind && !rootKey(p));
  const matches = (p: ClientProfile) => p.name.toLowerCase().includes(search.toLowerCase());
  const removalGroup = profiles.filter(
    (p) => rootKey(p) === rootKey(removing) && key(p) !== key(removing),
  );
  const needsReplacement = isClientRoot(removing) && removalGroup.length > 0;
  const note = c(
    "Only the grouping changes. Deals, NDAs and messages stay as they are, and the other side sees nothing new. You can undo it straight after.",
    "เปลี่ยนเฉพาะการจัดกลุ่ม ดีล NDA และข้อความยังคงเหมือนเดิม และอีกฝ่ายจะไม่เห็นอะไรใหม่ คุณสามารถเลิกทำได้ทันทีหลังจากนี้",
  );
  const applyLocal = (changes: Change[]) =>
    setProfiles((old) =>
      old.map((p) => {
        const change = changes.find((x) => key(x.profile) === key(p));
        return change
          ? { ...p, rootKind: change.to?.kind ?? null, rootId: change.to?.id ?? null }
          : p;
      }),
    );
  const write = async (change: Change, rep?: ClientProfile) =>
    save({
      data: {
        kind: change.profile.kind,
        id: change.profile.id,
        targetKind: change.to?.kind ?? null,
        targetId: change.to?.id ?? null,
        ...(change.newClient ? { newClient: true } : {}),
        ...(rep ? { replacementKind: rep.kind, replacementId: rep.id } : {}),
      },
    });
  const run = async () => {
    if (busy) return;
    setBusy(true);
    setError(false);
    const remove = step === "remove";
    const changes: Change[] = remove
      ? [{ profile: removing, to: null }]
      : batch.map((p) => ({
          profile: p,
          to: destination ?? null,
          ...(target === "new" ? { newClient: true } : {}),
        }));
    const historyStart = history.current.length;
    try {
      for (const change of changes) {
        await write(change, remove ? removalGroup.find((p) => key(p) === replacement) : undefined);
        const original = profiles.find((p) => key(p) === key(change.profile)) ?? change.profile;
        history.current.push({
          profile: original,
          ...(isClientRoot(original) ? { newClient: true } : {}),
          ...(remove && needsReplacement
            ? { restoreRoot: removalGroup.find((p) => key(p) === replacement)! }
            : {}),
          to:
            original.rootId && original.rootKind
              ? (profiles.find((p) => key(p) === rootKey(original)) ?? {
                  ...original,
                  id: original.rootId,
                  kind: original.rootKind,
                })
              : null,
        });
      }
      applyLocal(changes);
      if (remove && needsReplacement) {
        const rep = removalGroup.find((p) => key(p) === replacement)!;
        setProfiles((old) =>
          old.map((p) =>
            key(p) !== key(removing) && rootKey(p) === rootKey(removing)
              ? { ...p, rootKind: rep.kind, rootId: rep.id }
              : p,
          ),
        );
        setTarget(key(rep));
      }
      setLatest(remove ? [] : changes.map((x) => key(x.profile)));
      setMessage(
        remove
          ? c("Company removed from the portfolio.", "นำบริษัทออกจากพอร์ตแล้ว")
          : target === "new"
            ? c(`${picking.name} is now a client.`, `${picking.name} เป็นลูกค้าแล้ว`)
            : confirmBack === "more"
              ? c(
                  `Assigned ${batch.length} more to ${destination?.name}.`,
                  `กำหนดเพิ่ม ${batch.length} รายการให้ ${destination?.name} แล้ว`,
                )
              : c(`Assigned to ${destination?.name}.`, `กำหนดให้ ${destination?.name} แล้ว`),
      );
      if (target === "new") setTarget(key(picking));
      setSearch("");
      setSelected([]);
      setStep("completed");
      void refresh().catch(() =>
        toast.error(c("Could not refresh the page.", "รีเฟรชหน้าไม่สำเร็จ")),
      );
    } catch {
      // Existing per-profile operations are audited. Compensate a partial round before retry.
      for (const inverse of history.current.slice(historyStart).reverse()) {
        try {
          await write(inverse);
        } catch {
          void refresh();
        }
      }
      history.current.splice(historyStart);
      setError(true);
    } finally {
      setBusy(false);
    }
  };
  const undoAll = async (changes: Change[]) => {
    try {
      for (const change of [...changes].reverse()) {
        if (change.restoreRoot) {
          // Rejoin the old root, promote it using the existing replacement guard,
          // then return the temporary root to that portfolio. The lead transfers with it.
          await write({ profile: change.profile, to: change.restoreRoot });
          await write({ profile: change.restoreRoot, to: null }, change.profile);
          await write({ profile: change.restoreRoot, to: change.profile });
        } else await write(change);
      }
      await refresh();
      toast.success(c("Undone.", "เลิกทำแล้ว"));
    } catch {
      toast.error(c("Couldn't save. Try again.", "บันทึกไม่สำเร็จ โปรดลองอีกครั้ง"));
    }
  };
  const finish = () => {
    if (busy) return;
    if (history.current.length) {
      const changes = [...history.current];
      const count = new Set(changes.filter((x) => !rootKey(x.profile)).map((x) => key(x.profile)))
        .size;
      toast.success(
        `✓ ${count ? c(`${count} businesses assigned to ${destination?.name}.`, `กำหนด ${count} ธุรกิจให้ ${destination?.name} แล้ว`) : message}`,
        {
          duration: 6000,
          action: { label: c("Undo all", "เลิกทำทั้งหมด"), onClick: () => void undoAll(changes) },
        },
      );
    }
    onClose();
  };
  const searchBox = (label: string) => (
    <SearchBox
      label={label}
      value={search}
      onChange={setSearch}
      clearLabel={c("Clear search", "ล้างการค้นหา")}
    />
  );
  const review = step === "confirm" || step === "remove";
  const title =
    step === "pick"
      ? c("Add business to portfolio", "เพิ่มธุรกิจเข้าพอร์ต")
      : step === "remove"
        ? c("Review company removal", "ยืนยันการนำบริษัทออกจากพอร์ตลูกค้า")
        : step === "confirm"
          ? target === "new"
            ? c("Confirm new client", "ยืนยันลูกค้าใหม่")
            : c("Review company assignment", "ยืนยันการเพิ่มบริษัทเข้าพอร์ต")
          : step === "completed"
            ? c("Completed", "เสร็จแล้ว")
            : (destination?.name ?? "");
  const description =
    step === "pick"
      ? c(
          "Add a company that does not currently belong to any client portfolio.",
          "เพิ่มบริษัทที่ยังไม่อยู่ในพอร์ตของลูกค้ารายใด",
        )
      : step === "remove"
        ? c(
            "This company will be removed from the client’s portfolio. Please review the details before saving.",
            "บริษัทนี้จะถูกนำออกจากพอร์ตของลูกค้า โปรดตรวจสอบรายละเอียดก่อนบันทึก",
          )
        : step === "confirm"
          ? target === "new"
            ? c("Please check before saving.", "โปรดตรวจสอบก่อนบันทึก")
            : c(
                batch.length > 1
                  ? "These companies will be assigned to the selected client’s portfolio. Please review the details before saving."
                  : "This company will be assigned to the selected client’s portfolio. Please review the details before saving.",
                batch.length > 1
                  ? "บริษัทเหล่านี้จะถูกกำหนดเข้าพอร์ตของลูกค้าที่เลือก โปรดตรวจสอบรายละเอียดก่อนบันทึก"
                  : "บริษัทนี้จะถูกกำหนดเข้าพอร์ตของลูกค้าที่เลือก โปรดตรวจสอบรายละเอียดก่อนบันทึก",
              )
          : step === "completed"
            ? message
            : c(
                "Tick other businesses with no client yet. They join the same client.",
                "เลือกธุรกิจที่ยังไม่มีลูกค้า เพื่อเพิ่มเข้าพอร์ตเดียวกัน",
              );
  return (
    <Dialog
      open
      onOpenChange={(open) => !open && !busy && (history.current.length ? finish() : onClose())}
    >
      <DialogContent
        className="control-assignment-dialog"
        onEscapeKeyDown={(e) => busy && e.preventDefault()}
        onPointerDownOutside={(e) => busy && e.preventDefault()}
      >
        <DialogHeader className={step === "completed" ? "control-completed-header" : ""}>
          {step === "completed" && (
            <span className="control-completed-check">
              <Check aria-hidden />
            </span>
          )}
          <div>
            <DialogTitle className="pr-8">{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
            {step === "completed" && (
              <p className="text-muted-foreground text-[13px]">
                {c(
                  "Click Continue to assign more businesses.",
                  "คลิก ดำเนินการต่อ เพื่อกำหนดธุรกิจเพิ่ม",
                )}
              </p>
            )}
          </div>
        </DialogHeader>
        {step === "pick" && (
          <>
            {searchBox(c("Search clients", "ค้นหาลูกค้า"))}
            <div className="control-portfolio-list">
              {workspace.groups
                .filter((g) => matches(g.root))
                .map((g) => (
                  <button
                    key={g.key}
                    aria-pressed={target === g.key}
                    onClick={() => setTarget(g.key)}
                  >
                    <span className="control-client-initials" aria-hidden="true">
                      {g.root.name
                        .split(/\s+/)
                        .map((n) => n[0])
                        .slice(0, 2)
                        .join("")}
                    </span>
                    <span>{g.root.name}</span>
                    <small>
                      {g.profiles.length} {c("businesses", "ธุรกิจ")}
                    </small>
                  </button>
                ))}
            </div>
            <Button
              variant="outline"
              aria-pressed={target === "new"}
              onClick={() => setTarget("new")}
            >
              {c("+ New client", "+ ลูกค้าใหม่")} · {profile.name}
            </Button>
            <p className={target ? "control-assignment-summary" : "text-muted-foreground text-sm"}>
              {target === "new"
                ? c(
                    `Make ${picking.name} a new client? It becomes the client's first profile (★ Client profile).`,
                    `ตั้ง ${picking.name} เป็นลูกค้าใหม่ใช่ไหม โปรไฟล์นี้จะเป็นโปรไฟล์แรกของลูกค้า (★ โปรไฟล์ลูกค้า)`,
                  )
                : target
                  ? c(
                      `Assign ${picking.name} to ${destination?.name}?`,
                      `กำหนด ${picking.name} ให้กับ ${destination?.name} ใช่ไหม`,
                    )
                  : c("Pick a client, or use + New client.", "เลือกลูกค้า หรือใช้ + ลูกค้าใหม่")}
            </p>
          </>
        )}
        {review && (
          <>
            <dl className="control-assignment-review">
              {(step === "remove" ? [removing] : batch).map((p, i) => (
                <div key={key(p)}>
                  <dt>
                    {c("Profile", "โปรไฟล์")}
                    {batch.length > 1 && step !== "remove" ? ` ${i + 1}` : ""}
                  </dt>
                  <dd>{p.name}</dd>
                </div>
              ))}
              <div>
                <dt>{c("From", "จาก")}</dt>
                <dd>
                  {step === "remove"
                    ? profiles.find((p) => key(p) === rootKey(removing))?.name
                    : c("No client yet", "ยังไม่มีลูกค้า")}
                </dd>
              </div>
              <div>
                <dt>{c("To", "ไปยัง")}</dt>
                <dd>
                  {step === "remove"
                    ? c("No client yet", "ยังไม่มีลูกค้า")
                    : target === "new"
                      ? c(`New client: ${picking.name}`, `ลูกค้าใหม่: ${picking.name}`)
                      : destination?.name}
                </dd>
              </div>
              {step !== "remove" && (
                <div>
                  <dt>{c("Lead", "ผู้ดูแล")}</dt>
                  <dd>{target === "new" ? c("Not set yet", "ยังไม่ได้กำหนด") : lead}</dd>
                </div>
              )}
            </dl>
            {needsReplacement && step === "remove" && (
              <label>
                {c("Choose the new client profile", "เลือกโปรไฟล์หลักใหม่ของลูกค้า")}
                <select
                  aria-label={c("Replacement client profile", "โปรไฟล์หลักใหม่ของลูกค้า")}
                  value={replacement}
                  onChange={(e) => setReplacement(e.target.value)}
                >
                  <option value="">{c("Pick a profile", "เลือกโปรไฟล์")}</option>
                  {removalGroup.map((p) => (
                    <option key={key(p)} value={key(p)}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <p className="text-muted-foreground text-[13px]">{note}</p>
            {error && (
              <p role="alert" className="text-destructive">
                {c("Couldn't save. Try again.", "บันทึกไม่สำเร็จ โปรดลองอีกครั้ง")}
              </p>
            )}
          </>
        )}
        {step === "completed" && (
          <section className="control-portfolio">
            <header>
              <b>{c(`${destination?.name} portfolio`, `พอร์ต ${destination?.name}`)}</b>
              <span>
                {members.length} {c("businesses", "ธุรกิจ")} ·{" "}
                <em>
                  {latest.filter((id) => members.some((p) => key(p) === id)).length}{" "}
                  {c("new", "ใหม่")}
                </em>
              </span>
            </header>
            {members.length > 8 &&
              searchBox(c(`Search in ${destination?.name}`, `ค้นหาใน ${destination?.name}`))}
            <div className="control-portfolio-list">
              {ordered.filter(matches).map((p) => (
                <div
                  key={key(p)}
                  className={latest.includes(key(p)) ? "control-portfolio-new" : ""}
                >
                  <span>{p.name}</span>
                  {latest.includes(key(p)) && <b className="control-new-tag">{c("New", "ใหม่")}</b>}
                  <button
                    className="control-portfolio-remove"
                    aria-label={c(`Remove ${p.name} from portfolio`, `นำ ${p.name} ออกจากพอร์ต`)}
                    title={c(`Remove ${p.name} from portfolio`, `นำ ${p.name} ออกจากพอร์ต`)}
                    onClick={() => {
                      setRemoving(p);
                      setReturnStep("completed");
                      setError(false);
                      setStep("remove");
                    }}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
              {!ordered.filter(matches).length && (
                <p>
                  {members.length
                    ? c("No business matches.", "ไม่พบธุรกิจที่ตรงกัน")
                    : c(
                        "No other businesses in this client yet.",
                        "ยังไม่มีธุรกิจอื่นในลูกค้ารายนี้",
                      )}
                </p>
              )}
            </div>
          </section>
        )}
        {step === "more" && (
          <>
            {searchBox(c("Search businesses with no client", "ค้นหาธุรกิจที่ยังไม่มีลูกค้า"))}
            <div className="control-portfolio-list">
              {unassigned.filter(matches).map((p) => (
                <label key={key(p)}>
                  <input
                    type="checkbox"
                    checked={selected.includes(key(p))}
                    onChange={(e) =>
                      setSelected((old) =>
                        e.target.checked ? [...old, key(p)] : old.filter((id) => id !== key(p)),
                      )
                    }
                  />
                  {p.name}
                </label>
              ))}
            </div>
            <p>
              {c(
                `${selected.length} businesses ticked · ${unassigned.length} left without a client`,
                `เลือกแล้ว ${selected.length} · เหลือที่ยังไม่มีลูกค้า ${unassigned.length}`,
              )}
            </p>
          </>
        )}
        <DialogFooter>
          {step === "pick" && (
            <>
              <Button variant="outline" onClick={history.current.length ? finish : onClose}>
                {c("Cancel", "ยกเลิก")}
              </Button>
              <Button
                disabled={!target}
                onClick={() => {
                  const next =
                    profiles.find((p) => key(p) === key(profile) && !rootKey(p)) ?? unassigned[0];
                  if (!next) return;
                  setBatch([next]);
                  setConfirmBack("pick");
                  setError(false);
                  setStep("confirm");
                }}
              >
                {c("Add", "เพิ่ม")}
              </Button>
            </>
          )}
          {review && (
            <>
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => {
                  setError(false);
                  if (step === "remove" && returnStep === "pick") onClose();
                  else setStep(step === "remove" ? returnStep : confirmBack);
                }}
              >
                {c("Back", "ย้อนกลับ")}
              </Button>
              <Button
                variant={step === "remove" ? "destructive" : "default"}
                disabled={busy || (step === "remove" && needsReplacement && !replacement)}
                onClick={() => void run()}
              >
                {busy && <Loader2 className="animate-spin" size={16} />}
                {busy
                  ? c("Saving…", "กำลังบันทึก…")
                  : error
                    ? c("Try again", "ลองอีกครั้ง")
                    : step === "remove"
                      ? c("Remove", "นำออก")
                      : target === "new"
                        ? c("Confirm new client", "ยืนยันลูกค้าใหม่")
                        : c("Confirm", "ยืนยัน")}
              </Button>
            </>
          )}
          {(step === "completed" || step === "more") && (
            <>
              {step === "more" && (
                <Button
                  variant="link"
                  onClick={() => {
                    setSearch("");
                    setTarget("");
                    setBatch([
                      unassigned.find((p) => selected.includes(key(p))) ?? unassigned[0] ?? profile,
                    ]);
                    setStep("pick");
                  }}
                >
                  {c("Assign to a different client", "กำหนดให้ลูกค้ารายอื่น")}
                </Button>
              )}
              <Button variant="outline" onClick={finish}>
                {c("Done", "เสร็จสิ้น")}
              </Button>
              {step === "completed" ? (
                <Button
                  onClick={() => {
                    setSearch("");
                    setStep("more");
                  }}
                >
                  {c("Continue", "ดำเนินการต่อ")}
                </Button>
              ) : (
                <Button
                  disabled={!selected.length}
                  onClick={() => {
                    setBatch(unassigned.filter((p) => selected.includes(key(p))));
                    setConfirmBack("more");
                    setError(false);
                    setStep("confirm");
                  }}
                >
                  {c("Assign", "กำหนด")}
                </Button>
              )}
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
function SearchBox({
  label,
  value,
  onChange,
  clearLabel,
}: {
  label: string;
  value: string;
  onChange: (s: string) => void;
  clearLabel: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="control-assignment-search">
      <Input
        ref={input}
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {value && (
        <button
          aria-label={clearLabel}
          onClick={() => {
            onChange("");
            input.current?.focus();
          }}
        >
          <X size={16} />
        </button>
      )}
    </div>
  );
}

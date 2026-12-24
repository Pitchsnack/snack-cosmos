import { useEffect, useRef, useState, type ReactNode } from "react";
import { tr, useTranslation } from "@/i18n/language";
import { countText, helpDismissKey, showHelpBubble } from "@/lib/messages-list";
import { HatMark } from "./hat-mark";

/**
 * Messages › PitchSnack help: the round hat button, the preview bubble of the latest
 * unread reply and the pop-up that holds the shared chat (passed as children).
 */
export function HelpButton({
  threadKey,
  unread,
  last,
  time,
  open,
  onOpen,
  onClose,
  onOpenInMessages,
  panel,
  lifted,
  children,
}: {
  threadKey: string;
  unread: number;
  last: { body: string; mine: boolean; at: string } | null;
  /** How the list shows a time. */
  time: (at: string) => string;
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  onOpenInMessages: () => void;
  /** The deal panel is open beside the chat. */
  panel: boolean;
  /** A chat is open on a phone. */
  lifted: boolean;
  children: ReactNode;
}) {
  useTranslation();
  const button = useRef<HTMLButtonElement>(null);
  const store = helpDismissKey(threadKey);
  const [dismissedAt, setDismissedAt] = useState<string | null>(null);
  useEffect(() => {
    try {
      setDismissedAt(window.localStorage.getItem(store));
    } catch {
      setDismissedAt(null);
    }
  }, [store]);
  const close = () => {
    onClose();
    button.current?.focus();
  };
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      e.preventDefault();
      onClose();
      button.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const name = tr("PitchSnack help");
  const bubble = showHelpBubble({ unread, open, last, dismissedAt });
  const dismiss = () => {
    if (!last) return;
    setDismissedAt(last.at);
    try {
      window.localStorage.setItem(store, last.at);
    } catch {
      /* Private browsing: the bubble stays hidden until the page reloads. */
    }
  };

  return (
    <div className={["help-host", panel ? "is-panel" : "", lifted ? "is-lifted" : ""].join(" ")}>
      {bubble && last && (
        <div className="help-tip" data-help-bubble>
          <button type="button" className="help-tip-open" onClick={onOpen}>
            <b>{name}</b>
            <span>{last.body}</span>
            <small>
              {time(last.at)}
              {unread > 1 && ` · ${tr("{n} new replies").replace("{n}", String(unread))}`}
            </small>
          </button>
          <button
            type="button"
            className="help-tip-x"
            aria-label={tr("Dismiss")}
            title={tr("Dismiss")}
            onClick={dismiss}
          >
            ×
          </button>
        </div>
      )}
      {open && (
        <div className="help-pop" role="dialog" aria-label={name} data-help-popup>
          <div className="help-pop-head">
            <span className="help-pop-icon">
              <HatMark width={22} />
            </span>
            <b>{name}</b>
            <button
              type="button"
              className="help-pop-x"
              aria-label={tr("Close")}
              title={tr("Close")}
              onClick={close}
            >
              ×
            </button>
          </div>
          <div className="help-pop-body">{children}</div>
          <div className="help-pop-foot">
            <button type="button" onClick={onOpenInMessages}>
              {tr("Open in Messages ›")}
            </button>
          </div>
        </div>
      )}
      <button
        ref={button}
        type="button"
        className="help-fab"
        data-help-button
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={unread > 0 ? `${name}, ${unread} ${tr("unread")}` : name}
        onClick={() => (open ? onClose() : onOpen())}
      >
        <HatMark width={30} />
        {unread > 0 && !open && <span className="help-fab-count">{countText(unread)}</span>}
        <span className="help-fab-label" aria-hidden="true">
          {name}
        </span>
      </button>
    </div>
  );
}

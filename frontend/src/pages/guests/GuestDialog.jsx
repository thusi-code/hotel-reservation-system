import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

import Button from "@/components/ui/Button";
import CardHeader from "@/components/ui/CardHeader";

export default function GuestDialog({
    title,
    children,
    onClose,
    saving,
    dialogRef,
    drawer = false,
    subtitle,
    returnFocus,
    compact = false
}) {
    const localRef = useRef(null);
    const dialog = dialogRef ?? localRef;

    useEffect(() => {
        const element = dialog.current;
        const trigger = returnFocus ?? document.activeElement;

        if (drawer) {
            element.show();
            return () => {
                element.close();
                trigger?.focus({ preventScroll: true });
            };
        }

        const root = document.documentElement;
        const previousOverflow = root.style.overflow;
        root.style.overflow = "hidden";
        element.showModal();

        return () => {
            element.close();
            root.style.overflow = previousOverflow;
            trigger?.focus({ preventScroll: true });
        };
    }, [dialog, drawer, returnFocus]);

    const modalClass = "fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden " +
        "place-items-center bg-transparent p-4 text-foreground open:grid backdrop:bg-slate-950/45";
    const panelClass = drawer
        ? "guest-drawer-panel"
        : "flex w-full min-w-0 max-h-[calc(100dvh-2rem)] max-w-[640px] flex-col " +
          "overflow-hidden rounded-2xl bg-card shadow-xl";

    const content = (
        <dialog
            ref={dialog}
            aria-label={title}
            className={drawer ? "guest-drawer" : modalClass}
            onKeyDown={event => {
                if (drawer && event.key === "Escape") {
                    event.preventDefault();
                    onClose();
                }
            }}
            onCancel={event => {
                event.preventDefault();
                if (!saving) onClose();
            }}
        >
            <div className={panelClass}>
                <header className={`flex shrink-0 items-start justify-between gap-3 border-b
                    ${drawer ? "guest-drawer-header py-4" : compact ? "items-center px-5 py-3" : "p-5"}`}>
                    <CardHeader
                        title={title}
                        subtitle={subtitle}
                        align="left"
                        gradient={false}
                        className="min-w-0 space-y-1"
                        subtitleClassName="normal-case tracking-normal font-normal text-sm"
                        titleClassName="text-xl md:text-xl lg:text-xl font-semibold tracking-normal"
                    />
                    <Button
                        aria-label="Close"
                        variant="ghost"
                        size="small"
                        className="size-8 shrink-0 p-0 sm:p-0"
                        disabled={saving}
                        onClick={onClose}
                        iconLeft={<X size={18} />}
                    />
                </header>
                {children}
            </div>
        </dialog>
    );

    if (drawer) return <div className="guest-overlay">{content}</div>;

    return createPortal(content, document.body);
}

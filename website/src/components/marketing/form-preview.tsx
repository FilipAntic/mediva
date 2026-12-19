"use client";

import Image from "next/image";
import { useEffect, useId, useRef, useState } from "react";
import { Eye, X } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { FORM_PREVIEW_SIZE, FORM_TEMPLATES_PAGE, formPreviewImages, type FormTemplate } from "@/content/form-templates";
import { trackEvent } from "@/lib/track-event";

/**
 * Shows the pages of a form over the page, without a download. Images instead of an embedded PDF: phones do not show
 * PDFs inside a page reliably. They load only once opened. Escape and focus come from the native dialog.
 */
export function FormPreview({ form, children }: { form: Pick<FormTemplate, "file" | "title" | "pageCount">; children: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const text = FORM_TEMPLATES_PAGE.preview;

  useEffect(() => {
    if (!isOpen) return;
    dialogRef.current?.showModal();
    document.documentElement.style.overflow = "hidden";
    return () => { document.documentElement.style.overflow = ""; };
  }, [isOpen]);

  function open() {
    setIsOpen(true);
    trackEvent("form_preview", { form: form.file });
  }

  return (
    <>
      <button type="button" onClick={open} aria-haspopup="dialog" className={buttonVariants({ size: "sm" })}>
        <Eye aria-hidden />{text.open}<span className="sr-only">: {form.title}</span>
      </button>
      {isOpen && (
        <dialog
          ref={dialogRef}
          aria-labelledby={titleId}
          onClose={() => setIsOpen(false)}
          // The dialog's content covers it completely, so a click on the dialog itself is a click on the backdrop.
          onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }}
          className="m-auto h-dvh max-h-none w-full max-w-none overflow-hidden bg-canvas p-0 text-ink backdrop:bg-navy-950/60 sm:h-[92dvh] sm:max-w-3xl sm:rounded-panel"
        >
          <div className="flex h-full flex-col">
            <div className="flex items-center gap-3 border-b border-line bg-white px-4 py-3">
              <h2 id={titleId} className="min-w-0 flex-1 text-base font-bold">{form.title}</h2>
              <button type="button" onClick={() => dialogRef.current?.close()} aria-label={text.close} className="rounded-full p-2 text-muted hover:bg-clinical hover:text-ink"><X className="size-5" aria-hidden /></button>
            </div>
            {/* Focusable, so the keyboard can scroll it. */}
            <div tabIndex={0} role="region" aria-labelledby={titleId} className="flex-1 space-y-4 overflow-y-auto p-3 sm:p-6">
              {formPreviewImages(form).map((src, index) => (
                <Image key={src} src={src} alt={`${form.title}, ${index + 1}. strana`} {...FORM_PREVIEW_SIZE} sizes="(min-width: 640px) 720px, 100vw" loading="eager" className="h-auto w-full border border-line bg-white" />
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2 border-t border-line bg-white px-4 py-3">{children}</div>
          </div>
        </dialog>
      )}
    </>
  );
}

"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { LeadForm } from "./LeadForm";

/** The product the visitor is looking at: the block they clicked, the product page, or the row filling the screen. */
function productInContext(link: Element): string {
  const clicked = link.closest<HTMLElement>("[data-demo-product]")?.dataset.demoProduct;
  if (clicked) return clicked;
  const page = window.location.pathname.match(/^\/products\/([^/]+)/)?.[1];
  if (page) return page;
  let best = "";
  let most = window.innerHeight * 0.4;
  document.querySelectorAll<HTMLElement>("[data-demo-product]").forEach((row) => {
    const box = row.getBoundingClientRect();
    const visible = Math.min(box.bottom, window.innerHeight) - Math.max(box.top, 72);
    if (visible > most) {
      most = visible;
      best = row.dataset.demoProduct ?? "";
    }
  });
  return best;
}

/**
 * "Request a demo" links open the demo form in a pop-up, with the product already chosen. The links keep their
 * real address, so opening in a new tab, a visit without JavaScript and /request-demo itself work as before.
 */
export function DemoDialog({ products }: { products: { value: string; label: string }[] }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [request, setRequest] = useState<{ product: string; key: number } | null>(null);

  // Close when the route changes (for example, following the privacy notice link).
  const pathname = usePathname();
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setRequest(null);
  }

  useEffect(() => {
    // Capture phase on window runs before next/link, which leaves a click alone once it is prevented.
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = (e.target as Element).closest?.<HTMLAnchorElement>("a[href]");
      if (!link) return;
      const url = new URL(link.href);
      if (url.origin !== window.location.origin || url.pathname !== "/request-demo" || window.location.pathname === "/request-demo") return;
      e.preventDefault();
      const product = url.searchParams.get("product") ?? productInContext(link);
      setRequest((prev) => ({ product, key: (prev?.key ?? 0) + 1 }));
    };
    window.addEventListener("click", onClick, true);
    return () => window.removeEventListener("click", onClick, true);
  }, []);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (!request) {
      if (dialog.open) dialog.close();
      return;
    }
    if (!dialog.open) dialog.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [request]);

  return (
    <dialog
      ref={ref}
      aria-labelledby="demo-dialog-title"
      onClose={() => setRequest(null)}
      onMouseDown={(e) => e.target === ref.current && ref.current?.close()}
      className="m-auto max-h-[calc(100dvh-1.5rem)] w-[min(94vw,36rem)] overflow-y-auto overscroll-contain rounded-[var(--radius-lg)] border border-line bg-white p-0 text-ink backdrop:bg-midnight/70 backdrop:backdrop-blur-sm"
    >
      {request && (
        <div className="p-5 sm:p-7">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 id="demo-dialog-title" className="text-xl font-semibold text-midnight">
                Demo request
              </h2>
              <p className="mt-1 text-sm text-muted">We aim to reply within two business days.</p>
            </div>
            <button type="button" onClick={() => ref.current?.close()} className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-line text-midnight hover:text-primary">
              <X aria-hidden className="size-5" />
              <span className="sr-only">Close</span>
            </button>
          </div>
          <div className="mt-5">
            <LeadForm key={request.key} enquiryType="ProductDemo" products={products} defaultProduct={request.product} submitLabel="Request demo" />
          </div>
        </div>
      )}
    </dialog>
  );
}

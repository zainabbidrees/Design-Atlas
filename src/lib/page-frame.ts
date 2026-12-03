/* ── The one page frame ──────────────────────────────────────────────────────
   Every screen that opens from the sidebar — the dashboards, Configuration, the
   Audit log, and each onboarding step — shares the same content column: the same
   max width, the same side insets. Compose PAGE_FRAME onto a page's outer
   wrapper(s) and pair it with the vertical padding for that slot:

     • py-6  — the page's content region (the default)
     • py-4  — a sticky header bar (header + main pages)
     • py-5  — a sticky action/footer bar

   Change the frame here, never per page, so no two screens drift apart again. */
export const PAGE_FRAME = "mx-auto w-full max-w-[1400px] px-4 sm:px-10 lg:px-16";

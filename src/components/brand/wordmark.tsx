/* The product wordmark: the Fintua arrow mark (kept) + "ATLAS" set in the app
   font. The mark is a currentColor mask cropped from the brand PNG, so the whole
   lockup takes the text colour — white on the deep panel, near-black on light
   chrome. Size it by font-size on the consumer (text-xl, text-2xl, …); the mark
   scales with it. */

export function Wordmark({ className }: { className?: string }) {
  return (
    <span
      role="img"
      aria-label="ATLAS"
      className={`inline-flex items-center gap-2 font-bold leading-none tracking-tight ${className ?? ""}`}
    >
      <span
        aria-hidden
        className="aspect-square h-[1.05em] shrink-0"
        style={{
          backgroundColor: "currentColor",
          WebkitMaskImage: "url(/brand/fintua-mark.png)",
          maskImage: "url(/brand/fintua-mark.png)",
          WebkitMaskSize: "contain",
          maskSize: "contain",
          WebkitMaskRepeat: "no-repeat",
          maskRepeat: "no-repeat",
          WebkitMaskPosition: "center",
          maskPosition: "center",
        }}
      />
      ATLAS
    </span>
  );
}

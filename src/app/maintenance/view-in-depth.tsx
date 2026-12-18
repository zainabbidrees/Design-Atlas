"use client";

import * as React from "react";
import { ChevronLeft, ExternalLink, Check, Undo2, Plus, Minus, Pencil, Layers, CalendarClock } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { countryName } from "@/lib/countries";
import { returnsForCountry } from "@/lib/country-returns";
import {
  AREA_LABEL,
  CHANGE_TYPE_LABEL,
  fmtDate,
  needsNewRuleSet,
  validFromLabel,
  type MaintChange,
  type Area,
  type Decision,
  type ChangeType,
} from "./maint-data";

/* R7 — View in depth. Left: the full details of the change and the Accept / Keep
   original buttons. Right: a focused, purpose-built read-only preview of just the
   affected field on its onboarding screen — the one row that needs maintenance,
   shown in that screen's style, highlighted, with its before → after. This is a
   compact preview (not the whole onboarding screen), so it fits the panel at any
   width and reads cleanly. */

export function ViewInDepth({
  code,
  change,
  canDecide,
  onDecide,
  onBack,
}: {
  code: string;
  change: MaintChange;
  canDecide: boolean;
  onDecide: (d: Exclude<Decision, "pending">) => void;
  onBack: () => void;
}) {
  const highlightRef = React.useRef<HTMLTableRowElement>(null);

  // R7 — clicking the change (or "Find on screen") scrolls the highlighted field
  // back into view in the preview.
  const refocus = React.useCallback(() => {
    highlightRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, []);

  return (
    <div className="flex flex-col gap-4">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex w-fit items-center gap-1 rounded-sm text-xs text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        <ChevronLeft className="size-3.5" /> Back to updates
      </button>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
        {/* Left — the change details + decision. Clicking it brings focus back to
            the highlighted field on the right (R7). */}
        <div
          className="flex flex-col gap-5 rounded-xl border border-border bg-card p-6"
          onClick={refocus}
          role="button"
        >
          <div className="flex items-center gap-2">
            <ChangeTypeBadge type={change.changeType} />
            <DecisionBadge decision={change.decision} />
          </div>

          <h2 className="text-lg font-semibold leading-snug tracking-tight text-foreground">
            {change.target.label}
          </h2>

          <p className="text-sm leading-relaxed text-muted-foreground">{change.aiContext}</p>

          <a
            href={change.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex w-fit items-center gap-1.5 text-xs text-primary hover:underline"
            onClick={(e) => e.stopPropagation()}
          >
            <ExternalLink className="size-3" /> {change.sourceLabel} · {fmtDate(change.foundAt)}
          </a>

          {needsNewRuleSet(change) ? (
            <div
              className="flex flex-col gap-2 rounded-lg border border-brand-edge bg-brand-quiet/60 p-4"
              onClick={(e) => e.stopPropagation()}
            >
              <span className="flex items-center gap-2 text-sm font-medium text-primary">
                <Layers className="size-4 shrink-0" aria-hidden /> Creates a new rule set
              </span>
              <p className="text-sm leading-relaxed text-foreground">
                This {change.area === "tax-forms" || change.area === "return-types" ? "form" : "box"}{" "}
                is newly required, so accepting it creates a new rule-set version
                {change.validFrom ? (
                  <>
                    {" "}
                    effective from <span className="font-medium">{validFromLabel(change)}</span>
                  </>
                ) : null}
                . The current rules stay valid for earlier periods.
              </p>
              {change.validFrom ? (
                <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <CalendarClock className="size-3.5 shrink-0" aria-hidden /> Effective from{" "}
                  {validFromLabel(change)}
                </span>
              ) : null}
            </div>
          ) : null}

          {canDecide && change.decision === "pending" ? (
            <div className="flex items-center gap-2 pt-1" onClick={(e) => e.stopPropagation()}>
              <Button variant="outline" className="flex-1 gap-1.5" onClick={() => onDecide("kept")}>
                <Undo2 className="size-4" /> Keep original
              </Button>
              <Button className="flex-1 gap-1.5" onClick={() => onDecide("accepted")}>
                <Check className="size-4" /> Accept
              </Button>
            </div>
          ) : null}
        </div>

        {/* Right — the focused preview of the affected field on its screen. */}
        <FocusedPreview code={code} change={change} highlightRef={highlightRef} />
      </div>
    </div>
  );
}

/* ── The focused preview ──────────────────────────────────────────────────────── */

const FIELD_COL_LABEL: Record<Area, string> = {
  "return-types": "Return type",
  "tax-forms": "Tax form",
  "box-mapping": "Box",
  "tax-rules": "Rule",
};

function FocusedPreview({
  code,
  change,
  highlightRef,
}: {
  code: string;
  change: MaintChange;
  highlightRef: React.RefObject<HTMLTableRowElement | null>;
}) {
  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-border bg-card">
      {/* Screen header — tells you which onboarding screen this field lives on. */}
      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 border-b border-border bg-muted/40 px-5 py-3 text-xs">
        <span className="font-semibold text-foreground">{AREA_LABEL[change.area]}</span>
        <span className="text-muted-foreground">· {countryName(code)}</span>
        <Badge variant="neutral" className="ml-auto text-[11px]">
          Read-only preview
        </Badge>
      </div>

      <div className="p-5">
        {change.area === "return-types" && change.changeType === "changed" && change.target.returnType ? (
          <ReturnTypesPreview
            code={code}
            returnType={change.target.returnType}
            change={change}
            highlightRef={highlightRef}
          />
        ) : (
          <FieldPreview change={change} highlightRef={highlightRef} />
        )}

        <p className="mt-3.5 text-xs leading-relaxed text-muted-foreground">
          Showing only the field this maintenance change affects on the{" "}
          <span className="font-medium text-foreground">{AREA_LABEL[change.area]}</span> screen.
        </p>
      </div>
    </div>
  );
}

/* Frequencies & Deadlines: the real return-type rows for the affected return, in the
   screen's own columns, with the change's before → after called out. */
function ReturnTypesPreview({
  code,
  returnType,
  change,
  highlightRef,
}: {
  code: string;
  returnType: string;
  change: MaintChange;
  highlightRef: React.RefObject<HTMLTableRowElement | null>;
}) {
  const rows = returnsForCountry(code).filter((r) => r.ret === returnType);
  if (rows.length === 0) return <FieldPreview change={change} highlightRef={highlightRef} />;

  return (
    <div className="overflow-hidden rounded-lg border border-border">
      <table className="w-full table-fixed text-sm">
        <thead>
          <tr className="border-b border-border bg-muted/30 text-left text-xs text-muted-foreground">
            <th className="w-[40%] px-4 py-3 font-medium">Return type</th>
            <th className="w-[28%] px-4 py-3 font-medium">Filing frequency</th>
            <th className="w-[32%] px-4 py-3 font-medium">Filing deadline</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr
              key={`${r.ret}-${r.freq}-${i}`}
              ref={i === 0 ? highlightRef : undefined}
              className="border-b border-border/60 bg-brand-quiet/60 last:border-0"
            >
              <td className="px-4 py-4 align-top font-medium text-foreground">
                <span className="flex items-center gap-2">
                  <span className="size-1.5 shrink-0 rounded-full bg-primary" aria-hidden />
                  {r.ret}
                </span>
              </td>
              <td className="px-4 py-4 align-top text-muted-foreground">{r.freq}</td>
              <td className="px-4 py-4 align-top">
                {i === 0 ? (
                  <BeforeAfter original={change.original} updated={change.updated} />
                ) : (
                  <span className="text-muted-foreground">{r.deadline}</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* Generic focused field preview for every other area (and for Added / Removed):
   one highlighted row showing the field and its before → after, in a mini-table
   styled like the screen. */
function FieldPreview({
  change,
  highlightRef,
}: {
  change: MaintChange;
  highlightRef: React.RefObject<HTMLTableRowElement | null>;
}) {
  return (
    <div className="overflow-hidden rounded-lg border border-border">
      <table className="w-full table-fixed text-sm">
        <thead>
          <tr className="border-b border-border bg-muted/30 text-left text-xs text-muted-foreground">
            <th className="w-[36%] px-4 py-3 font-medium">{FIELD_COL_LABEL[change.area]}</th>
            <th className="w-[32%] px-4 py-3 font-medium">Original value</th>
            <th className="w-[32%] px-4 py-3 font-medium">Updated value</th>
          </tr>
        </thead>
        <tbody>
          <tr ref={highlightRef} className="bg-brand-quiet/60">
            <td className="px-4 py-4 align-top font-medium text-foreground">
              <span className="flex items-start gap-2">
                <ChangeDot type={change.changeType} />
                <span className="break-words">{change.target.label}</span>
              </span>
            </td>
            <td
              className={cn(
                "px-4 py-4 align-top break-words",
                change.changeType === "removed"
                  ? "text-foreground line-through decoration-risk-foreground/60"
                  : "text-muted-foreground",
              )}
            >
              {change.original ?? <span className="text-muted-foreground/60">—</span>}
            </td>
            <td className="px-4 py-4 align-top break-words font-medium text-foreground">
              {change.updated ?? <span className="text-muted-foreground/60">—</span>}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

function BeforeAfter({ original, updated }: { original: string | null; updated: string | null }) {
  return (
    <span className="flex flex-col gap-0.5">
      <span className="text-muted-foreground line-through decoration-muted-foreground/50">
        {original ?? "—"}
      </span>
      <span className="font-medium text-foreground">{updated ?? "—"}</span>
    </span>
  );
}

function ChangeDot({ type }: { type: ChangeType }) {
  const Icon = type === "added" ? Plus : type === "removed" ? Minus : Pencil;
  const tone =
    type === "added"
      ? "text-settled-foreground"
      : type === "removed"
        ? "text-risk-foreground"
        : "text-primary";
  return <Icon className={cn("mt-0.5 size-3.5 shrink-0", tone)} aria-hidden />;
}

function ChangeTypeBadge({ type }: { type: ChangeType }) {
  const variant = type === "added" ? "settled" : type === "removed" ? "risk" : "attention";
  return <Badge variant={variant}>{CHANGE_TYPE_LABEL[type]}</Badge>;
}

function DecisionBadge({ decision }: { decision: Decision }) {
  if (decision === "accepted") return <Badge variant="settled">Accepted</Badge>;
  if (decision === "kept") return <Badge variant="neutral">Kept original</Badge>;
  return <Badge variant="outline">Pending</Badge>;
}

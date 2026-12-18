"use client";

import { Fragment, useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import {
  Check,
  TriangleAlert,
  CircleAlert,
  FileText,
  ChevronRight,
  ChevronsUpDown,
  ArrowUp,
  ArrowDown,
  MoreHorizontal,
  Eye,
  Pencil,
  Trash2,
  Search,
  Globe,
  ClipboardCheck,
  ScrollText,
  Settings,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationPrevious,
  PaginationNext,
  PaginationEllipsis,
} from "@/components/ui/pagination";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";

/* ── Small building blocks for the showcase ──────────────────────────────── */

function Swatch({
  name,
  value,
  brand,
  dark,
}: {
  name: string;
  value: string;
  brand?: boolean;
  dark?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div
        className="h-14 w-full rounded-md border"
        style={{ background: value, borderColor: dark ? "transparent" : undefined }}
      />
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-medium text-foreground">{name}</span>
        <span
          className={`rounded px-1 text-[10px] font-medium uppercase tracking-wide ${
            brand
              ? "bg-brand-quiet text-primary"
              : "bg-muted text-muted-foreground"
          }`}
        >
          {brand ? "brand" : "derived"}
        </span>
      </div>
      <span className="font-mono text-[11px] text-muted-foreground" data-numeric>
        {value}
      </span>
    </div>
  );
}

function Section({
  id,
  title,
  kicker,
  children,
}: {
  id?: string;
  title: string;
  kicker?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-6 flex flex-col gap-5 border-t border-border pt-10">
      <div className="flex flex-col gap-1">
        {kicker && (
          <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {kicker}
          </span>
        )}
        <h2 className="text-xl">{title}</h2>
      </div>
      {children}
    </section>
  );
}

/* ── Data-table demos ────────────────────────────────────────────────────── */

type StatusKind = "attention" | "risk" | "settled";

const RETURN_ROWS: {
  id: string;
  name: string;
  freq: string;
  deadline: string;
  status: StatusKind;
  boxes: number;
}[] = [
  { id: "vat", name: "VAT Return", freq: "Monthly", deadline: "EOP + 20d", status: "settled", boxes: 54 },
  { id: "esl", name: "VIES Return", freq: "Monthly / Quarterly", deadline: "EOP + 20d", status: "attention", boxes: 8 },
  { id: "acl", name: "Annual client listing", freq: "Annual", deadline: "31 Mar", status: "settled", boxes: 4 },
  { id: "saft", name: "SAF-T", freq: "On request", deadline: "—", status: "risk", boxes: 0 },
];

const STATUS_LABEL: Record<StatusKind, string> = {
  settled: "Cross-checked",
  attention: "Review",
  risk: "Conflict",
};

function ReturnsDataTable() {
  const [sel, setSel] = useState<Set<string>>(new Set(["esl"]));
  const [sortKey, setSortKey] = useState<"name" | "boxes">("name");
  const [dir, setDir] = useState<"asc" | "desc">("asc");

  const rows = [...RETURN_ROWS].sort((a, b) => {
    const av = a[sortKey];
    const bv = b[sortKey];
    const cmp =
      typeof av === "number" && typeof bv === "number"
        ? av - bv
        : String(av).localeCompare(String(bv));
    return dir === "asc" ? cmp : -cmp;
  });

  const allSel = sel.size === RETURN_ROWS.length;
  const someSel = sel.size > 0 && !allSel;

  const toggleAll = (v: boolean | "indeterminate") =>
    setSel(v === true ? new Set(RETURN_ROWS.map((r) => r.id)) : new Set());
  const toggleRow = (id: string) =>
    setSel((p) => {
      const n = new Set(p);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const sortBy = (k: "name" | "boxes") => {
    if (sortKey === k) setDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortKey(k);
      setDir("asc");
    }
  };

  const sortHeader = (k: "name" | "boxes", label: string) => (
    <button
      type="button"
      onClick={() => sortBy(k)}
      className="inline-flex items-center gap-1 hover:text-foreground"
    >
      {label}
      {sortKey !== k ? (
        <ChevronsUpDown className="size-3.5 opacity-50" />
      ) : dir === "asc" ? (
        <ArrowUp className="size-3.5 text-primary" />
      ) : (
        <ArrowDown className="size-3.5 text-primary" />
      )}
    </button>
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="overflow-hidden rounded-lg border border-border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10">
                <Checkbox
                  checked={allSel ? true : someSel ? "indeterminate" : false}
                  onCheckedChange={toggleAll}
                  aria-label="Select all"
                />
              </TableHead>
              <TableHead>{sortHeader("name", "Return type")}</TableHead>
              <TableHead>Frequency</TableHead>
              <TableHead>Deadline</TableHead>
              <TableHead className="text-right">{sortHeader("boxes", "Boxes")}</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.id} data-state={sel.has(r.id) ? "selected" : undefined}>
                <TableCell>
                  <Checkbox
                    checked={sel.has(r.id)}
                    onCheckedChange={() => toggleRow(r.id)}
                    aria-label={`Select ${r.name}`}
                  />
                </TableCell>
                <TableCell className="font-medium text-foreground">{r.name}</TableCell>
                <TableCell className="text-muted-foreground">{r.freq}</TableCell>
                <TableCell className="text-muted-foreground" data-numeric>
                  {r.deadline}
                </TableCell>
                <TableCell className="text-right text-muted-foreground" data-numeric>
                  {r.boxes || "—"}
                </TableCell>
                <TableCell>
                  <Badge variant={r.status}>
                    {r.status === "attention" && <TriangleAlert />}
                    {r.status === "risk" && <CircleAlert />}
                    {r.status === "settled" && <Check />}
                    {STATUS_LABEL[r.status]}
                  </Badge>
                </TableCell>
                <TableCell>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon-sm" aria-label="Row actions">
                        <MoreHorizontal />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuLabel>{r.name}</DropdownMenuLabel>
                      <DropdownMenuItem>
                        <Eye /> View source
                      </DropdownMenuItem>
                      <DropdownMenuItem>
                        <Pencil /> Edit mapping
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem variant="destructive">
                        <Trash2 /> Remove
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-muted-foreground">
          {sel.size > 0
            ? `${sel.size} of ${RETURN_ROWS.length} selected`
            : `${RETURN_ROWS.length} return types`}
        </span>
        <Pagination className="mx-0 w-auto justify-end">
          <PaginationContent>
            <PaginationItem>
              <PaginationPrevious href="#" onClick={(e) => e.preventDefault()} />
            </PaginationItem>
            <PaginationItem>
              <PaginationLink href="#" isActive onClick={(e) => e.preventDefault()}>
                1
              </PaginationLink>
            </PaginationItem>
            <PaginationItem>
              <PaginationLink href="#" onClick={(e) => e.preventDefault()}>
                2
              </PaginationLink>
            </PaginationItem>
            <PaginationItem>
              <PaginationEllipsis />
            </PaginationItem>
            <PaginationItem>
              <PaginationNext href="#" onClick={(e) => e.preventDefault()} />
            </PaginationItem>
          </PaginationContent>
        </Pagination>
      </div>
    </div>
  );
}

function NestedTable() {
  const [open, setOpen] = useState<Set<string>>(new Set(["vat"]));
  const data = [
    {
      id: "vat",
      name: "VAT Return",
      schedules: [
        { freq: "Monthly", due: "EOP + 20d", nwd: "Next working day", def: true },
        { freq: "Quarterly (low turnover)", due: "EOP + 20d", nwd: "Next working day", def: false },
      ],
    },
    {
      id: "esl",
      name: "VIES Return",
      schedules: [{ freq: "Monthly", due: "EOP + 20d", nwd: "Next working day", def: true }],
    },
  ];
  const toggle = (id: string) =>
    setOpen((p) => {
      const n = new Set(p);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  return (
    <div className="overflow-hidden rounded-lg border border-border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Return type / schedule</TableHead>
            <TableHead>Frequency</TableHead>
            <TableHead>Deadline</TableHead>
            <TableHead>Non-working day</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.map((rt) => {
            const isOpen = open.has(rt.id);
            return (
              <Fragment key={rt.id}>
                <TableRow className="cursor-pointer" onClick={() => toggle(rt.id)}>
                  <TableCell className="font-medium text-foreground">
                    <span className="inline-flex items-center gap-1.5">
                      <ChevronRight
                        className={`size-4 text-muted-foreground transition-transform ${
                          isOpen ? "rotate-90" : ""
                        }`}
                      />
                      {rt.name}
                    </span>
                  </TableCell>
                  <TableCell className="text-muted-foreground" colSpan={3}>
                    {rt.schedules.length} schedule{rt.schedules.length > 1 ? "s" : ""}
                  </TableCell>
                </TableRow>
                {isOpen &&
                  rt.schedules.map((s, i) => (
                    <TableRow key={i} className="bg-muted/40">
                      <TableCell className="pl-10 text-muted-foreground">
                        {s.def && (
                          <Badge variant="secondary" className="mr-2">
                            default
                          </Badge>
                        )}
                        schedule
                      </TableCell>
                      <TableCell className="text-foreground">{s.freq}</TableCell>
                      <TableCell className="text-foreground" data-numeric>
                        {s.due}
                      </TableCell>
                      <TableCell className="text-muted-foreground">{s.nwd}</TableCell>
                    </TableRow>
                  ))}
              </Fragment>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

function SpecTable() {
  const spec: [string, string][] = [
    ["Box id", "box_54"],
    ["Label", "VAT due on standard-rated sales"],
    ["Source", "Standard-rated domestic sales"],
    ["Rate", "21%"],
    ["Calculated", "No — summed from transactions"],
    ["Carried forward", "Yes"],
  ];
  return (
    <div className="max-w-xl overflow-hidden rounded-lg border border-border">
      <Table>
        <TableBody>
          {spec.map(([k, v]) => (
            <TableRow key={k}>
              <TableHead className="w-48 bg-muted/40 align-top font-medium text-muted-foreground">
                {k}
              </TableHead>
              <TableCell className="text-foreground" data-numeric>
                {v}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

/* ── Sidebar variations ──────────────────────────────────────────────────── */

type NavItem = {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  active?: boolean;
  badge?: string;
};

const SIDEBAR_NAV: NavItem[] = [
  { icon: Globe, label: "Countries", active: true },
  { icon: ClipboardCheck, label: "Approvals", badge: "2" },
  { icon: ScrollText, label: "Audit log" },
  { icon: Settings, label: "Settings" },
];

function SidebarDemo({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs text-muted-foreground">{label}</span>
      <div className="w-fit overflow-hidden rounded-xl border border-border">{children}</div>
    </div>
  );
}

function BrandMark({ onDeep = false }: { onDeep?: boolean }) {
  return (
    <div className="flex items-center gap-2 px-2 py-1">
      <span className="inline-flex size-6 items-center justify-center rounded bg-sidebar-primary text-xs font-bold text-sidebar-primary-foreground">
        F
      </span>
      <span
        className={`text-sm font-semibold tracking-tight ${onDeep ? "text-foreground" : "text-heading"}`}
      >
        FINTUA
      </span>
    </div>
  );
}

function DeepSidebar() {
  return (
    <aside className="flex h-[420px] w-64 flex-col bg-sidebar p-3 text-sidebar-foreground">
      <div className="mb-3">
        <BrandMark onDeep />
      </div>
      <div className="px-2 pb-1 text-[11px] font-medium uppercase tracking-wide text-sidebar-foreground/50">
        General
      </div>
      <nav className="flex flex-col gap-0.5">
        {SIDEBAR_NAV.map((item) => (
          <a
            key={item.label}
            className={`flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm ${
              item.active
                ? "bg-sidebar-primary text-sidebar-primary-foreground"
                : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            }`}
          >
            <item.icon className="size-4" />
            <span className="flex-1">{item.label}</span>
            {item.badge && (
              <span className="rounded-full bg-sidebar-primary px-1.5 text-[11px] font-medium text-sidebar-primary-foreground">
                {item.badge}
              </span>
            )}
          </a>
        ))}
      </nav>
      <div className="mt-auto flex items-center gap-2.5 rounded-md px-2 py-2 hover:bg-sidebar-accent/50">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-sidebar-accent text-xs font-medium text-sidebar-accent-foreground">
          EF
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm text-foreground">Elena Fischer</div>
          <div className="truncate text-xs text-sidebar-foreground/60">Reviewer</div>
        </div>
        <ChevronsUpDown className="size-4 text-sidebar-foreground/50" />
      </div>
    </aside>
  );
}

function LightSidebar() {
  return (
    <aside className="flex h-[420px] w-64 flex-col border-r border-border bg-card p-3">
      <div className="mb-3">
        <BrandMark />
      </div>
      <div className="px-2 pb-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        General
      </div>
      <nav className="flex flex-col gap-0.5">
        {SIDEBAR_NAV.map((item) => (
          <a
            key={item.label}
            className={`flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm ${
              item.active
                ? "bg-brand-quiet font-medium text-primary"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            <item.icon className="size-4" />
            <span className="flex-1">{item.label}</span>
            {item.badge && (
              <span className="rounded-full bg-primary px-1.5 text-[11px] font-medium text-primary-foreground">
                {item.badge}
              </span>
            )}
          </a>
        ))}
      </nav>
      <div className="mt-auto flex items-center gap-2.5 rounded-md px-2 py-2 hover:bg-muted">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium text-foreground">
          EF
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm text-foreground">Elena Fischer</div>
          <div className="truncate text-xs text-muted-foreground">Reviewer</div>
        </div>
        <ChevronsUpDown className="size-4 text-muted-foreground" />
      </div>
    </aside>
  );
}

function IconRailSidebar() {
  return (
    <aside className="flex h-[420px] w-16 flex-col items-center gap-1 bg-sidebar py-3 text-sidebar-foreground">
      <span className="mb-3 inline-flex size-8 items-center justify-center rounded-md bg-sidebar-primary text-sm font-bold text-sidebar-primary-foreground">
        F
      </span>
      {SIDEBAR_NAV.map((item) => (
        <Tooltip key={item.label}>
          <TooltipTrigger asChild>
            <a
              className={`relative flex size-9 items-center justify-center rounded-md ${
                item.active
                  ? "bg-sidebar-primary text-sidebar-primary-foreground"
                  : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              }`}
            >
              <item.icon className="size-4" />
              {item.badge && (
                <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-sidebar-primary ring-2 ring-sidebar" />
              )}
            </a>
          </TooltipTrigger>
          <TooltipContent side="right">{item.label}</TooltipContent>
        </Tooltip>
      ))}
      <span className="mt-auto flex size-8 items-center justify-center rounded-full bg-sidebar-accent text-xs font-medium text-sidebar-accent-foreground">
        EF
      </span>
    </aside>
  );
}

const WIZARD_STEPS: { label: string; state: "done" | "current" | "pending" }[] = [
  { label: "Return Types", state: "done" },
  { label: "Frequencies & Deadlines", state: "done" },
  { label: "Specs & Datasets", state: "current" },
  { label: "SQL Review", state: "pending" },
  { label: "Approval & Publish", state: "pending" },
];

function WizardSidebar() {
  const doneCount = WIZARD_STEPS.filter((s) => s.state === "done").length;
  const current = doneCount + 1;
  return (
    <aside className="flex h-[420px] w-64 flex-col border-r border-sidebar-border bg-sidebar p-3">
      <div className="flex items-baseline justify-between px-2.5 pb-4 pt-1.5">
        <span className="text-sm font-semibold text-foreground">Belgium</span>
        <span className="text-[11px] text-muted-foreground" data-numeric>
          {current}/{WIZARD_STEPS.length}
        </span>
      </div>
      <nav className="flex flex-col gap-0.5">
        {WIZARD_STEPS.map((s, i) => {
          const done = s.state === "done";
          const isCurrent = s.state === "current";
          return (
            <div
              key={s.label}
              aria-current={isCurrent ? "step" : undefined}
              className={`flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm ${
                isCurrent
                  ? "bg-sidebar-primary font-medium text-sidebar-primary-foreground"
                  : done
                    ? "text-sidebar-foreground"
                    : "text-muted-foreground"
              }`}
            >
              <span
                className={`flex size-4 shrink-0 items-center justify-center text-[11px] font-medium ${
                  isCurrent
                    ? "text-sidebar-primary-foreground"
                    : done
                      ? "text-primary"
                      : "text-muted-foreground/70"
                }`}
              >
                {done ? <Check className="size-4" /> : i + 1}
              </span>
              <span className="flex-1 truncate">{s.label}</span>
            </div>
          );
        })}
      </nav>
      <div className="mt-auto px-2.5 pt-3">
        <div className="h-1 w-full overflow-hidden rounded-full bg-sidebar-accent">
          <div
            className="h-full rounded-full bg-sidebar-primary transition-all"
            style={{ width: `${(doneCount / WIZARD_STEPS.length) * 100}%` }}
          />
        </div>
      </div>
    </aside>
  );
}

export default function DesignSystemPreview() {
  const nav: { label: string; items: [string, string][] }[] = [
    { label: "Foundations", items: [["colour", "Colour"], ["type", "Type"]] },
    {
      label: "Components",
      items: [
        ["buttons", "Buttons & badges"],
        ["inputs", "Inputs & selection"],
        ["tabs", "Tabs & tables"],
        ["tables", "Data tables"],
      ],
    },
    { label: "Patterns", items: [["evidence", "Answer & evidence"]] },
    {
      label: "Chrome",
      items: [["chrome", "Chrome & auth"], ["sidebars", "Sidebar variations"]],
    },
  ];
  const ids = nav.flatMap((g) => g.items.map(([id]) => id));
  const [active, setActive] = useState(ids[0]);

  useEffect(() => {
    const obs = new IntersectionObserver(
      (entries) => {
        const top = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (top) setActive(top.target.id);
      },
      { rootMargin: "-8% 0px -80% 0px", threshold: 0 }
    );
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) obs.observe(el);
    });
    return () => obs.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeCls =
    "data-[active=true]:bg-sidebar-primary data-[active=true]:font-medium data-[active=true]:text-sidebar-primary-foreground";

  return (
    <SidebarProvider>
      <Sidebar className="border-r border-sidebar-border">
        <SidebarHeader className="border-b border-sidebar-border">
          <div className="flex items-center gap-2.5 px-2 py-1.5">
            <div className="grid size-7 shrink-0 place-items-center rounded-md bg-primary text-xs font-bold text-primary-foreground">
              A
            </div>
            <div className="flex flex-col leading-tight">
              <span className="text-sm font-semibold text-foreground">ATLAS</span>
              <span className="text-[11px] text-muted-foreground">Design system</span>
            </div>
          </div>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild isActive className={activeCls}>
                    <Link href="/">Overview</Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild>
                    <Link href="/states">States catalog</Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
          {nav.map((group) => (
            <SidebarGroup key={group.label}>
              <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {group.items.map(([id, label]) => (
                    <SidebarMenuItem key={id}>
                      <SidebarMenuButton
                        asChild
                        isActive={active === id}
                        className={activeCls}
                      >
                        <a href={`#${id}`}>{label}</a>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
        </SidebarContent>
        <SidebarFooter className="border-t border-sidebar-border">
          <span className="px-2 py-1 text-[11px] text-muted-foreground">
            shadcn · Fintua tokens
          </span>
        </SidebarFooter>
        <SidebarRail />
      </Sidebar>

      <SidebarInset>
        <div className="px-6 py-8 sm:px-10">
          <div className="mx-auto w-full max-w-[1500px] flex flex-col gap-10">
            {/* Header */}
            <header className="flex flex-col gap-4">
              <div className="flex items-center gap-3">
                <Image
                  src="/brand/fintua-logo.png"
                  alt="Fintua"
                  width={132}
                  height={30}
                  className="h-7 w-auto"
                  priority
                />
                <span className="text-muted-foreground">/</span>
                <span className="text-sm font-medium text-foreground">
                  ATLAS — design system
                </span>
              </div>
            <p className="max-w-[62ch] text-sm text-muted-foreground">
              shadcn (radix primitives) themed to the Fintua brand book (2025-06).
              Mona Sans, light only. Colour carries meaning, not decoration — it is
              reserved for the primary action and anything asking for a decision.
              This page is for sign-off: nothing is committed to the product yet.
            </p>
          </header>

          {/* COLOUR */}
          <Section id="colour" title="Colour" kicker="Foundations">
            <div className="flex flex-col gap-6">
              <div>
                <h3 className="mb-3 text-sm">Brand &amp; action</h3>
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
                  <Swatch name="primary / ring" value="#38125f" brand dark />
                  <Swatch name="brand-hover" value="#4a1c78" dark />
                  <Swatch name="brand-quiet" value="#f1ecf8" />
                  <Swatch name="brand-edge" value="#d6c8e6" />
                  <Swatch name="comply accent" value="#8f99cf" brand />
                </div>
              </div>

              <div>
                <h3 className="mb-3 text-sm">Neutrals</h3>
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
                  <Swatch name="background" value="#fafafa" />
                  <Swatch name="card" value="#ffffff" />
                  <Swatch name="muted" value="#f4f4f5" />
                  <Swatch name="secondary" value="#f4f4f5" />
                  <Swatch name="border" value="#e4e4e7" />
                  <Swatch name="input" value="#d4d4d8" />
                  <Swatch name="foreground" value="#18181b" dark />
                  <Swatch name="muted-foreground" value="#71717a" dark />
                </div>
              </div>

              <div>
                <h3 className="mb-3 text-sm">
                  Status — the brand&rsquo;s secondary palette, for meaning
                </h3>
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
                  <Swatch name="attention" value="#ffad00" brand />
                  <Swatch name="attention-quiet" value="#fff3df" />
                  <Swatch name="risk" value="#ff4f40" brand />
                  <Swatch name="risk-quiet" value="#ffece9" />
                  <Swatch name="settled" value="#1dbf73" brand />
                  <Swatch name="settled-quiet" value="#e4f8ee" />
                  <Swatch name="destructive (AA)" value="#e02e1e" dark />
                  <Swatch name="risk-foreground" value="#b3261e" dark />
                </div>
              </div>

              <div>
                <h3 className="mb-3 text-sm">Chrome — sidebar &amp; auth (light)</h3>
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
                  <Swatch name="sidebar / chrome" value="#ffffff" />
                  <Swatch name="chrome text" value="#3f3f46" dark />
                  <Swatch name="chrome hover" value="#f4f4f5" />
                  <Swatch name="chrome border" value="#e4e4e7" />
                  <Swatch name="active (purple)" value="#38125f" brand dark />
                  <Swatch name="auth backdrop" value="#fafafa" />
                </div>
              </div>

              <div>
                <h3 className="mb-3 text-sm">Charts — on-brand data set</h3>
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
                  <Swatch name="chart-1" value="#0064ff" brand dark />
                  <Swatch name="chart-2" value="#1dbf73" brand />
                  <Swatch name="chart-3" value="#8f42ed" brand dark />
                  <Swatch name="chart-4" value="#ffad00" brand />
                  <Swatch name="chart-5" value="#00b5ae" brand />
                </div>
              </div>
            </div>
          </Section>

          {/* TYPE */}
          <Section id="type" title="Type" kicker="Foundations">
            <div className="grid gap-8 lg:grid-cols-2">
              <div className="flex flex-col gap-3">
                <h1 className="text-3xl">Rise above the rest</h1>
                <h2 className="text-xl">Headings are near-black</h2>
                <h3 className="text-base">Hierarchy by size &amp; weight, not hue</h3>
                <p className="max-w-[52ch] text-sm text-foreground">
                  Body text sits at 13–15px. Mona Sans, self-hosted under the SIL
                  Open Font License. This is a dense professional tool, not a
                  landing page — headings do not shout, and colour is saved for
                  the primary action and the alert layer.
                </p>
                <p className="max-w-[52ch] text-sm text-muted-foreground">
                  Muted text for secondary information and supporting detail.
                </p>
              </div>
              <div className="rounded-lg border border-border bg-card p-5">
                <div className="mb-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Tabular figures &middot; box values align
                </div>
                <table className="w-full text-sm">
                  <tbody>
                    {[
                      ["Box 03 — Standard-rated sales", "1,284,500.00"],
                      ["Box 54 — VAT due", "269,745.00"],
                      ["Box 72 — Balance payable", "7.21"],
                    ].map(([k, v]) => (
                      <tr key={k} className="border-b border-border last:border-0">
                        <td className="py-2 text-foreground">{k}</td>
                        <td
                          className="py-2 text-right font-medium text-foreground"
                          data-numeric
                        >
                          {v}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="mt-4 font-mono text-xs text-muted-foreground">
                  box_04 = box_01 + box_03 &nbsp;/* Mona Sans Mono */
                </div>
              </div>
            </div>
          </Section>

          {/* BUTTONS */}
          <Section id="buttons" title="Buttons &amp; badges" kicker="Components">
            <div className="flex flex-col gap-6">
              <div className="flex flex-wrap items-center gap-3">
                <Button>Confirm &amp; continue</Button>
                <Button variant="secondary">Secondary</Button>
                <Button variant="outline">Outline</Button>
                <Button variant="ghost">Ghost</Button>
                <Button variant="destructive">Remove</Button>
                <Button variant="link">Link</Button>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Button size="sm">Small</Button>
                <Button>Default</Button>
                <Button size="lg">Large</Button>
                <Button>
                  Next step <ChevronRight />
                </Button>
              </div>
              <Separator />
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="attention"><TriangleAlert />Needs your decision</Badge>
                <Badge variant="risk"><CircleAlert />Sources conflict</Badge>
                <Badge variant="settled"><Check />Cross-checked</Badge>
                <Badge variant="neutral">Not applicable</Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                One pill style across the product — soft tint, matching border, leading
                icon. The colour carries the meaning (attention · risk · settled · neutral).
              </p>
            </div>
          </Section>

          {/* FORMS */}
          <Section id="inputs" title="Inputs &amp; selection" kicker="Components">
            <div className="grid gap-6 lg:grid-cols-3">
              <div className="flex flex-col gap-2">
                <Label htmlFor="jur">Jurisdiction</Label>
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input id="jur" placeholder="Search a country…" className="pl-8" />
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="freq">Filing frequency</Label>
                <Select>
                  <SelectTrigger id="freq">
                    <SelectValue placeholder="Select frequency" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="monthly">Monthly</SelectItem>
                    <SelectItem value="quarterly">Quarterly</SelectItem>
                    <SelectItem value="annual">Annual</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-3">
                <Label>Options</Label>
                <label className="flex items-center gap-2 text-sm text-foreground">
                  <Checkbox defaultChecked /> Carry forward to later steps
                </label>
                <label className="flex items-center gap-2 text-sm text-foreground">
                  <Checkbox /> Nil return required
                </label>
                <div className="flex items-center gap-2 text-sm text-foreground">
                  <Switch /> Non-working-day shift
                </div>
              </div>
            </div>
          </Section>

          {/* THE PATTERN — answer + evidence */}
          <Section id="evidence" title="Answer &amp; evidence together" kicker="Product pattern">
            <div className="grid gap-5 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">VAT Return — filing deadline</CardTitle>
                  <CardDescription>Belgium · monthly schedule</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-2xl text-foreground" data-numeric>
                      EOP + 20 days
                    </span>
                    <Badge variant="settled"><Check />Cross-checked</Badge>
                  </div>
                  <div className="flex items-start gap-2 rounded-md border border-border bg-muted/60 p-3 text-xs text-muted-foreground">
                    <FileText className="mt-0.5 size-4 shrink-0" />
                    <span>
                      &ldquo;…the return must be filed by the 20th day of the month
                      following the reporting period.&rdquo; — FPS Finance, VAT
                      guide §4.2
                    </span>
                  </div>
                </CardContent>
                <CardFooter className="gap-2">
                  <Button size="sm">Confirm</Button>
                  <Button size="sm" variant="outline">
                    Correct
                  </Button>
                </CardFooter>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">VIES Return — frequency</CardTitle>
                  <CardDescription>Two sources disagree</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-3">
                  <Badge variant="attention"><TriangleAlert />Needs your decision</Badge>
                  <div className="grid gap-2">
                    <div className="rounded-md border border-border bg-card p-3 text-sm">
                      <div className="font-medium text-foreground">Monthly</div>
                      <div className="text-xs text-muted-foreground">
                        FPS Finance — intra-EU supplies guide
                      </div>
                    </div>
                    <div className="rounded-md border border-border bg-card p-3 text-sm">
                      <div className="font-medium text-foreground">Quarterly</div>
                      <div className="text-xs text-muted-foreground">
                        Uploaded advisory note (2024)
                      </div>
                    </div>
                  </div>
                </CardContent>
                <CardFooter>
                  <span className="text-xs text-muted-foreground">
                    Picking one records a one-line reason — the audit trail.
                  </span>
                </CardFooter>
              </Card>
            </div>
          </Section>

          {/* TABS + TABLE */}
          <Section id="tabs" title="Tabs &amp; tables" kicker="Components">
            <Tabs defaultValue="returns" className="w-full">
              <TabsList>
                <TabsTrigger value="returns">Return types</TabsTrigger>
                <TabsTrigger value="boxes">Boxes</TabsTrigger>
                <TabsTrigger value="rules">Rules</TabsTrigger>
              </TabsList>
              <TabsContent value="returns" className="mt-4">
                <div className="overflow-hidden rounded-lg border border-border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Return type</TableHead>
                        <TableHead>Frequency</TableHead>
                        <TableHead>Deadline</TableHead>
                        <TableHead className="text-right">Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {[
                        ["VAT Return", "Monthly", "EOP + 20d", "settled"],
                        ["VIES Return", "Monthly / Quarterly", "EOP + 20d", "attention"],
                        ["Annual client listing", "Annual", "31 Mar", "settled"],
                      ].map(([name, freq, due, status]) => (
                        <TableRow key={name}>
                          <TableCell className="font-medium text-foreground">
                            {name}
                          </TableCell>
                          <TableCell className="text-muted-foreground">{freq}</TableCell>
                          <TableCell className="text-muted-foreground" data-numeric>
                            {due}
                          </TableCell>
                          <TableCell className="text-right">
                            <Badge variant={status as "attention" | "settled"}>
                              {status === "attention" ? <TriangleAlert /> : <Check />}
                              {status === "attention" ? "Review" : "Cross-checked"}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </TabsContent>
              <TabsContent value="boxes" className="mt-4 text-sm text-muted-foreground">
                Box mapping lives here — the spine of the system.
              </TabsContent>
              <TabsContent value="rules" className="mt-4 text-sm text-muted-foreground">
                Tax rules: which transactions feed which box, at which rate.
              </TabsContent>
            </Tabs>
          </Section>

          {/* DATA TABLES */}
          <Section id="tables" title="Data tables" kicker="Components">
            <div className="flex flex-col gap-8">
              <div>
                <h3 className="mb-3 text-sm">Selectable &amp; sortable, with row actions</h3>
                <ReturnsDataTable />
              </div>
              <div>
                <h3 className="mb-3 text-sm">Expandable rows — return type to schedules</h3>
                <NestedTable />
              </div>
              <div>
                <h3 className="mb-3 text-sm">Field spec — key / value</h3>
                <SpecTable />
              </div>
            </div>
          </Section>

          {/* DEEP SPINE */}
          <Section id="chrome" title="Chrome & auth" kicker="The app's backbone">
            <div className="overflow-hidden rounded-xl border border-border">
              <div className="flex">
                <aside className="flex w-64 flex-col gap-1 bg-sidebar p-4 text-sidebar-foreground">
                  <div className="mb-4 flex items-center gap-2">
                    <span className="inline-flex size-6 items-center justify-center rounded bg-sidebar-primary text-xs font-bold text-sidebar-primary-foreground">
                      F
                    </span>
                    <span className="text-sm font-semibold tracking-tight text-foreground">
                      FINTUA
                    </span>
                  </div>
                  <a className="rounded-md bg-sidebar-primary px-3 py-2 text-sm text-sidebar-primary-foreground">
                    Countries
                  </a>
                  {["Approvals", "Audit log", "Settings"].map((i) => (
                    <a
                      key={i}
                      className="rounded-md px-3 py-2 text-sm text-sidebar-foreground/80 hover:bg-sidebar-accent/60"
                    >
                      {i}
                    </a>
                  ))}
                </aside>
                <div className="flex-1 bg-background p-6">
                  <h3 className="text-base">Belgium</h3>
                  <p className="mt-1 max-w-[52ch] text-sm text-muted-foreground">
                    The chrome is black-and-white: a white panel on the soft-grey
                    canvas, near-black nav text, hairline borders. The one note of
                    colour is the active item — a primary-purple pill — so the spine
                    stays quiet and the current place is unmistakable.
                  </p>
                  <div className="mt-4 flex gap-2">
                    <Button size="sm">Continue</Button>
                    <Button size="sm" variant="outline">
                      Back
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </Section>

          {/* SIDEBAR VARIATIONS */}
          <Section id="sidebars" title="Sidebar variations" kicker="The app's backbone">
            <div className="grid gap-6 lg:grid-cols-2">
              <SidebarDemo label="Light — surface chrome">
                <LightSidebar />
              </SidebarDemo>
              <SidebarDemo label="Deep — grouped, with badge &amp; account">
                <DeepSidebar />
              </SidebarDemo>
              <SidebarDemo label="Icon rail — collapsed">
                <IconRailSidebar />
              </SidebarDemo>
              <SidebarDemo label="Wizard steps — the onboarding flow">
                <WizardSidebar />
              </SidebarDemo>
            </div>
          </Section>

            <footer className="border-t border-border pt-6 pb-10 text-xs text-muted-foreground">
              Fintua ATLAS design system · prototype · all data is fixtures
            </footer>
          </div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}

"use client";

import * as React from "react";
import Link from "next/link";
import {
  Search,
  X,
  Check,
  TriangleAlert,
  CircleAlert,
  FileText,
  ChevronRight,
  Plus,
  Trash2,
  Inbox,
  SearchX,
  RotateCcw,
  MoreHorizontal,
  Pencil,
  Eye,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";
import { Spinner } from "@/components/ui/spinner";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
  EmptyContent,
} from "@/components/ui/empty";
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
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Toaster } from "@/components/ui/sonner";
import { PAGE_FRAME } from "@/lib/page-frame";
import { toast } from "sonner";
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
import { Fin } from "@/components/brand/fin";

/* ── Layout helpers ──────────────────────────────────────────────────────── */

function Section({
  id,
  title,
  kicker,
  children,
}: {
  id: string;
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

/** One labelled example cell. `pin` marks a state you can't reach by hovering. */
function Demo({
  label,
  pin,
  dark,
  children,
}: {
  label: string;
  pin?: boolean;
  dark?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <span className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        {label}
        {pin && (
          <span className="rounded bg-muted px-1 text-[9px] not-italic text-muted-foreground">
            pinned
          </span>
        )}
      </span>
      <div
        className={`flex min-h-16 flex-wrap items-center gap-3 rounded-lg border border-border p-4 ${
          dark ? "bg-sidebar" : "bg-card"
        }`}
      >
        {children}
      </div>
    </div>
  );
}

function Grid({ cols = 3, children }: { cols?: 2 | 3; children: React.ReactNode }) {
  return (
    <div className={`grid gap-5 sm:grid-cols-2 ${cols === 3 ? "lg:grid-cols-3" : ""}`}>
      {children}
    </div>
  );
}

/* A reusable status pill — attention / risk / settled, the product's meaning layer. */
export default function StatesCatalog() {
  const nav: { label: string; items: [string, string][] }[] = [
    {
      label: "Components",
      items: [
        ["buttons", "Buttons"],
        ["inputs", "Form controls"],
        ["status", "Badges & status"],
        ["loading", "Loading & skeletons"],
        ["empty", "Empty states"],
        ["ai", "AI working"],
        ["cards", "Card states"],
        ["people", "Avatars & people"],
        ["tables", "Table states"],
        ["overlays", "Overlays & feedback"],
        ["tabs", "Tabs"],
      ],
    },
    { label: "Product", items: [["product", "The five product states"]] },
  ];
  const ids = nav.flatMap((g) => g.items.map(([id]) => id));
  const [active, setActive] = React.useState(ids[0]);

  React.useEffect(() => {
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
                  <SidebarMenuButton asChild>
                    <Link href="/">Overview</Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild isActive className={activeCls}>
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
        <Toaster />
        <div className="py-6">
          <div className={`${PAGE_FRAME} flex flex-col gap-10`}>
            {/* Header */}
            <header className="flex flex-col gap-4">
              <div className="flex items-center gap-3">
                <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Fintua ATLAS · design system
                </span>
              </div>
              <h1 className="text-3xl">States catalog</h1>
              <p className="max-w-[68ch] text-sm text-muted-foreground">
                Every component in every state — default, hover, focus, disabled, loading,
                error, empty, selected, and the AI-working states the product shows while an
                agent researches. Interactive states (hover, focus, active) are live — move
                your cursor or tab in. States you can&apos;t reach that way (loading, error,
                selected) are shown{" "}
                <span className="rounded bg-muted px-1 text-[10px]">pinned</span>.
              </p>
            </header>

          {/* ── BUTTONS ─────────────────────────────────────────────────── */}
          <Section id="buttons" title="Buttons" kicker="Every variant × every state">
            <Grid>
              <Demo label="Variants (interactive)">
                <Button>Primary</Button>
                <Button variant="secondary">Secondary</Button>
                <Button variant="outline">Outline</Button>
                <Button variant="ghost">Ghost</Button>
                <Button variant="destructive">Remove</Button>
                <Button variant="link">Link</Button>
              </Demo>
              <Demo label="Sizes">
                <Button size="sm">Small</Button>
                <Button>Default</Button>
                <Button size="lg">Large</Button>
                <Button size="icon" aria-label="Add">
                  <Plus />
                </Button>
              </Demo>
              <Demo label="With icon">
                <Button>
                  Next step <ChevronRight />
                </Button>
                <Button variant="outline">
                  <Eye /> View source
                </Button>
                <Button variant="secondary">
                  <Plus /> Add rule
                </Button>
              </Demo>
              <Demo label="Disabled" pin>
                <Button disabled>Primary</Button>
                <Button variant="secondary" disabled>
                  Secondary
                </Button>
                <Button variant="outline" disabled>
                  Outline
                </Button>
              </Demo>
              <Demo label="Loading" pin>
                <Button disabled>
                  <Spinner /> Saving
                </Button>
                <Button variant="secondary" disabled>
                  <Spinner /> Applying
                </Button>
                <Button variant="outline" disabled>
                  <Spinner /> Loading
                </Button>
              </Demo>
              <Demo label="Hover (interactive)">
                <Button className="hover:bg-primary/80">Hover me</Button>
                <Button variant="outline">Hover me</Button>
                <span className="text-xs text-muted-foreground">move cursor over →</span>
              </Demo>
              <Demo label="Icon-only">
                <Button size="icon-sm" variant="ghost" aria-label="Edit">
                  <Pencil />
                </Button>
                <Button size="icon-sm" variant="ghost" aria-label="Delete">
                  <Trash2 />
                </Button>
                <Button size="icon-sm" variant="outline" aria-label="More">
                  <MoreHorizontal />
                </Button>
              </Demo>
              <Demo label="Full width">
                <Button className="w-full">
                  Confirm &amp; continue <ChevronRight />
                </Button>
              </Demo>
            </Grid>
          </Section>

          {/* ── FORM CONTROLS ───────────────────────────────────────────── */}
          <Section id="inputs" title="Form controls" kicker="Inputs in every state">
            <Grid>
              <Demo label="Input — default / focus (interactive)">
                <Input placeholder="Type here…" />
              </Demo>
              <Demo label="Input — filled" pin>
                <Input defaultValue="VAT Return" />
              </Demo>
              <Demo label="Input — disabled" pin>
                <Input disabled placeholder="Disabled" />
              </Demo>
              <Demo label="Input — error" pin>
                <div className="w-full">
                  <Input aria-invalid defaultValue="21%%" />
                  <p className="mt-1.5 text-xs text-risk-foreground">Not a valid rate.</p>
                </div>
              </Demo>
              <Demo label="Input — with leading icon">
                <div className="relative w-full">
                  <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input placeholder="Search a country…" className="pl-8" />
                </div>
              </Demo>
              <Demo label="Search — clearable" pin>
                <div className="relative w-full">
                  <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input defaultValue="Belgium" className="pl-8 pr-8" />
                  <button
                    aria-label="Clear"
                    className="absolute right-2 top-1/2 grid size-5 -translate-y-1/2 place-items-center rounded text-muted-foreground hover:bg-muted"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
              </Demo>
              <Demo label="Textarea">
                <Textarea placeholder="Rationale — retained for audit…" rows={2} />
              </Demo>
              <Demo label="Select">
                <Select>
                  <SelectTrigger>
                    <SelectValue placeholder="Filing frequency" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="monthly">Monthly</SelectItem>
                    <SelectItem value="quarterly">Quarterly</SelectItem>
                    <SelectItem value="annual">Annual</SelectItem>
                  </SelectContent>
                </Select>
              </Demo>
              <Demo label="Checkbox — states" pin>
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox /> Unchecked
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox defaultChecked /> Checked
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox checked="indeterminate" /> Indeterminate
                </label>
                <label className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Checkbox disabled /> Disabled
                </label>
              </Demo>
              <Demo label="Radio">
                <RadioGroup defaultValue="a" className="gap-2">
                  <label className="flex items-center gap-2 text-sm">
                    <RadioGroupItem value="a" /> Use the uploaded version
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <RadioGroupItem value="b" /> Keep the retrieved version
                  </label>
                </RadioGroup>
              </Demo>
              <Demo label="Switch — states" pin>
                <label className="flex items-center gap-2 text-sm">
                  <Switch /> Off
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <Switch defaultChecked /> On
                </label>
                <label className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Switch disabled /> Disabled
                </label>
              </Demo>
              <Demo label="Field — label + help + error" pin>
                <div className="w-full space-y-1.5">
                  <Label htmlFor="d1">Corrected value</Label>
                  <Input id="d1" aria-invalid defaultValue="" placeholder="Needed" />
                  <p className="text-xs text-risk-foreground">A value is required.</p>
                </div>
              </Demo>
            </Grid>
          </Section>

          {/* ── BADGES & STATUS ─────────────────────────────────────────── */}
          <Section id="status" title="Badges & status" kicker="The meaning layer">
            <Grid>
              <Demo label="Finding states (step 1 / 2)" pin>
                <Badge variant="attention"><TriangleAlert />Needs review</Badge>
                <Badge variant="settled"><Check />Cross-checked</Badge>
                <Badge variant="settled"><Check />Confirmed</Badge>
                <Badge variant="settled"><Check />Corrected</Badge>
              </Demo>
              <Demo label="Base badges (shadcn — generic, not status)">
                <Badge>Default</Badge>
                <Badge variant="secondary">Secondary</Badge>
                <Badge variant="outline">Outline</Badge>
              </Demo>
              <Demo label="Clash / conflict" pin>
                <Badge variant="risk"><CircleAlert />Sources conflict</Badge>
                <Badge variant="attention"><TriangleAlert />Needs your decision</Badge>
              </Demo>
              <Demo label="Count badge (review queue)" pin>
                <span className="inline-flex min-w-5 justify-center rounded-full bg-attention-quiet px-1.5 py-0.5 text-xs font-semibold text-attention-foreground">
                  2
                </span>
                <span className="inline-flex min-w-5 justify-center rounded-full bg-primary px-1.5 py-0.5 text-xs font-semibold text-primary-foreground">
                  12
                </span>
              </Demo>
              <Demo label="Status dots">
                <span className="inline-flex items-center gap-1.5 text-sm">
                  <span className="size-2 rounded-full bg-attention" /> Awaiting you
                </span>
                <span className="inline-flex items-center gap-1.5 text-sm">
                  <span className="size-2 rounded-full bg-settled" /> Live
                </span>
              </Demo>
              <Demo label="Inline with icon">
                <span className="inline-flex items-center gap-1.5 text-sm font-medium text-settled">
                  <Check className="size-4" /> All confirmed
                </span>
              </Demo>
            </Grid>
          </Section>

          {/* ── LOADING & SKELETONS ─────────────────────────────────────── */}
          <Section id="loading" title="Loading & skeletons" kicker="While something runs">
            <Grid>
              <Demo label="Spinner sizes" pin>
                <Spinner className="size-3.5" />
                <Spinner className="size-5" />
                <Spinner className="size-7 text-primary" />
              </Demo>
              <Demo label="Progress" pin>
                <div className="w-full space-y-2">
                  <Progress value={40} />
                  <Progress value={72} />
                  <Progress value={100} />
                </div>
              </Demo>
              <Demo label="Inline progress line" pin>
                <div className="flex w-full items-center gap-2.5 text-[13px] text-muted-foreground">
                  <Spinner className="size-3.5 text-primary" />
                  Reading finances.belgium.be — annual listing
                  <span className="ml-auto tabular-nums text-muted-foreground">40%</span>
                </div>
              </Demo>
              <Demo label="Text skeleton" pin>
                <div className="w-full space-y-2">
                  <Skeleton className="h-3 w-3/4" />
                  <Skeleton className="h-3 w-1/2" />
                  <Skeleton className="h-3 w-2/3" />
                </div>
              </Demo>
              <Demo label="Card skeleton" pin>
                <div className="w-full rounded-lg border border-border bg-card p-4">
                  <div className="flex items-center gap-3">
                    <Skeleton className="size-9 rounded-md" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-3 w-1/3" />
                      <Skeleton className="h-3 w-1/2" />
                    </div>
                  </div>
                  <Skeleton className="mt-4 h-3 w-full" />
                  <Skeleton className="mt-2 h-3 w-4/5" />
                </div>
              </Demo>
              <Demo label="List / finding skeleton" pin>
                <ul className="w-full space-y-4">
                  {[0, 1, 2].map((i) => (
                    <li key={i} className="flex items-start gap-4">
                      <Skeleton className="h-3 w-28 shrink-0" />
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-3" style={{ width: `${70 - i * 14}%` }} />
                        <Skeleton className="h-3" style={{ width: `${48 - i * 10}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              </Demo>
            </Grid>
          </Section>

          {/* ── EMPTY STATES ────────────────────────────────────────────── */}
          <Section id="empty" title="Empty states" kicker="Every nothing-here">
            <Grid cols={2}>
              <Demo label="Before you start (inert preview)" pin>
                <div className="flex w-full items-center gap-4 rounded-lg border border-border bg-muted/50 p-5">
                  <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-border bg-card">
                    <Inbox className="size-[18px] text-muted-foreground" />
                  </span>
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">
                      Filing obligations
                    </p>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      Pick a country and each obligation appears here, with its source.
                    </p>
                  </div>
                </div>
              </Demo>
              <Demo label="No search results" pin>
                <Empty className="w-full">
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <SearchX />
                    </EmptyMedia>
                    <EmptyTitle>No match for &ldquo;OSS&rdquo;</EmptyTitle>
                    <EmptyDescription>
                      This jurisdiction may not be onboarded yet.
                    </EmptyDescription>
                  </EmptyHeader>
                  <EmptyContent>
                    <Button size="sm" variant="outline">
                      Clear filters
                    </Button>
                  </EmptyContent>
                </Empty>
              </Demo>
              <Demo label="Nothing found — with retry & add-your-own" pin>
                <div className="w-full rounded-lg border border-attention-edge bg-attention-quiet p-5">
                  <p className="text-sm text-foreground">
                    No filing obligations were identified for Belgium. Retry the research,
                    or supply the material yourself below.
                  </p>
                  <Button size="sm" className="mt-3">
                    <RotateCcw /> Retry research
                  </Button>
                </div>
              </Demo>
              <Demo label="Failed / error" pin>
                <Empty className="w-full">
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <CircleAlert />
                    </EmptyMedia>
                    <EmptyTitle>Research couldn&apos;t be completed</EmptyTitle>
                    <EmptyDescription>
                      Something went wrong. Retry, or supply the material yourself.
                    </EmptyDescription>
                  </EmptyHeader>
                  <EmptyContent>
                    <Button size="sm">
                      <RotateCcw /> Retry
                    </Button>
                  </EmptyContent>
                </Empty>
              </Demo>
            </Grid>
          </Section>

          {/* ── AI WORKING ──────────────────────────────────────────────── */}
          <Section id="ai" title="AI working in the background" kicker="The agent is running">
            <div className="flex items-center gap-4 rounded-xl border border-brand-edge bg-brand-quiet/40 p-5">
              <Fin state="working" size={76} className="shrink-0 text-primary" />
              <p className="text-sm text-muted-foreground">
                <span className="font-medium text-foreground">Fin</span> is the agent
                mascot — the Fintua logo opens into a face, the arrows become its brow
                and the eyes appear between them. It stands in wherever the agent is
                working, so the activity has a face, not just a spinner. States: idle ·
                listening · thinking · working · needs input · done · error.
              </p>
            </div>
            <div className="flex flex-wrap items-end gap-6 rounded-xl border border-border bg-card p-5">
              {([
                ["idle", "Idle"],
                ["listening", "Listening"],
                ["thinking", "Thinking"],
                ["working", "Working"],
                ["needs-input", "Needs input"],
                ["done", "Done"],
                ["error", "Error"],
              ] as const).map(([s, label]) => (
                <div key={s} className="flex flex-col items-center gap-2">
                  <Fin state={s} size={52} className="text-primary" />
                  <span className="text-[11px] text-muted-foreground">{label}</span>
                </div>
              ))}
            </div>
            <Grid cols={2}>
              <Demo label="Live research trail (non-blocking)" pin>
                <div className="w-full rounded-xl border border-brand-edge bg-brand-quiet/50 p-6">
                  <div className="flex flex-col items-center text-center">
                    <Fin state="working" size={112} className="text-primary" />
                    <h3 className="mt-4 text-[15px] font-medium text-heading">
                      Researching Belgium&apos;s filing obligations
                    </h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Findings populate as they are retrieved. You can continue working.
                    </p>
                  </div>
                  <ul className="mt-5 space-y-2">
                    {[
                      "finances.belgium.be — VAT return deadlines",
                      "eur-lex.europa.eu — intra-EU supplies",
                      "fisconetplus.be — annual client listing",
                    ].map((s, i) => (
                      <li
                        key={s}
                        className="flex items-center gap-2 text-[13px] text-muted-foreground"
                      >
                        {i === 0 ? (
                          <Spinner className="size-3 text-primary" />
                        ) : (
                          <Check className="size-3 text-settled" />
                        )}
                        {s}
                      </li>
                    ))}
                  </ul>
                </div>
              </Demo>
              <Demo label="Per-item running (in a rail)" pin>
                <div className="w-full space-y-3">
                  {[
                    { name: "VAT Return", sub: "Confirmed", state: "done" },
                    { name: "VIES Return", sub: "Researching…", state: "run" },
                    { name: "Annual listing", sub: "Locked", state: "lock" },
                  ].map((o) => (
                    <div key={o.name} className="flex items-center gap-3">
                      <span
                        className={`grid size-6 place-items-center rounded-full text-[11px] ${
                          o.state === "done"
                            ? "bg-settled text-white"
                            : o.state === "run"
                              ? "bg-primary text-white"
                              : "border border-border text-muted-foreground"
                        }`}
                      >
                        {o.state === "done" ? (
                          <Check className="size-3.5" />
                        ) : o.state === "run" ? (
                          <Spinner className="size-3.5" />
                        ) : (
                          "·"
                        )}
                      </span>
                      <div>
                        <div className="text-sm font-medium">{o.name}</div>
                        <div
                          className={`text-xs ${
                            o.state === "run" ? "text-primary" : "text-muted-foreground"
                          }`}
                        >
                          {o.sub}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </Demo>
              <Demo label="Working banner + skeleton body" pin>
                <div className="w-full">
                  <p className="text-sm text-muted-foreground">
                    Research is still running. Findings appear here as they are
                    retrieved — you can work on another obligation meanwhile.
                  </p>
                  <div className="mt-4 rounded-xl border border-border bg-card p-5">
                    <div className="flex items-center gap-2.5 text-[13px] text-muted-foreground">
                      <Fin state="working" size={22} className="shrink-0 text-primary" />
                      Reading finances.belgium.be
                      <span className="ml-auto tabular-nums">62%</span>
                    </div>
                    <div className="mt-4 space-y-3">
                      <Skeleton className="h-3 w-2/3" />
                      <Skeleton className="h-3 w-1/2" />
                    </div>
                  </div>
                </div>
              </Demo>
              <Demo label="Agent chip (inline)" pin>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-edge bg-brand-quiet px-2.5 py-1 text-xs font-medium text-primary">
                  <Fin state="idle" size={15} className="shrink-0" /> Drafted by Fin
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-xs text-muted-foreground">
                  <Fin state="working" size={17} className="shrink-0 text-primary" /> Fin is working…
                </span>
              </Demo>
            </Grid>
          </Section>

          {/* ── CARD STATES ─────────────────────────────────────────────── */}
          <Section id="cards" title="Card states" kicker="Default · hover · selected · flagged">
            <Grid>
              <Demo label="Default (hover is interactive)">
                <Card className="w-full transition-shadow hover:shadow-md">
                  <CardHeader>
                    <CardTitle className="text-base">VAT Return</CardTitle>
                    <CardDescription>Monthly · EOP + 20 days</CardDescription>
                  </CardHeader>
                </Card>
              </Demo>
              <Demo label="Selected" pin>
                <Card className="w-full border-brand-edge ring-1 ring-brand-edge">
                  <CardHeader>
                    <CardTitle className="text-base">VAT Return</CardTitle>
                    <CardDescription>Carried forward</CardDescription>
                  </CardHeader>
                </Card>
              </Demo>
              <Demo label="Needs review (attention)" pin>
                <Card className="w-full">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-base">
                      VIES Return
                      <Badge variant="attention"><TriangleAlert />Needs review</Badge>
                    </CardTitle>
                    <CardDescription>Frequency uncertain</CardDescription>
                  </CardHeader>
                </Card>
              </Demo>
              <Demo label="Settled / confirmed" pin>
                <Card className="w-full">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-base">
                      Annual listing
                      <Badge variant="settled"><Check />Confirmed</Badge>
                    </CardTitle>
                    <CardDescription>31 Mar</CardDescription>
                  </CardHeader>
                </Card>
              </Demo>
              <Demo label="Answer + evidence">
                <Card className="w-full">
                  <CardContent className="flex flex-col gap-3 pt-5">
                    <div className="flex items-center gap-2">
                      <span className="text-xl" data-numeric>
                        EOP + 20 days
                      </span>
                      <Badge variant="settled"><Check />Cross-checked</Badge>
                    </div>
                    <div className="flex items-start gap-2 rounded-md border border-border bg-muted/60 p-3 text-xs text-muted-foreground">
                      <FileText className="mt-0.5 size-4 shrink-0" />
                      <span>&ldquo;…filed by the 20th day of the month…&rdquo; — FPS Finance</span>
                    </div>
                  </CardContent>
                  <CardFooter className="gap-2">
                    <Button size="sm">Confirm</Button>
                    <Button size="sm" variant="outline">
                      Correct
                    </Button>
                  </CardFooter>
                </Card>
              </Demo>
              <Demo label="Clash (two answers)" pin>
                <Card className="w-full border-attention-edge bg-attention-quiet/40">
                  <CardHeader>
                    <CardTitle className="text-base">Frequency</CardTitle>
                    <CardDescription>Two sources disagree</CardDescription>
                  </CardHeader>
                  <CardContent className="grid gap-2">
                    <div className="rounded-md border border-border bg-card p-2.5 text-sm">
                      Monthly — FPS Finance
                    </div>
                    <div className="rounded-md border border-border bg-card p-2.5 text-sm">
                      Quarterly — advisory note
                    </div>
                  </CardContent>
                </Card>
              </Demo>
            </Grid>
          </Section>

          {/* ── AVATARS & PEOPLE ────────────────────────────────────────── */}
          <Section id="people" title="Avatars & people" kicker="Identity">
            <Grid>
              <Demo label="Avatar sizes">
                <Avatar className="size-6">
                  <AvatarFallback className="text-[10px]">MR</AvatarFallback>
                </Avatar>
                <Avatar className="size-8">
                  <AvatarFallback className="text-xs">MR</AvatarFallback>
                </Avatar>
                <Avatar className="size-10">
                  <AvatarFallback>EF</AvatarFallback>
                </Avatar>
              </Demo>
              <Demo label="User card — expert">
                <div className="flex w-full items-center gap-3 rounded-lg border border-border bg-card p-3">
                  <Avatar className="size-8">
                    <AvatarFallback className="bg-primary text-xs text-primary-foreground">
                      MR
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium">Marco Rossi</div>
                    <div className="truncate text-xs text-muted-foreground">Tax expert</div>
                  </div>
                </div>
              </Demo>
              <Demo label="User card — on the spine">
                <div className="flex w-full items-center gap-3 rounded-lg border border-sidebar-border bg-sidebar-accent px-3 py-2.5">
                  <Avatar className="size-8">
                    <AvatarFallback className="bg-sidebar-primary text-xs text-sidebar-primary-foreground">
                      EF
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-foreground">
                      Elena Fischer
                    </div>
                    <div className="truncate text-xs text-muted-foreground">Reviewer</div>
                  </div>
                </div>
              </Demo>
            </Grid>
          </Section>

          {/* ── TABLE STATES ────────────────────────────────────────────── */}
          <Section id="tables" title="Table states" kicker="Row · hover · selected · loading · issue">
            <div className="overflow-hidden rounded-lg border border-border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Rule</TableHead>
                    <TableHead>Rate</TableHead>
                    <TableHead>Box</TableHead>
                    <TableHead className="text-right">State</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow>
                    <TableCell className="font-medium">Standard-rated sales</TableCell>
                    <TableCell data-numeric>21%</TableCell>
                    <TableCell data-numeric>box_03</TableCell>
                    <TableCell className="text-right">
                      <Badge variant="settled"><Check />OK</Badge>
                    </TableCell>
                  </TableRow>
                  <TableRow data-state="selected">
                    <TableCell className="font-medium">Reduced-rate sales (selected)</TableCell>
                    <TableCell data-numeric>6%</TableCell>
                    <TableCell data-numeric>box_02</TableCell>
                    <TableCell className="text-right">
                      <Badge variant="neutral">—</Badge>
                    </TableCell>
                  </TableRow>
                  <TableRow className="bg-attention-quiet/40">
                    <TableCell className="font-medium">Intra-EU supplies</TableCell>
                    <TableCell data-numeric>0%</TableCell>
                    <TableCell className="text-risk-foreground">Needed</TableCell>
                    <TableCell className="text-right">
                      <Badge variant="attention"><TriangleAlert />Issue</Badge>
                    </TableCell>
                  </TableRow>
                  {/* Loading rows */}
                  <TableRow>
                    <TableCell>
                      <Skeleton className="h-3 w-40" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-3 w-10" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-3 w-14" />
                    </TableCell>
                    <TableCell className="flex justify-end">
                      <Skeleton className="h-4 w-12" />
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </div>
            <Grid>
              <Demo label="Editable cell — idle / hover (interactive)">
                <button className="flex w-full items-center rounded-md border border-transparent px-2 py-2 text-left text-sm hover:border-border-strong hover:bg-card">
                  Standard rate
                </button>
              </Demo>
              <Demo label="Editable cell — editing" pin>
                <Input defaultValue="Standard rate" className="h-9 border-brand" />
              </Demo>
              <Demo label="Editable cell — missing (required)" pin>
                <div className="flex w-full items-center rounded-md border border-risk-edge bg-risk-quiet px-2 py-2 text-sm text-risk-foreground">
                  Needed
                </div>
              </Demo>
            </Grid>
          </Section>

          {/* ── OVERLAYS & FEEDBACK ─────────────────────────────────────── */}
          <Section id="overlays" title="Overlays & feedback" kicker="Dialogs · tooltips · menus · toasts">
            <Grid>
              <Demo label="Confirm-with-reason (dialog)">
                <Dialog>
                  <DialogTrigger asChild>
                    <Button variant="outline" size="sm">
                      Open dialog
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Reason for removal</DialogTitle>
                      <DialogDescription>
                        Retained with the country record for audit purposes.
                      </DialogDescription>
                    </DialogHeader>
                    <Textarea
                      rows={3}
                      placeholder="e.g. superseded by the 2026 circular"
                    />
                    <DialogFooter>
                      <Button variant="ghost" size="sm">
                        Cancel
                      </Button>
                      <Button variant="destructive" size="sm">
                        Remove
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </Demo>
              <Demo label="Tooltip">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button variant="outline" size="sm">
                      Hover for tooltip
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>The source this value came from</TooltipContent>
                </Tooltip>
              </Demo>
              <Demo label="Popover">
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" size="sm">
                      Open popover
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="text-sm text-muted-foreground">
                    A small panel of supporting detail.
                  </PopoverContent>
                </Popover>
              </Demo>
              <Demo label="Dropdown menu (row actions)">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon-sm" aria-label="Actions">
                      <MoreHorizontal />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start">
                    <DropdownMenuItem>
                      <Eye /> View source
                    </DropdownMenuItem>
                    <DropdownMenuItem>
                      <Pencil /> Edit
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant="destructive">
                      <Trash2 /> Remove
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </Demo>
              <Demo label="Toasts">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => toast.success("Belgium updated")}
                >
                  Success
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    toast.error("Couldn't save", { description: "Try again in a moment." })
                  }
                >
                  Error
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => toast("Draft saved", { description: "Just now" })}
                >
                  Info
                </Button>
              </Demo>
            </Grid>
          </Section>

          {/* ── TABS ────────────────────────────────────────────────────── */}
          <Section id="tabs" title="Tabs" kicker="Default · underline">
            <Grid cols={2}>
              <Demo label="Segmented (shadcn)">
                <Tabs defaultValue="r" className="w-full">
                  <TabsList>
                    <TabsTrigger value="r">Return types</TabsTrigger>
                    <TabsTrigger value="b">Boxes</TabsTrigger>
                    <TabsTrigger value="x">Rules</TabsTrigger>
                  </TabsList>
                  <TabsContent value="r" className="pt-3 text-sm text-muted-foreground">
                    Return types content.
                  </TabsContent>
                </Tabs>
              </Demo>
              <Demo label="Underline (the product's dataset tabs)">
                <div className="flex gap-6 border-b border-border">
                  {["Form boxes", "Rates"].map((t, i) => (
                    <button
                      key={t}
                      className={`relative -mb-px pb-2 text-[13px] ${
                        i === 0
                          ? "text-foreground"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {t}
                      {i > 0 && (
                        <span className="ml-1.5 tabular-nums text-attention-foreground">
                          3
                        </span>
                      )}
                      {i === 0 && (
                        <span className="absolute -bottom-px left-0 h-px w-full bg-foreground" />
                      )}
                    </button>
                  ))}
                </div>
              </Demo>
            </Grid>
          </Section>

          {/* ── THE FIVE PRODUCT STATES ─────────────────────────────────── */}
          <Section id="product" title="The five product states" kicker="Every screen, five ways">
            <div className="grid gap-4 lg:grid-cols-5">
              {[
                {
                  k: "Empty",
                  d: "The picker + a preview of what the step asks.",
                  c: "border-border",
                },
                {
                  k: "Working",
                  d: "A live trail of what's being read. Screen stays usable.",
                  c: "border-brand-edge",
                },
                {
                  k: "Found",
                  d: "Results, each with its proof. Uncertain ones flagged.",
                  c: "border-settled-edge",
                },
                {
                  k: "Nothing / failed",
                  d: "Plain message, Retry, add-your-own stays live.",
                  c: "border-attention-edge",
                },
                {
                  k: "Clash",
                  d: "Two answers side by side; the expert picks and says why.",
                  c: "border-risk-edge",
                },
              ].map((s) => (
                <div key={s.k} className={`rounded-xl border ${s.c} bg-card p-4`}>
                  <h3 className="text-sm">{s.k}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{s.d}</p>
                </div>
              ))}
            </div>
          </Section>

            <footer className="border-t border-border pt-6 pb-10 text-xs text-muted-foreground">
              Fintua ATLAS · states catalog · built on shadcn + the Fintua tokens
            </footer>
          </div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}

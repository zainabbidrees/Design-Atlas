"use client";

/* A select with a search box, for lists that can grow long (the deadline models
   an admin keeps in Settings). Looks like the shadcn Select trigger and picks a
   single value from `options`. */

import { useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "cn";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import {
  Command,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
} from "@/components/ui/command";

export function SearchableSelect({
  id,
  value,
  onValueChange,
  options,
  placeholder,
  searchPlaceholder = "Search…",
  emptyText = "Nothing found.",
  ariaLabel,
}: {
  id?: string;
  value: string;
  onValueChange: (value: string) => void;
  /** Plain names, or { value, label } pairs when the stored value isn't the shown text. */
  options: readonly (string | { value: string; label: string })[];
  placeholder: string;
  searchPlaceholder?: string;
  emptyText?: string;
  ariaLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const opts = options.map((o) => (typeof o === "string" ? { value: o, label: o } : o));
  const selected = opts.find((o) => o.value === value)?.label ?? value;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          id={id}
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-label={ariaLabel}
          data-placeholder={value ? undefined : ""}
          className="flex h-8 w-full items-center justify-between gap-1.5 rounded-lg border border-input bg-transparent py-2 pr-2 pl-2.5 text-sm whitespace-nowrap outline-none transition-colors select-none focus-visible:ring-2 focus-visible:ring-ring/50 data-placeholder:text-muted-foreground dark:bg-input/30 dark:hover:bg-input/50"
        >
          <span className="line-clamp-1 text-left">{value ? selected : placeholder}</span>
          <ChevronDown className="pointer-events-none size-4 shrink-0 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-(--radix-popover-trigger-width) min-w-56 p-0"
      >
        {/* Substring match that also ignores whitespace, so "eop+" matches the
            stored "EOP + 2 Days" (which carries literal spaces around the +).
            Still a substring — not cmdk's fuzzy match, which lets "1 month" hit
            "14 months". */}
        <Command
          filter={(item, search) => {
            const squash = (s: string) => s.toLowerCase().replace(/\s+/g, "");
            return squash(item).includes(squash(search)) ? 1 : 0;
          }}
        >
          <CommandInput placeholder={searchPlaceholder} />
          <CommandList>
            <CommandEmpty>{emptyText}</CommandEmpty>
            <CommandGroup>
              {opts.map((o) => (
                <CommandItem
                  key={o.value}
                  value={o.label}
                  onSelect={() => {
                    onValueChange(o.value);
                    setOpen(false);
                  }}
                >
                  {o.label}
                  <Check className={cn("ml-auto size-4", o.value === value ? "opacity-100" : "opacity-0")} />
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

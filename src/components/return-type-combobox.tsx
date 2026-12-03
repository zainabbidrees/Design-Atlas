"use client";

/* Add a return type, constrained to the fixed catalogue. The free-text field is
   gone: a return type can only be one of the names in the master list (see
   src/lib/fixed-fields.ts), picked from a searchable list. Already-present
   returns are filtered out so the same one can't be added twice. */

import { useState } from "react";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";
import {
  Command,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
} from "@/components/ui/command";
import { RETURN_TYPES } from "@/lib/fixed-fields";

export function ReturnTypeCombobox({
  existing = [],
  options,
  onSelect,
  trigger,
  align = "start",
}: {
  /** Names already in the list — hidden from the options to avoid duplicates. */
  existing?: string[];
  /** The set of return types to offer. Defaults to the full master catalogue;
      pass the carried-forward set so a step only offers what it actually works
      on (the return types selected on Step 1), not every name that exists. */
  options?: readonly string[];
  onSelect: (name: string) => void;
  trigger: React.ReactNode;
  align?: "start" | "center" | "end";
}) {
  const [open, setOpen] = useState(false);
  const available = (options ?? RETURN_TYPES).filter((n) => !existing.includes(n));

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent align={align} className="w-[min(22rem,90vw)] p-0">
        <Command>
          <CommandInput placeholder="Search return types…" />
          <CommandList>
            <CommandEmpty>No return type found.</CommandEmpty>
            <CommandGroup>
              {available.map((name) => (
                <CommandItem
                  key={name}
                  value={name}
                  onSelect={() => {
                    onSelect(name);
                    setOpen(false);
                  }}
                >
                  {name}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

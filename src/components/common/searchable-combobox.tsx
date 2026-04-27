"use client";

import * as React from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

interface SearchableComboboxProps<T> {
  items: T[];
  value: string;
  onChange: (key: string, item: T | undefined) => void;
  getKey: (item: T) => string;
  getSearchText: (item: T) => string;
  renderItem: (item: T) => React.ReactNode;
  renderSelected?: (item: T) => React.ReactNode;
  placeholder?: string;
  emptyMessage?: string;
  searchPlaceholder?: string;
  className?: string;
  disabled?: boolean;
  "data-testid"?: string;
}

export function SearchableCombobox<T>({
  items,
  value,
  onChange,
  getKey,
  getSearchText,
  renderItem,
  renderSelected,
  placeholder = "Select",
  emptyMessage = "No matches",
  searchPlaceholder = "Search...",
  className,
  disabled,
  "data-testid": dataTestId,
}: SearchableComboboxProps<T>) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");

  const selected = React.useMemo(
    () => items.find((it) => getKey(it) === value),
    [items, value, getKey]
  );

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((it) => getSearchText(it).toLowerCase().includes(q));
  }, [items, query, getSearchText]);

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setQuery("");
      }}
    >
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          className={cn(
            "h-9 w-full justify-between text-sm font-normal",
            className
          )}
          data-testid={dataTestId}
        >
          <span
            className={cn(
              "truncate",
              !selected && "text-muted-foreground"
            )}
          >
            {selected
              ? (renderSelected ?? renderItem)(selected)
              : placeholder}
          </span>
          <ChevronsUpDown className="ml-2 h-3.5 w-3.5 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="p-0"
        align="start"
        style={{ width: "var(--radix-popover-trigger-width)" }}
      >
        <div className="p-2 border-b border-border">
          <Input
            placeholder={searchPlaceholder}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="h-8 text-sm"
            autoFocus
          />
        </div>
        <div className="max-h-60 overflow-y-auto p-1">
          {filtered.length === 0 ? (
            <div className="text-xs text-muted-foreground text-center py-4">
              {emptyMessage}
            </div>
          ) : (
            filtered.map((it) => {
              const k = getKey(it);
              const isSel = value === k;
              return (
                <button
                  key={k}
                  type="button"
                  className={cn(
                    "w-full text-left text-sm rounded-sm px-2 py-1.5 hover:bg-accent flex items-center justify-between gap-2",
                    isSel && "bg-accent"
                  )}
                  onClick={() => {
                    onChange(k, it);
                    setQuery("");
                    setOpen(false);
                  }}
                >
                  <span className="truncate flex-1">{renderItem(it)}</span>
                  {isSel && <Check className="h-3.5 w-3.5 shrink-0" />}
                </button>
              );
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

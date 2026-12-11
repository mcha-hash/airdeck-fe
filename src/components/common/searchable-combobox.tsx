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
  /**
   * 항목 단위 비활성 판정. 목록에서 빼지 않고 비활성으로 두는 쪽을 택할 때 쓴다
   * (제외하면 "왜 안 보이지" 가 되고, 해제 후 재선택하려는 사용자가 찾지 못한다).
   * 미지정이면 전 항목 활성 — 기존 사용처 동작 불변.
   */
  isItemDisabled?: (item: T) => boolean;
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
  isItemDisabled,
  "data-testid": dataTestId,
}: SearchableComboboxProps<T>) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");

  const selected = items.find((it) => getKey(it) === value);

  const q = query.trim().toLowerCase();
  const filtered = q
    ? items.filter((it) => getSearchText(it).toLowerCase().includes(q))
    : items;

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
        <div
          className="max-h-60 overflow-y-auto p-1"
          onWheel={(e) => e.stopPropagation()}
        >
          {filtered.length === 0 ? (
            <div className="text-xs text-muted-foreground text-center py-4">
              {emptyMessage}
            </div>
          ) : (
            filtered.map((it) => {
              const k = getKey(it);
              const isSel = value === k;
              const itemDisabled = isItemDisabled?.(it) ?? false;
              return (
                <button
                  key={k}
                  type="button"
                  disabled={itemDisabled}
                  data-testid="combobox-option"
                  data-value={k}
                  className={cn(
                    "w-full text-left text-sm rounded-sm px-2 py-1.5 flex items-center justify-between gap-2",
                    itemDisabled
                      ? "opacity-50 cursor-not-allowed"
                      : "hover:bg-accent",
                    isSel && "bg-accent"
                  )}
                  onClick={() => {
                    if (itemDisabled) return;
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

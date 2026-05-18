"use client";

import * as React from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

interface ComboboxHybridProps {
  value: string;
  onChange: (value: string) => void;
  options: readonly string[];
  placeholder?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
  className?: string;
  disabled?: boolean;
  id?: string;
  "data-testid"?: string;
}

export function ComboboxHybrid({
  value,
  onChange,
  options,
  placeholder,
  emptyMessage = "No matches",
  className,
  disabled,
  id,
  "data-testid": dataTestId,
}: ComboboxHybridProps) {
  const [open, setOpen] = React.useState(false);

  const q = value.trim().toLowerCase();
  const filtered = q
    ? options.filter((o) => o.toLowerCase().includes(q))
    : options;

  function handleInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    onChange(e.target.value);
    setOpen(true);
  }

  function handleSelect(option: string) {
    onChange(option);
    setOpen(false);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        {/* PopoverTrigger 는 div 래퍼를 감싸고, 실제 open 토글은 onFocus/chevron 으로 제어 */}
        <div className={cn("relative", className)}>
          <Input
            id={id}
            value={value}
            onChange={handleInputChange}
            onFocus={() => setOpen(true)}
            placeholder={placeholder}
            disabled={disabled}
            data-testid={dataTestId}
            className="h-9 text-sm pr-7"
            autoComplete="off"
          />
          <button
            type="button"
            aria-label="Toggle options"
            tabIndex={-1}
            disabled={disabled}
            onClick={(e) => {
              e.stopPropagation();
              setOpen((prev) => !prev);
            }}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground disabled:cursor-not-allowed"
          >
            <ChevronsUpDown className="h-3.5 w-3.5 opacity-50" />
          </button>
        </div>
      </PopoverTrigger>
      <PopoverContent
        className="p-1"
        align="start"
        style={{ width: "var(--radix-popover-trigger-width)" }}
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <div className="max-h-60 overflow-y-auto">
          {filtered.length === 0 ? (
            <div className="text-xs text-muted-foreground text-center py-4">
              {emptyMessage}
            </div>
          ) : (
            filtered.map((option) => {
              const isSelected = value === option;
              return (
                <button
                  key={option}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleSelect(option)}
                  className={cn(
                    "w-full text-left text-sm rounded-sm px-2 py-1.5 hover:bg-accent flex items-center justify-between gap-2",
                    isSelected && "bg-accent"
                  )}
                >
                  <span className="truncate flex-1">{option}</span>
                  {isSelected && <Check className="h-3.5 w-3.5 shrink-0" />}
                </button>
              );
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

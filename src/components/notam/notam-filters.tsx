"use client";

import * as React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { DatePickerHybrid } from "@/components/ui/custom/date-picker-hybrid";
import { Filter } from "lucide-react";
import { useLanguage } from "@/components/layout/language-provider";

export type NotamEffectiveMode = "now" | "today" | "date";

export interface NotamFilterValues {
  effectiveMode: NotamEffectiveMode;
  effectiveDate: string; // "YYYY-MM-DD" — effectiveMode==="date" 일 때만 사용
  inForce: boolean; // 취소·교체된 원본 제외 여부
  search: string; // ecode/notamNo 대상 단순 검색어
}

interface NotamFiltersBarProps {
  value: NotamFilterValues;
  onChange: (value: NotamFilterValues) => void;
}

export function NotamFiltersBar({ value, onChange }: NotamFiltersBarProps) {
  const { t } = useLanguage();

  return (
    <Card>
      <CardContent className="p-3 space-y-2">
        <div className="flex items-center gap-2 text-xs font-medium text-foreground">
          <Filter className="h-3.5 w-3.5" />
          <span>{t({ ko: "필터", en: "Filters" })}</span>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          {/* 유효시각 — 지금/오늘/날짜지정 */}
          <div className="flex-1 space-y-1" style={{ minWidth: "220px" }}>
            <Label className="text-xs font-medium text-muted-foreground">
              {t({ ko: "유효시각", en: "Effective at" })}
            </Label>
            <div className="flex items-center gap-1">
              <ToggleGroup
                type="single"
                variant="outline"
                value={value.effectiveMode}
                onValueChange={(v) => {
                  if (!v) return;
                  onChange({ ...value, effectiveMode: v as NotamEffectiveMode });
                }}
              >
                <ToggleGroupItem value="now" className="h-8 px-2 text-xs">
                  {t({ ko: "지금", en: "Now" })}
                </ToggleGroupItem>
                <ToggleGroupItem value="today" className="h-8 px-2 text-xs">
                  {t({ ko: "오늘", en: "Today" })}
                </ToggleGroupItem>
                <ToggleGroupItem value="date" className="h-8 px-2 text-xs">
                  {t({ ko: "날짜지정", en: "Date" })}
                </ToggleGroupItem>
              </ToggleGroup>
              {value.effectiveMode === "date" && (
                <DatePickerHybrid
                  value={value.effectiveDate}
                  onChange={(v) => onChange({ ...value, effectiveDate: v })}
                  className="h-8"
                />
              )}
            </div>
          </div>

          {/* in-force 토글 */}
          <div className="flex items-center gap-2 pb-1.5">
            <Switch
              id="notam-in-force"
              checked={value.inForce}
              onCheckedChange={(checked) => onChange({ ...value, inForce: checked })}
            />
            <Label
              htmlFor="notam-in-force"
              className="text-xs font-medium text-muted-foreground"
            >
              {t({ ko: "유효(in-force)만", en: "In-force only" })}
            </Label>
          </div>

          {/* 텍스트 검색 — ecode + notamNo */}
          <div className="flex-1 space-y-1" style={{ minWidth: "180px" }}>
            <Label
              htmlFor="notam-search"
              className="text-xs font-medium text-muted-foreground"
            >
              {t({ ko: "검색", en: "Search" })}
            </Label>
            <Input
              id="notam-search"
              placeholder={t({ ko: "NOTAM 번호 / 본문", en: "NOTAM No. / Text" })}
              value={value.search}
              onChange={(e) => onChange({ ...value, search: e.target.value })}
              className="h-8 text-sm"
            />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

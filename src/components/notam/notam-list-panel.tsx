"use client";

import * as React from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Megaphone,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/layout/language-provider";
import { summarizeAipNotam } from "@/lib/notam-geo";
import { decodeNotam, NOTAM_FIELD_LABELS, type Bilingual } from "@/lib/notam-decode";
import type { AipNotam } from "@/services/weather";
import {
  NotamFiltersBar,
  type NotamFilterValues,
} from "@/components/notam/notam-filters";

interface NotamListPanelProps {
  location: string | null;
  items: AipNotam[];
  filters: NotamFilterValues;
  onFilterChange: (value: NotamFilterValues) => void;
  onBack: () => void;
  isLoading?: boolean;
  isError?: boolean;
  onRetry?: () => void;
}

// 항목표 1개 행. label 은 이중언어, value 는 없으면 행 자체를 생략.
interface DetailRow {
  label: Bilingual;
  value: React.ReactNode;
}

function buildDetailRows(item: AipNotam, t: (b: Bilingual) => string): DetailRow[] {
  const d = decodeNotam(item.fullText, item.qcodeMean);
  const rows: DetailRow[] = [];

  rows.push({
    label: NOTAM_FIELD_LABELS.notamNo,
    value: (
      <span className="flex flex-wrap items-center gap-2">
        <span className="font-mono font-semibold">{d.notamNo}</span>
        {d.kind && (
          <Badge variant="outline" className="text-xs h-5 px-1.5">
            {t(d.kind)}
          </Badge>
        )}
        {d.supersedes && (
          <span className="text-xs text-muted-foreground">→ {d.supersedes}</span>
        )}
      </span>
    ),
  });

  if (d.fir) {
    rows.push({
      label: NOTAM_FIELD_LABELS.fir,
      value: (
        <span>
          {t(d.fir)}
          {item.fir && (
            <span className="font-mono text-xs text-muted-foreground ml-1">
              ({item.fir})
            </span>
          )}
        </span>
      ),
    });
  }
  if (d.qcode) {
    rows.push({
      label: NOTAM_FIELD_LABELS.qcode,
      value: (
        <span className="font-mono text-xs">
          {d.qcode}
          {d.qcodeMean ? ` · ${d.qcodeMean}` : ""}
        </span>
      ),
    });
  }
  if (d.traffic) {
    rows.push({ label: NOTAM_FIELD_LABELS.traffic, value: t(d.traffic) });
  }
  if (d.purpose) {
    rows.push({ label: NOTAM_FIELD_LABELS.purpose, value: t(d.purpose) });
  }
  if (d.scope) {
    rows.push({ label: NOTAM_FIELD_LABELS.scope, value: t(d.scope) });
  }
  if (d.altitude) {
    rows.push({
      label: NOTAM_FIELD_LABELS.altitude,
      value: <span className="font-mono">{d.altitude}</span>,
    });
  }
  if (d.location) {
    rows.push({
      label: NOTAM_FIELD_LABELS.location,
      value: <span className="font-mono">{d.location}</span>,
    });
  }
  if (d.from || d.to) {
    rows.push({
      label: NOTAM_FIELD_LABELS.effective,
      value: (
        <span className="font-mono text-xs">
          {d.from}
          {d.from && d.to ? " ~ " : ""}
          {d.to}
        </span>
      ),
    });
  }
  if (d.schedule) {
    rows.push({
      label: NOTAM_FIELD_LABELS.schedule,
      value: <span className="whitespace-pre-wrap">{d.schedule}</span>,
    });
  }
  if (d.body) {
    rows.push({
      label: NOTAM_FIELD_LABELS.body,
      value: <span className="whitespace-pre-wrap">{d.body}</span>,
    });
  }

  return rows;
}

// "GND–UNL"(지표~무제한) 은 실질적 고도 제한이 없는 기본값 — 실측 RKSI 85건 중 82건(96%)이
// 해당해 목록 카드에서는 노출 가치가 낮다. 실제 제한이 있을 때만 보여준다.
const UNRESTRICTED_ALTITUDE = "GND–UNL";

export function NotamListPanel({
  location,
  items,
  filters,
  onFilterChange,
  onBack,
  isLoading,
  isError,
  onRetry,
}: NotamListPanelProps) {
  const { t } = useLanguage();
  const summaries = React.useMemo(() => items.map(summarizeAipNotam), [items]);
  const [selectedNotamNo, setSelectedNotamNo] = React.useState<string | null>(null);

  // 공항을 바꾸면 상세 뷰를 벗어나 목록으로 복귀한다.
  React.useEffect(() => {
    setSelectedNotamNo(null);
  }, [location]);

  const selectedIndex = selectedNotamNo
    ? summaries.findIndex((s) => s.notamId === selectedNotamNo)
    : -1;
  const selectedItem = selectedIndex >= 0 ? items[selectedIndex] : null;

  if (selectedItem) {
    const rows = buildDetailRows(selectedItem, t);
    return (
      <div className="h-full min-h-0 flex flex-col p-4 gap-3 overflow-hidden bg-card/30">
        <div className="flex-none flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            className="h-8 px-2 -ml-2"
            onClick={() => setSelectedNotamNo(null)}
          >
            <ChevronLeft className="h-4 w-4 mr-1" />
            {t({ ko: "뒤로", en: "Back" })}
          </Button>
          <span className="font-mono text-sm font-semibold">
            {selectedItem.notamNo}
          </span>
        </div>
        <ScrollArea className="flex-1 min-h-0 pr-4">
          <div className="space-y-3">
            <blockquote className="rounded-md border border-border bg-muted/30 p-3 text-xs font-mono whitespace-pre-wrap text-muted-foreground">
              {selectedItem.fullText}
            </blockquote>
            <div className="border border-border rounded-lg overflow-hidden">
              <table className="w-full text-sm">
                <tbody>
                  {rows.map((r, i) => (
                    <tr
                      key={i}
                      className={i < rows.length - 1 ? "border-b border-border" : ""}
                    >
                      <td className="px-3 py-2 w-32 align-top font-semibold text-muted-foreground whitespace-nowrap">
                        {t(r.label)}
                      </td>
                      <td className="px-3 py-2 align-top">{r.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </ScrollArea>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 h-full bg-muted/10">
        <div
          className="text-center text-muted-foreground"
          data-testid="notam-items-loading"
        >
          <Loader2 className="h-6 w-6 mx-auto mb-3 animate-spin" />
          <p className="text-sm">{t({ ko: "불러오는 중…", en: "Loading…" })}</p>
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 h-full bg-muted/10">
        <div
          className="text-center text-muted-foreground"
          data-testid="notam-items-error"
        >
          <AlertTriangle className="h-10 w-10 mx-auto mb-3 text-destructive" />
          <p className="text-sm mb-3">
            {t({ ko: "목록을 불러오지 못했습니다.", en: "Failed to load list." })}
          </p>
          {onRetry ? (
            <Button size="sm" variant="outline" onClick={onRetry}>
              {t({ ko: "다시 시도", en: "Retry" })}
            </Button>
          ) : null}
        </div>
      </div>
    );
  }

  if (!location) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 h-full bg-muted/10">
        <div className="text-center text-muted-foreground">
          <Megaphone className="h-12 w-12 mx-auto mb-3 opacity-50" />
          <p className="text-sm font-medium mb-2">
            {t({ ko: "선택된 공항 없음", en: "No Airport Selected" })}
          </p>
          <p className="text-xs">
            {t({
              ko: "좌측 목록에서 공항을 선택하세요",
              en: "Select an airport from the list",
            })}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full min-h-0 flex flex-col p-4 gap-3 overflow-hidden bg-card/30">
      <div className="flex-none space-y-2">
        <NotamFiltersBar value={filters} onChange={onFilterChange} />
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 -ml-2"
              onClick={onBack}
            >
              <ChevronLeft className="h-4 w-4 mr-1" />
              {t({ ko: "공항 목록으로", en: "Airport List" })}
            </Button>
            <h2 className="text-sm font-semibold font-mono">{location}</h2>
          </div>
          <span className="text-xs text-muted-foreground">
            {t({ ko: `총 ${summaries.length}건`, en: `${summaries.length} total` })}
          </span>
        </div>
      </div>
      <ScrollArea className="flex-1 min-h-0 pr-4">
        <div className="space-y-2">
          {summaries.length === 0 ? (
            <Card className="p-8">
              <div
                className="text-center text-muted-foreground"
                data-testid="notam-items-empty"
              >
                <Megaphone className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p className="text-sm">
                  {t({
                    ko: "조건에 맞는 NOTAM이 없습니다",
                    en: "No NOTAMs match the filters",
                  })}
                </p>
              </div>
            </Card>
          ) : (
            summaries.map((n, i) => (
              <Card
                key={`${n.notamId}-${i}`}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedNotamNo(n.notamId)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setSelectedNotamNo(n.notamId);
                  }
                }}
                className="p-3 flex items-start gap-2 cursor-pointer outline-none transition-all hover:border-primary/60 hover:shadow-sm focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]"
                data-testid="notam-item"
              >
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {n.level === "warn" && (
                      <AlertTriangle className="h-3.5 w-3.5 text-destructive shrink-0" />
                    )}
                    <span className="font-mono text-sm font-semibold">{n.notamId}</span>
                    {n.effective && (
                      <span className="text-xs font-medium text-foreground">
                        {n.effective}
                      </span>
                    )}
                    <Badge
                      variant="outline"
                      className={cn(
                        "text-xs h-5 px-1.5 ml-auto",
                        n.level === "warn"
                          ? "bg-destructive/10 text-destructive border-destructive/20"
                          : "bg-info/10 text-info border-info/20",
                      )}
                    >
                      {n.level === "warn"
                        ? t({ ko: "경고", en: "WARN" })
                        : t({ ko: "정보", en: "INFO" })}
                    </Badge>
                  </div>
                  {n.category && (
                    <p
                      className="text-xs text-muted-foreground truncate"
                      title={n.category}
                    >
                      {n.category}
                    </p>
                  )}
                  {n.text && (
                    <p className="text-sm line-clamp-2 break-words leading-snug">
                      {n.text.trim()}
                    </p>
                  )}
                  {n.altitude && n.altitude !== UNRESTRICTED_ALTITUDE && (
                    <p className="text-xs text-muted-foreground font-mono">
                      ALT {n.altitude}
                    </p>
                  )}
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0 mt-1" />
              </Card>
            ))
          )}
        </div>
      </ScrollArea>
    </div>
  );
}

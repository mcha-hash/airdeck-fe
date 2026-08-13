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
import { L } from "@/lib/i18n/common";

interface NotamListPanelProps {
  location: string | null;
  items: AipNotam[];
  onBack: () => void;
  /** 상세로 연 NOTAM 번호(목록으로 돌아가면 null) — 지도 공역 강조 연동용. */
  onActiveNotamChange?: (notamNo: string | null) => void;
  /** 목록 항목 호버 — 지도에서 그 공역만 미리 강조. */
  onHoverNotam?: (notamNo: string | null) => void;
  isLoading?: boolean;
  isError?: boolean;
  onRetry?: () => void;
}

// 항목표 1개 행. label 은 이중언어, value 는 없으면 행 자체를 생략.
interface DetailRow {
  label: Bilingual;
  value: React.ReactNode;
}

// Q라인 3축(비행방식·목적·적용범위) 값 — 원문 글자를 앞세우고 해석문을 잇는다.
// 해석문만 두면 위 blockquote 원문의 어느 글자에서 나온 값인지 대조할 수 없다.
function codedValue(code: string, meaning: string) {
  return (
    <span>
      <span className="font-mono text-xs text-muted-foreground">{code}</span>
      {" · "}
      {meaning}
    </span>
  );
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
          {d.qcodeMean ? ` · ${t(d.qcodeMean)}` : ""}
        </span>
      ),
    });
  }
  if (d.traffic) {
    rows.push({
      label: NOTAM_FIELD_LABELS.traffic,
      value: codedValue(d.trafficCode, t(d.traffic)),
    });
  }
  if (d.purpose) {
    rows.push({
      label: NOTAM_FIELD_LABELS.purpose,
      value: codedValue(d.purposeCode, t(d.purpose)),
    });
  }
  if (d.scope) {
    rows.push({
      label: NOTAM_FIELD_LABELS.scope,
      value: codedValue(d.scopeCode, t(d.scope)),
    });
  }
  if (d.altitude) {
    rows.push({
      label: NOTAM_FIELD_LABELS.altitude,
      value: <span className="font-mono">{t(d.altitude)}</span>,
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
  onBack,
  onActiveNotamChange,
  onHoverNotam,
  isLoading,
  isError,
  onRetry,
}: NotamListPanelProps) {
  const { t } = useLanguage();
  const summaries = React.useMemo(() => items.map(summarizeAipNotam), [items]);
  const [selectedNotamNo, setSelectedNotamNo] = React.useState<string | null>(null);
  // 선택·호버 변경을 부모(지도 강조)에 알린다. 콜백 identity 로 effect 가 재실행되지
  // 않게 ref 로 잡는다.
  const onActiveChangeRef = React.useRef(onActiveNotamChange);
  const onHoverRef = React.useRef(onHoverNotam);
  React.useEffect(() => {
    onActiveChangeRef.current = onActiveNotamChange;
    onHoverRef.current = onHoverNotam;
  });

  // 공항을 바꾸면 상세 뷰를 벗어나 목록으로 복귀한다. 이때 카드가 통째로 교체되므로
  // 남아 있던 호버 상태도 함께 정리한다(아래 selectedNotamNo effect 와 같은 이유).
  React.useEffect(() => {
    setSelectedNotamNo(null);
    onHoverRef.current?.(null);
  }, [location]);

  React.useEffect(() => {
    onActiveChangeRef.current?.(selectedNotamNo);
    // 카드를 클릭하면 그 카드가 언마운트돼 mouseleave 가 오지 않는다 — 지도에 호버
    // 강조가 고착되지 않도록 여기서 해제한다.
    onHoverRef.current?.(null);
  }, [selectedNotamNo]);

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
        <ScrollArea className="flex-1 min-h-0 pr-4 [&>[data-slot=scroll-area-viewport]>div]:!block">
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
              {t(L.retry)}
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
              ko: "공항 목록에서 선택하거나 지도에서 공역을 클릭하세요",
              en: "Select an airport from the list or click an airspace on the map",
            })}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full min-h-0 flex flex-col p-4 gap-3 overflow-hidden bg-card/30">
      <div className="flex-none space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            {/* 모바일 드릴다운 복귀용 — 데스크톱 3분할에서는 공항 리스트가 옆에 보인다.
                notam/page.tsx 의 isMobileView(1024px) 분기와 짝을 맞춰야 하므로 lg:hidden. */}
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 -ml-2 lg:hidden"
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
      {/* 뷰포트 내부 div 가 display:table 이라 폭이 콘텐츠에 끌려간다(카드 truncate 무력화)
          → block 으로 강제. schedule-list-panel 과 동일 처리. */}
      <ScrollArea className="flex-1 min-h-0 pr-4 [&>[data-slot=scroll-area-viewport]>div]:!block">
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
                // 호버·포커스 → 지도에서 그 공역만 미리 강조(카메라는 안 움직인다).
                onMouseEnter={() => onHoverNotam?.(n.notamId)}
                onMouseLeave={() => onHoverNotam?.(null)}
                onFocus={() => onHoverNotam?.(n.notamId)}
                onBlur={() => onHoverNotam?.(null)}
                // Card 기본 클래스에 flex-col 이 있어 flex-row 로 명시해야 가로 배치가 된다.
                // (열 방향 + items-start 면 자식 폭이 콘텐츠에 맞춰 줄어 배지·화살표가 어긋난다)
                className="p-3 flex flex-row items-start gap-2 cursor-pointer outline-none transition-all hover:border-primary/60 hover:shadow-sm focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]"
                data-testid="notam-item"
              >
                <div className="flex-1 min-w-0 space-y-1.5">
                  {/* 배지는 항상 우측 끝. ml-auto 는 줄바꿈·컨테이너 폭에 따라 위치가
                      흔들려서, 좌측 그룹(flex-1)과 배지(shrink-0)로 구조를 고정한다. */}
                  <div className="flex items-start gap-2">
                    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
                      {n.level === "warn" && (
                        <AlertTriangle className="h-3.5 w-3.5 text-destructive shrink-0" />
                      )}
                      <span className="font-mono text-sm font-semibold">
                        {n.notamId}
                      </span>
                      {n.effective && (
                        <span className="text-xs font-medium text-foreground">
                          {n.effective}
                        </span>
                      )}
                    </div>
                    <Badge
                      variant="outline"
                      className={cn(
                        "text-xs h-5 px-1.5 shrink-0",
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

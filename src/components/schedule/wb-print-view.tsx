"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { Printer, ArrowLeft } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { useLanguage } from "@/components/layout/language-provider";
import { useScheduleDetail } from "@/services/schedule";
import { useAircraftList } from "@/services/aircraft";
import { useWeightBalance } from "@/services/weight-balance";
import {
  getVariantByReg,
  AW139_VARIANTS,
  type AircraftVariant,
} from "@/lib/wb-aircraft-data";
import {
  calculateWb,
  type WbResult,
} from "@/lib/wb-calculator";
import { WbManifestPrintView } from "@/components/documentation/wb/wb-manifest-print-view";

interface Props {
  scheduleId: string;
  /** Dialog 모드에서 부모 close 핸들러. 미제공 시 "닫기" 버튼 숨김. */
  onClose?: () => void;
  /** PDF 파일명 자동 증가 인덱스 (동일 schedule N번째 PDF). 미지정 시 1. */
  nextPdfIndex?: number;
}

// 인쇄 파일명 안전 문자 변환
function safe(s: string): string {
  return s.replace(/[^A-Za-z0-9_-]/g, "-");
}

function nowKst(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())} KST`;
}

export function WbPrintView({ scheduleId, onClose, nextPdfIndex = 1 }: Props) {
  const { t } = useLanguage();

  // 스케줄 및 항공기 정보 로드
  const scheduleQuery = useScheduleDetail(scheduleId);
  const aircraftsQuery = useAircraftList({});
  // BE W&B 데이터 — 404 (미생성) 는 retry:false 이므로 정상 케이스로 처리
  const wbQuery = useWeightBalance(scheduleId);

  // isPrinting: body portal 인쇄 div 마운트 여부
  const [isPrinting, setIsPrinting] = React.useState(false);

  const isLoading =
    scheduleQuery.isPending || aircraftsQuery.isPending || wbQuery.isPending;

  const schedule = scheduleQuery.data;
  const aircrafts = aircraftsQuery.data ?? [];
  const wb = wbQuery.data;

  // ── variant 결정 ──────────────────────────────────────────────────────────
  // 스케줄의 aircraftId(등록기호) 로 variant 매칭.
  // 동일 등록기호에 여러 variant 가 있을 수 있으나 운영상 단일 variant 를 사용하므로 [0] 선택.
  // 매칭 실패 시 AW139_VARIANTS[0] 을 fallback 으로 사용.
  // React Compiler 자동 메모이제이션 사용 — 수동 useMemo 미사용.
  const aircraftId = schedule?.aircraftId;
  const variant: AircraftVariant =
    aircraftId
      ? (getVariantByReg(aircraftId)[0] ?? AW139_VARIANTS[0])
      : AW139_VARIANTS[0];

  // ── WbResult 도출 ─────────────────────────────────────────────────────────
  // BE W&B 응답의 load.fuelKg / load.baggageKg 를 입력으로 사용.
  // paxFwd/paxMid/paxAft 는 BE 스키마에 저장되지 않으므로 0 기본값.
  // flightDate 는 스케줄 날짜 사용.
  // React Compiler 자동 메모이제이션 사용 — 수동 useMemo 미사용.
  const wbFlightDate =
    schedule?.flightDate ?? new Date().toISOString().slice(0, 10);
  const result: WbResult | null = (() => {
    if (!variant) return null;
    return calculateWb(variant, {
      paxFwd: 0,
      paxMid: 0,
      paxAft: 0,
      baggageKg: wb?.load?.baggageKg ?? 0,
      fuelKg: wb?.load?.fuelKg ?? 0,
      flightDate: wbFlightDate,
    });
  })();

  // 인쇄 버튼 핸들러 — portal 마운트 후 window.print() 실행
  function handlePrint() {
    if (!schedule || !result) return;
    setIsPrinting(true);

    // PDF 파일명 = document.title — Chrome/Edge 의 "PDF 로 저장" 기본 파일명.
    // 포맷: WB_{scheduleNo}_{flightDate}_{N}.pdf
    const originalTitle = document.title;
    const scheduleNo = schedule.scheduleNo ?? scheduleId;
    const flightDate = schedule.flightDate ?? "";
    const base = flightDate
      ? `WB_${safe(scheduleNo)}_${safe(flightDate)}`
      : `WB_${safe(scheduleNo)}`;
    const filename = `${base}_${nextPdfIndex}`;
    document.title = filename;

    // 다음 렌더 사이클에 portal 이 DOM 에 마운트된 뒤 print 호출
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const cleanup = () => {
          setIsPrinting(false);
          document.title = originalTitle;
          window.removeEventListener("afterprint", cleanup);
        };
        window.addEventListener("afterprint", cleanup);
        window.print();
      });
    });
  }

  if (isLoading) {
    return (
      <div className="p-8 space-y-3 max-w-[900px] mx-auto">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (!schedule) {
    return (
      <div className="flex items-center justify-center min-h-[300px] p-8 text-center">
        <p className="text-sm text-muted-foreground">
          {t({ ko: "스케줄을 찾을 수 없습니다.", en: "Schedule not found." })}
        </p>
      </div>
    );
  }

  // W&B 가 아직 생성되지 않은 경우 (404) — 안내 분기
  if (!wb) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[300px] p-8 text-center gap-4">
        <div>
          <p className="text-sm font-semibold text-foreground mb-2">
            {t({
              ko: "W&B 데이터가 없습니다.",
              en: "No W&B data available.",
            })}
          </p>
          <p className="text-xs text-muted-foreground">
            {t({
              ko: "이 스케줄에 대한 W&B 가 아직 생성되지 않았습니다. W&B 탭에서 저장 후 다시 시도해 주세요.",
              en: "No W&B has been created for this schedule yet. Please save the W&B tab first.",
            })}
          </p>
        </div>
        {onClose && (
          <Button variant="outline" size="sm" onClick={onClose}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            {t({ ko: "닫기", en: "Close" })}
          </Button>
        )}
      </div>
    );
  }

  // variant 나 result 가 없는 이례적 케이스 방어
  if (!variant || !result) {
    return (
      <div className="flex items-center justify-center min-h-[300px] p-8 text-center">
        <p className="text-sm text-muted-foreground">
          {t({
            ko: "W&B 계산에 필요한 항공기 데이터가 없습니다.",
            en: "Aircraft variant data is missing for W&B calculation.",
          })}
        </p>
      </div>
    );
  }

  const printedAt = nowKst();

  // WbManifestPrintView 에 전달할 props — aircrafts 마스터에서 모델명 참조 (현재 미사용)
  void aircrafts;

  return (
    <>
      {/* ── 글로벌 인쇄 CSS — portal 방식 ── */}
      <style jsx global>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 0;
          }

          /* 모든 앱 UI 숨김 */
          body > *:not(#wb-print-portal) {
            display: none !important;
          }

          /* portal div 자체는 block */
          #wb-print-portal {
            display: block !important;
            width: 210mm !important;
            margin: 0 !important;
            padding: 0 !important;
            background: white !important;
          }

          * {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
            box-sizing: border-box !important;
          }
        }
      `}</style>

      {/* ── Dialog 내부 화면 미리보기 ── */}
      <div className="flex flex-col h-full bg-card/50">
        {/* 헤더 액션 — FlightplanPrintView 와 동일 레이아웃 */}
        <div className="flex-none p-4 border-b border-border flex justify-between items-center bg-background">
          <div className="flex flex-col">
            <h2 className="text-xl font-bold tracking-tight">
              {t({ ko: "W&B 인쇄 미리보기", en: "W&B Print Preview" })}
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              {schedule.scheduleNo ?? "-"}
              {" · "}
              {t({ ko: "인쇄일시", en: "Printed at" })}: {printedAt}
            </p>
          </div>
          <div className="flex gap-2">
            {onClose && (
              <Button variant="outline" size="sm" onClick={onClose}>
                <ArrowLeft className="mr-2 h-4 w-4" />
                {t({ ko: "닫기", en: "Close" })}
              </Button>
            )}
            <Button variant="default" size="sm" onClick={handlePrint}>
              <Printer className="mr-2 h-4 w-4" />
              {t({ ko: "인쇄 / PDF로 저장", en: "Print / Save as PDF" })}
            </Button>
          </div>
        </div>

        {/* 스크롤 미리보기 영역 */}
        <div className="flex-1 min-h-0 relative">
          <ScrollArea className="h-full w-full">
            {/* A4 비율 카드 — 화면 전용 */}
            <div className="my-6 mx-auto w-[210mm] min-h-[297mm] bg-white border border-border/60 shadow-sm rounded-xl overflow-hidden">
              {/* 기존 WbManifestPrintView 재사용 — variant/result/flightDate/scheduleNo 주입 */}
              <WbManifestPrintView
                variant={variant}
                result={result}
                flightDate={schedule.flightDate ?? new Date().toISOString().slice(0, 10)}
                scheduleNo={schedule.scheduleNo ?? undefined}
              />
            </div>
          </ScrollArea>
        </div>
      </div>

      {/* ── 인쇄 전용 Portal — body 직속 마운트, 화면엔 hidden ── */}
      {isPrinting &&
        typeof window !== "undefined" &&
        createPortal(
          <div id="wb-print-portal" style={{ display: "none" }}>
            <WbManifestPrintView
              variant={variant}
              result={result}
              flightDate={
                schedule.flightDate ?? new Date().toISOString().slice(0, 10)
              }
              scheduleNo={schedule.scheduleNo ?? undefined}
            />
          </div>,
          document.body,
        )}
    </>
  );
}

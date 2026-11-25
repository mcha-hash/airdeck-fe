"use client";

import type { MessageKey, Msg } from "@/lib/i18n";
import * as React from "react";
import { usePathname, useRouter } from "@/lib/navigation";
import {
  Calendar,
  CalendarClock,
  Crosshair,
  FileText,
  Kanban,
  LayoutDashboard,
  Megaphone,
  UserCheck,
  X,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useLanguage } from "./language-provider";
import { SHORTCUT_EVENTS } from "./keyboard-shortcuts";
import { DemoSpotlight } from "./demo-spotlight";

// 시연 흐름 바 — Shift+D 로만 열리는 시연 진행자 전용 도구.
// 평상시에는 렌더되지 않으므로 일반 사용자 화면에 노출되지 않는다.
//
// 단계 순서는 업무 흐름을 따른다: 접수 → 편성 → 자원(기체·승무원) → 항공고시보 →
// 운항 문서 → 대시보드. 대시보드를 마지막에 두어 "매일 아침 여기서 다시
// 시작한다" 로 닫는다.
//
// caption·points 는 **그 화면에 실제로 있는 것만** 적는다. 다른 화면에 있는 기능을
// 여기에 적으면 청중이 없는 것을 찾게 된다.
// 라벨과 아이콘은 LNB(app-lnb.tsx)의 것을 재사용한다 — 같은 화면을 두 이름으로
// 부르지 않기 위함이다. 단 "운항 문서" 는 예외로 LNB 에 대응 항목이 없다 — 문서
// 화면들은 목록·버전·PDF 구조가 동일해 브리핑·운항일지를 따로 두면 같은 설명이
// 반복될 뿐이라 한 단계로 묶었다.

type LangMap = Msg;

type DemoPoint = {
  // 키 문자열을 React key 로도 쓰므로 { key } 형태로 고정
  label: { key: MessageKey };
  /**
   * 배지를 눌렀을 때 카드에 뜨는 한 줄 설명 — 이 기능이 무엇을 자동으로 해주는지.
   * 청중이 함께 보므로 caption 과 같은 기준으로 쓴다(발표자 지시 금지).
   * 지목 대상이 없는 배지도 이것만으로 눌러서 설명할 수 있어야 하므로 필수다.
   */
  detail: LangMap;
  /**
   * 이 지점을 스포트라이트로 지목할 CSS 셀렉터.
   * 화면에 시연 전용 속성을 새로 심지 않고, 이미 있는 data-testid 와 공용
   * 컴포넌트(ResizablePanel 등)에 준비된 data-demo-region 을 재사용한다.
   * 생략하면(=화면 전체가 이미 그 내용이라 부분 강조가 무의미한 경우)
   * 배지는 지금처럼 비활성 텍스트로 남는다.
   *
   * 정의 여부가 배지 모양도 정한다 — 있으면 알약(pill) 모양 + 크로스헤어
   * 아이콘으로 "누르면 화면 위치를 짚어준다"는 것을 미리 알려준다. 대상이
   * 그 순간 실제로 DOM 에 있는지는 클릭해봐야 알 수 있으므로(스크롤·패널
   * 접힘 등으로 없을 수 있음), 이 표시는 "짚어줄 수 있음"이지 "반드시
   * 짚어준다"는 보장이 아니다 — 대상이 없으면 기존처럼 카드 하단 텍스트로
   * 자연스럽게 대체된다(handlePointClick 의 spotlightFound 판정).
   */
  target?: string;
};

type DemoStep = {
  title: LangMap;
  href: string;
  icon: React.ReactNode;
  /**
   * 화면 전환 시 함께 노출되는 설명.
   * 시연 중에는 청중도 이 문구를 보게 되므로, 발표자에게 주는 지시가 아니라
   * **청중에게 보여주는 화면 설명**으로만 작성한다.
   * 진행 지시·주의사항 등 내부 사정은 여기에 절대 넣지 않는다.
   */
  caption: LangMap;
  /** 이 화면에서 볼 것 — 설명과 같은 기준(청중용)으로 작성한다. */
  points: DemoPoint[];
};

const DEMO_STEPS: DemoStep[] = [
  {
    title: { key: "layout.demo-flow-bar.title" },
    href: "/charter-reservation",
    icon: <Calendar className="size-5" />,
    caption: { key: "layout.demo-flow-bar.caption" },
    points: [
      {
        label: { key: "layout.demo-flow-bar.label" },
        detail: { key: "layout.demo-flow-bar.detail" },
        target: '[data-demo-region="charter-intake"]',
      },
      {
        label: { key: "layout.demo-flow-bar.label_2" },
        detail: { key: "layout.demo-flow-bar.detail_2" },
        target: '[data-demo-region="charter-schedule-add"]',
      },
      {
        label: { key: "layout.demo-flow-bar.label_3" },
        detail: { key: "layout.demo-flow-bar.detail_3" },
        target: '[data-testid="reservation-status-cards"]',
      },
    ],
  },
  {
    title: { key: "layout.demo-flow-bar.title_2" },
    href: "/schedule",
    icon: <CalendarClock className="size-5" />,
    caption: { key: "layout.demo-flow-bar.caption_2" },
    points: [
      {
        label: { key: "layout.demo-flow-bar.label_4" },
        detail: { key: "layout.demo-flow-bar.detail_4" },
        target: '[data-testid="bulk-confirm-day-button"]',
      },
      {
        label: { key: "layout.demo-flow-bar.label_5" },
        detail: { key: "layout.demo-flow-bar.detail_5" },
        target: '[data-testid="crew-auto-assign-day-button"]',
      },
      {
        label: { key: "layout.demo-flow-bar.label_6" },
        detail: { key: "layout.demo-flow-bar.detail_6" },
        target: '[data-testid="schedule-row-trip-candidate-chip"]',
      },
      {
        label: { key: "layout.demo-flow-bar.label_7" },
        detail: { key: "layout.demo-flow-bar.detail_7" },
        target: '[data-demo-region="schedule-documents"]',
      },
      {
        label: { key: "layout.demo-flow-bar.label_8" },
        detail: { key: "layout.demo-flow-bar.detail_8" },
        target: '[data-demo-region="schedule-ops-tab"]',
      },
      {
        label: { key: "layout.demo-flow-bar.label_9" },
        detail: { key: "layout.demo-flow-bar.detail_9" },
        target: '[data-testid="create-daily-flight-log-button"]',
      },
    ],
  },
  {
    title: { key: "layout.demo-flow-bar.title_3" },
    href: "/fleet-schedule",
    icon: <Kanban className="size-5" />,
    caption: { key: "layout.demo-flow-bar.caption_3" },
    // target 없음: 이 화면은 타임라인 자체가 화면 전체라 지목할 부분 영역이 없다.
    points: [
      {
        label: { key: "layout.demo-flow-bar.label_10" },
        detail: { key: "layout.demo-flow-bar.detail_10" },
      },
      {
        label: { key: "layout.demo-flow-bar.label_11" },
        detail: { key: "layout.demo-flow-bar.detail_11" },
      },
      {
        label: { key: "layout.demo-flow-bar.label_12" },
        detail: { key: "layout.demo-flow-bar.detail_12" },
      },
    ],
  },
  {
    title: { key: "layout.demo-flow-bar.title_4" },
    href: "/crew-schedule",
    icon: <UserCheck className="size-5" />,
    caption: { key: "layout.demo-flow-bar.caption_4" },
    // target 없음: 이 화면도 타임라인 자체가 화면 전체라 지목할 부분 영역이 없다.
    points: [
      {
        label: { key: "layout.demo-flow-bar.label_13" },
        detail: { key: "layout.demo-flow-bar.detail_13" },
      },
      {
        label: { key: "layout.demo-flow-bar.label_14" },
        detail: { key: "layout.demo-flow-bar.detail_14" },
      },
      {
        label: { key: "layout.demo-flow-bar.label_15" },
        detail: { key: "layout.demo-flow-bar.detail_15" },
      },
      {
        label: { key: "layout.demo-flow-bar.label_16" },
        detail: { key: "layout.demo-flow-bar.detail_16" },
      },
    ],
  },
  {
    title: { key: "layout.demo-flow-bar.title_5" },
    href: "/notam",
    icon: <Megaphone className="size-5" />,
    caption: { key: "layout.demo-flow-bar.caption_5" },
    points: [
      {
        label: { key: "layout.demo-flow-bar.label_17" },
        detail: { key: "layout.demo-flow-bar.detail_17" },
        target: '[data-demo-region="notam-search"]',
      },
      {
        label: { key: "layout.demo-flow-bar.label_18" },
        detail: { key: "layout.demo-flow-bar.detail_18" },
        target: '[data-demo-region="panel-left"]',
      },
    ],
  },
  {
    title: { key: "layout.demo-flow-bar.title_6" },
    href: "/documentation/briefing",
    icon: <FileText className="size-5" />,
    caption: { key: "layout.demo-flow-bar.caption_6" },
    points: [
      {
        label: { key: "layout.demo-flow-bar.label_19" },
        detail: { key: "layout.demo-flow-bar.detail_19" },
        target: '[data-demo-region="document-types"]',
      },
      {
        label: { key: "layout.demo-flow-bar.label_20" },
        detail: { key: "layout.demo-flow-bar.detail_20" },
        target: '[data-demo-region="briefing-groups"]',
      },
      {
        label: { key: "layout.demo-flow-bar.label_21" },
        detail: { key: "layout.demo-flow-bar.detail_21" },
      },
      {
        label: { key: "layout.demo-flow-bar.label_22" },
        detail: { key: "layout.demo-flow-bar.detail_22" },
        target: '[data-demo-region="briefing-pdf"]',
      },
    ],
  },
  {
    title: { key: "layout.demo-flow-bar.title_7" },
    href: "/dashboard",
    icon: <LayoutDashboard className="size-5" />,
    caption: { key: "layout.demo-flow-bar.caption_7" },
    points: [
      {
        label: { key: "layout.demo-flow-bar.label_23" },
        detail: { key: "layout.demo-flow-bar.detail_23" },
        target: '[data-demo-region="dashboard-timeline"]',
      },
      {
        label: { key: "layout.demo-flow-bar.label_24" },
        detail: { key: "layout.demo-flow-bar.detail_24" },
        target: '[data-demo-region="dashboard-action"]',
      },
      {
        label: { key: "layout.demo-flow-bar.label_25" },
        detail: { key: "layout.demo-flow-bar.detail_25" },
        target: '[data-testid="dashboard-kpi-row"]',
      },
    ],
  },
];

export function DemoFlowBar() {
  const [open, setOpen] = React.useState(false);
  // 클릭으로 고정된 설명. 다른 단계를 누르거나 닫기 전까지 유지된다
  // (자동으로 사라지면 발표 속도가 느린 구간에서 문구가 먼저 없어진다).
  const [pinned, setPinned] = React.useState<number | null>(null);
  // 마우스를 올린 단계 — 이동 없이 문구만 미리 보여준다.
  const [hovered, setHovered] = React.useState<number | null>(null);
  // 눌러 둔 배지. 설명 한 줄을 띄우고, 그 배지에 대상이 있으면 스포트라이트도 켠다.
  // 대상 유무로 클릭 가능 여부를 가르지 않는다 — 설명은 모든 배지가 가지고 있다.
  const [selectedPoint, setSelectedPoint] = React.useState<number | null>(null);
  // 누른 배지의 대상이 그 순간 화면에 실제로 있었는지. 설명을 말풍선으로 보낼지
  // 카드 하단에 남길지를 가른다.
  const [spotlightFound, setSpotlightFound] = React.useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const { t } = useLanguage();

  React.useEffect(() => {
    // 다시 열었을 때 지난 시연의 설명·스포트라이트가 남아 있지 않도록 함께 초기화한다.
    const onToggle = () => {
      setPinned(null);
      setSelectedPoint(null);
      setOpen((prev) => !prev);
    };
    window.addEventListener(SHORTCUT_EVENTS.demoBar, onToggle);
    return () => window.removeEventListener(SHORTCUT_EVENTS.demoBar, onToggle);
  }, []);

  // 설명은 이 바로 이동했을 때만이 아니라 **지금 보고 있는 화면**을 따라가야 한다.
  // LNB·단축키(1~4)·링크로 옮겨도 바뀌지 않으면, 청중에게 다른 화면 설명을 보여주게 된다.
  // 단, 바를 막 열었을 때는 기존대로 설명 없이 시작한다 — 그래서 첫 실행은 기준점만 잡는다.
  const syncedPathRef = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (!open) {
      syncedPathRef.current = null;
      return;
    }
    if (syncedPathRef.current === null) {
      syncedPathRef.current = pathname;
      return;
    }
    if (syncedPathRef.current === pathname) return;
    syncedPathRef.current = pathname;
    const index = DEMO_STEPS.findIndex((step) => step.href === pathname);
    // 7단계에 없는 화면으로 갔다면 설명을 남겨두지 않는다(남으면 그게 오해다).
    setPinned(index === -1 ? null : index);
    setSelectedPoint(null);
  }, [open, pathname]);

  if (!open) return null;

  // 현재 화면에 해당하는 단계. 목록에 없는 화면이면 -1 (활성 단계 없음).
  const activeIndex = DEMO_STEPS.findIndex((step) => step.href === pathname);
  // 호버 미리보기가 고정된 설명보다 우선한다.
  const captionIndex = hovered ?? pinned;
  const caption = captionIndex === null ? null : DEMO_STEPS[captionIndex];
  // 배지는 고정된 설명에서만 누를 수 있다 — 호버로 넘겨보는 중인 단계는 제외.
  const pointsClickable = captionIndex !== null && captionIndex === pinned;
  // 눌러 둔 배지는 그 단계를 보고 있을 때만 유효하다(호버로 다른 단계를 넘겨보는
  // 동안에는 설명·스포트라이트를 잠시 접어 둔다).
  const activePoint =
    pointsClickable && selectedPoint !== null && caption
      ? caption.points[selectedPoint]
      : null;

  // 배지 토글. 켤 때 대상이 그 순간 화면에 있는지 함께 확인해 둔다.
  function handlePointClick(point: DemoPoint, index: number) {
    if (selectedPoint === index) {
      setSelectedPoint(null);
      return;
    }
    setSpotlightFound(
      !!point.target && document.querySelector(point.target) !== null
    );
    setSelectedPoint(index);
  }

  // 설명을 어디에 띄울지: 스포트라이트가 실제로 켜지면 그 옆 말풍선으로 보내고,
  // 지목 대상이 없거나 화면에 없으면 지금까지처럼 카드 하단에 남긴다.
  // (대상이 있는데 화면에 없을 때 아무 데도 안 뜨는 구멍을 막는다.)
  const showCallout = activePoint !== null && spotlightFound;

  return (
    <>
      <DemoSpotlight
        target={showCallout ? (activePoint.target ?? null) : null}
        detailText={showCallout ? t(activePoint.detail) : null}
        onClose={() => setSelectedPoint(null)}
      />
      {/*
        z-[60] — Radix(Tooltip·Popover·Dialog 등)가 모두 z-50 이라 그보다 낮으면
        열려 있는 툴팁 포털이 이 바를 덮어 호버가 먹지 않는다. 전세 운송 타임라인
        보기처럼 툴팁이 화면을 빽빽이 덮는 화면에서 "간헐적으로 반응이 없는" 증상으로
        나타났다. 발표자 도구는 앱의 어떤 것에도 가려지면 안 되므로 위로 올린다.
        (스포트라이트 딤은 z-[45] 라 바 자신은 딤에 묻히지 않는다.)
      */}
      <div
        className="fixed bottom-4 left-1/2 z-[60] flex -translate-x-1/2 flex-col items-center gap-2 print:hidden"
        data-testid="demo-flow-bar"
      >
        {caption && captionIndex !== null && (
          <div
            className="animate-in fade-in slide-in-from-bottom-2 flex w-[min(44rem,calc(100vw-2rem))] gap-3 rounded-lg border bg-popover p-4 shadow-lg duration-200 motion-reduce:animate-none"
            data-testid="demo-flow-caption"
          >
            <div className="flex size-10 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
              {caption.icon}
            </div>

            <div className="flex min-w-0 flex-col gap-2">
              <div className="flex items-baseline gap-2">
                <span className="text-base font-semibold">
                  {t(caption.title)}
                </span>
                <span className="text-xs tabular-nums text-muted-foreground">
                  {captionIndex + 1} / {DEMO_STEPS.length}
                </span>
              </div>

              <p className="text-base leading-relaxed text-popover-foreground">
                {t(caption.caption)}
              </p>

              {/*
                크로스헤어 아이콘이 붙은(=알약 모양) 배지는 눌렀을 때 화면
                위치를 짚어준다는 뜻이다. 색만으로 구분하면 빔 프로젝터에서
                뭉개지므로 아이콘 + 모양(pill vs 사각) 을 함께 쓴다. 이 표시가
                하는 일을 다시 글로 설명하지 않는다 — 청중이 함께 보는 화면이라
                문구 하나하나가 비용이다.
              */}
              <div className="flex flex-wrap gap-1.5">
                {caption.points.map((point, index) => {
                  const locatable = !!point.target;

                  if (!pointsClickable) {
                    return (
                      <span
                        key={point.label.key}
                        className={cn(
                          "inline-flex items-center gap-1 border bg-muted/50 px-2 py-0.5 text-xs text-muted-foreground",
                          locatable
                            ? "rounded-full border-primary/25"
                            : "rounded-md border-border"
                        )}
                      >
                        {locatable && (
                          <Crosshair className="size-3 shrink-0" aria-hidden />
                        )}
                        {t(point.label)}
                      </span>
                    );
                  }

                  const active = selectedPoint === index;
                  return (
                    <button
                      key={point.label.key}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        handlePointClick(point, index)
                      }
                      className={cn(
                        "inline-flex cursor-pointer items-center gap-1 border px-2 py-0.5 text-xs transition-colors",
                        locatable ? "rounded-full" : "rounded-md",
                        active
                          ? "border-primary bg-primary/10 text-primary"
                          : locatable
                            ? "border-primary/25 bg-muted/50 text-muted-foreground hover:border-primary/50 hover:bg-muted"
                            : "border-border bg-muted/50 text-muted-foreground hover:bg-muted"
                      )}
                    >
                      {locatable && (
                        <Crosshair className="size-3 shrink-0" aria-hidden />
                      )}
                      {t(point.label)}
                    </button>
                  );
                })}
              </div>

              {/* 말풍선으로 나간 설명은 여기 중복해서 띄우지 않는다. */}
              {activePoint && !showCallout && (
                <p
                  className="border-t border-border pt-2 text-sm leading-relaxed text-muted-foreground"
                  data-testid="demo-flow-point-detail"
                >
                  {t(activePoint.detail)}
                </p>
              )}
            </div>

            <Button
              variant="ghost"
              size="icon-sm"
              className="ml-auto shrink-0"
              onClick={() => {
                setPinned(null);
                setSelectedPoint(null);
              }}
              aria-label={t("layout.demo-flow-bar.closeDescription")}
            >
              <X />
            </Button>
          </div>
        )}

        <div className="flex max-w-[calc(100vw-2rem)] items-center gap-1 rounded-lg border bg-popover p-1.5 shadow-lg">
          {/*
            7단계가 좁은 화면에서 넘치면 이 안쪽만 가로로 스크롤된다 — 바 닫기
            버튼은 스크롤 영역 밖에 둬서 스크롤해야만 닫을 수 있는 상황을
            막는다. 스크롤 페이드(9-style-guide.md §8)는 두지 않는다 — 그 패턴은
            `md:hidden` 이 전제라 데스크톱 폭에서는 첫·마지막 단계만 덮는 장식
            잔상이 되고, 각 버튼의 순번과 캡션의 `n / 7` 카운터가 이미 전체
            개수를 알려준다.
          */}
          <div className="flex min-w-0 items-center gap-1 overflow-x-auto px-0.5">
            {DEMO_STEPS.map((step, index) => {
              const active = index === activeIndex;
              return (
                <Button
                  key={step.href}
                  variant={active ? "default" : "ghost"}
                  size="sm"
                  onClick={() => {
                    setPinned(index);
                    router.push(step.href);
                  }}
                  onMouseEnter={() => setHovered(index)}
                  onMouseLeave={() => setHovered(null)}
                  onFocus={() => setHovered(index)}
                  onBlur={() => setHovered(null)}
                  aria-current={active ? "page" : undefined}
                  className="shrink-0"
                >
                  <span
                    className={cn(
                      "tabular-nums",
                      active
                        ? "text-primary-foreground/70"
                        : "text-muted-foreground"
                    )}
                  >
                    {index + 1}
                  </span>
                  {t(step.title)}
                </Button>
              );
            })}
          </div>

          <div className="mx-0.5 h-5 w-px shrink-0 bg-border" />

          <Button
            variant="ghost"
            size="icon-sm"
            className="shrink-0"
            onClick={() => {
              setOpen(false);
              setSelectedPoint(null);
            }}
            aria-label={t("layout.demo-flow-bar.closeDemoBar")}
          >
            <X />
          </Button>
        </div>
      </div>
    </>
  );
}

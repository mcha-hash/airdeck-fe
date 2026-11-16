"use client";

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

type LangMap = { ko: string; en: string };

type DemoPoint = {
  label: LangMap;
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
    title: { ko: "전세 운송", en: "Charter" },
    href: "/charter-reservation",
    icon: <Calendar className="size-5" />,
    caption: {
      ko: "고객사의 전세 운송 요청을 접수합니다. 여기서 함께 넣은 운항 스케줄은 저장할 때 같이 만들어집니다.",
      en: "Charter requests are received here — flight schedules added alongside are created with them.",
    },
    points: [
      {
        label: { ko: "요청 접수", en: "Request intake" },
        detail: {
          ko: "고객사·계약·운송 기간을 한 건으로 등록합니다. 모든 운항이 여기서 시작됩니다.",
          en: "Client, contract and period are registered as one record — every flight starts here.",
        },
        target: '[data-demo-region="charter-intake"]',
      },
      {
        label: { ko: "스케줄 동시 생성", en: "Schedules created with it" },
        detail: {
          ko: "요청 안에 넣어둔 운항 편이 저장과 동시에 운항 스케줄이 됩니다. 정기편은 기간과 반복 요일만 지정하면 한 번에 만들어집니다.",
          en: "Flights entered inside the request become operational schedules on save; recurring flights are created in bulk from a date range.",
        },
        target: '[data-demo-region="charter-schedule-add"]',
      },
      {
        label: { ko: "상태 추적", en: "Status tracking" },
        detail: {
          ko: "접수부터 완료까지 상태별 건수가 집계되고, 카드를 누르면 그 상태만 걸러 봅니다.",
          en: "Counts are tallied by status from intake to completion — click a card to filter by it.",
        },
        target: '[data-testid="reservation-status-cards"]',
      },
    ],
  },
  {
    title: { ko: "운항 스케줄", en: "Operational Schedule" },
    href: "/schedule",
    icon: <CalendarClock className="size-5" />,
    caption: {
      ko: "접수된 요청이 실제 편성이 됩니다. 하루치 확정과 승무원 배정, 운항 문서까지 여기서 자동으로 처리합니다.",
      en: "Requests become actual flights — a day is confirmed, crew assigned and documents generated, all from here.",
    },
    points: [
      {
        label: { ko: "일괄 확정", en: "Confirm a day at once" },
        detail: {
          ko: "그날 계획 상태인 편을 한 번에 확정으로 바꿉니다. 편마다 열어 확인할 필요가 없습니다.",
          en: "All planned flights of a day are confirmed in one action — no need to open them one by one.",
        },
        target: '[data-testid="bulk-confirm-day-button"]',
      },
      {
        label: { ko: "승무원 자동배정", en: "Auto-assign crew" },
        detail: {
          ko: "기장·부기장 빈 자리를 자격·면허·동승 금지를 따져 자동으로 채웁니다. 결손 편 수가 버튼에 함께 표시됩니다.",
          en: "Empty pilot seats are filled automatically against qualification, licence validity and pairing restrictions; the number of short-crewed flights shows on the button.",
        },
        target: '[data-testid="crew-auto-assign-day-button"]',
      },
      {
        label: { ko: "연결편 자동 감지", en: "Connecting legs detected" },
        detail: {
          ko: "이어지는 편을 자동으로 찾아 후보로 제안하고, 확정하면 한 건의 연결편으로 묶입니다.",
          en: "Consecutive flights are detected and proposed as candidates; confirming them binds them into one trip.",
        },
        target: '[data-testid="schedule-row-trip-candidate-chip"]',
      },
      {
        label: { ko: "운항 문서 자동 생성", en: "Documents generated" },
        detail: {
          ko: "비행계획서·중량/평형·탑승객 명단이 입력값에서 자동 생성되고, 브리핑 시트는 기상·항공고시보·비행계획을 자동으로 끌어와 조립됩니다.",
          en: "Flight plan, weight & balance and passenger manifest are generated from the entered data; the briefing sheet pulls in weather, NOTAMs and the flight plan.",
        },
        target: '[data-demo-region="schedule-documents"]',
      },
      {
        label: { ko: "입력 이력", en: "Value history" },
        detail: {
          ko: "운항 탭에서 이착륙·엔진 시각을 누가 언제 어떤 값에서 어떤 값으로 바꿨는지 펼쳐 봅니다.",
          en: "The Ops tab shows who changed the actual and engine times, when, and from which value to which.",
        },
        target: '[data-demo-region="schedule-ops-tab"]',
      },
      {
        label: { ko: "운항일지 자동 집계", en: "Daily log auto-tallied" },
        detail: {
          ko: "그날의 편수·완료·취소·지연·비행시간·승객 수가 스케줄에서 자동으로 집계돼 일지에 채워집니다.",
          en: "The day's flight count, completions, cancellations, delays, flight hours and passengers are tallied from the schedules into the log.",
        },
        target: '[data-testid="create-daily-flight-log-button"]',
      },
    ],
  },
  {
    title: { ko: "기단 스케줄", en: "Fleet Schedule" },
    href: "/fleet-schedule",
    icon: <Kanban className="size-5" />,
    caption: {
      ko: "같은 기간을 기체 기준으로 봅니다. 타임라인에서 바로 재배정하고, 빈 승무원 자리는 자동배정·추천으로 채웁니다.",
      en: "The same period seen by aircraft — reassign on the timeline and fill empty crew seats by auto-assign or recommendation.",
    },
    // target 없음: 이 화면은 타임라인 자체가 화면 전체라 지목할 부분 영역이 없다.
    points: [
      {
        label: { ko: "기체별 가동", en: "Utilisation" },
        detail: {
          ko: "기체별 비행시간이 기간 단위로 집계돼, 특정 기체에 편이 몰렸는지 바로 보입니다.",
          en: "Flight hours are tallied per aircraft over the period, showing at a glance where load is concentrated.",
        },
      },
      {
        label: { ko: "드래그 재배정·교환", en: "Drag & swap" },
        detail: {
          ko: "타임라인에서 편을 끌어 다른 기체로 옮기거나 두 편의 기체를 맞바꿉니다. 시각은 그대로 유지됩니다.",
          en: "Drag a flight onto another aircraft, or swap two flights' aircraft — the times stay unchanged.",
        },
      },
      {
        label: { ko: "승무원 자동배정·추천", en: "Auto-assign & recommend crew" },
        detail: {
          ko: "빈 좌석을 자동으로 채우거나, 추천 후보를 나란히 펼쳐 비교하고 직접 고를 수 있습니다.",
          en: "Empty seats are filled automatically, or candidates are laid out side by side to compare and pick.",
        },
      },
    ],
  },
  {
    title: { ko: "승무원 스케줄", en: "Crew Schedule" },
    href: "/crew-schedule",
    icon: <UserCheck className="size-5" />,
    caption: {
      ko: "승무원 배정을 타임라인에서 조정합니다. 옮길 때마다 동승 금지와 운항 중복을 검사해 위반을 막고, 휴식 시간이 모자라면 경고합니다.",
      en: "Crew assignments are adjusted on the timeline — pairing restrictions and overlapping flights block a move, and short rest is flagged.",
    },
    // target 없음: 이 화면도 타임라인 자체가 화면 전체라 지목할 부분 영역이 없다.
    points: [
      {
        label: { ko: "동승·중복 자동 검증", en: "Pairing & overlap checked" },
        detail: {
          ko: "옮길 때마다 검사해 동승금지와 운항 중복은 이동을 막고, 휴식 시간이 모자라면 이유와 함께 경고합니다.",
          en: "Every move is checked — pairing restrictions and overlapping flights block the move, while short rest is flagged with the reason shown.",
        },
      },
      {
        label: { ko: "드래그 편집·맞교환", en: "Drag & swap" },
        detail: {
          ko: "여러 편을 골라 함께 옮기고, 두 승무원의 운항을 맞바꿉니다. 확정하기 전까지는 저장되지 않습니다.",
          en: "Select several flights to move together, or swap two crew members' flights — nothing is saved until confirmed.",
        },
      },
      {
        label: { ko: "경력 문서 자동 생성", en: "Experience records generated" },
        detail: {
          ko: "완료된 운항 기록에서 비행경력증명서와 경력 서류가 자동으로 만들어집니다.",
          en: "Flight experience certificates and career records are generated from completed flight records.",
        },
      },
      {
        label: { ko: "자격유지 자동 판정", en: "Currency auto-checked" },
        detail: {
          ko: "최근 비행경험·야간·계기 3개 요건을 운항 기록에서 집계해 충족 여부와 만료일을 판정하고, 근거가 된 운항 이력까지 펼쳐 봅니다.",
          en: "Recent experience, night and instrument requirements are tallied from flight records into a met/expiry verdict, with the underlying flights listed.",
        },
      },
    ],
  },
  {
    title: { ko: "항공고시보 (NOTAM)", en: "NOTAM" },
    href: "/notam",
    icon: <Megaphone className="size-5" />,
    caption: {
      ko: "항공고시보를 수집해 공항별로 보여주고, 해당 공역을 지도 위에 함께 표시합니다.",
      en: "NOTAMs are collected by airport and their airspaces are shown together on the map.",
    },
    points: [
      {
        label: { ko: "공항별 수집·조회", en: "Collected by airport" },
        detail: {
          ko: "항공고시보를 공항별로 모아 보여주고, 기간·공항으로 걸러 찾습니다.",
          en: "NOTAMs are gathered per airport and filtered by period or airport.",
        },
        target: '[data-demo-region="notam-search"]',
      },
      {
        label: { ko: "공역 지도 표시", en: "Airspace on the map" },
        detail: {
          ko: "수집된 항공고시보의 공역이 지도에 함께 그려지고, 지도에서 고르면 해당 항목으로 이어집니다.",
          en: "Each NOTAM's airspace is drawn on the map; picking one there opens that item.",
        },
        target: '[data-demo-region="panel-left"]',
      },
    ],
  },
  {
    title: { ko: "운항 문서", en: "Flight Documents" },
    href: "/documentation/briefing",
    icon: <FileText className="size-5" />,
    caption: {
      ko: "운항에서 만들어진 문서가 종류별로 모입니다. 확정된 문서는 자동으로 정리되고, 개정 이력과 함께 PDF로 확인합니다.",
      en: "Documents produced by operations are collected by type — confirmed ones are filed automatically and reviewed as PDFs with their revisions.",
    },
    points: [
      {
        label: { ko: "문서 종류별 정리", en: "Filed by type" },
        detail: {
          ko: "브리핑 시트·운항일지·비행계획서·중량평형 등 운항관리 문서가 종류별로 나뉘어, 위에서 골라 가며 봅니다.",
          en: "Briefing sheets, daily flight logs, flight plans, weight & balance and the rest are split by type and picked from the bar above.",
        },
        target: '[data-demo-region="document-types"]',
      },
      {
        label: { ko: "자동 수집·보관", en: "Collected automatically" },
        detail: {
          ko: "확정된 문서가 스케줄 번호별·날짜별로 묶여 모입니다. 연결편은 구간 범위가 함께 표시됩니다.",
          en: "Confirmed documents are grouped by schedule number or date; connecting flights show their leg range.",
        },
        target: '[data-demo-region="briefing-groups"]',
      },
      {
        label: { ko: "개정 이력", en: "Revisions" },
        detail: {
          ko: "같은 대상의 문서가 개정될 때마다 버전이 쌓여, 어느 판을 배포했는지 남습니다.",
          en: "Each revision adds a version, keeping a record of which one was distributed.",
        },
      },
      {
        label: { ko: "PDF 확인·다운로드", en: "View & download PDF" },
        detail: {
          ko: "문서 원본 PDF를 화면에서 바로 확인하고 내려받습니다.",
          en: "The document PDF is viewed and downloaded directly in the panel.",
        },
        target: '[data-demo-region="briefing-pdf"]',
      },
    ],
  },
  {
    title: { ko: "대시보드", en: "Dashboard" },
    href: "/dashboard",
    icon: <LayoutDashboard className="size-5" />,
    caption: {
      ko: "당일 운항 현황이 한 화면에 모입니다. 미배정·미기록·만료 임박은 자동으로 감지해 조치 목록에 올립니다.",
      en: "Today's operations in one view — missing crew, unlogged times and expiring permits surface automatically.",
    },
    points: [
      {
        label: { ko: "운항 타임라인", en: "Flight timeline" },
        detail: {
          ko: "오늘 예정된 운항이 시간축에 놓여, 지금 어디까지 진행됐는지 한눈에 보입니다.",
          en: "Today's flights are laid on a time axis, showing at a glance how far the day has progressed.",
        },
        target: '[data-demo-region="dashboard-timeline"]',
      },
      {
        label: { ko: "조치 필요 자동 감지", en: "Issues detected" },
        detail: {
          ko: "기장 미배정·문서 미비·이착륙 시각 미기록·허가 만료 임박을 자동으로 찾아 목록에 올립니다.",
          en: "Missing pilots, incomplete documents, unlogged departure/arrival times and expiring permits are surfaced automatically.",
        },
        target: '[data-demo-region="dashboard-action"]',
      },
      {
        label: { ko: "자원 가용성", en: "Resource availability" },
        detail: {
          ko: "가용 기체 수와 만료 임박 건수가 집계돼, 추가 편성이 가능한지 바로 판단됩니다.",
          en: "Available aircraft and expiring permits are tallied so extra flights can be judged feasible at a glance.",
        },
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
                        key={point.label.en}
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
                      key={point.label.en}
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
              aria-label={t({ ko: "설명 닫기", en: "Close description" })}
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
            aria-label={t({ ko: "시연 바 닫기", en: "Close demo bar" })}
          >
            <X />
          </Button>
        </div>
      </div>
    </>
  );
}

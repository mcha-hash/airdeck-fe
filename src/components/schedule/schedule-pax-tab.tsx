"use client";

import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import {
  Users,
  Trash2,
  Mail,
  Printer,
  X,
  Upload,
  FileText,
  ChevronDown,
  Download,
  Loader2,
  Pencil,
  Copy,
} from "lucide-react";
import { ComboboxHybrid } from "@/components/ui/custom/combobox-hybrid";
import { ConfirmationModal } from "@/components/common/confirm-dialog";
import { StatusBadge } from "@/components/common/status-badge";
import { PASSENGER_BOARDING_STATUS, CABIN_ZONE, statusLabel } from "@/lib/status";
import { CABIN_ZONES, type CabinZone } from "@/lib/cabin-zone";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/layout/language-provider";
import { useQueries } from "@tanstack/react-query";
import {
  fetchSchedulePassengers,
  fetchScheduleCrews,
  formatLocalTime,
  scheduleKeys,
  useScheduleList,
  type Schedule,
  type SchedulePassengerEntry,
  type PassengerAddRequest,
  type ScheduleCrew,
} from "@/services/schedule";
import { useHeliportList } from "@/services/heliport";
import { computeConnectedFlights } from "@/lib/connected-flights";
import { buildCharterLegs } from "@/lib/pax-charter-legs";
import type { SchedulePaxPdfDocumentProps } from "@/components/schedule/schedule-pax-pdf-document";
import { useCreatePassenger, type Passenger } from "@/services/passenger";
import {
  displayPassengerEmail,
  synthesizePassengerEmail,
} from "@/lib/passenger-email";
import type { Crew } from "@/services/crew";
import { useCompanyList } from "@/services/company";
import {
  useDocumentList,
  useUploadPassengerManifest,
  getDocumentFileUrl,
  type PassengerManifestType,
} from "@/services/documents";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { mapPaxPrintRows } from "./schedule-pax-print-view";
import { findCrewBySeat } from "@/lib/crew-seat";
import { safePdfFilename, downloadBlob } from "@/lib/pdf-utils";
import { PdfPreviewDialog } from "@/components/common/pdf-preview-dialog";
import { SearchableCombobox } from "@/components/common/searchable-combobox";
import { useVipTypeList, type VipTypeResponse } from "@/services/vip-type";
import {
  buildAdaptivePaxMail,
  GMAIL_URL_WARN_LEN,
  type PaxMailLeg,
} from "@/lib/pax-mail-body";
import { L } from "@/lib/i18n/common";

// 장기전세 양식의 "경항공기 업체명" — 운항사/전세사 병기 (종이 양식 표기 그대로).
const CHARTER_OPERATOR_LABEL = "케이에비에이션 ㈜/대한항공";

/** 메일 통합 발송 후보 구간 1개 — 화면 렌더 + 본문 빌더 입력 공용 */
interface MailLegView {
  id: string;
  /** 1-based 순번 — 배지·본문 "[N구간]" 표기에 사용 */
  index: number;
  departure: string;
  arrival: string;
  etd: string;
  eta: string;
  /** 현재 상세 패널에서 열려 있는 구간 — 항상 포함(체크 disabled) */
  isCurrent: boolean;
  crews: ScheduleCrew[];
  passengers: SchedulePassengerEntry[];
}

/** 수신자 1행 — 같은 사람이 여러 구간에 배정돼도 1행으로 합친다 */
interface MailRecipientRow {
  empNo: string;
  role: string;
  name: string;
  /** 마스터에 이메일이 없으면 "" (체크 disabled) */
  email: string;
  /** 이 사람이 배정된 구간 순번들 — 과잉 포함을 육안으로 잡는 방어선 */
  legIndexes: number[];
}

/**
 * 선택된 구간들의 승무원을 email(소문자 trim) 기준으로 dedupe 한 수신자 행 목록.
 * email 이 없는 승무원은 empNo 로 dedupe 해 누락 사실을 화면에 남긴다.
 * 렌더와 초기화 effect 양쪽에서 같은 결과를 얻으려고 순수 함수로 분리.
 */
function buildMailRecipientRows(
  legViews: MailLegView[],
  includedLegIds: Set<string>,
  crewByEmpNo: Map<string, Crew & { employeeNo: string }>,
): MailRecipientRow[] {
  const byKey = new Map<string, MailRecipientRow>();
  for (const leg of legViews) {
    if (!includedLegIds.has(leg.id)) continue;
    for (const c of leg.crews) {
      const empNo = c.crewId ?? "";
      if (!empNo) continue;
      const master = crewByEmpNo.get(empNo);
      const email = (master?.email ?? "").trim();
      const key = email ? email.toLowerCase() : `emp:${empNo}`;
      const existing = byKey.get(key);
      if (existing) {
        if (!existing.legIndexes.includes(leg.index))
          existing.legIndexes.push(leg.index);
        continue;
      }
      byKey.set(key, {
        empNo,
        role: (c.role ?? "").toUpperCase(),
        name: master?.crewName ?? c.crewName ?? empNo,
        email,
        legIndexes: [leg.index],
      });
    }
  }
  return Array.from(byKey.values());
}

interface SchedulePaxTabProps {
  isCreating: boolean;
  /** 업로드 PDF 대상 scheduleId — documentation/passenger-manifest 페이지가 보는 동일 도큐먼트.
      isCreating 또는 미확정 시 업로드 비활성. */
  scheduleId?: string | null;
  passengers: SchedulePassengerEntry[];
  availablePassengers: (Passenger & { id: string })[];
  passengerList: (Passenger & { id: string })[];
  isPassengerListPending: boolean;
  onAdd: (body: PassengerAddRequest) => Promise<void>;
  onRemove: (passengerId: string) => void;
  isAddPending: boolean;
  /** 메일 발송 수신자 후보 — 스케줄에 배정된 승무원 (PIC/SIC/...) */
  crews?: ScheduleCrew[];
  /** 승무원 master — crew.crewId(=employeeNo) 로 email lookup */
  crewList?: (Crew & { employeeNo: string })[];
  /** 메일 본문 헤더 라인용 운항 요약 — scheduleNo / aircraft / date / route */
  flightSummary?: {
    scheduleNo?: string;
    aircraftId?: string;
    flightDate?: string;
    departureHeliportId?: string;
    arrivalHeliportId?: string;
    etd?: string;
    eta?: string;
    /** 다구간 통합 발송 후보 판정 축 — trip(OFP) 우선, 없으면 예약계약 */
    tripId?: string;
    reservationContractId?: string;
  };
  /** 탑승객 편집 핸들러 — remove+add 시퀀스. 미전달 시 편집 버튼 미노출(기존 호출처 호환). */
  onUpdate?: (body: PassengerAddRequest) => Promise<void>;
  isUpdatePending?: boolean;
}

export function SchedulePaxTab({
  isCreating,
  scheduleId,
  passengers,
  availablePassengers,
  passengerList,
  isPassengerListPending,
  onAdd,
  onRemove,
  isAddPending,
  crews = [],
  crewList = [],
  flightSummary,
  onUpdate,
  isUpdatePending,
}: SchedulePaxTabProps) {
  const { t, lang } = useLanguage();

  // 탭 전용 state — 추가 폼 및 제거 확인 모달 대상
  // 폼 단계에서는 passengerId 가 picker 선택 전까지 비어있을 수 있어 Partial 로 운용,
  // 제출 시점에 passengerId 존재를 검증 (BE 는 passengerId required).
  // cabinZone 은 PassengerAddRequest 에 포함됨(W&B CG 계산용 객실 존).
  const [passengerForm, setPassengerForm] = React.useState<
    Partial<PassengerAddRequest>
  >({ passengerName: "" });
  const [removeTarget, setRemoveTarget] = React.useState<string | null>(null);

  // 편집 다이얼로그 — 어떤 row 를 편집 중인지 + 4개 임시 필드
  const [editTarget, setEditTarget] =
    React.useState<SchedulePassengerEntry | null>(null);
  const [editForm, setEditForm] = React.useState<Partial<PassengerAddRequest>>(
    {},
  );

  // 신규 탑승객 — 마스터 등록용 인라인 입력
  // 마스터에 없는 이름을 콤보박스에 자유 입력하면 노출. 이메일은 PK(자연키)지만 입력은 선택
  // (미입력 시 합성 식별자 발급), 핸드폰/직책은 마스터 enrich 용 optional (PassengerRequest 스키마 일치).
  const [newPassengerEmail, setNewPassengerEmail] = React.useState("");
  const [newPassengerPhone, setNewPassengerPhone] = React.useState("");
  const [newPassengerPosition, setNewPassengerPosition] = React.useState("");
  const [newPassengerVipType, setNewPassengerVipType] = React.useState("");

  // VIP 유형 마스터 목록
  const vipTypeListQuery = useVipTypeList();
  const vipTypes: VipTypeResponse[] = vipTypeListQuery.data ?? [];
  const createPassengerMutation = useCreatePassenger();

  // 메일 발송 다이얼로그 state
  const [mailDialogOpen, setMailDialogOpen] = React.useState(false);
  // 선택된 수신자 email Set — 다이얼로그 오픈 시 crew email 있는 사람 전원 기본 체크
  const [selectedEmails, setSelectedEmails] = React.useState<Set<string>>(
    new Set(),
  );
  // 승무원 외 직접 기입한 추가 수신자 목록 — 칩 형태로 누적
  const [extraEmails, setExtraEmails] = React.useState<string[]>([]);
  const [extraEmailInput, setExtraEmailInput] = React.useState("");
  // 통합 발송에 포함할 구간 id — 현재 열려 있는 구간은 이 Set 과 무관하게 항상 포함.
  const [selectedLegIds, setSelectedLegIds] = React.useState<Set<string>>(
    new Set(),
  );
  // 사용자가 명시적으로 해제한 수신자 email — 구간 토글로 되살아나지 않게 별도 관리.
  const [manuallyUnchecked, setManuallyUnchecked] = React.useState<Set<string>>(
    new Set(),
  );

  // PDF 다운로드/업로드 진행 표시 — @react-pdf/renderer Blob 생성 중 버튼 disable
  const [isGeneratingPdf, setIsGeneratingPdf] = React.useState(false);

  // Passenger master lookup (id/email 키 양쪽 등록)
  const passengerByKey = new Map<string, (typeof passengerList)[number]>();
  for (const p of passengerList) {
    if (p.id) passengerByKey.set(p.id, p);
    if (p.email) passengerByKey.set(p.email, p);
  }

  // 이미 배정된 탑승객 키 집합
  const assignedPassengerKeys = new Set<string>();
  for (const p of passengers) {
    if (typeof p.passengerId === "string" && p.passengerId.length > 0)
      assignedPassengerKeys.add(p.passengerId);
  }

  // ComboboxHybrid 옵션 — availablePassengers 이름 unique. 동명이인은 한 번만 노출.
  const passengerNameOptions = Array.from(
    new Set(
      availablePassengers
        .map((p) => (p.passengerName ?? "").trim())
        .filter((n) => n.length > 0),
    ),
  );

  // 신규 모드 판별 — 이름이 있는데 master 매칭(passengerId) 안 됨.
  const isNewPassenger =
    (passengerForm.passengerName ?? "").trim().length > 0 &&
    !passengerForm.passengerId;

  const handleAdd = async () => {
    const name = (passengerForm.passengerName ?? "").trim();
    if (!name) {
      toast.error(
        t({
          ko: "Passenger Name 은 필수입니다.",
          en: "Passenger Name is required.",
        }),
      );
      return;
    }

    // passengerId 가 비어있으면 신규 탑승객 — 마스터에 자동 등록 후 schedule 배정.
    // BE PassengerAddRequest.passengerId 는 customer_passenger.email FK 라 마스터 선등록 필수.
    let passengerId = passengerForm.passengerId;
    if (!passengerId) {
      const email = newPassengerEmail.trim();
      // 이메일은 선택 입력 — 값이 있을 때만 형식 검증한다.
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        toast.error(
          t({
            ko: "올바른 이메일 형식이 아닙니다.",
            en: "Invalid email format.",
          }),
        );
        return;
      }
      try {
        const created = await createPassengerMutation.mutateAsync({
          passengerName: name,
          // PK 자리는 비울 수 없어 미입력 시 합성 식별자를 발급한다.
          email: email || synthesizePassengerEmail(),
          phone: newPassengerPhone.trim() || undefined,
          position: newPassengerPosition.trim() || undefined,
          vipType: newPassengerVipType.trim() || undefined,
        });
        // PassengerResponse.id 는 PK(email) 와 동일한 shim
        passengerId = created.id;
      } catch {
        // mutation 의 error toast 가 처리 — 폼 유지
        return;
      }
    }

    // 중복 추가 방어 (마스터에 있던 이름을 입력했지만 picker 가 못 잡은 경우 등)
    if (assignedPassengerKeys.has(passengerId)) {
      toast.error(
        t({
          ko: "이미 배정된 탑승객입니다.",
          en: "Passenger is already assigned.",
        }),
      );
      return;
    }
    await onAdd({
      passengerId,
      passengerName: name,
      passengerWeight: passengerForm.passengerWeight,
      baggageWeight: passengerForm.baggageWeight,
      seatNo: passengerForm.seatNo,
      cabinZone: passengerForm.cabinZone ?? null,
    });
    setPassengerForm({ passengerName: "" });
    setNewPassengerEmail("");
    setNewPassengerPhone("");
    setNewPassengerPosition("");
    setNewPassengerVipType("");
    toast.success(
      t({ ko: "탑승객이 추가되었습니다.", en: "Passenger added." }),
    );
  };

  // ─── 탑승객 편집 저장 — remove+add 시퀀스는 부모(onUpdate)가 담당 ──────────
  const handleEditSave = async () => {
    if (!editTarget?.passengerId || !onUpdate) return;
    try {
      await onUpdate({
        passengerId: editTarget.passengerId,
        passengerName: editTarget.passengerName ?? "",
        passengerWeight: editForm.passengerWeight,
        baggageWeight: editForm.baggageWeight,
        seatNo: editForm.seatNo,
        cabinZone: editForm.cabinZone ?? null,
      });
      setEditTarget(null);
    } catch {
      // 에러 토스트는 onUpdate(부모)에서 처리 — 다이얼로그 유지
    }
  };

  // ─── 메일 발송 — 수신자 후보 + 본문 빌더 + 핸들러 ─────────────────────────
  // crew master employeeNo lookup — email/이름 enrich 에 사용
  const crewByEmpNo = new Map<string, (typeof crewList)[number]>();
  for (const c of crewList) {
    if (c.employeeNo) crewByEmpNo.set(c.employeeNo, c);
  }

  // 현재 편의 승무원 배정 여부 — 메일 버튼 노출/활성 판단 전용.
  // (다이얼로그 안의 수신자 목록은 선택 구간 합집합인 recipientRows 를 쓴다)
  const recipientCandidates = crews
    .map((c) => {
      const empNo = c.crewId ?? "";
      const master = empNo ? crewByEmpNo.get(empNo) : undefined;
      return {
        empNo,
        role: (c.role ?? "").toUpperCase(),
        name: master?.crewName ?? c.crewName ?? empNo,
        email: master?.email ?? "",
      };
    })
    .filter((r) => r.empNo);

  const toggleRecipient = (email: string) => {
    const willCheck = !selectedEmails.has(email);
    setSelectedEmails((prev) => {
      const next = new Set(prev);
      if (willCheck) next.add(email);
      else next.delete(email);
      return next;
    });
    // 규칙 ③ — 명시적으로 해제한 email 은 이후 구간 토글로 되살아나지 않는다.
    setManuallyUnchecked((prev) => {
      const next = new Set(prev);
      if (willCheck) next.delete(email);
      else next.add(email);
      return next;
    });
  };

  const toggleLeg = (legId: string) => {
    setSelectedLegIds((prev) => {
      const next = new Set(prev);
      if (next.has(legId)) next.delete(legId);
      else next.add(legId);
      return next;
    });
  };

  const addExtraEmail = () => {
    const v = extraEmailInput.trim();
    if (!v) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) {
      toast.error(
        t({
          ko: "올바른 이메일 형식이 아닙니다.",
          en: "Invalid email format.",
        }),
      );
      return;
    }
    if (selectedEmails.has(v) || extraEmails.includes(v)) {
      toast.error(
        t({ ko: "이미 추가된 이메일입니다.", en: "Email already added." }),
      );
      return;
    }
    setExtraEmails((prev) => [...prev, v]);
    setExtraEmailInput("");
  };

  const removeExtraEmail = (email: string) => {
    setExtraEmails((prev) => prev.filter((e) => e !== email));
  };

  const handleOpenMail = () => {
    // 다구간(연결편 통합)에서는 현재 편이 페리(승객 0)여도 형제 구간에 승객이 있으면
    // 발송할 수 있어야 한다. 형제 구간은 다이얼로그를 열어야 조회되므로 여기서는
    // "통합 후보가 존재할 수 있는가"(trip/계약 보유)로만 완화하고,
    // 실제 "승객 합 > 0" 검증은 다이얼로그 안(발송 버튼)에서 한다.
    if (passengers.length === 0 && !hasMailGroupKey) {
      toast.error(
        t({
          ko: "탑승객이 배정되어 있지 않습니다.",
          en: "No passengers assigned.",
        }),
      );
      return;
    }
    setMailDialogOpen(true);
  };

  const handleCopyBody = () => {
    navigator.clipboard.writeText(mailPayload.body);
    toast.success(
      t({ ko: "본문을 복사했습니다.", en: "Body copied to clipboard." }),
    );
  };

  const handleSendMail = () => {
    if (mailRecipients.length === 0) {
      toast.error(
        t({
          ko: "수신자를 1명 이상 선택하세요.",
          en: "Select at least one recipient.",
        }),
      );
      return;
    }
    if (mailSelectablePaxTotal === 0) {
      toast.error(
        t({
          ko: "탑승객이 배정되어 있지 않습니다.",
          en: "No passengers assigned.",
        }),
      );
      return;
    }
    const gmailUrl = mailPayload.url;

    // Gmail 은 compose URL 이 길면 본문을 오류 없이 잘라낸다 — 사용자는 명단 일부가
    // 빠진 채 발송하고 나중에야 안다. 공식 한계치가 문서화돼 있지 않아 보수적 임계로
    // 미리 경고한다. 실측: 승객 5명 1구간 기준 약 2,500자.
    if (gmailUrl.length > GMAIL_URL_WARN_LEN) {
      toast.warning(
        t({
          ko: "본문이 길어 Gmail 에서 일부가 잘릴 수 있습니다. 발송 전 작성창에서 명단이 온전한지 확인해주세요.",
          en: "The body is long and Gmail may truncate it. Verify the manifest in the compose window before sending.",
        }),
      );
    }

    // 별도 팝업 창 — 새 탭 전환 부담 없이 같은 화면 위에 작은 윈도우로 띄움.
    // features 에 width/height 지정 시 브라우저가 탭이 아닌 popup window 로 처리.
    const popupFeatures = [
      "popup=yes",
      "width=900",
      "height=720",
      "scrollbars=yes",
      "resizable=yes",
      "noopener",
      "noreferrer",
    ].join(",");
    const opened = window.open(gmailUrl, "_blank", popupFeatures);
    if (!opened) {
      toast.error(
        t({
          ko: "팝업이 차단되었습니다. 브라우저 팝업 허용 후 다시 시도해주세요.",
          en: "Popup blocked. Allow popups for this site and try again.",
        }),
      );
      return;
    }
    setMailDialogOpen(false);
    toast.success(
      t({
        ko: "Gmail 작성창을 팝업으로 열었습니다. 발송 전 내용을 확인해주세요.",
        en: "Gmail compose opened in a popup window. Review before sending.",
      }),
    );
  };

  // ─── PDF 양식 props 빌더 — 미리보기 / 다운로드 / 업로드 공용 ──────────────
  // @react-pdf/renderer SchedulePaxPdfDocument 와 동일 시그니처. 한 곳에서 데이터 조립.
  // 양식 구분(paxUploadManifestType)에 따라 REGULAR / LONG_TERM_CHARTER 분기.
  const buildPdfProps = (): SchedulePaxPdfDocumentProps => {
    if (paxUploadManifestType === "LONG_TERM_CHARTER") {
      return {
        manifestType: "LONG_TERM_CHARTER",
        flightDate: flightSummary?.flightDate ?? "",
        aircraftId: flightSummary?.aircraftId ?? "",
        routeChain: charterLegs.routeChain,
        segmentPairs: charterLegs.segmentPairs,
        operatorLabel: CHARTER_OPERATOR_LABEL,
        lang: "ko",
      };
    }
    return {
      flightDate: flightSummary?.flightDate ?? "",
      aircraftId: flightSummary?.aircraftId ?? "",
      departure: flightSummary?.departureHeliportId ?? "",
      arrival: flightSummary?.arrivalHeliportId ?? "",
      pilotName,
      crewRows: printCrewRows,
      passengerRows: printPassengerRows,
    };
  };

  // ─── Passenger Manifest PDF 업로드 + 첨부 목록 ──────────────────────────
  // BE 시그니처: scheduleId + passengerId + manifestType 3개 query 모두 필수.
  // 따라서 단순 file input 이 아닌 "탑승객 + manifest type" 선택 다이얼로그를 거침.
  const PAX_DOC_TYPE = "passenger-manifest" as const;
  const paxFilesQuery = useDocumentList(
    PAX_DOC_TYPE,
    scheduleId ? scheduleId : null,
  );
  const paxUploadMutation = useUploadPassengerManifest();
  const paxFiles = paxFilesQuery.data ?? [];

  // 새 PDF 파일명 suffix — 동일 schedule 의 첨부 중 trailing `_N` 패턴을 스캔해 max+1.
  // 파일이 없으면 1 부터 시작. 사용자가 중간 파일 삭제해도 충돌 없이 다음 번호 부여.
  // FPL/W&B/fleet logbook 탭과 동일 패턴.
  const nextPaxPdfIndex = (() => {
    const indices = paxFiles
      .map((f) => {
        const m = (f.originalFilename ?? "").match(/_(\d+)(?:\.pdf)?$/i);
        return m ? Number(m[1]) : 0;
      })
      .filter((n) => n > 0);
    return indices.length > 0 ? Math.max(...indices) + 1 : 1;
  })();

  // 미리보기·업로드 통합 다이얼로그 — open 만 부모가 추적. PDF Blob/뷰어 cleanup 은 PdfPreviewDialog 내부.
  const [paxPreviewOpen, setPaxPreviewOpen] = React.useState(false);
  const [paxUploadPassengerId, setPaxUploadPassengerId] = React.useState("");
  const [paxUploadManifestType, setPaxUploadManifestType] =
    React.useState<PassengerManifestType>("REGULAR");

  // 다이얼로그 open 시 기본 탑승객/manifest type 세팅
  // passengersRef 로 최신 passengers 추적 — dep 은 paxPreviewOpen 만 유지.
  const passengersRef = React.useRef(passengers);
  React.useEffect(() => {
    passengersRef.current = passengers;
  });
  React.useEffect(() => {
    if (!paxPreviewOpen) return;
    const firstId = passengersRef.current.find(
      (p) => typeof p.passengerId === "string" && p.passengerId.length > 0,
    )?.passengerId;
    setPaxUploadPassengerId(firstId ?? "");
    // 양식 구분(paxUploadManifestType)은 여기서 리셋하지 않는다 — 아래 스케줄 단위
    // 기본값 effect 가 잡고, 그 뒤 사용자가 바꾼 선택은 다이얼로그를 다시 열어도 유지한다.
  }, [paxPreviewOpen]);

  // 양식 기본값 — 스케줄에 전세 계약(reservationContractId)이 연결돼 있으면 장기전세다.
  // 계약 연결 자체가 판정 기준이다(contractType 은 CHARTER/PERIOD 로 갈리지만 장기전세
  // 계약도 CHARTER 로 들어와 구분이 안 된다 — 실데이터 63건 확인).
  // dep 이 스케줄 단위라 사용자가 Select 로 바꾼 선택은 덮어쓰지 않는다.
  const isContractSchedule = !!flightSummary?.reservationContractId;
  React.useEffect(() => {
    setPaxUploadManifestType(
      isContractSchedule ? "LONG_TERM_CHARTER" : "REGULAR",
    );
  }, [scheduleId, isContractSchedule]);

  // ─── 장기전세 양식 데이터 — 연결편 전 구간 + 구간별 탑승객 ────────────────
  // 양식 구분이 LONG_TERM_CHARTER 일 때만 조회한다(REGULAR 은 추가 네트워크 0).
  const isCharterManifest = paxUploadManifestType === "LONG_TERM_CHARTER";
  // 메일 본문 발송은 장기전세 "운항"에만 적용한다 — 사용자가 바꿀 수 있는 PDF 양식 선택값이 아니라
  // 운항 자체(전세 계약 연결)로 판정해, 일반 운항이 본문 발송으로 바뀌지 않게 한다.
  const isCharterMail = isContractSchedule;

  // 다구간 통합 발송 후보 판정 축 — trip(OFP) 우선, 없으면 예약계약.
  // 둘 다 없으면 구간을 신뢰할 수 없어 단일 구간으로 유지한다
  // (무관한 자체·정기 운항이 섞여 승객 개인정보가 오발송되는 것보다 안전).
  const mailGroupTripId = flightSummary?.tripId ?? "";
  const mailGroupContractId = flightSummary?.reservationContractId ?? "";
  const hasMailGroupKey = !!(mailGroupTripId || mailGroupContractId);
  const mailChainEnabled =
    mailDialogOpen &&
    hasMailGroupKey &&
    !!flightSummary?.flightDate &&
    !!flightSummary?.aircraftId;

  // 연결편 데이터가 필요한 상황 — 장기전세 PDF 양식 또는 메일 통합 발송 다이얼로그.
  const needsChainData = isCharterManifest || mailChainEnabled;

  // 같은 날 · 같은 기체의 스케줄 — OFP 탭과 동일한 쿼리 파라미터라 react-query 캐시 공유.
  const dayLegsQuery = useScheduleList(
    needsChainData && flightSummary?.flightDate && flightSummary?.aircraftId
      ? {
          startDate: flightSummary.flightDate,
          endDate: flightSummary.flightDate,
          aircraftId: flightSummary.aircraftId,
        }
      : {},
  );

  // 연결편 체인 — tripId 커버리지가 낮아 기체(aircraftId) 축 + 공간·시간 연속으로 묶는다.
  const charterChainLegs: Schedule[] = (() => {
    if (!needsChainData || !scheduleId) return [];
    const all = dayLegsQuery.data ?? [];
    if (all.length === 0) return [];
    const chains = computeConnectedFlights(all, {
      keyOf: (s) => [s.aircraftId ?? ""],
    });
    const chain = chains.find((c) => c.legs.some((l) => l.id === scheduleId));
    return chain ? chain.legs : [];
  })();

  // leg 별 탑승객 fan-out — Schedule.passengers 는 list 응답이 채우는지 미검증이라 직접 조회.
  const charterLegIds = charterChainLegs
    .map((l) => l.id)
    .filter((id): id is string => typeof id === "string" && id.length > 0);
  const charterPassengerQueries = useQueries({
    queries: charterLegIds.map((id) => ({
      queryKey: scheduleKeys.passengers(id),
      queryFn: () => fetchSchedulePassengers(id),
      enabled: needsChainData,
    })),
  });

  // 구간 라벨용 헬리포트 한글 마스터명 (축약 매핑 없이 마스터 값 그대로)
  const heliportsQuery = useHeliportList({});
  const heliportNameByCode: Record<string, string> = {};
  for (const h of heliportsQuery.data ?? []) {
    if (h.heliportCode && h.heliportName)
      heliportNameByCode[h.heliportCode] = h.heliportName;
  }

  const charterPassengersByLegId: Record<string, SchedulePassengerEntry[]> = {};
  charterLegIds.forEach((id, i) => {
    const q = charterPassengerQueries[i];
    charterPassengersByLegId[id] = q && q.data ? q.data : [];
  });

  const charterLegs = buildCharterLegs({
    legs: charterChainLegs.map((l) => ({
      id: l.id,
      departureHeliportId: l.departureHeliportId,
      arrivalHeliportId: l.arrivalHeliportId,
    })),
    passengersByLegId: charterPassengersByLegId,
    heliportNameByCode,
  });

  // 미리보기 재생성 트리거 — 양식 전환 및 구간·탑승객 데이터 도착 시 PDF 재생성.
  const charterPreviewKey = `${paxUploadManifestType}|${charterLegs.routeChain}|${charterLegs.segmentPairs
    .flat()
    .map((s) => s.rows.length)
    .join(",")}`;

  // ─── 다구간 통합 발송 — 후보 구간 + 구간별 승무원 ─────────────────────────
  // 연결편 체인(같은 기체·같은 날·공간 연속) 중 현재 편과 같은 trip/계약인 leg 만 후보.
  // 자동 수집은 후보 제시까지고, 최종 포함은 사용자 체크로 확정한다.
  const mailCandidateLegs: Schedule[] = mailChainEnabled
    ? charterChainLegs.filter((l) =>
        mailGroupTripId
          ? l.tripId === mailGroupTripId
          : l.reservationContractId === mailGroupContractId,
      )
    : [];
  const mailCandidateIds = mailCandidateLegs
    .map((l) => l.id)
    .filter((id): id is string => typeof id === "string" && id.length > 0);
  const isMultiLegMail = mailCandidateIds.length > 1;

  // leg 별 승무원 fan-out — 현재 편은 prop(crews)이 최신이라 그대로 쓰고 형제 편만 조회.
  const mailCrewQueries = useQueries({
    queries: mailCandidateIds.map((id) => ({
      queryKey: scheduleKeys.crews(id),
      queryFn: () => fetchScheduleCrews(id),
      enabled: mailChainEnabled,
    })),
  });
  const mailCrewsByLegId: Record<string, ScheduleCrew[]> = {};
  mailCandidateIds.forEach((id, i) => {
    const q = mailCrewQueries[i];
    mailCrewsByLegId[id] = q && q.data ? q.data : [];
  });

  // 초기 체크 기본값("승객이 배정된 구간")을 정확히 잡으려면 구간 데이터가 도착해야 한다.
  // 통합 후보가 애초에 없는 스케줄은 즉시 준비 완료 — 단일 구간 동작이 지연되지 않는다.
  const mailDataReady =
    !mailChainEnabled ||
    (!dayLegsQuery.isPending &&
      !charterPassengerQueries.some((q) => q.isPending) &&
      !mailCrewQueries.some((q) => q.isPending));

  const mailLegViews: MailLegView[] = isMultiLegMail
    ? mailCandidateLegs.map((l, i) => {
        const id = l.id ?? "";
        const isCurrent = !!scheduleId && id === scheduleId;
        return {
          id,
          index: i + 1,
          departure: l.departureHeliportId ?? "",
          arrival: l.arrivalHeliportId ?? "",
          etd: formatLocalTime(l.etd),
          eta: formatLocalTime(l.eta),
          isCurrent,
          // 현재 편은 화면과 메일 내용이 어긋나지 않도록 prop 데이터를 우선한다.
          crews: isCurrent ? crews : (mailCrewsByLegId[id] ?? []),
          passengers: isCurrent
            ? passengers
            : (charterPassengersByLegId[id] ?? []),
        };
      })
    : [
        {
          id: scheduleId ?? "",
          index: 1,
          departure: flightSummary?.departureHeliportId ?? "",
          arrival: flightSummary?.arrivalHeliportId ?? "",
          etd: flightSummary?.etd ?? "",
          eta: flightSummary?.eta ?? "",
          isCurrent: true,
          crews,
          passengers,
        },
      ];

  // 현재 열려 있는 구간은 체크 여부와 무관하게 항상 포함(화면·메일 불일치 방지).
  const includedLegIds = new Set(
    mailLegViews
      .filter((l) => l.isCurrent || selectedLegIds.has(l.id))
      .map((l) => l.id),
  );
  const mailSelectablePaxTotal = mailLegViews.reduce(
    (n, l) => n + l.passengers.length,
    0,
  );

  const recipientRows = buildMailRecipientRows(
    mailLegViews,
    includedLegIds,
    crewByEmpNo,
  );
  const autoEmails = new Set<string>();
  for (const r of recipientRows) if (r.email) autoEmails.add(r.email);
  // 구간 토글 감지용 dep — Set 은 참조가 매 렌더 바뀌어 dep 으로 못 쓴다.
  const autoEmailsKey = Array.from(autoEmails).sort().join(",");

  // 최신 파생값을 effect 에 넘기는 ref (dep 은 오픈 상태·데이터 준비 여부만 유지)
  const mailCtxRef = React.useRef({ legViews: mailLegViews, crewByEmpNo });
  const autoEmailsRef = React.useRef(autoEmails);
  const manuallyUncheckedRef = React.useRef(manuallyUnchecked);
  React.useEffect(() => {
    mailCtxRef.current = { legViews: mailLegViews, crewByEmpNo };
    autoEmailsRef.current = autoEmails;
    manuallyUncheckedRef.current = manuallyUnchecked;
  });

  // 다이얼로그 오픈 1회 초기화 — 구간 데이터가 준비된 뒤 한 번만 돈다.
  const mailInitializedRef = React.useRef(false);
  const prevAutoEmailsRef = React.useRef<Set<string>>(new Set());
  React.useEffect(() => {
    if (!mailDialogOpen) {
      mailInitializedRef.current = false;
      return;
    }
    if (mailInitializedRef.current || !mailDataReady) return;
    mailInitializedRef.current = true;

    const { legViews, crewByEmpNo: masters } = mailCtxRef.current;
    // 기본 체크 = 현재 구간 + 승객이 배정된 구간. 승객 0 구간은 목록엔 보이되 미체크.
    const initialLegIds = new Set<string>();
    for (const l of legViews) {
      if (l.isCurrent || l.passengers.length > 0) initialLegIds.add(l.id);
    }
    const initialEmails = new Set<string>();
    for (const r of buildMailRecipientRows(legViews, initialLegIds, masters)) {
      if (r.email) initialEmails.add(r.email);
    }
    setSelectedLegIds(initialLegIds);
    setSelectedEmails(initialEmails);
    setManuallyUnchecked(new Set());
    setExtraEmails([]);
    setExtraEmailInput("");
    // 이 시점의 autoEmails 는 아직 초기 구간 반영 전이라 그대로 baseline 으로 둔다.
    // 다음 렌더에서 동기화 effect 가 차분만큼 추가한다(이미 initialEmails 에 있어 무변화).
    prevAutoEmailsRef.current = autoEmailsRef.current;
  }, [mailDialogOpen, mailDataReady]);

  // 구간 체크 변화 → 수신자 자동 동기화 (①추가 ②제거 ③명시적 해제 보존)
  React.useEffect(() => {
    if (!mailDialogOpen || !mailInitializedRef.current) return;
    const auto = autoEmailsRef.current;
    const prev = prevAutoEmailsRef.current;
    if (auto.size === prev.size && Array.from(auto).every((e) => prev.has(e)))
      return;
    const unchecked = manuallyUncheckedRef.current;
    setSelectedEmails((cur) => {
      const next = new Set(cur);
      // ① 새로 체크된 구간의 승무원 email 자동 추가 — ③ 명시적 해제분은 제외
      for (const e of auto)
        if (!prev.has(e) && !unchecked.has(e)) next.add(e);
      // ② 체크 해제된 구간에만 있던 email 자동 제거 (수동 추가분은 extraEmails 라 무관)
      for (const e of prev) if (!auto.has(e)) next.delete(e);
      return next;
    });
    prevAutoEmailsRef.current = auto;
  }, [mailDialogOpen, autoEmailsKey]);

  // 메일 다이얼로그 "① PDF 다운로드" — 즉석 생성 후 다운로드 (미리보기 다이얼로그 외부 호출).
  const handleDownloadPdf = async () => {
    // 다구간이면 채번 자리를 "{계약번호 또는 첫 스케줄번호}-{N}LEG" 로 바꾼다.
    // trailing `_N` 채번 정규식과 충돌하지 않는 위치라 기존 suffix 스캔은 그대로 동작.
    const multiLegScheduleNo = `${
      flightSummary?.reservationContractId ||
      mailCandidateLegs[0]?.scheduleNo ||
      flightSummary?.scheduleNo ||
      ""
    }-${mailLegViews.length}LEG`;
    const fileName = safePdfFilename({
      prefix: "PAX",
      scheduleNo: isMultiLegMail
        ? multiLegScheduleNo
        : flightSummary?.scheduleNo,
      flightDate: flightSummary?.flightDate,
      suffix: nextPaxPdfIndex,
    });
    // 장기전세 양식은 전 구간을 담으므로 현재 편이 페리(승객 0)여도 생성 가능.
    const pdfHasPassengers =
      passengers.length > 0 ||
      (isCharterManifest &&
        charterLegs.segmentPairs.some((pair) =>
          pair.some((s) => s.rows.length > 0),
        ));
    if (!pdfHasPassengers) {
      toast.error(
        t({
          ko: "탑승객이 배정되어 있지 않습니다.",
          en: "No passengers assigned.",
        }),
      );
      return;
    }
    setIsGeneratingPdf(true);
    try {
      const { generatePaxManifestPdfBlob } = await import(
        "@/lib/pax-manifest-pdf"
      );
      const blob = await generatePaxManifestPdfBlob(buildPdfProps());
      downloadBlob(blob, fileName);
    } catch (err) {
      console.error(err);
      toast.error(t({ ko: "PDF 생성 실패", en: "Failed to generate PDF" }));
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  // 회사명 lookup — businessNo → companyName. react-query 캐시가 다른 페이지의 동일 호출과 공유되어 추가 fetch 없음.
  const companyQuery = useCompanyList({});
  const companyMap: Record<string, string> = {};
  for (const c of companyQuery.data ?? []) {
    if (c.businessNo && c.companyName) companyMap[c.businessNo] = c.companyName;
  }

  // print view 에 넘길 데이터 — crew/passenger master Map 빌드
  const crewMasterMap = new Map<string, (typeof crewList)[number]>();
  for (const c of crewList)
    if (c.employeeNo) crewMasterMap.set(c.employeeNo, c);
  const passengerMasterMap = new Map<string, (typeof passengerList)[number]>();
  for (const p of passengerList) if (p.id) passengerMasterMap.set(p.id, p);
  const { crewRows: printCrewRows, passengerRows: printPassengerRows } =
    mapPaxPrintRows({
      crews,
      crewMaster: crewMasterMap,
      passengers,
      passengerMaster: passengerMasterMap,
      companyMap,
    });
  // 비행계획의 "조종사" 열 — 기장석(C) 우선, 없으면 부기장석(F). 좌석(mission) 기준.
  const pilotName =
    findCrewBySeat(printCrewRows, "C")?.name ??
    findCrewBySeat(printCrewRows, "F")?.name ??
    "";

  // ─── 메일 본문·제목·URL — 순수 빌더(@/lib/pax-mail-body)에 위임 ────────────
  // 현재 편은 이미 만들어 둔 print row 를 재사용하고, 형제 편만 추가 매핑한다.
  const mailBodyLegs: PaxMailLeg[] = mailLegViews.map((l) => {
    const rows = l.isCurrent
      ? { crewRows: printCrewRows, passengerRows: printPassengerRows }
      : mapPaxPrintRows({
          crews: l.crews,
          crewMaster: crewMasterMap,
          passengers: l.passengers,
          passengerMaster: passengerMasterMap,
          companyMap,
        });
    return {
      departure: l.departure,
      arrival: l.arrival,
      etd: l.etd,
      eta: l.eta,
      crewRows: rows.crewRows.map((c) => ({
        name: c.name,
        birthDate: c.birthDate,
        affiliation: c.affiliation,
        note: c.role,
      })),
      passengerRows: rows.passengerRows.map((p) => ({
        name: p.name,
        birthDate: p.birthDate,
        affiliation: p.affiliation,
        note: p.note,
      })),
      included: includedLegIds.has(l.id),
    };
  });

  const mailRecipients = [...Array.from(selectedEmails), ...extraEmails];

  // 장기전세는 첨부 PDF 대신 양식 내용을 본문에 싣는다. 구간은 수신자와 같은 기준(체크된 구간).
  const includedMailLegs = mailLegViews.filter((l) => includedLegIds.has(l.id));
  const mailCharterLegs = buildCharterLegs({
    legs: includedMailLegs.map((l) => ({
      id: l.id,
      departureHeliportId: l.departure,
      arrivalHeliportId: l.arrival,
    })),
    passengersByLegId: Object.fromEntries(
      includedMailLegs.map((l) => [l.id, l.passengers]),
    ),
    heliportNameByCode,
  });

  // Gmail 은 URL 이 길면 본문을 조용히 잘라내므로, 임계 초과 시 상세 명단을 빼고
  // 여정 요약만 남긴다(상세는 첨부 PDF 에 전부 들어 있어 정보 손실 없음). 장기전세는 축약 안 함.
  const mailPayload = buildAdaptivePaxMail({
    to: mailRecipients.join(","),
    legs: mailBodyLegs,
    summary: flightSummary
      ? {
          scheduleNo: flightSummary.scheduleNo,
          flightDate: flightSummary.flightDate,
          aircraftId: flightSummary.aircraftId,
        }
      : undefined,
    lang,
    charter: isCharterMail
      ? {
          flightDate: flightSummary?.flightDate,
          aircraftId: flightSummary?.aircraftId,
          routeChain: mailCharterLegs.routeChain,
          segments: mailCharterLegs.segmentPairs.flat(),
        }
      : undefined,
  });
  const mailUrlOverLimit = mailPayload.urlLength > GMAIL_URL_WARN_LEN;

  // 첨부 PDF 안내 — 어떤 양식이 어느 범위로 받아지는지 명시 (선택 UI 는 미리보기 쪽에만 존재).
  const manifestTypeLabel = isCharterManifest
    ? t({ ko: "장기 전세", en: "Long-term charter" })
    : t({ ko: "일반", en: "Regular" });
  const pdfScopeLabel =
    isCharterManifest && isMultiLegMail
      ? t({
          ko: `${mailLegViews.length}개 구간 통합`,
          en: `${mailLegViews.length} legs combined`,
        })
      : t({ ko: "현재 구간", en: "current leg" });

  return (
    <TabsContent value="pax" className="space-y-3 mt-0">
      <ConfirmationModal
        open={!!removeTarget}
        onOpenChange={(o) => {
          if (!o) setRemoveTarget(null);
        }}
        title={t({ ko: "탑승객 제거", en: "Remove Passenger" })}
        description={t({
          ko: "이 탑승객을 제거하시겠습니까?",
          en: "Are you sure you want to remove this passenger?",
        })}
        type="warning"
        confirmText={t({ ko: "제거", en: "Remove" })}
        onConfirm={async () => {
          if (!removeTarget) return;
          onRemove(removeTarget);
        }}
      />

      {isCreating ? (
        <div
          className="rounded-lg border border-dashed p-8 text-center text-muted-foreground text-sm"
          data-testid="schedule-pax-pending-create"
        >
          {t({
            ko: "스케줄을 먼저 저장해 주세요.",
            en: "Please save the schedule first.",
          })}
        </div>
      ) : (
        <>
          {/* ── 탑승객 추가 폼 ── */}
          <div className="rounded-lg border p-3 space-y-3 bg-card">
            <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Users className="h-4 w-4 text-primary" />
              {t({ ko: "탑승객 추가", en: "Add Passenger" })}
            </h3>

            {/* 1행: 탑승객 이름 (전체 너비) */}
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-muted-foreground">
                {t({ ko: "탑승객 *", en: "Passenger *" })}
              </Label>
              <ComboboxHybrid
                value={passengerForm.passengerName ?? ""}
                onChange={(v) => {
                  // 입력값이 마스터 이름과 정확히 일치하면 기존 passenger 선택 (id/weight 자동 enrich),
                  // 일치하지 않으면 신규 모드 — passengerId 를 비워두고 이메일 row 노출.
                  const trimmed = v.trim();
                  const matched = trimmed
                    ? passengerList.find(
                        (p) => (p.passengerName ?? "").trim() === trimmed,
                      )
                    : undefined;
                  setPassengerForm({
                    ...passengerForm,
                    passengerName: v,
                    passengerId: matched?.id,
                    passengerWeight: matched?.weightKg,
                  });
                  if (matched) {
                    setNewPassengerEmail("");
                    setNewPassengerPhone("");
                    setNewPassengerPosition("");
                  }
                }}
                options={passengerNameOptions}
                placeholder={
                  isPassengerListPending
                    ? "Loading..."
                    : "이름 입력 또는 선택"
                }
                disabled={isPassengerListPending}
                data-testid="passenger-picker"
              />
            </div>

            {/* 2행: 객실 존 + 좌석 번호 + 수하물 */}
            <div className="grid gap-3 grid-cols-3">
              {/* 객실 존 — W&B CG 계산용. BE cabinZone 미반영이라 저장은 BE 머지 후 영속화. */}
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">
                  {t({ ko: "객실 존 (W&B)", en: "Cabin Zone (W&B)" })}
                </Label>
                <Select
                  value={passengerForm.cabinZone ?? "__none__"}
                  onValueChange={(v) =>
                    setPassengerForm({
                      ...passengerForm,
                      cabinZone: v === "__none__" ? undefined : (v as CabinZone),
                    })
                  }
                >
                  <SelectTrigger className="h-9 text-sm">
                    <SelectValue
                      placeholder={t({ ko: "미지정", en: "Unassigned" })}
                    />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">
                      {t({ ko: "미지정", en: "Unassigned" })}
                    </SelectItem>
                    {CABIN_ZONES.map((z) => (
                      <SelectItem key={z} value={z}>
                        {statusLabel(t, CABIN_ZONE[z].label)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">
                  {t({ ko: "좌석 번호", en: "Seat No" })}
                </Label>
                <Input
                  value={passengerForm.seatNo ?? ""}
                  onChange={(e) =>
                    setPassengerForm({
                      ...passengerForm,
                      seatNo: e.target.value,
                    })
                  }
                  className="h-9 text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">
                  {t({ ko: "수하물 (kg)", en: "Baggage (kg)" })}
                </Label>
                <Input
                  type="number"
                  min={0}
                  value={passengerForm.baggageWeight ?? ""}
                  onChange={(e) =>
                    setPassengerForm({
                      ...passengerForm,
                      baggageWeight:
                        e.target.value === ""
                          ? undefined
                          : Number(e.target.value),
                    })
                  }
                  className="h-9 text-sm"
                  data-testid="new-passenger-baggage-input"
                />
              </div>
            </div>

            {/* 신규 탑승객 — 마스터에 자동 등록할 필드.
                이메일·핸드폰·직책 모두 선택 (이메일 미입력 시 합성 식별자로 PK 채움). */}
            {isNewPassenger && (
              <div className="rounded-md border border-dashed border-primary/40 bg-primary/5 p-3 space-y-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-primary">
                    {t({ ko: "신규 탑승객 정보", en: "New Passenger Info" })}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {t({
                      ko: "마스터에 자동 등록됩니다",
                      en: "Will be auto-registered",
                    })}
                  </span>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-muted-foreground">
                    {t({ ko: "이메일", en: "Email" })}
                  </Label>
                  <Input
                    type="email"
                    value={newPassengerEmail}
                    onChange={(e) => setNewPassengerEmail(e.target.value)}
                    placeholder="passenger@example.com"
                    className="h-9 text-sm"
                    data-testid="new-passenger-email-input"
                  />
                </div>
                <div className="grid gap-3 grid-cols-2">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium text-muted-foreground">
                      {t({ ko: "핸드폰 번호", en: "Phone" })}
                    </Label>
                    <Input
                      type="tel"
                      value={newPassengerPhone}
                      onChange={(e) => setNewPassengerPhone(e.target.value)}
                      placeholder="010-0000-0000"
                      className="h-9 text-sm"
                      data-testid="new-passenger-phone-input"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium text-muted-foreground">
                      {t({ ko: "직책", en: "Position" })}
                    </Label>
                    <Input
                      value={newPassengerPosition}
                      onChange={(e) => setNewPassengerPosition(e.target.value)}
                      className="h-9 text-sm"
                      data-testid="new-passenger-position-input"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-muted-foreground">
                    {t({ ko: "VIP 유형", en: "VIP Type" })}
                  </Label>
                  <SearchableCombobox
                    items={vipTypes}
                    value={newPassengerVipType}
                    onChange={(key) => setNewPassengerVipType(key)}
                    getKey={(vt) => vt.code}
                    getSearchText={(vt) => `${vt.code} ${vt.name ?? ""}`}
                    renderItem={(vt) => (
                      <span className="flex items-center gap-2">
                        <span className="font-mono text-xs">{vt.code}</span>
                        {vt.name && (
                          <span className="text-muted-foreground truncate">{vt.name}</span>
                        )}
                      </span>
                    )}
                    placeholder={t({ ko: "일반 승객 (선택 없음)", en: "Standard (no VIP)" })}
                    searchPlaceholder={t({ ko: "코드·이름 검색", en: "Search code/name" })}
                    emptyMessage={t({ ko: "VIP 유형 없음", en: "No VIP types" })}
                    disabled={vipTypeListQuery.isPending}
                    data-testid="new-passenger-vip-type-input"
                  />
                </div>
              </div>
            )}

            <Button
              type="button"
              size="sm"
              onClick={handleAdd}
              disabled={isAddPending || createPassengerMutation.isPending}
              data-testid="add-passenger-button"
            >
              {createPassengerMutation.isPending
                ? t({ ko: "등록 중...", en: "Creating..." })
                : t({ ko: "탑승객 추가", en: "Add Passenger" })}
            </Button>
          </div>

          {/* ── 명단 상단 액션 행 — PDF 인쇄 + 메일 발송 ──
              현재 편이 페리(승객 0)여도 통합 발송 후보(trip/계약)가 있고 승무원이
              배정돼 있으면 메일 버튼에 도달할 수 있어야 한다. */}
          {(passengers.length > 0 ||
            (hasMailGroupKey && recipientCandidates.length > 0)) && (
            <div className="@container flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-medium text-muted-foreground">
                {t({
                  ko: `탑승객 ${passengers.length}명`,
                  en: `${passengers.length} passenger${passengers.length !== 1 ? "s" : ""}`,
                })}
              </span>
              <div className="flex items-center gap-2 flex-wrap">
                {/* 첨부 PDF 목록 popover */}
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="gap-1.5"
                      disabled={
                        !scheduleId ||
                        (paxFiles.length === 0 && !paxFilesQuery.isPending)
                      }
                      data-testid="pax-pdf-popover-trigger"
                      title={
                        paxFilesQuery.isPending
                          ? t({
                              ko: "PDF 불러오는 중...",
                              en: "Loading PDFs...",
                            })
                          : t({
                              ko: `첨부 PDF ${paxFiles.length}건`,
                              en: `${paxFiles.length} attached PDFs`,
                            })
                      }
                    >
                      <FileText className="h-3.5 w-3.5 text-muted-foreground" />
                      <span className="hidden @[560px]:inline">
                        {paxFilesQuery.isPending
                          ? t({
                              ko: "PDF 불러오는 중...",
                              en: "Loading PDFs...",
                            })
                          : `PDF (${paxFiles.length})`}
                      </span>
                      <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent
                    className="w-80 p-2 space-y-1"
                    align="end"
                    data-testid="pax-pdf-popover-content"
                  >
                    {paxFilesQuery.isPending ? (
                      <p className="text-xs text-muted-foreground px-2 py-1">
                        {t(L.loading)}
                      </p>
                    ) : paxFiles.length === 0 ? (
                      <p className="text-xs text-muted-foreground px-2 py-1">
                        {t({
                          ko: "첨부된 PDF가 없습니다.",
                          en: "No attached PDFs.",
                        })}
                      </p>
                    ) : (
                      paxFiles.map((f) => (
                        <div
                          key={`${f.id ?? f.originalFilename}-${f.version ?? 0}`}
                          className="flex items-center justify-between gap-2 text-xs bg-muted/40 rounded border border-border/60 p-2"
                        >
                          <div className="flex-1 min-w-0">
                            <p className="font-medium truncate">
                              {f.originalFilename ?? "-"}
                            </p>
                            <p className="text-muted-foreground font-mono text-xs">
                              v{f.version ?? "-"}
                              {f.createdAt ? ` · ${f.createdAt}` : ""}
                            </p>
                          </div>
                          {scheduleId && (
                            <a
                              href={getDocumentFileUrl(
                                PAX_DOC_TYPE,
                                scheduleId,
                                f.version,
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center justify-center h-7 w-7 rounded hover:bg-accent text-muted-foreground flex-none"
                              title={t(L.download)}
                            >
                              <Download className="h-3.5 w-3.5" />
                            </a>
                          )}
                        </div>
                      ))
                    )}
                  </PopoverContent>
                </Popover>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setPaxPreviewOpen(true)}
                  disabled={passengers.length === 0}
                  data-testid="pax-preview-pdf-button"
                  title={t({
                    ko: "양식 PDF 미리보기 (다운로드·업로드 가능)",
                    en: "Preview manifest PDF (download / upload)",
                  })}
                >
                  <FileText className="h-3.5 w-3.5 @[560px]:mr-1.5" />
                  <span className="hidden @[560px]:inline">
                    {t({ ko: "PDF 미리보기", en: "Preview PDF" })}
                  </span>
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleOpenMail}
                  disabled={recipientCandidates.length === 0}
                  data-testid="pax-send-mail-button"
                  title={
                    recipientCandidates.length === 0
                      ? t({
                          ko: "배정된 승무원이 없습니다",
                          en: "No crew assigned",
                        })
                      : t({
                          ko: "승무원에게 명단 메일 발송",
                          en: "Email manifest to crew",
                        })
                  }
                >
                  <Mail className="h-3.5 w-3.5 @[560px]:mr-1.5" />
                  <span className="hidden @[560px]:inline">
                    {t({ ko: "승무원에게 메일", en: "Email Crew" })}
                  </span>
                </Button>
              </div>
            </div>
          )}

          {/* ── 탑승객 명단 ── */}
          {passengers.length === 0 ? (
            <div
              className="rounded-lg border border-dashed p-8 text-center text-muted-foreground"
              data-testid="passenger-empty"
            >
              <Users className="h-8 w-8 mx-auto mb-2 opacity-20" />
              <p className="text-sm font-medium">
                {t({ ko: "배정된 탑승객 없음", en: "No passengers assigned" })}
              </p>
              <p className="text-xs mt-0.5">
                {t({
                  ko: "위 폼에서 탑승객을 추가하세요.",
                  en: "Add passengers using the form above.",
                })}
              </p>
            </div>
          ) : (
            <div className="border border-border rounded-lg overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 border-b border-border">
                    <tr>
                      <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                        {t({ ko: "탑승객", en: "Passenger" })}
                      </th>
                      <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                        {t({ ko: "연락처", en: "Phone" })}
                      </th>
                      <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                        {t({ ko: "객실 존", en: "Cabin Zone" })}
                      </th>
                      <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                        {t({ ko: "좌석", en: "Seat" })}
                      </th>
                      <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                        {t({ ko: "체중", en: "Weight" })}
                      </th>
                      <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                        {t({ ko: "수하물", en: "Baggage" })}
                      </th>
                      <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                        {t(L.status)}
                      </th>
                      <th className="px-3 py-2 text-center font-semibold text-muted-foreground whitespace-nowrap">
                        {t({ ko: "액션", en: "Actions" })}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {passengers.map((p, idx) => {
                      // BE schedule-passenger manifest 응답은 phone/nationality/
                      // position/nameEn/weightKg/internalExternal 등 customer
                      // registry 필드를 enrichment 해주지 않으므로 master 만 사용.
                      const masterKey = p.passengerId ?? "";
                      const master = masterKey
                        ? passengerByKey.get(masterKey)
                        : undefined;
                      // BE swagger 상 customer_passenger 의 PK 는 email = passengerId 자연키.
                      // DELETE /passengers/{passengerId} 도 email 받음. (entry UUID p.id 가 응답에 빠지는 케이스 있어 자연키 사용이 안정적)
                      const rowKey = p.passengerId
                        ? `pax-${p.passengerId}`
                        : `pax-idx-${idx}`;
                      const rowTestId = p.passengerId ?? `idx-${idx}`;
                      // 이름 우선순위: master 이름 → SchedulePassengerEntry.passengerName → "-"
                      const displayName =
                        master?.passengerName ?? p.passengerName ?? "-";
                      const phone = master?.phone;
                      const weightKg =
                        typeof p.passengerWeight === "number"
                          ? p.passengerWeight
                          : master?.weightKg;

                      // VIP 유형 — master 의 vipType code 로 표시명 조회
                      const vipTypeCode = master?.vipType;
                      const vipTypeMaster = vipTypeCode
                        ? vipTypes.find((vt) => vt.code === vipTypeCode)
                        : undefined;
                      const vipBadgeLabel = vipTypeMaster?.name ?? vipTypeCode;

                      const zone = p.cabinZone;

                      return (
                        <tr
                          key={rowKey}
                          className="border-b border-border transition-colors hover:bg-muted/50"
                          data-testid={`passenger-row-${rowTestId}`}
                        >
                          {/* 탑승객: 이름 + VIP 배지 */}
                          <td className="px-3 py-2 align-middle text-center">
                            <div className="flex flex-col items-center gap-0.5 min-w-0">
                              <span className="font-semibold text-sm text-foreground leading-none">
                                {displayName}
                              </span>
                              {vipBadgeLabel && (
                                <div className="flex flex-wrap gap-1 pt-0.5">
                                  <Badge
                                    variant="outline"
                                    className="text-xs h-5 px-1.5 bg-amber-500/10 text-amber-700 border-amber-500/20 dark:bg-amber-500/20 dark:text-amber-400 dark:border-amber-500/30"
                                  >
                                    {vipBadgeLabel}
                                  </Badge>
                                </div>
                              )}
                            </div>
                          </td>
                          {/* 연락처 */}
                          <td className="px-3 py-2 align-middle text-center whitespace-nowrap">
                            {phone ? (
                              <span className="font-mono text-xs text-muted-foreground">
                                {phone}
                              </span>
                            ) : (
                              <span className="text-muted-foreground">-</span>
                            )}
                          </td>
                          {/* 객실 존 */}
                          <td className="px-3 py-2 align-middle text-center whitespace-nowrap">
                            {zone ? (
                              <StatusBadge
                                config={CABIN_ZONE}
                                value={zone}
                              />
                            ) : (
                              <span className="text-muted-foreground">-</span>
                            )}
                          </td>
                          {/* 좌석 */}
                          <td className="px-3 py-2 align-middle text-center whitespace-nowrap">
                            {p.seatNo ? (
                              <span className="font-mono text-xs text-foreground">
                                {p.seatNo}
                              </span>
                            ) : (
                              <span className="text-muted-foreground">-</span>
                            )}
                          </td>
                          {/* 체중 */}
                          <td className="px-3 py-2 align-middle text-center whitespace-nowrap">
                            {typeof weightKg === "number" ? (
                              <span className="text-xs text-foreground">
                                {weightKg} kg
                              </span>
                            ) : (
                              <span className="text-muted-foreground">-</span>
                            )}
                          </td>
                          {/* 수하물 */}
                          <td className="px-3 py-2 align-middle text-center whitespace-nowrap">
                            {typeof p.baggageWeight === "number" ? (
                              <span className="text-xs text-muted-foreground">
                                {p.baggageWeight} kg
                              </span>
                            ) : (
                              <span className="text-muted-foreground">-</span>
                            )}
                          </td>
                          {/* 상태 */}
                          <td className="px-3 py-2 align-middle text-center whitespace-nowrap">
                            {p.boardingStatus ? (
                              <StatusBadge
                                config={PASSENGER_BOARDING_STATUS}
                                value={p.boardingStatus}
                              />
                            ) : (
                              <span className="text-muted-foreground">-</span>
                            )}
                          </td>
                          {/* 액션 */}
                          <td className="px-3 py-2 align-middle text-center whitespace-nowrap">
                            <div className="flex items-center justify-center gap-1">
                              {onUpdate && (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7 text-muted-foreground hover:text-foreground hover:bg-muted"
                                  onClick={() => {
                                    setEditTarget(p);
                                    setEditForm({
                                      seatNo: p.seatNo ?? "",
                                      cabinZone: p.cabinZone ?? undefined,
                                      passengerWeight:
                                        typeof p.passengerWeight === "number"
                                          ? p.passengerWeight
                                          : undefined,
                                      baggageWeight:
                                        typeof p.baggageWeight === "number"
                                          ? p.baggageWeight
                                          : undefined,
                                    });
                                  }}
                                  disabled={!p.passengerId}
                                  data-testid={`edit-passenger-button-${rowTestId}`}
                                  aria-label={t({
                                    ko: "탑승객 편집",
                                    en: "Edit passenger",
                                  })}
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </Button>
                              )}
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                                onClick={() =>
                                  p.passengerId &&
                                  setRemoveTarget(p.passengerId)
                                }
                                disabled={!p.passengerId}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* 탑승객 편집 다이얼로그 — 좌석/객실존/체중/수하물 4필드 편집 (remove+add 방식) */}
      <Dialog
        open={!!editTarget}
        onOpenChange={(open) => {
          if (!open) setEditTarget(null);
        }}
      >
        <DialogContent
          className="sm:max-w-sm"
          data-testid="passenger-edit-dialog"
        >
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Pencil className="h-4 w-4 text-primary" />
              {t({ ko: "탑승객 정보 편집", en: "Edit Passenger" })}
            </DialogTitle>
            <DialogDescription>
              {editTarget?.passengerName ??
                (displayPassengerEmail(editTarget?.passengerId) || "-")}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            {/* boarding status 초기화 안내 */}
            <div className="rounded-md bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
              {t({
                ko: "저장 시 탑승 상태(boarding status)가 초기화됩니다.",
                en: "Boarding status will be reset on save.",
              })}
            </div>

            {/* 객실 존 */}
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-muted-foreground">
                {t({ ko: "객실 존 (W&B)", en: "Cabin Zone (W&B)" })}
              </Label>
              <Select
                value={editForm.cabinZone ?? "__none__"}
                onValueChange={(v) =>
                  setEditForm({
                    ...editForm,
                    cabinZone:
                      v === "__none__" ? undefined : (v as CabinZone),
                  })
                }
              >
                <SelectTrigger className="h-9 text-sm">
                  <SelectValue
                    placeholder={t({ ko: "미지정", en: "Unassigned" })}
                  />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">
                    {t({ ko: "미지정", en: "Unassigned" })}
                  </SelectItem>
                  {CABIN_ZONES.map((z) => (
                    <SelectItem key={z} value={z}>
                      {statusLabel(t, CABIN_ZONE[z].label)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* 좌석 번호 */}
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-muted-foreground">
                {t({ ko: "좌석 번호", en: "Seat No" })}
              </Label>
              <Input
                value={editForm.seatNo ?? ""}
                onChange={(e) =>
                  setEditForm({ ...editForm, seatNo: e.target.value })
                }
                className="h-9 text-sm"
                data-testid="passenger-edit-seat-no"
              />
            </div>

            {/* 체중 */}
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-muted-foreground">
                {t({ ko: "체중 (kg)", en: "Weight (kg)" })}
              </Label>
              <Input
                type="number"
                min={0}
                value={editForm.passengerWeight ?? ""}
                onChange={(e) =>
                  setEditForm({
                    ...editForm,
                    passengerWeight:
                      e.target.value === ""
                        ? undefined
                        : Number(e.target.value),
                  })
                }
                className="h-9 text-sm"
                data-testid="passenger-edit-weight"
              />
            </div>

            {/* 수하물 */}
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-muted-foreground">
                {t({ ko: "수하물 (kg)", en: "Baggage (kg)" })}
              </Label>
              <Input
                type="number"
                min={0}
                value={editForm.baggageWeight ?? ""}
                onChange={(e) =>
                  setEditForm({
                    ...editForm,
                    baggageWeight:
                      e.target.value === ""
                        ? undefined
                        : Number(e.target.value),
                  })
                }
                className="h-9 text-sm"
                data-testid="passenger-edit-baggage"
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditTarget(null)}
              disabled={isUpdatePending}
            >
              {t(L.cancel)}
            </Button>
            <Button
              type="button"
              onClick={handleEditSave}
              disabled={isUpdatePending}
              data-testid="passenger-edit-save"
            >
              {isUpdatePending && (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              )}
              {t({ ko: "저장", en: "Save" })}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* PAX manifest 미리보기 다이얼로그 — 공용 PdfPreviewDialog + 우측 컨트롤(rightPanel) */}
      <PdfPreviewDialog
        open={paxPreviewOpen}
        onOpenChange={setPaxPreviewOpen}
        title={t({
          ko: "탑승객 명단 PDF 미리보기",
          en: "Passenger Manifest PDF Preview",
        })}
        description={t({
          ko: "현재 탑승객·승무원 정보로 자동 생성된 PDF 입니다. 미리보기 후 다운로드하거나 BE 에 직접 업로드할 수 있습니다.",
          en: "Auto-generated from current crew/passenger data. Preview, then download or upload directly to BE.",
        })}
        generateBlob={async () => {
          const { generatePaxManifestPdfBlob } = await import(
            "@/lib/pax-manifest-pdf"
          );
          return generatePaxManifestPdfBlob(buildPdfProps());
        }}
        regenerateKey={charterPreviewKey}
        filename={safePdfFilename({
          prefix: "PAX",
          scheduleNo: flightSummary?.scheduleNo,
          flightDate: flightSummary?.flightDate,
          suffix: nextPaxPdfIndex,
        })}
        onUpload={async (file) => {
          if (!scheduleId) {
            toast.error(
              t({
                ko: "스케줄을 먼저 저장해 주세요.",
                en: "Please save the schedule first.",
              }),
            );
            return;
          }
          if (!paxUploadPassengerId) {
            toast.error(
              t({ ko: "탑승객을 선택하세요.", en: "Select a passenger." }),
            );
            return;
          }
          try {
            await paxUploadMutation.mutateAsync({
              scheduleId,
              passengerId: paxUploadPassengerId,
              manifestType: paxUploadManifestType,
              file,
            });
            toast.success(
              t({
                ko: `${file.name} 업로드 완료`,
                en: `Uploaded ${file.name}`,
              }),
            );
            setPaxPreviewOpen(false);
          } catch (err) {
            toast.error(
              t({ ko: "PDF 업로드 실패", en: "Failed to upload PDF" }),
            );
            console.error(err);
          }
        }}
        uploadPending={paxUploadMutation.isPending}
        canUpload={!!scheduleId && !!paxUploadPassengerId}
        uploadDisabledTitle={
          !scheduleId
            ? t({
                ko: "스케줄 저장 후 업로드 가능",
                en: "Save schedule before uploading",
              })
            : t({ ko: "탑승객을 선택하세요", en: "Select a passenger" })
        }
        testIdPrefix="pax-preview"
        rightPanel={
          <>
            <div className="space-y-1.5 mx-1">
              <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                {t({ ko: "탑승객", en: "Passenger" })}
              </Label>
              {passengers.length === 0 ? (
                <p className="text-sm text-muted-foreground py-2">
                  {t({
                    ko: "배정된 탑승객이 없습니다.",
                    en: "No passengers assigned.",
                  })}
                </p>
              ) : (
                <Select
                  value={paxUploadPassengerId}
                  onValueChange={setPaxUploadPassengerId}
                >
                  <SelectTrigger className="h-9 text-sm">
                    <SelectValue
                      placeholder={t({
                        ko: "탑승객 선택",
                        en: "Select passenger",
                      })}
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {passengers
                      .filter(
                        (p): p is typeof p & { passengerId: string } =>
                          typeof p.passengerId === "string" &&
                          p.passengerId.length > 0,
                      )
                      .map((p) => (
                        <SelectItem
                          key={p.passengerId}
                          value={p.passengerId}
                        >
                          <span className="flex items-center gap-2">
                            <span className="font-medium">
                              {p.passengerName ?? "-"}
                            </span>
                            <span className="font-mono text-xs text-muted-foreground">
                              {p.passengerId}
                            </span>
                          </span>
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            <div className="space-y-1.5 mx-1">
              <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                {t({ ko: "양식 구분", en: "Manifest Type" })}
              </Label>
              <Select
                value={paxUploadManifestType}
                onValueChange={(v) =>
                  setPaxUploadManifestType(v as PassengerManifestType)
                }
              >
                <SelectTrigger className="h-9 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="REGULAR">
                    <span className="flex items-center gap-2">
                      <span className="font-mono">REGULAR</span>
                      <span className="text-xs text-muted-foreground">
                        {t({
                          ko: "장기 전세 아닌 편",
                          en: "Non-long-term charter",
                        })}
                      </span>
                    </span>
                  </SelectItem>
                  <SelectItem value="LONG_TERM_CHARTER">
                    <span className="flex items-center gap-2">
                      <span className="font-mono">LONG_TERM_CHARTER</span>
                      <span className="text-xs text-muted-foreground">
                        {t({ ko: "장기 전세", en: "Long-term charter" })}
                      </span>
                    </span>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="rounded-md border border-dashed border-primary/40 bg-primary/5 p-2.5 space-y-1 mx-1">
              <p className="text-xs text-muted-foreground leading-relaxed">
                {t({
                  ko: "좌측 미리보기 내용 그대로 다운로드 또는 BE 에 업로드합니다. 데이터를 수정하려면 다이얼로그를 닫고 탭에서 변경한 뒤 다시 여세요.",
                  en: "Downloads or uploads the exact PDF shown on the left. To edit data, close this dialog, change values in the tab, then reopen.",
                })}
              </p>
            </div>
          </>
        }
      />

      {/* 메일 발송 다이얼로그 — 수신자 multi-select + 본문 미리보기 + mailto 호출 */}
      <Dialog open={mailDialogOpen} onOpenChange={setMailDialogOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-primary" />
              {t({
                ko: "승무원에게 탑승객 명단 메일 발송",
                en: "Email Passenger Manifest to Crew",
              })}
            </DialogTitle>
            <DialogDescription className="space-y-1">
              {isMultiLegMail && (
                <span className="block font-medium text-foreground">
                  {t({
                    ko: `연결된 ${mailLegViews.length}개 구간 통합 — 수신자는 한 통만 받습니다.`,
                    en: `${mailLegViews.length} connected legs combined — each recipient gets a single email.`,
                  })}
                </span>
              )}
              {isCharterMail ? (
                // 장기전세 — 첨부 없이 양식 내용(비행계획·탑승자 인적사항)을 본문에 싣는다.
                <span className="block" data-testid="pax-mail-charter-guide">
                  {t({
                    ko: "장기전세 양식은 PDF 첨부 없이 명단을 본문에 넣어 발송합니다. 'Gmail 열기' 후 본문을 확인하고 발송하세요.",
                    en: "For the long-term charter form, the manifest goes in the body instead of a PDF attachment. Open in Gmail, review the body, then send.",
                  })}
                </span>
              ) : (
                <>
                  <span className="block">
                    {t({
                      ko: "Gmail 의 첨부 자동화는 보안상 불가능합니다. 다음 순서로 진행하세요:",
                      en: "Gmail does not support attachment auto-fill. Follow these steps:",
                    })}
                  </span>
                  <span className="block pl-2 text-xs">
                    {t({
                      ko: `① 'PDF 다운로드' 클릭 → 양식 PDF 저장 (양식: ${manifestTypeLabel} / ${pdfScopeLabel})`,
                      en: `① Click 'Download PDF' → save the manifest PDF (form: ${manifestTypeLabel} / ${pdfScopeLabel})`,
                    })}
                  </span>
                  <span className="block pl-2 text-xs">
                    {t({
                      ko: "② 'Gmail 열기' 클릭 → 본문 prefill 된 작성창 팝업",
                      en: "② Click 'Open in Gmail' → compose popup with prefilled body",
                    })}
                  </span>
                  <span className="block pl-2 text-xs">
                    {t({
                      ko: "③ 다운로드한 PDF 를 Gmail 작성창에 드래그하여 첨부",
                      en: "③ Drag the downloaded PDF into the Gmail compose window",
                    })}
                  </span>
                </>
              )}
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 min-h-0 space-y-4 overflow-auto px-2">
            {!mailDataReady && (
              <p className="text-sm text-muted-foreground py-2 flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                {t({
                  ko: "연결 구간을 불러오는 중...",
                  en: "Loading connected legs...",
                })}
              </p>
            )}

            {/* 포함 구간 — 후보가 2개 이상일 때만 노출 (단일 구간 UX 는 그대로) */}
            {mailDataReady && isMultiLegMail && (
              <div className="space-y-2">
                <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  {t({ ko: "포함 구간", en: "Included Legs" })}
                </Label>
                <div className="space-y-1.5 rounded-md border border-border p-2">
                  {mailLegViews.map((l) => (
                    <label
                      key={l.id}
                      className={cn(
                        "flex items-center gap-2 px-2 py-1.5 rounded text-sm transition-colors",
                        l.isCurrent
                          ? "cursor-default bg-accent/30"
                          : "cursor-pointer hover:bg-accent/40",
                      )}
                    >
                      <Checkbox
                        checked={includedLegIds.has(l.id)}
                        disabled={l.isCurrent}
                        onCheckedChange={() => {
                          if (!l.isCurrent) toggleLeg(l.id);
                        }}
                        data-testid={`pax-mail-leg-${l.index}`}
                      />
                      <Badge
                        variant="outline"
                        className="text-xs h-5 px-1.5 font-semibold shrink-0"
                      >
                        {l.index}
                      </Badge>
                      <span className="text-sm font-mono truncate">
                        {`${l.departure || "?"} → ${l.arrival || "?"}`}
                      </span>
                      {l.etd && l.eta && (
                        <span className="text-xs font-mono text-muted-foreground shrink-0">
                          {`${l.etd}-${l.eta}`}
                        </span>
                      )}
                      <Badge
                        variant="outline"
                        className={cn(
                          "text-xs h-5 px-1.5 shrink-0 ml-auto",
                          l.passengers.length === 0 && "text-muted-foreground",
                        )}
                      >
                        {t({
                          ko: `승객 ${l.passengers.length}`,
                          en: `PAX ${l.passengers.length}`,
                        })}
                      </Badge>
                    </label>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">
                  {t({
                    ko: "현재 열려 있는 구간은 항상 포함됩니다. 체크한 구간의 승무원이 수신자에 자동 반영됩니다.",
                    en: "The currently open leg is always included. Crew of checked legs are added to recipients automatically.",
                  })}
                </p>
              </div>
            )}

            {/* 수신자 섹션 — 선택 구간 승무원의 합집합 (email 기준 dedupe) */}
            <div className="space-y-2">
              <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                {t({ ko: "수신자", en: "Recipients" })}
              </Label>
              {recipientRows.length === 0 ? (
                <p className="text-sm text-muted-foreground py-2">
                  {t({
                    ko: "배정된 승무원이 없습니다.",
                    en: "No crew assigned.",
                  })}
                </p>
              ) : (
                <div className="space-y-1.5 rounded-md border border-border p-2">
                  {recipientRows.map((r) => {
                    const checked = r.email
                      ? selectedEmails.has(r.email)
                      : false;
                    const noEmail = !r.email;
                    return (
                      <label
                        key={`${r.empNo}-${r.role}`}
                        className={cn(
                          "flex items-center gap-2 px-2 py-1.5 rounded text-sm cursor-pointer hover:bg-accent/40 transition-colors",
                          noEmail && "opacity-50 cursor-not-allowed",
                        )}
                      >
                        <Checkbox
                          checked={checked}
                          disabled={noEmail}
                          onCheckedChange={() => {
                            if (r.email) toggleRecipient(r.email);
                          }}
                        />
                        <Badge
                          variant="outline"
                          className="text-xs h-5 px-1.5 font-semibold uppercase shrink-0"
                        >
                          {r.role || "-"}
                        </Badge>
                        {isMultiLegMail && (
                          <Badge
                            variant="outline"
                            className="text-xs h-5 px-1.5 font-mono shrink-0 bg-accent/40"
                            title={t({
                              ko: "배정된 구간",
                              en: "Assigned legs",
                            })}
                          >
                            {r.legIndexes.join("·")}
                          </Badge>
                        )}
                        <span className="text-sm font-medium truncate">
                          {r.name}
                        </span>
                        <span className="text-xs font-mono text-muted-foreground truncate ml-auto">
                          {r.email || t({ ko: "이메일 없음", en: "no email" })}
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 추가 수신자 — 승무원 외 임의 이메일 기입 */}
            <div className="space-y-2">
              <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                {t({
                  ko: "추가 수신자",
                  en: "Additional Recipients",
                })}
              </Label>
              <div className="flex items-center gap-2">
                <Input
                  type="email"
                  value={extraEmailInput}
                  onChange={(e) => setExtraEmailInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addExtraEmail();
                    }
                  }}
                  placeholder={t({
                    ko: "이메일 입력 후 Enter 또는 추가",
                    en: "Enter email and press Enter or Add",
                  })}
                  className="h-8 text-sm flex-1"
                  data-testid="pax-mail-extra-email-input"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addExtraEmail}
                  disabled={!extraEmailInput.trim()}
                  data-testid="pax-mail-extra-email-add"
                >
                  {t({ ko: "추가", en: "Add" })}
                </Button>
              </div>
              {extraEmails.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {extraEmails.map((email) => (
                    <Badge
                      key={email}
                      variant="outline"
                      className="text-xs h-6 pl-2 pr-1 flex items-center gap-1 bg-accent/40"
                    >
                      <span className="font-mono">{email}</span>
                      <button
                        type="button"
                        onClick={() => removeExtraEmail(email)}
                        aria-label={t({ ko: "제거", en: "Remove" })}
                        className="rounded-sm hover:bg-accent p-0.5"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              )}
            </div>

            {/* 본문 미리보기 — 사용자가 메일 클라이언트에서 추가 편집 가능하므로 readonly */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  {t({ ko: "본문 미리보기", en: "Body Preview" })}
                </Label>
                <Badge
                  variant="outline"
                  className={cn(
                    "text-xs h-5 px-1.5 font-mono shrink-0",
                    mailUrlOverLimit &&
                      "bg-amber-500/10 text-amber-700 border-amber-500/20 dark:bg-amber-500/20 dark:text-amber-400 dark:border-amber-500/30",
                  )}
                  data-testid="pax-mail-url-length"
                >
                  {t({
                    ko: `${mailPayload.urlLength.toLocaleString()} / ${GMAIL_URL_WARN_LEN.toLocaleString()}자`,
                    en: `${mailPayload.urlLength.toLocaleString()} / ${GMAIL_URL_WARN_LEN.toLocaleString()} chars`,
                  })}
                </Badge>
              </div>
              {mailPayload.summarized && (
                <div className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-400">
                  {t({
                    ko: "구간이 많아 본문에는 여정 요약만 넣었습니다. 상세 명단은 첨부 PDF 를 확인하세요.",
                    en: "Too many legs for one compose URL — the body carries the itinerary summary only. See the attached PDF for the full manifests.",
                  })}
                </div>
              )}
              <Textarea
                readOnly
                value={mailPayload.body}
                rows={12}
                className="font-mono text-xs resize-none"
                data-testid="pax-mail-body-preview"
              />
              <p className="text-xs text-muted-foreground">
                {t({
                  ko: "본문은 Gmail 작성창에서 발송 전 자유롭게 수정할 수 있습니다.",
                  en: "You can edit the body freely in the Gmail compose window before sending.",
                })}
              </p>
            </div>
          </div>

          <DialogFooter className="flex-none flex-col sm:flex-row gap-2 sm:gap-2">
            {/* 장기전세는 첨부 대신 본문 발송이라 PDF 다운로드 단계가 없다. */}
            {!isCharterMail && (
              <Button
                type="button"
                variant="outline"
                onClick={handleDownloadPdf}
                disabled={isGeneratingPdf}
                data-testid="pax-mail-download-pdf"
                className="sm:mr-auto"
                title={t({
                  ko: `양식 PDF 다운로드 (① 단계) — 양식: ${manifestTypeLabel} / ${pdfScopeLabel}`,
                  en: `Download manifest PDF (step ①) — form: ${manifestTypeLabel} / ${pdfScopeLabel}`,
                })}
              >
                {isGeneratingPdf ? (
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                ) : (
                  <Printer className="mr-1.5 h-4 w-4" />
                )}
                {t({
                  ko: `① PDF 다운로드 (${manifestTypeLabel})`,
                  en: `① Download PDF (${manifestTypeLabel})`,
                })}
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              onClick={handleCopyBody}
              data-testid="pax-mail-copy-body"
              className={cn(isCharterMail && "sm:mr-auto")}
              title={t({
                ko: "본문을 클립보드에 복사 (Gmail 이 본문을 잘랐을 때 붙여넣기)",
                en: "Copy the body to the clipboard (paste it if Gmail truncates it)",
              })}
            >
              <Copy className="mr-1.5 h-4 w-4" />
              {t({ ko: "본문 복사", en: "Copy Body" })}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setMailDialogOpen(false)}
            >
              {t(L.cancel)}
            </Button>
            <Button
              type="button"
              onClick={handleSendMail}
              disabled={
                mailRecipients.length === 0 || mailSelectablePaxTotal === 0
              }
              data-testid="pax-send-mail-confirm"
              title={
                mailSelectablePaxTotal === 0
                  ? t({
                      ko: "선택 가능한 구간에 배정된 탑승객이 없습니다",
                      en: "No passengers assigned across the selectable legs",
                    })
                  : undefined
              }
            >
              <Mail className="mr-1.5 h-4 w-4" />
              {isCharterMail
                ? t({
                    ko: `Gmail 열기 (${mailRecipients.length})`,
                    en: `Open in Gmail (${mailRecipients.length})`,
                  })
                : t({
                    ko: `② Gmail 열기 (${mailRecipients.length})`,
                    en: `② Open in Gmail (${mailRecipients.length})`,
                  })}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </TabsContent>
  );
}

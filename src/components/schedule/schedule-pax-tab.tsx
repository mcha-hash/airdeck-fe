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
} from "lucide-react";
import { ComboboxHybrid } from "@/components/ui/custom/combobox-hybrid";
import { ConfirmationModal } from "@/components/common/confirm-dialog";
import { StatusBadge } from "@/components/common/status-badge";
import { PASSENGER_BOARDING_STATUS, CABIN_ZONE, statusLabel } from "@/lib/status";
import { CABIN_ZONES, type CabinZone } from "@/lib/cabin-zone";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/layout/language-provider";
import type {
  SchedulePassengerEntry,
  PassengerAddRequest,
  ScheduleCrew,
} from "@/services/schedule";
import { useCreatePassenger, type Passenger } from "@/services/passenger";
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
  const { t } = useLanguage();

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
  // 마스터에 없는 이름을 콤보박스에 자유 입력하면 노출. 이메일은 PK(자연키)라 필수,
  // 핸드폰/직책은 마스터 enrich 용 optional (PassengerRequest 스키마 일치).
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
      if (!email) {
        toast.error(
          t({
            ko: "신규 탑승객은 이메일이 필수입니다.",
            en: "Email is required for a new passenger.",
          }),
        );
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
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
          email,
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

  // schedule.crew[] → 수신자 후보 ({ empNo, name, role, email })
  // email 없는 crew 도 표시(체크 disabled) 해서 누가 누락됐는지 알 수 있게 함.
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

  // 다이얼로그 오픈 시 — email 있는 recipients 전원 초기 체크.
  // ref 가드로 dialog 가 열릴 때 한 번만 초기화 (사용자 토글 보존).
  // recipientCandidatesRef 로 최신 목록 추적 — dep 은 mailDialogOpen 만 유지.
  const recipientCandidatesRef = React.useRef(recipientCandidates);
  React.useEffect(() => {
    recipientCandidatesRef.current = recipientCandidates;
  });
  const prevDialogOpenRef = React.useRef(false);
  React.useEffect(() => {
    if (mailDialogOpen && !prevDialogOpenRef.current) {
      const initial = new Set<string>();
      for (const r of recipientCandidatesRef.current) {
        if (r.email) initial.add(r.email);
      }
      setSelectedEmails(initial);
      setExtraEmails([]);
      setExtraEmailInput("");
    }
    prevDialogOpenRef.current = mailDialogOpen;
  }, [mailDialogOpen]);

  const toggleRecipient = (email: string) => {
    setSelectedEmails((prev) => {
      const next = new Set(prev);
      if (next.has(email)) next.delete(email);
      else next.add(email);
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

  // 메일 본문 (plain text) — 양식 PDF 와 동일한 컬럼 (구분 | 성명 | 생년월일 | 소속 | 비고).
  // 첨부는 Gmail compose URL 이 자동화를 지원하지 않으므로, 사용자가 별도로 다운로드한
  // PDF 양식을 Gmail 작성창에 드래그&드롭으로 첨부.
  const buildMailBody = (): string => {
    const SEP = "─".repeat(40);
    const lines: string[] = [];
    lines.push(t({ ko: "안녕하세요,", en: "Hello," }));
    lines.push("");

    // 운항 요약
    if (flightSummary) {
      const parts: string[] = [];
      if (flightSummary.scheduleNo) parts.push(flightSummary.scheduleNo);
      if (flightSummary.flightDate) parts.push(flightSummary.flightDate);
      if (flightSummary.aircraftId) parts.push(flightSummary.aircraftId);
      if (
        flightSummary.departureHeliportId ||
        flightSummary.arrivalHeliportId
      ) {
        parts.push(
          `${flightSummary.departureHeliportId ?? "?"} → ${flightSummary.arrivalHeliportId ?? "?"}`,
        );
      }
      if (flightSummary.etd && flightSummary.eta) {
        parts.push(`${flightSummary.etd}-${flightSummary.eta}`);
      }
      lines.push(
        t({
          ko: `${parts.join(" · ")} 운항 탑승객 명단입니다.`,
          en: `Passenger manifest — ${parts.join(" · ")}.`,
        }),
      );
    } else {
      lines.push(
        t({
          ko: "탑승객 명단입니다.",
          en: "Passenger manifest.",
        }),
      );
    }
    lines.push("");

    // 컬럼 헤더 — 양식 PDF 와 동일
    lines.push(SEP);
    lines.push(
      t({
        ko: "구분 | 성명 | 생년월일 | 소속 | 비고",
        en: "Type | Name | Birth | Affiliation | Note",
      }),
    );
    lines.push(SEP);

    // 승무원 행 — PIC 우선 정렬 (양식 PDF 와 동일 순서)
    let rowNo = 0;
    for (const c of printCrewRows) {
      rowNo += 1;
      lines.push(
        `${rowNo}. ${t({ ko: "승무원", en: "Crew" })} | ${c.name} | ${c.birthDate ?? "-"} | ${c.affiliation ?? "-"} | ${c.role}`,
      );
    }
    // 승객 행
    for (const p of printPassengerRows) {
      rowNo += 1;
      lines.push(
        `${rowNo}. ${t({ ko: "승객", en: "Pax" })} | ${p.name || "-"} | ${p.birthDate ?? "-"} | ${p.affiliation || "-"} | ${p.note || "-"}`,
      );
    }
    lines.push(SEP);

    lines.push("");
    lines.push(
      t({
        ko: `총 ${rowNo}명 (승무원 ${printCrewRows.length}, 승객 ${printPassengerRows.length})`,
        en: `Total ${rowNo} (crew ${printCrewRows.length}, pax ${printPassengerRows.length})`,
      }),
    );
    lines.push("");
    lines.push(
      t({
        ko: "※ 첨부: 양식 PDF (경항공기 탑승객 명단) — 별도 다운로드 후 본 메일에 첨부 부탁드립니다.",
        en: "※ Attachment: Passenger Manifest PDF — please attach the downloaded PDF to this email.",
      }),
    );
    lines.push("");
    lines.push(t({ ko: "감사합니다.", en: "Thank you." }));
    return lines.join("\n");
  };

  const handleOpenMail = () => {
    if (passengers.length === 0) {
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

  const handleSendMail = () => {
    const allRecipients = [...Array.from(selectedEmails), ...extraEmails];
    if (allRecipients.length === 0) {
      toast.error(
        t({
          ko: "수신자를 1명 이상 선택하세요.",
          en: "Select at least one recipient.",
        }),
      );
      return;
    }
    const to = allRecipients.join(",");
    const subject = t({
      ko: `[탑승객 명단] ${flightSummary?.scheduleNo ?? ""} ${flightSummary?.flightDate ?? ""}`.trim(),
      en: `[Passenger Manifest] ${flightSummary?.scheduleNo ?? ""} ${flightSummary?.flightDate ?? ""}`.trim(),
    });
    const body = buildMailBody();

    // Gmail 웹 compose URL — mailto: 는 Chrome 의 프로토콜 핸들러 등록이 필요해
    // 미설정 환경에서 조용히 무시됨. https deeplink 는 핸들러 무관, 100% 동작.
    const gmailUrl =
      `https://mail.google.com/mail/?view=cm&fs=1` +
      `&to=${encodeURIComponent(to)}` +
      `&su=${encodeURIComponent(subject)}` +
      `&body=${encodeURIComponent(body)}`;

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
  const buildPdfProps = () => ({
    flightDate: flightSummary?.flightDate ?? "",
    aircraftId: flightSummary?.aircraftId ?? "",
    departure: flightSummary?.departureHeliportId ?? "",
    arrival: flightSummary?.arrivalHeliportId ?? "",
    pilotName,
    crewRows: printCrewRows,
    passengerRows: printPassengerRows,
  });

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
    setPaxUploadManifestType("REGULAR");
    // 다이얼로그 open/close 만 트리거. 데이터 변경 시 재생성하려면 사용자가 닫고 다시 열면 됨.
  }, [paxPreviewOpen]);

  // 메일 다이얼로그 "① PDF 다운로드" — 즉석 생성 후 다운로드 (미리보기 다이얼로그 외부 호출).
  const handleDownloadPdf = async () => {
    const fileName = safePdfFilename({
      prefix: "PAX",
      scheduleNo: flightSummary?.scheduleNo,
      flightDate: flightSummary?.flightDate,
      suffix: nextPaxPdfIndex,
    });
    if (passengers.length === 0) {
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
                이메일은 PK(자연키)라 필수, 핸드폰/직책은 enrich 용 optional. */}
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
                    {t({ ko: "이메일 *", en: "Email *" })}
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

          {/* ── 명단 상단 액션 행 — PDF 인쇄 + 메일 발송 ── */}
          {passengers.length > 0 && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">
                {t({
                  ko: `탑승객 ${passengers.length}명`,
                  en: `${passengers.length} passenger${passengers.length !== 1 ? "s" : ""}`,
                })}
              </span>
              <div className="flex items-center gap-2">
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
                    >
                      <FileText className="h-3.5 w-3.5 text-muted-foreground" />
                      <span>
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
                        {t({ ko: "불러오는 중...", en: "Loading..." })}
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
                              title={t({ ko: "다운로드", en: "Download" })}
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
                  <FileText className="mr-1.5 h-3.5 w-3.5" />
                  {t({ ko: "PDF 미리보기", en: "Preview PDF" })}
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
                  <Mail className="mr-1.5 h-3.5 w-3.5" />
                  {t({ ko: "승무원에게 메일", en: "Email Crew" })}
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
                        {t({ ko: "상태", en: "Status" })}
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
              {editTarget?.passengerName ?? editTarget?.passengerId ?? "-"}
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
              {t({ ko: "취소", en: "Cancel" })}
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
              <span className="block">
                {t({
                  ko: "Gmail 의 첨부 자동화는 보안상 불가능합니다. 다음 순서로 진행하세요:",
                  en: "Gmail does not support attachment auto-fill. Follow these steps:",
                })}
              </span>
              <span className="block pl-2 text-xs">
                {t({
                  ko: "① 'PDF 다운로드' 클릭 → 양식 PDF 저장",
                  en: "① Click 'Download PDF' → save the manifest PDF",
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
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 min-h-0 space-y-4 overflow-auto px-2">
            {/* 수신자 섹션 */}
            <div className="space-y-2">
              <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                {t({ ko: "수신자", en: "Recipients" })}
              </Label>
              {recipientCandidates.length === 0 ? (
                <p className="text-sm text-muted-foreground py-2">
                  {t({
                    ko: "배정된 승무원이 없습니다.",
                    en: "No crew assigned.",
                  })}
                </p>
              ) : (
                <div className="space-y-1.5 rounded-md border border-border p-2">
                  {recipientCandidates.map((r) => {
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
              <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                {t({ ko: "본문 미리보기", en: "Body Preview" })}
              </Label>
              <Textarea
                readOnly
                value={buildMailBody()}
                rows={12}
                className="font-mono text-xs resize-none"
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
            <Button
              type="button"
              variant="outline"
              onClick={handleDownloadPdf}
              disabled={isGeneratingPdf}
              data-testid="pax-mail-download-pdf"
              className="sm:mr-auto"
              title={t({
                ko: "양식 PDF 다운로드 (① 단계)",
                en: "Download manifest PDF (step ①)",
              })}
            >
              {isGeneratingPdf ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              ) : (
                <Printer className="mr-1.5 h-4 w-4" />
              )}
              {t({ ko: "① PDF 다운로드", en: "① Download PDF" })}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setMailDialogOpen(false)}
            >
              {t({ ko: "취소", en: "Cancel" })}
            </Button>
            <Button
              type="button"
              onClick={handleSendMail}
              disabled={selectedEmails.size + extraEmails.length === 0}
              data-testid="pax-send-mail-confirm"
            >
              <Mail className="mr-1.5 h-4 w-4" />
              {t({
                ko: `② Gmail 열기 (${selectedEmails.size + extraEmails.length})`,
                en: `② Open in Gmail (${selectedEmails.size + extraEmails.length})`,
              })}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </TabsContent>
  );
}

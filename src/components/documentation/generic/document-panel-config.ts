"use client";

import type { Msg } from "@/lib/i18n";
import { create } from "zustand";
import type { LucideIcon } from "lucide-react";
import type { Document, DocumentType } from "@/services/documents";
import { useAircraftList } from "@/services/aircraft";
import { useHeliportList } from "@/services/heliport";

// 마스터 PK 단위 문서(기단 registrationNo / 헬리포트 heliportCode) 화면을 설정으로 조립하기 위한 계약.
// sync-api 2026-07-30 로 들어온 5종(기단 4 + 헬리포트 1)은 감항증명서 화면과 구조가 동일해
// list/detail/card/filters 를 공용 컴포넌트 1벌로 두고 타입별 차이만 이 설정으로 넘긴다.
// 기존 12종은 각자 전용 컴포넌트를 그대로 유지한다(회귀 위험 회피).

export type LangMap = Msg;

/** 마스터(기단/헬리포트) 1건의 표시용 정보 — 그룹 헤더·카드·상세에서 공통으로 쓰는 라벨 조각. */
export interface MasterInfo {
  /** 자연키 (registrationNo | heliportCode) */
  code: string;
  /** 주 라벨 — 기종명 | 헬리포트명 */
  primary?: string;
  /** 부 라벨 — 제조사 | 지역 */
  secondary?: string;
  /** 추가 라벨 — S/N 등. 상세 헤더에서만 사용 */
  tertiary?: string;
}

export interface DocumentSelectionStore {
  selectedDoc: Document | null;
  setSelectedDoc: (doc: Document | null) => void;
}

// 선택 상태는 docType 별 슬롯 하나로 관리한다. 타입마다 스토어 인스턴스를 만들어 config 에
// 담으면 컴포넌트가 `config.useStore()` 로 훅을 동적 호출하게 되는데, React Compiler 의
// "Hooks must be the same function on every render" 규칙 위반이라 prod 빌드에서 위험하다.
// (참고: 이 저장소는 prod 에서만 컴파일러가 켜져 dev 에서는 증상이 안 보인다.)
interface DocumentSelectionState {
  selectedByType: Record<string, Document | null>;
  setSelectedDoc: (docType: string, doc: Document | null) => void;
}

const useSelectionStore = create<DocumentSelectionState>((set) => ({
  selectedByType: {},
  setSelectedDoc: (docType, doc) =>
    set((s) => ({ selectedByType: { ...s.selectedByType, [docType]: doc } })),
}));

/** docType 슬롯의 선택 상태 — 기존 use-*-store.ts 와 동일한 { selectedDoc, setSelectedDoc } 모양. */
export function useDocumentSelection(docType: DocumentType): DocumentSelectionStore {
  const selectedDoc = useSelectionStore((s) => s.selectedByType[docType] ?? null);
  const set = useSelectionStore((s) => s.setSelectedDoc);
  return {
    selectedDoc,
    setSelectedDoc: (doc) => set(docType, doc),
  };
}

/** 테스트·초기화용 — 모든 docType 선택 해제. */
export function resetDocumentSelection() {
  useSelectionStore.setState({ selectedByType: {} });
}

export interface DocumentPanelConfig {
  /** `/api/v1/documents/{docType}` path segment */
  docType: DocumentType;
  /** 문서가 매달리는 자연키 필드 — DocumentResponse 에서 읽을 키 */
  keyField: "registrationNo" | "heliportCode";
  icon: LucideIcon;
  /** 목록 헤더 제목 */
  title: LangMap;
  /** 상세 헤더 배지 — 제목보다 짧은 표기 */
  badgeLabel: LangMap;
  /** 목록이 비었을 때 문구 */
  emptyMessage: LangMap;
  /** 상세 미선택 안내 문구 */
  noSelectionMessage: LangMap;
  /** 삭제 확인 모달 제목 */
  deleteTitle: LangMap;
  /** 삭제 확인 모달 본문 */
  deleteDescription: LangMap;
  /** 마스터 검색 필터 라벨 (등록번호/모델 · 코드/명칭) */
  masterFilterLabel: LangMap;
  masterFilterPlaceholder: string;
  filenamePlaceholder: string;
  /** 그리드 1열 헤더 — 자연키 컬럼명 */
  codeColumnLabel: LangMap;
  /** 그리드 2열 헤더 — primary 컬럼명 */
  primaryColumnLabel: LangMap;
  /** 그리드 4열 헤더 — secondary 컬럼명 */
  secondaryColumnLabel: LangMap;
}

/**
 * 자연키 → 마스터 표시정보 인덱스.
 * 두 마스터 훅을 조건 없이 모두 호출한 뒤 keyField 로 고른다 — 훅을 동적으로 바꾸지 않기 위함
 * (React Compiler 규칙). 두 목록 모두 10분 캐시되는 준정적 마스터라 여분 호출 비용은 무시할 수준.
 */
export function useMasterIndex(
  keyField: DocumentPanelConfig["keyField"],
): Map<string, MasterInfo> {
  const { data: aircrafts = [] } = useAircraftList({});
  const { data: heliports = [] } = useHeliportList({});

  const index = new Map<string, MasterInfo>();
  if (keyField === "heliportCode") {
    for (const h of heliports) {
      if (!h.heliportCode) continue;
      index.set(h.heliportCode, {
        code: h.heliportCode,
        primary: h.heliportName ?? undefined,
        secondary: h.region ?? undefined,
        tertiary: h.address ?? undefined,
      });
    }
    return index;
  }
  for (const a of aircrafts) {
    if (!a.registrationNo) continue;
    index.set(a.registrationNo, {
      code: a.registrationNo,
      primary: a.aircraftModel ?? undefined,
      secondary: a.manufacturer ?? undefined,
      tertiary: a.serialNo ? `S/N ${a.serialNo}` : undefined,
    });
  }
  return index;
}

/** 문서에서 설정된 자연키를 읽는다 (registrationNo | heliportCode). */
export function getDocCode(
  doc: Document,
  keyField: DocumentPanelConfig["keyField"],
): string | undefined {
  return doc[keyField] ?? undefined;
}

/** 목록/그리드 행 식별자 — 같은 키의 revision 을 구분한다. */
export function getDocRowKey(
  doc: Document,
  keyField: DocumentPanelConfig["keyField"],
): string {
  return `${getDocCode(doc, keyField) ?? doc.id ?? ""}-${doc.version ?? 0}`;
}

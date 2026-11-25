"use client";

import type { Msg } from "@/lib/i18n";
import * as React from "react";
import { ChevronRight, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/layout/language-provider";
import { StatusBadge } from "@/components/common/status-badge";
import { DOCUMENT_ATTACHMENT_STATUS } from "@/lib/status";
import { DocumentAttachmentSection } from "./document-attachment-section";
import type { DocumentType } from "@/services/documents";

type LangMap = Msg;

interface DocumentAttachmentRowProps {
  documentKey: string;
  docType: DocumentType;
  Icon: LucideIcon;
  title: LangMap;
  emptyMessage: LangMap;
  uploadErrorMessage: LangMap;
  testIdPrefix: string;
  /**
   * 첨부 건수. 행마다 개별 구독하지 않고 부모가 일괄 조회해 내려준다 —
   * 접힌 상태에서도 있음/없음을 보여야 하므로 값 자체는 항상 필요하다.
   * 조회 중이면 undefined — 0 으로 넘기면 실제로는 있는 문서가 잠깐 "없음" 으로 보인다.
   */
  count: number | undefined;
}

/**
 * 문서 1종의 접히는 행 — 접으면 있음/없음 배지만, 펼치면 업로드 + 첨부 목록.
 *
 * 두 곳에서 쓴다. (1) 기단 상세 "서류" 탭 — 5종을 섹션 카드로 쌓으면 빈 상태(점선 박스)가
 * 연달아 나와 "무엇이 빠졌는지" 가 오히려 안 보여서 접힌 리스트를 요약으로 삼는다.
 * (2) 헬리포트 상세 "허가" 탭 — 1종이지만 허가 목록(491줄) 위에 44px 로 얹어
 * 탭 진입 즉시 첨부 유무가 보이게 한다.
 * 펼침 애니메이션 대신 조건부 렌더를 쓴다 — 접힌 행까지 파일 목록을 마운트할 이유가 없다.
 */
export function DocumentAttachmentRow({
  documentKey,
  docType,
  Icon,
  title,
  emptyMessage,
  uploadErrorMessage,
  testIdPrefix,
  count,
}: DocumentAttachmentRowProps) {
  const { t } = useLanguage();
  const [expanded, setExpanded] = React.useState(false);
  const contentId = `${testIdPrefix}-content`;
  const attached = (count ?? 0) > 0;

  return (
    <div>
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        aria-controls={contentId}
        className="flex w-full items-center gap-2 rounded-md px-1 py-2.5 text-left transition-colors hover:bg-muted/50"
        data-testid={`${testIdPrefix}-toggle`}
      >
        <Icon className="h-4 w-4 flex-none text-primary" />
        <span className="min-w-0 flex-1 truncate text-sm font-medium">
          {t(title)}
        </span>
        {count !== undefined && (
          <StatusBadge
            config={DOCUMENT_ATTACHMENT_STATUS}
            value={attached ? "ATTACHED" : "MISSING"}
            label={
              attached
                ? t("common.document-attachment-row.attachedCount", { count })
                : undefined
            }
            className="h-5 flex-none px-1.5"
          />
        )}
        <ChevronRight
          className={cn(
            "h-4 w-4 flex-none text-muted-foreground transition-transform",
            expanded ? "rotate-90" : "rotate-0",
          )}
        />
      </button>

      {expanded && (
        <div id={contentId} className="px-1 pb-3">
          <DocumentAttachmentSection
            documentKey={documentKey}
            docType={docType}
            icon={<Icon className="h-8 w-8" />}
            emptyMessage={emptyMessage}
            uploadErrorMessage={uploadErrorMessage}
            testIdPrefix={testIdPrefix}
          />
        </div>
      )}
    </div>
  );
}

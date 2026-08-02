"use client";

import * as React from "react";
import { toast } from "sonner";
import { Download, FileText } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/layout/language-provider";
import { usePermissions } from "@/hooks/use-permissions";
import {
  useDocumentList,
  useUploadDocument,
  getDocumentFileUrl,
  type DocumentType,
} from "@/services/documents";
import { safeUploadFilename } from "@/lib/pdf-utils";
import { ApiError } from "@/lib/api/types";

type LangMap = { ko: string; en: string };

interface DocumentAttachmentSectionProps {
  /**
   * 문서가 매달리는 자연키. docType 의 PK 축과 반드시 일치해야 한다
   * (`getDocumentKeyField` 참조 — registrationNo / heliportCode / employeeNo …).
   * **저장된 값**을 넘길 것 — 편집 중인 폼 값을 넘기면 아직 없는 키로 업로드된다.
   * 값이 없으면 업로드·조회가 비활성된다.
   */
  documentKey: string;
  docType: DocumentType;
  /** 빈 상태 아이콘 — 섹션 헤더 아이콘과 동일한 것을 넘긴다. */
  icon: React.ReactNode;
  /** 빈 상태 문구 (예: "첨부된 소음증명서 PDF가 없습니다.") */
  emptyMessage: LangMap;
  /** 업로드 실패 토스트 문구 */
  uploadErrorMessage: LangMap;
  /** data-testid 접두사 (예: "fleet-noise") */
  testIdPrefix: string;
}

/**
 * 마스터 단위 문서 1종의 업로드 + 첨부 목록.
 *
 * 기단(registrationNo) 서류 탭과 헬리포트(heliportCode) 허가 탭이 공유한다. 섹션 카드(제목/테두리)는
 * 호출부가 담당하고, 이 컴포넌트는 내용만 렌더한다.
 * 업로드 PK 는 `getDocumentKeyField` 매핑대로 query param 으로 전달된다(uploadDocument 내부).
 */
export function DocumentAttachmentSection({
  documentKey,
  docType,
  icon,
  emptyMessage,
  uploadErrorMessage,
  testIdPrefix,
}: DocumentAttachmentSectionProps) {
  const { t } = useLanguage();
  const { canWrite } = usePermissions();
  const filesQuery = useDocumentList(docType, documentKey);
  const uploadMutation = useUploadDocument(docType);
  const [uploadPending, setUploadPending] = React.useState(false);

  const files = filesQuery.data ?? [];
  const disabled = !documentKey || uploadPending || !canWrite("documentation");

  return (
    <>
      {/* 외부 파일 업로드 버튼 */}
      <div className="flex justify-end mb-2">
        <label className="cursor-pointer">
          <input
            type="file"
            accept="application/pdf"
            className="sr-only"
            disabled={disabled}
            data-testid={`${testIdPrefix}-upload-input`}
            onChange={async (e) => {
              const picked = e.target.files?.[0];
              if (!picked || !documentKey) return;

              // BE 가 파일명 문자를 검증하므로(한글·공백 등이면 400) 안전한 이름으로 보낸다.
              const safeName = safeUploadFilename(
                picked.name,
                `${docType}_${documentKey}`,
              );
              const renamed = safeName !== picked.name;
              const file = renamed
                ? new File([picked], safeName, { type: picked.type })
                : picked;

              setUploadPending(true);
              try {
                await uploadMutation.mutateAsync({ key: documentKey, file });
                toast.success(
                  renamed
                    ? t({
                        ko: `${safeName} 업로드 완료 (파일명이 자동 변경됨)`,
                        en: `Uploaded as ${safeName} (filename auto-corrected)`,
                      })
                    : t({
                        ko: `${file.name} 업로드 완료`,
                        en: `Uploaded ${file.name}`,
                      }),
                );
              } catch (err) {
                // ApiError 는 apiClient 가 이미 BE 사유로 toast 를 띄운다 — 중복 방지.
                if (!(err instanceof ApiError)) toast.error(t(uploadErrorMessage));
                console.error(err);
              } finally {
                setUploadPending(false);
                e.target.value = "";
              }
            }}
          />
          <span
            className={cn(
              "inline-flex items-center gap-1.5 h-8 px-3 rounded-md text-sm font-medium border border-input bg-background hover:bg-accent hover:text-accent-foreground transition-colors",
              disabled && "opacity-50 cursor-not-allowed pointer-events-none",
            )}
          >
            <FileText className="h-3.5 w-3.5" />
            {uploadPending
              ? t({ ko: "업로드 중...", en: "Uploading..." })
              : t({ ko: "PDF 업로드", en: "Upload PDF" })}
          </span>
        </label>
      </div>

      {filesQuery.isPending ? (
        <p className="text-xs text-muted-foreground py-2">
          {t({ ko: "불러오는 중...", en: "Loading..." })}
        </p>
      ) : files.length === 0 ? (
        <div className="rounded-lg border border-dashed p-6 text-center">
          <div className="mx-auto mb-2 opacity-30 w-fit">{icon}</div>
          <p className="text-sm text-muted-foreground">{t(emptyMessage)}</p>
          <p className="text-xs text-muted-foreground mt-1">
            {t({
              ko: "위 [PDF 업로드] 버튼으로 파일을 추가하세요.",
              en: "Use the Upload PDF button above to add a file.",
            })}
          </p>
        </div>
      ) : (
        <div className="space-y-1.5">
          {files.map((f) => (
            <div
              key={`${f.id ?? f.originalFilename}-${f.version ?? 0}`}
              className="flex items-center justify-between gap-2 text-xs bg-muted/40 rounded border border-border/60 p-2"
              data-testid={`${testIdPrefix}-file-row-${f.id}`}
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
              <a
                href={getDocumentFileUrl(docType, documentKey, f.version)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center h-7 w-7 rounded hover:bg-accent text-muted-foreground flex-none"
                title={t({ ko: "다운로드", en: "Download" })}
                data-testid={`${testIdPrefix}-download-${f.id}`}
              >
                <Download className="h-3.5 w-3.5" />
              </a>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

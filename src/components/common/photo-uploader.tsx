"use client";

import * as React from "react";
import { toast } from "sonner";
import {
  Camera,
  Eye,
  Loader2,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PhotoAvatar } from "@/components/common/photo-avatar";
import { PhotoLightbox } from "@/components/common/photo-lightbox";
import { ConfirmationModal } from "@/components/common/confirm-dialog";
import {
  PHOTO_ACCEPTED_MIME,
  PhotoValidationError,
  validatePhotoFile,
} from "@/lib/api/photo";
import { useLanguage } from "@/components/layout/language-provider";

interface PhotoUploaderProps {
  blob: Blob | null | undefined;
  name?: string | null;
  fallbackIcon?: LucideIcon;
  /** 직경 px. detail 헤더 권장 32. */
  size?: number;
  /** 업로드/조회/삭제 진행 표시 — overlay spinner. */
  isLoading?: boolean;
  /** 비활성 (신규 생성 모드, id 없음 등) — 액션 메뉴 미노출. */
  disabled?: boolean;
  onUpload: (file: File) => Promise<void> | void;
  onDelete: () => Promise<void> | void;
  className?: string;
}

export function PhotoUploader({
  blob,
  name,
  fallbackIcon,
  size = 32,
  isLoading = false,
  disabled = false,
  onUpload,
  onDelete,
  className,
}: PhotoUploaderProps) {
  const { t } = useLanguage();
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [lightboxOpen, setLightboxOpen] = React.useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = React.useState(false);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // 같은 파일 재선택 가능
    if (!file) return;
    try {
      validatePhotoFile(file);
    } catch (err) {
      if (err instanceof PhotoValidationError) {
        toast.error(err.message);
        return;
      }
      throw err;
    }
    await onUpload(file);
  };

  const hasPhoto = Boolean(blob);

  return (
    <div className={cn("relative inline-block", className)}>
      <input
        ref={inputRef}
        type="file"
        accept={PHOTO_ACCEPTED_MIME.join(",")}
        className="sr-only"
        onChange={handleFile}
        disabled={disabled}
      />
      {disabled ? (
        <PhotoAvatar
          blob={blob}
          name={name}
          fallbackIcon={fallbackIcon}
          size={size}
        />
      ) : (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="relative rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 group"
              aria-label={t({ ko: "사진 관리", en: "Manage photo" })}
            >
              <PhotoAvatar
                blob={blob}
                name={name}
                fallbackIcon={fallbackIcon}
                size={size}
                className="group-hover:opacity-80 transition-opacity"
              />
              <span
                className="absolute inset-0 rounded-full bg-foreground/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity"
                aria-hidden
              >
                <Camera
                  className="text-background" // bg-foreground/40 오버레이 위 — 배경 토큰으로 대비 확보
                  style={{
                    width: Math.max(10, Math.floor(size * 0.4)),
                    height: Math.max(10, Math.floor(size * 0.4)),
                  }}
                />
              </span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            {hasPhoto && (
              <>
                <DropdownMenuItem onSelect={() => setLightboxOpen(true)}>
                  <Eye className="h-4 w-4 mr-2" />
                  {t({ ko: "사진 보기", en: "View photo" })}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
              </>
            )}
            <DropdownMenuItem onSelect={() => inputRef.current?.click()}>
              <Camera className="h-4 w-4 mr-2" />
              {hasPhoto
                ? t({ ko: "사진 변경", en: "Change photo" })
                : t({ ko: "사진 업로드", en: "Upload photo" })}
            </DropdownMenuItem>
            {hasPhoto && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={() => setDeleteConfirmOpen(true)}
                  className="text-destructive focus:text-destructive"
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  {t({ ko: "사진 삭제", en: "Remove photo" })}
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      {isLoading && (
        <span
          className="absolute inset-0 rounded-full bg-background/60 flex items-center justify-center pointer-events-none"
          aria-hidden
        >
          <Loader2
            className="animate-spin text-primary"
            style={{
              width: Math.max(12, Math.floor(size * 0.5)),
              height: Math.max(12, Math.floor(size * 0.5)),
            }}
          />
        </span>
      )}
      <PhotoLightbox
        open={lightboxOpen}
        onOpenChange={setLightboxOpen}
        blob={blob}
        alt={name ?? undefined}
      />
      <ConfirmationModal
        open={deleteConfirmOpen}
        onOpenChange={setDeleteConfirmOpen}
        title={t({ ko: "사진 삭제", en: "Remove photo" })}
        description={t({
          ko: "등록된 사진을 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다.",
          en: "Are you sure you want to remove the photo? This action cannot be undone.",
        })}
        type="danger"
        confirmText={t({ ko: "삭제", en: "Remove" })}
        onConfirm={async () => {
          await onDelete();
        }}
      />
    </div>
  );
}

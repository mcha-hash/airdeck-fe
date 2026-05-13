"use client";

import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { VisuallyHidden } from "@radix-ui/react-visually-hidden";

interface PhotoLightboxProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  blob: Blob | null | undefined;
  alt?: string;
}

/**
 * 사진 확대 보기 모달. blob → ObjectURL 변환 후 max-h-[80vh] 로 표시.
 * Escape / 바깥 클릭으로 닫기 (Dialog 기본 동작).
 */
export function PhotoLightbox({
  open,
  onOpenChange,
  blob,
  alt,
}: PhotoLightboxProps) {
  const [url, setUrl] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!blob) {
      setUrl(null);
      return;
    }
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [blob]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-[min(90vw,900px)] p-0 bg-black/90 border-none"
        showCloseButton
      >
        <VisuallyHidden>
          <DialogTitle>{alt ?? "Photo"}</DialogTitle>
        </VisuallyHidden>
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={url}
            alt={alt ?? ""}
            className="block max-h-[85vh] w-full object-contain select-none"
            draggable={false}
          />
        ) : (
          <div className="h-64 flex items-center justify-center text-sm text-white/70">
            사진을 불러올 수 없습니다.
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

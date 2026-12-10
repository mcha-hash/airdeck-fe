"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, Info, Trash2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useLanguage } from "@/components/layout/language-provider";
import { Kbd } from "@/components/ui/kbd";
import { L } from "@/lib/i18n/common";

type ConfirmationType = "info" | "warning" | "danger" | "success";

interface ConfirmationModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string | React.ReactNode;
  type?: ConfirmationType;
  confirmText?: string;
  cancelText?: string;
  /** danger 확인 단축키 (기본 "d"). 액션 의미에 맞는 이니셜로 재지정 가능 — 예: Release="r". */
  confirmKey?: string;
  onConfirm: () => void;
  onCancel?: () => void;
}

const typeConfig = {
  info: {
    icon: Info,
    iconColor: "text-primary",
    iconBg: "bg-primary/10",
    confirmClass: "bg-primary hover:bg-primary/90",
  },
  warning: {
    icon: AlertCircle,
    iconColor: "text-warning",        // 경고 시맨틱 토큰
    iconBg: "bg-warning/10",
    confirmClass: "bg-warning hover:bg-warning/90",
  },
  danger: {
    icon: Trash2,
    iconColor: "text-destructive",    // 위험 시맨틱 토큰
    iconBg: "bg-destructive/10",
    confirmClass: "bg-destructive hover:bg-destructive/90",
  },
  success: {
    icon: CheckCircle2,
    iconColor: "text-success",        // 성공 시맨틱 토큰
    iconBg: "bg-success/10",
    confirmClass: "bg-success hover:bg-success/90",
  },
};

export function ConfirmationModal({
  open,
  onOpenChange,
  title,
  description,
  type = "info",
  confirmText,
  cancelText,
  confirmKey = "d",
  onConfirm,
  onCancel,
}: ConfirmationModalProps) {
  const { t } = useLanguage();
  const config = typeConfig[type];
  const Icon = config.icon;

  // 호출처가 prop 을 안 넘긴 경우 i18n 기본값. 한글 리터럴 default 시 영문 모드
  // 에서도 "취소"/"확인" 이 노출되던 혼재 버그 방지.
  const resolvedConfirmText = confirmText ?? t("common.confirm-dialog.confirm");
  const resolvedCancelText = cancelText ?? t(L.cancel);

  const handleConfirm = () => {
    onConfirm();
    onOpenChange(false);
  };

  const handleCancel = () => {
    onCancel?.();
    onOpenChange(false);
  };

  // 단축키 — danger 다이얼로그에 한해 confirmKey(기본 `d`) = confirm.
  // input/textarea/contenteditable 또는 modifier 동시 입력 시 무시.
  React.useEffect(() => {
    if (!open || type !== "danger") return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (target?.isContentEditable) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key.toLowerCase() === confirmKey.toLowerCase()) {
        e.preventDefault();
        onConfirm();
        onOpenChange(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, type, confirmKey, onConfirm, onOpenChange]);

  // 단축키 — non-danger 다이얼로그에 한해 Enter 키 = confirm.
  // danger 는 안전을 위해 Enter 대신 위 `d` 키를 의도적으로 요구(정책 유지).
  React.useEffect(() => {
    if (!open || type === "danger") return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (target?.isContentEditable) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "Enter") {
        e.preventDefault();
        onConfirm();
        onOpenChange(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, type, onConfirm, onOpenChange]);

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="max-w-md">
        <AlertDialogHeader className="space-y-4">
          <div className="flex items-center gap-4">
            <div
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full ${config.iconBg}`}
            >
              <Icon className={`h-6 w-6 ${config.iconColor}`} />
            </div>
            <AlertDialogTitle className="text-left text-xl">
              {title}
            </AlertDialogTitle>
          </div>
          <AlertDialogDescription className="text-left text-base leading-relaxed">
            {description}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="mt-2">
          {type !== "danger" && (
            <div className="flex items-center gap-3 text-xs text-muted-foreground sm:mr-auto">
              <span className="inline-flex items-center gap-1.5">
                <Kbd>Enter</Kbd>
                {resolvedConfirmText}
              </span>
              <span aria-hidden="true" className="h-3 w-px bg-border" />
              <span className="inline-flex items-center gap-1.5">
                <Kbd>Esc</Kbd>
                {resolvedCancelText}
              </span>
            </div>
          )}
          <AlertDialogCancel onClick={handleCancel}>
            {resolvedCancelText}
          </AlertDialogCancel>
          <AlertDialogAction
            data-testid="confirm-dialog-confirm"
            onClick={handleConfirm}
            className={config.confirmClass}
          >
            {resolvedConfirmText}
            {type === "danger" && (
              <kbd className="ml-2 inline-flex items-center rounded-sm border border-destructive-foreground/30 bg-destructive-foreground/10 px-1.5 py-0.5 text-xs font-mono text-destructive-foreground/90">
                {confirmKey.toUpperCase()}
              </kbd>
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

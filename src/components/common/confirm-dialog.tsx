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

type ConfirmationType = "info" | "warning" | "danger" | "success";

interface ConfirmationModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string | React.ReactNode;
  type?: ConfirmationType;
  confirmText?: string;
  cancelText?: string;
  onConfirm: () => void;
  onCancel?: () => void;
}

const typeConfig = {
  info: {
    icon: Info,
    iconColor: "text-blue-500",
    iconBg: "bg-blue-500/10",
    confirmClass: "bg-blue-600 hover:bg-blue-700",
  },
  warning: {
    icon: AlertCircle,
    iconColor: "text-yellow-500",
    iconBg: "bg-yellow-500/10",
    confirmClass: "bg-yellow-600 hover:bg-yellow-700",
  },
  danger: {
    icon: Trash2,
    iconColor: "text-red-500",
    iconBg: "bg-red-500/10",
    confirmClass: "bg-red-600 hover:bg-red-700",
  },
  success: {
    icon: CheckCircle2,
    iconColor: "text-green-500",
    iconBg: "bg-green-500/10",
    confirmClass: "bg-green-600 hover:bg-green-700",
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
  onConfirm,
  onCancel,
}: ConfirmationModalProps) {
  const { t } = useLanguage();
  const config = typeConfig[type];
  const Icon = config.icon;

  // 호출처가 prop 을 안 넘긴 경우 i18n 기본값. 한글 리터럴 default 시 영문 모드
  // 에서도 "취소"/"확인" 이 노출되던 혼재 버그 방지.
  const resolvedConfirmText = confirmText ?? t({ ko: "확인", en: "Confirm" });
  const resolvedCancelText = cancelText ?? t({ ko: "취소", en: "Cancel" });

  const handleConfirm = () => {
    onConfirm();
    onOpenChange(false);
  };

  const handleCancel = () => {
    onCancel?.();
    onOpenChange(false);
  };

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
          <AlertDialogCancel onClick={handleCancel}>
            {resolvedCancelText}
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={handleConfirm}
            className={config.confirmClass}
          >
            {resolvedConfirmText}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

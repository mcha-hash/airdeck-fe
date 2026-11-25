"use client";

import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLanguage } from "@/components/layout/language-provider";
import { L } from "@/lib/i18n/common";

interface PromptDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  label?: string;
  placeholder?: string;
  defaultValue?: string;
  inputType?: "text" | "password";
  required?: boolean;
  confirmText?: string;
  cancelText?: string;
  onConfirm: (value: string) => void | Promise<void>;
  onCancel?: () => void;
}

/**
 * 브라우저 `window.prompt` 대체 — 제목·설명·입력 필드를 노출하고 확인 시 값을 반환.
 * 사유 입력, 비밀번호 재설정 등에 사용.
 */
export function PromptDialog({
  open,
  onOpenChange,
  title,
  description,
  label,
  placeholder,
  defaultValue = "",
  inputType = "text",
  required = false,
  confirmText,
  cancelText,
  onConfirm,
  onCancel,
}: PromptDialogProps) {
  const { t } = useLanguage();
  const resolvedConfirmText = confirmText ?? t("common.prompt-dialog.ok");
  const resolvedCancelText = cancelText ?? t(L.cancel);
  const [value, setValue] = React.useState(defaultValue);

  React.useEffect(() => {
    if (open) setValue(defaultValue);
  }, [open, defaultValue]);

  const handleConfirm = async () => {
    if (required && !value.trim()) return;
    await onConfirm(value);
    onOpenChange(false);
  };

  const handleCancel = () => {
    onCancel?.();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description ? (
            <DialogDescription>{description}</DialogDescription>
          ) : null}
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleConfirm();
          }}
          className="space-y-3"
        >
          <div className="space-y-1.5">
            {label ? <Label htmlFor="prompt-input">{label}</Label> : null}
            <Input
              id="prompt-input"
              type={inputType}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder={placeholder}
              autoFocus
              required={required}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={handleCancel}>
              {resolvedCancelText}
            </Button>
            <Button type="submit">{resolvedConfirmText}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

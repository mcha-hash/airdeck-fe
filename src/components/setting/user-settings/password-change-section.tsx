"use client";

import * as React from "react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useChangePassword } from "@/services/auth";
import { useLanguage } from "@/components/layout/language-provider";

const MIN_LEN = 8;
const MAX_LEN = 64;

export function PasswordChangeSection() {
  const { t } = useLanguage();
  const changePassword = useChangePassword();

  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");

  const lengthValid =
    newPassword.length >= MIN_LEN && newPassword.length <= MAX_LEN;
  const confirmValid =
    confirmPassword.length > 0 && newPassword === confirmPassword;
  const canSubmit =
    currentPassword.length > 0 &&
    lengthValid &&
    confirmValid &&
    !changePassword.isPending;

  const handleSubmit = async () => {
    if (!canSubmit) return;
    try {
      await changePassword.mutateAsync({ currentPassword, newPassword });
      toast.success(t({ ko: "비밀번호가 변경되었습니다.", en: "Password changed." }));
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch {
      // apiClient toast
    }
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
      <ScrollArea className="flex-1 min-h-0">
        <div className="p-4 space-y-3">
          <div
            className="rounded-lg border p-4 space-y-2 bg-card"
            data-testid="user-setting-row-currentPassword"
          >
            <div className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-2">
                <Label htmlFor="currentPassword" className="text-sm font-medium">
                  {t({ ko: "현재 비밀번호", en: "Current Password" })}
                </Label>
                <span className="text-xs text-muted-foreground font-mono">
                  currentPassword
                </span>
              </div>
              <Input
                id="currentPassword"
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="h-9 text-sm"
                data-testid="password-change-current"
              />
            </div>
          </div>

          <div
            className="rounded-lg border p-4 space-y-2 bg-card"
            data-testid="user-setting-row-newPassword"
          >
            <div className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-2">
                <Label htmlFor="newPassword" className="text-sm font-medium">
                  {t({ ko: "새 비밀번호", en: "New Password" })}
                </Label>
                <span className="text-xs text-muted-foreground font-mono">
                  newPassword
                </span>
              </div>
              <Input
                id="newPassword"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="h-9 text-sm"
                data-testid="password-change-new"
              />
            </div>
            <p className="text-xs text-muted-foreground">
              {t({
                ko: `${MIN_LEN}~${MAX_LEN}자`,
                en: `${MIN_LEN}–${MAX_LEN} characters`,
              })}
            </p>
          </div>

          <div
            className="rounded-lg border p-4 space-y-2 bg-card"
            data-testid="user-setting-row-confirmPassword"
          >
            <div className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-2">
                <Label htmlFor="confirmPassword" className="text-sm font-medium">
                  {t({ ko: "새 비밀번호 확인", en: "Confirm New Password" })}
                </Label>
                <span className="text-xs text-muted-foreground font-mono">
                  confirmPassword
                </span>
              </div>
              <Input
                id="confirmPassword"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="h-9 text-sm"
                data-testid="password-change-confirm"
              />
            </div>
            {confirmPassword.length > 0 && !confirmValid && (
              <p className="text-xs text-destructive">
                {t({
                  ko: "새 비밀번호가 일치하지 않습니다.",
                  en: "Passwords do not match.",
                })}
              </p>
            )}
          </div>
        </div>
      </ScrollArea>
      <div className="flex-none border-t border-border bg-background p-4 flex items-center justify-end">
        <Button
          onClick={handleSubmit}
          disabled={!canSubmit}
          data-testid="password-change-submit"
        >
          {t({ ko: "비밀번호 변경", en: "Change Password" })}
        </Button>
      </div>
    </div>
  );
}

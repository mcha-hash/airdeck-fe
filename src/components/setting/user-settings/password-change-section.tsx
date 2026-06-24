"use client";

import * as React from "react";
import { toast } from "sonner";
import { KeyRound } from "lucide-react";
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
        <div className="p-4">
          <div className="rounded-lg border bg-card p-5 space-y-5">
            <div className="flex items-center gap-2 pb-1 border-b border-border">
              <KeyRound className="h-4 w-4 text-muted-foreground flex-none" />
              <span className="text-sm font-semibold text-foreground">
                {t({ ko: "비밀번호 변경", en: "Change Password" })}
              </span>
              <span className="text-xs text-muted-foreground ml-1">
                {t({ ko: `(${MIN_LEN}~${MAX_LEN}자)`, en: `(${MIN_LEN}–${MAX_LEN} chars)` })}
              </span>
            </div>

            <div
              className="space-y-1.5"
              data-testid="user-setting-row-currentPassword"
            >
              <Label htmlFor="currentPassword" className="text-sm font-medium">
                {t({ ko: "현재 비밀번호", en: "Current Password" })}
              </Label>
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

            <div
              className="space-y-1.5"
              data-testid="user-setting-row-newPassword"
            >
              <Label htmlFor="newPassword" className="text-sm font-medium">
                {t({ ko: "새 비밀번호", en: "New Password" })}
              </Label>
              <Input
                id="newPassword"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="h-9 text-sm"
                data-testid="password-change-new"
              />
              {newPassword.length > 0 && !lengthValid && (
                <p className="text-xs text-destructive">
                  {t({
                    ko: `${MIN_LEN}~${MAX_LEN}자로 입력해 주세요.`,
                    en: `Must be ${MIN_LEN}–${MAX_LEN} characters.`,
                  })}
                </p>
              )}
            </div>

            <div
              className="space-y-1.5"
              data-testid="user-setting-row-confirmPassword"
            >
              <Label htmlFor="confirmPassword" className="text-sm font-medium">
                {t({ ko: "새 비밀번호 확인", en: "Confirm New Password" })}
              </Label>
              <Input
                id="confirmPassword"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="h-9 text-sm"
                data-testid="password-change-confirm"
              />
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

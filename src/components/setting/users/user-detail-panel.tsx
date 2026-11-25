"use client";

import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Loader2,
  X,
  Trash2,
  Save,
  User as UserIcon,
  Key,
  Settings,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import type { UserResponse, UserCreateRequest, UserUpdateRequest } from "@/services/user";
import { useRoleList } from "@/services/role";
import { useResetUserPassword } from "@/services/user";
import { ConfirmationModal } from "@/components/common/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useLanguage } from "@/components/layout/language-provider";
import { L } from "@/lib/i18n/common";

type UserFormField = "fullName" | "email" | "userId" | "password";

interface UserDetailPanelProps {
  user: UserResponse | null;
  onClose: () => void;
  onSave: (data: UserCreateRequest | UserUpdateRequest, isCreating: boolean) => void;
  onDelete: (userId: string) => void;
}

export function UserDetailPanel({
  user,
  onClose,
  onSave,
  onDelete,
}: UserDetailPanelProps) {
  const isCreating = user === null;
  const { t } = useLanguage();

  const [isLoading, setIsLoading] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [resetPasswordOpen, setResetPasswordOpen] = React.useState(false);
  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [organization, setOrganization] = React.useState("");
  const [status, setStatus] = React.useState("ACTIVE");
  const [selectedRoles, setSelectedRoles] = React.useState<string[]>([]);
  // 생성 전용 필드
  const [userId, setUserId] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [temporaryPassword, setTemporaryPassword] = React.useState(false);

  const [errors, setErrors] = React.useState<
    Partial<Record<UserFormField, string>>
  >({});

  const clearError = (field: UserFormField) => {
    setErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev));
  };

  const { data: roles } = useRoleList();
  const resetPassword = useResetUserPassword();

  React.useEffect(() => {
    if (user) {
      setFullName(user.fullName ?? "");
      setEmail(user.email ?? "");
      setOrganization(user.organization ?? "");
      setStatus(user.status ?? "ACTIVE");
      setSelectedRoles(user.roles ?? []);
      setUserId(user.userId ?? "");
    } else {
      setFullName("");
      setEmail("");
      setOrganization("");
      setStatus("ACTIVE");
      setSelectedRoles([]);
      setUserId("");
      setPassword("");
      setTemporaryPassword(false);
    }
    setErrors({});
  }, [user]);

  const toggleRole = (name: string) => {
    setSelectedRoles((prev) =>
      prev.includes(name) ? prev.filter((r) => r !== name) : [...prev, name]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const nextErrors: Partial<Record<UserFormField, string>> = {};
    if (!fullName.trim()) nextErrors.fullName = t("setting.users.user-detail-panel.required");
    if (!email.trim()) nextErrors.email = t("setting.users.user-detail-panel.required");
    if (!userId.trim()) nextErrors.userId = t("setting.users.user-detail-panel.required");
    if (isCreating && !password.trim()) {
      nextErrors.password = t("setting.users.user-detail-panel.required");
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      toast.error(t("setting.users.user-detail-panel.pleaseFillRequiredFields"));
      return;
    }

    setErrors({});
    setIsLoading(true);
    if (isCreating) {
      const body: UserCreateRequest = {
        userId,
        password,
        fullName,
        email,
        organization,
        status,
        roles: selectedRoles,
        temporaryPassword,
      };
      onSave(body, true);
    } else {
      const body: UserUpdateRequest = {
        fullName,
        email,
        organization,
        status,
        roles: selectedRoles,
      };
      onSave(body, false);
    }
    setIsLoading(false);
  };

  const handleResetPassword = () => {
    if (!user?.id) return;
    setResetPasswordOpen(true);
  };

  return (
    <div className="h-full flex flex-col overflow-hidden bg-background">
      <ConfirmationModal
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={t("setting.users.user-detail-panel.deleteUser")}
        description={t("setting.users.user-detail-panel.areYouSureYou")}
        type="danger"
        confirmText={t(L.delete)}
        onConfirm={() => {
          if (user?.id) onDelete(user.id);
          onClose();
        }}
      />
      <ResetPasswordDialog
        open={resetPasswordOpen}
        onOpenChange={setResetPasswordOpen}
        userLabel={user?.fullName ?? user?.userId ?? ""}
        onConfirm={async (newPassword) => {
          if (!user?.id) return;
          await resetPassword.mutateAsync({
            id: user.id,
            body: { password: newPassword, temporary: false },
          });
        }}
      />
      {/* 1. Header */}
      <div className="flex-none flex flex-wrap items-center justify-between gap-2 border-b border-border p-4">
        <div>
          <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
            <UserIcon className="h-5 w-5 text-primary" />
            {isCreating
              ? t("setting.users.user-detail-panel.newUser")
              : t("setting.users.user-detail-panel.userProfile")}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {isCreating
              ? t("setting.users.user-detail-panel.createANewSystem")
              : `User ID: ${user?.userId ?? ""}`}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap justify-end">
          {!isCreating && (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={() => setDeleteOpen(true)}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* 2. Form Area */}
      <form onSubmit={handleSubmit} noValidate className="flex-1 min-h-0 flex flex-col overflow-hidden">
        <Tabs defaultValue="basic" className="flex-1 flex flex-col min-h-0 overflow-hidden">
          <div className="px-4 mt-4 mb-4 flex-none">
            <TabsList
              className={cn(
                "flex w-full overflow-x-auto [&::-webkit-scrollbar]:hidden [scrollbar-width:none] [&>button]:shrink-0 md:overflow-visible",
                isCreating ? "md:grid md:grid-cols-2" : "md:grid md:grid-cols-3",
              )}
            >
              <TabsTrigger value="basic">{t("setting.users.user-detail-panel.accountInfo")}</TabsTrigger>
              <TabsTrigger value="security">{t("setting.users.user-detail-panel.security")}</TabsTrigger>
              {!isCreating ? (
                <TabsTrigger value="system">{t("setting.users.user-detail-panel.system")}</TabsTrigger>
              ) : null}
            </TabsList>
          </div>

          <div className="flex-1 min-h-0 relative overflow-hidden">
            <ScrollArea className="h-full w-full">
              <div className="pl-4 pr-4 pb-4">
                <TabsContent value="basic" className="space-y-4 mt-0">
                  {/* Personal Information */}
                  <div className="rounded-lg border p-3 space-y-3 bg-card">
                    <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                      <UserIcon className="h-4 w-4 text-primary" />
                      {t("setting.users.user-detail-panel.personalDetails")}
                    </h3>
                    <div className="grid gap-3 grid-cols-2">
                      <div className="space-y-1.5 col-span-2">
                        <Label
                          htmlFor="fullName"
                          className={cn(
                            "text-sm",
                            errors.fullName && "text-destructive"
                          )}
                        >
                          {t("setting.users.user-detail-panel.fullName")}
                        </Label>
                        <Input
                          id="fullName"
                          value={fullName}
                          onChange={(e) => {
                            setFullName(e.target.value);
                            clearError("fullName");
                          }}
                          placeholder={t("setting.users.user-detail-panel.egFullName")}
                          required
                          aria-invalid={!!errors.fullName}
                          className={cn(
                            "h-9 text-sm",
                            errors.fullName &&
                              "border-destructive focus-visible:ring-destructive/50"
                          )}
                        />
                        {errors.fullName && (
                          <p className="text-destructive text-xs">
                            {errors.fullName}
                          </p>
                        )}
                      </div>
                      <div className="space-y-1.5 col-span-2">
                        <Label
                          htmlFor="email"
                          className={cn(
                            "text-sm",
                            errors.email && "text-destructive"
                          )}
                        >
                          {t("setting.users.user-detail-panel.emailAddress")}
                        </Label>
                        <Input
                          id="email"
                          type="email"
                          value={email}
                          onChange={(e) => {
                            setEmail(e.target.value);
                            clearError("email");
                          }}
                          placeholder="name@k-aviation.com"
                          required
                          aria-invalid={!!errors.email}
                          className={cn(
                            "h-9 text-sm",
                            errors.email &&
                              "border-destructive focus-visible:ring-destructive/50"
                          )}
                        />
                        {errors.email && (
                          <p className="text-destructive text-xs">
                            {errors.email}
                          </p>
                        )}
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="organization" className="text-sm">{t("setting.users.user-detail-panel.organization")}</Label>
                        <Input
                          id="organization"
                          value={organization}
                          onChange={(e) => setOrganization(e.target.value)}
                          placeholder={t("setting.users.user-detail-panel.egOrganization")}
                          className="h-9 text-sm"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-sm">{t(L.status)}</Label>
                        <div className="flex items-center gap-2 pt-2">
                          <Checkbox
                            id="enabled"
                            checked={status === "ACTIVE"}
                            onCheckedChange={(v) =>
                              setStatus(v ? "ACTIVE" : "INACTIVE")
                            }
                          />
                          <label htmlFor="enabled" className="text-sm cursor-pointer">
                            {t("setting.users.user-detail-panel.active")}
                          </label>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Roles */}
                  <div className="rounded-lg border p-3 space-y-3 bg-card">
                    <h3 className="text-sm font-semibold text-foreground">{t("setting.users.user-detail-panel.roles")}</h3>
                    <div className="space-y-2">
                      {(roles ?? []).map((role) => (
                        <div key={role.userId} className="flex items-center gap-2">
                          <Checkbox
                            id={`role-${role.userId}`}
                            checked={selectedRoles.includes(role.userId ?? "")}
                            onCheckedChange={() => toggleRole(role.userId ?? "")}
                          />
                          <label htmlFor={`role-${role.userId}`} className="text-sm cursor-pointer">
                            {role.displayName ?? role.userId}
                          </label>
                        </div>
                      ))}
                      {(roles ?? []).length === 0 && (
                        <p className="text-xs text-muted-foreground">
                          {t("setting.users.user-detail-panel.loadingRoles")}
                        </p>
                      )}
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="security" className="space-y-4 mt-0">
                  <div className="rounded-lg border p-3 space-y-3 bg-card">
                    <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                      <Key className="h-4 w-4 text-primary" />
                      {t("setting.users.user-detail-panel.authentication")}
                    </h3>
                    <div className="space-y-3">
                      <div className="space-y-1.5">
                        <Label
                          htmlFor="userId"
                          className={cn(
                            "text-sm",
                            errors.userId && "text-destructive"
                          )}
                        >
                          {t("setting.users.user-detail-panel.userIdEmpNoRequired")}
                        </Label>
                        <Input
                          id="userId"
                          value={userId}
                          onChange={(e) => {
                            setUserId(e.target.value);
                            clearError("userId");
                          }}
                          placeholder={t("setting.users.user-detail-panel.egUserId")}
                          required
                          disabled={!isCreating}
                          aria-invalid={!!errors.userId}
                          className={cn(
                            "h-9 text-sm font-mono",
                            errors.userId &&
                              "border-destructive focus-visible:ring-destructive/50"
                          )}
                        />
                        {errors.userId && (
                          <p className="text-destructive text-xs">
                            {errors.userId}
                          </p>
                        )}
                      </div>

                      {isCreating && (
                        <>
                          <div className="space-y-1.5">
                            <Label
                              htmlFor="password"
                              className={cn(
                                "text-sm",
                                errors.password && "text-destructive"
                              )}
                            >
                              {t("setting.users.user-detail-panel.password")}
                            </Label>
                            <Input
                              id="password"
                              type="password"
                              value={password}
                              onChange={(e) => {
                                setPassword(e.target.value);
                                clearError("password");
                              }}
                              placeholder={t("setting.users.user-detail-panel.initialPassword")}
                              required
                              aria-invalid={!!errors.password}
                              className={cn(
                                "h-9 text-sm",
                                errors.password &&
                                  "border-destructive focus-visible:ring-destructive/50"
                              )}
                            />
                            {errors.password && (
                              <p className="text-destructive text-xs">
                                {errors.password}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <Checkbox
                              id="temporaryPassword"
                              checked={temporaryPassword}
                              onCheckedChange={(v) => setTemporaryPassword(Boolean(v))}
                            />
                            <label htmlFor="temporaryPassword" className="text-sm cursor-pointer">
                              {t("setting.users.user-detail-panel.temporaryPassword")}
                            </label>
                          </div>
                        </>
                      )}

                      {!isCreating && (
                        <Button
                          variant="outline"
                          size="sm"
                          type="button"
                          className="text-xs"
                          onClick={handleResetPassword}
                        >
                          {t("setting.users.user-detail-panel.resetPassword")}
                        </Button>
                      )}
                    </div>
                  </div>
                </TabsContent>

                {!isCreating && user ? (
                  <TabsContent value="system" className="space-y-4 mt-0">
                    <div className="rounded-lg border p-3 space-y-2 bg-muted/30">
                      <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                        <Settings className="h-4 w-4 text-primary" />
                        {t("setting.users.user-detail-panel.systemInfo")}
                      </h3>
                      <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                        <dt className="text-muted-foreground">{t("setting.users.user-detail-panel.userId")}</dt>
                        <dd className="font-mono break-all">{user?.id ?? "-"}</dd>
                        <dt className="text-muted-foreground">{t("setting.users.user-detail-panel.empNo")}</dt>
                        <dd className="font-mono">{user?.employeeNo ?? "-"}</dd>
                        <dt className="text-muted-foreground">{t(L.createdAt)}</dt>
                        <dd className="font-mono">
                          {user?.createdTimestamp
                            ? new Date(user?.createdTimestamp ?? 0).toLocaleString()
                            : "-"}
                        </dd>
                        <dt className="text-muted-foreground">{t("setting.users.user-detail-panel.emailVerified")}</dt>
                        <dd>
                          {user?.emailVerified ? (
                            <Badge
                              variant="outline"
                              className="text-xs bg-success/10 text-success border-success/30"
                            >
                              {t("setting.users.user-detail-panel.verified")}
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-xs">
                              {t("setting.users.user-detail-panel.unverified")}
                            </Badge>
                          )}
                        </dd>
                      </dl>
                    </div>
                  </TabsContent>
                ) : null}
              </div>
            </ScrollArea>
          </div>
        </Tabs>

        {/* 3. Footer */}
        <div className="border-t border-border p-4 bg-background flex items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isLoading}
          >
            {t(L.cancel)}
          </Button>
          <Button type="submit" disabled={isLoading}>
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {t("setting.users.user-detail-panel.saving")}
              </>
            ) : (
              <>
                <Save className="mr-2 h-4 w-4" />
                {t("setting.users.user-detail-panel.saveUser")}
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}

// 비밀번호 재설정 다이얼로그 — 신규 비밀번호 + 확인 2필드(일치 검증), 결과는 토스트로 안내.
// (관리자 reset 엔드포인트는 기존 비밀번호를 받지 않으므로 신규/확인만 입력받는다.)
function ResetPasswordDialog({
  open,
  onOpenChange,
  userLabel,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userLabel: string;
  onConfirm: (newPassword: string) => Promise<void>;
}) {
  const { t } = useLanguage();
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [error, setError] = React.useState<string | undefined>();
  const [pending, setPending] = React.useState(false);

  React.useEffect(() => {
    if (open) {
      setNewPassword("");
      setConfirmPassword("");
      setError(undefined);
      setPending(false);
    }
  }, [open]);

  const handleSubmit = async () => {
    if (!newPassword.trim() || !confirmPassword.trim()) {
      setError(t("setting.users.user-detail-panel.pleaseFillAllFields"));
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(t("setting.users.user-detail-panel.passwordsDoNotMatch"));
      return;
    }
    setError(undefined);
    setPending(true);
    try {
      await onConfirm(newPassword);
      toast.success(
        t("setting.users.user-detail-panel.passwordResetForUserlabel", { userLabel })
      );
      onOpenChange(false);
    } catch {
      toast.error(
        t("setting.users.user-detail-panel.failedToResetPassword")
      );
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t("setting.users.user-detail-panel.resetPassword")}</DialogTitle>
          <DialogDescription>
            {t("setting.users.user-detail-panel.enterANewPassword")}
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSubmit();
          }}
          className="space-y-3"
        >
          <div className="space-y-1.5">
            <Label htmlFor="reset-new-password">
              {t("setting.users.user-detail-panel.newPassword")}
            </Label>
            <Input
              id="reset-new-password"
              type="password"
              value={newPassword}
              onChange={(e) => {
                setNewPassword(e.target.value);
                if (error) setError(undefined);
              }}
              autoFocus
              aria-invalid={!!error}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="reset-confirm-password">
              {t("setting.users.user-detail-panel.confirmNewPassword")}
            </Label>
            <Input
              id="reset-confirm-password"
              type="password"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (error) setError(undefined);
              }}
              aria-invalid={!!error}
              className={cn(error && "border-destructive focus-visible:ring-destructive/50")}
            />
            {error && <p className="text-destructive text-xs">{error}</p>}
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={pending}
            >
              {t(L.cancel)}
            </Button>
            <Button type="submit" disabled={pending}>
              {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {t("setting.users.user-detail-panel.reset")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

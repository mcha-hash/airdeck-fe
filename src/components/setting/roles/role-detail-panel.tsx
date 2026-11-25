"use client";

import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Loader2,
  X,
  Trash2,
  Save,
  ShieldCheck,
  Settings,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import type { RoleResponse, RoleRequest } from "@/services/role";
import { ConfirmationModal } from "@/components/common/confirm-dialog";
import { useLanguage } from "@/components/layout/language-provider";
import { L } from "@/lib/i18n/common";

interface RoleDetailPanelProps {
  role: RoleResponse | null;
  onClose: () => void;
  onSave: (data: RoleRequest, isCreating: boolean) => void;
  onDelete: (roleName: string) => void;
}

export function RoleDetailPanel({
  role,
  onClose,
  onSave,
  onDelete,
}: RoleDetailPanelProps) {
  const isCreating = role === null;
  const isBuiltIn = role?.builtIn === true;
  const { t } = useLanguage();

  const [isLoading, setIsLoading] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [userId, setUserId] = React.useState("");
  const [displayName, setDisplayName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [userIdError, setUserIdError] = React.useState<string | undefined>();

  React.useEffect(() => {
    if (role) {
      setUserId(role.userId ?? "");
      setDisplayName(role.displayName ?? "");
      setDescription(role.description ?? "");
    } else {
      setUserId("");
      setDisplayName("");
      setDescription("");
    }
    setUserIdError(undefined);
  }, [role]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!userId.trim()) {
      setUserIdError(t("setting.roles.role-detail-panel.required"));
      toast.error(t("setting.roles.role-detail-panel.pleaseFillRequiredFields"));
      return;
    }

    setUserIdError(undefined);
    setIsLoading(true);
    const body: RoleRequest = {
      userId,
      displayName,
      description,
    };
    onSave(body, isCreating);
    setIsLoading(false);
  };

  return (
    <div className="h-full flex flex-col overflow-hidden bg-background">
      <ConfirmationModal
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={t("setting.roles.role-detail-panel.deleteRole")}
        description={t("setting.roles.role-detail-panel.areYouSureYou")}
        type="danger"
        confirmText={t(L.delete)}
        onConfirm={() => {
          if (role?.userId) onDelete(role.userId);
        }}
      />
      {/* 1. Header */}
      <div className="flex-none flex flex-wrap items-center justify-between gap-2 border-b border-border p-4">
        <div>
          <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" />
            {isCreating
              ? t("setting.roles.role-detail-panel.newRole")
              : t("setting.roles.role-detail-panel.roleSettings")}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {isCreating
              ? t("setting.roles.role-detail-panel.defineANewSystem")
              : `Role: ${role?.userId ?? ""}`}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap justify-end">
          {!isCreating && (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={isBuiltIn}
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
        <Tabs
          defaultValue="profile"
          className="flex-1 flex flex-col min-h-0 overflow-hidden"
        >
          <div className="px-4 mt-4 mb-4 flex-none">
            <TabsList
              className={cn(
                "flex w-full overflow-x-auto [&::-webkit-scrollbar]:hidden [scrollbar-width:none] [&>button]:shrink-0 md:overflow-visible",
                isCreating ? "md:grid md:grid-cols-1" : "md:grid md:grid-cols-2",
              )}
            >
              <TabsTrigger value="profile">{t("setting.roles.role-detail-panel.profile")}</TabsTrigger>
              {!isCreating ? (
                <TabsTrigger value="system">{t("setting.roles.role-detail-panel.system")}</TabsTrigger>
              ) : null}
            </TabsList>
          </div>
          <div className="flex-1 min-h-0 relative overflow-hidden">
            <ScrollArea className="h-full w-full">
              <div className="pl-4 pr-4 pb-4 space-y-4">
                <TabsContent value="profile" className="space-y-4 mt-0">
                  {isBuiltIn && (
                    <div className="flex items-center gap-2 p-2 rounded-md bg-muted/30 border">
                      <Badge variant="secondary" className="text-xs">
                        {t("setting.roles.role-detail-panel.builtIn")}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        {t("setting.roles.role-detail-panel.builtInRolesCannot")}
                      </span>
                    </div>
                  )}

                  <div className="rounded-lg border p-3 space-y-3 bg-card">
                    <div className="grid gap-3">
                      <div className="space-y-1.5">
                        <Label
                          htmlFor="roleUserId"
                          className={cn(
                            "text-sm",
                            userIdError && "text-destructive"
                          )}
                        >
                          {t("setting.roles.role-detail-panel.userIdEmpNoRequired")}
                        </Label>
                        <Input
                          id="roleUserId"
                          value={userId}
                          onChange={(e) => {
                            setUserId(e.target.value);
                            if (userIdError) setUserIdError(undefined);
                          }}
                          placeholder={t("setting.roles.role-detail-panel.egUserId")}
                          required
                          disabled={!isCreating}
                          aria-invalid={!!userIdError}
                          className={cn(
                            "h-9 text-sm font-mono",
                            userIdError &&
                              "border-destructive focus-visible:ring-destructive/50"
                          )}
                        />
                        {userIdError && (
                          <p className="text-destructive text-xs">{userIdError}</p>
                        )}
                        {!isCreating && !userIdError && (
                          <p className="text-xs text-muted-foreground">
                            {t("setting.roles.role-detail-panel.userIdCannotBe")}
                          </p>
                        )}
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="displayName" className="text-sm">{t("setting.roles.role-detail-panel.displayName")}</Label>
                        <Input
                          id="displayName"
                          value={displayName}
                          onChange={(e) => setDisplayName(e.target.value)}
                          placeholder={t("setting.roles.role-detail-panel.egDisplayName")}
                          className="h-9 text-sm"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="roleDesc" className="text-sm">{t("setting.roles.role-detail-panel.description")}</Label>
                        <Textarea
                          id="roleDesc"
                          value={description}
                          onChange={(e) => setDescription(e.target.value)}
                          placeholder={t("setting.roles.role-detail-panel.describeRoleResponsibilities")}
                          className="resize-none text-sm"
                          rows={2}
                        />
                      </div>
                    </div>
                  </div>
                </TabsContent>

                {!isCreating && role ? (
                  <TabsContent value="system" className="space-y-4 mt-0">
                    <div className="rounded-lg border p-3 space-y-2 bg-muted/30">
                      <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                        <Settings className="h-4 w-4 text-primary" />
                        {t("setting.roles.role-detail-panel.systemInfo")}
                      </h3>
                      <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                        <dt className="text-muted-foreground">{t("setting.roles.role-detail-panel.roleId")}</dt>
                        <dd className="font-mono break-all">{role?.id ?? "-"}</dd>
                        <dt className="text-muted-foreground">{t("setting.roles.role-detail-panel.builtIn_2")}</dt>
                        <dd>
                          {isBuiltIn ? (
                            <Badge variant="secondary" className="text-xs">
                              {t("setting.roles.role-detail-panel.builtIn")}
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-xs">
                              {t("setting.roles.role-detail-panel.custom")}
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
          <Button type="button" variant="outline" onClick={onClose} disabled={isLoading}>
            {t(L.cancel)}
          </Button>
          <Button type="submit" disabled={isLoading}>
            {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            {t("setting.roles.role-detail-panel.saveRole")}
          </Button>
        </div>
      </form>
    </div>
  );
}

"use client";

import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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

interface RoleDetailPanelProps {
  role: RoleResponse | null;
  onClose: () => void;
  onSave: (data: RoleRequest, isCreating: boolean) => void;
  onDelete: (roleName: string) => void;
}

const PERMISSION_LEVELS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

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
  const [permissionLevel, setPermissionLevel] = React.useState(0);
  const [userIdError, setUserIdError] = React.useState<string | undefined>();

  React.useEffect(() => {
    if (role) {
      setUserId(role.userId ?? "");
      setDisplayName(role.displayName ?? "");
      setDescription(role.description ?? "");
      setPermissionLevel(role.permissionLevel ?? 0);
    } else {
      setUserId("");
      setDisplayName("");
      setDescription("");
      setPermissionLevel(0);
    }
    setUserIdError(undefined);
  }, [role]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!userId.trim()) {
      setUserIdError("필수 항목입니다.");
      toast.error(t({ ko: "필수 항목을 입력해주세요.", en: "Please fill required fields." }));
      return;
    }

    setUserIdError(undefined);
    setIsLoading(true);
    const body: RoleRequest = {
      userId,
      displayName,
      description,
      permissionLevel,
    };
    onSave(body, isCreating);
    setIsLoading(false);
  };

  return (
    <div className="h-full flex flex-col overflow-hidden bg-background">
      <ConfirmationModal
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={t({ ko: "역할 삭제", en: "Delete Role" })}
        description={t({ ko: "이 역할을 삭제하시겠습니까?", en: "Are you sure you want to delete this role?" })}
        type="danger"
        confirmText={t({ ko: "삭제", en: "Delete" })}
        onConfirm={() => {
          onDelete(role!.userId!);
        }}
      />
      {/* 1. Header */}
      <div className="flex-none flex items-center justify-between border-b border-border p-4">
        <div>
          <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" />
            {isCreating
              ? t({ ko: "신규 역할", en: "New Role" })
              : t({ ko: "역할 설정", en: "Role Settings" })}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {isCreating
              ? t({ ko: "새 시스템 역할 정의", en: "Define a new system role" })
              : `Role: ${role.userId}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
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
                "grid w-full",
                isCreating ? "grid-cols-1" : "grid-cols-2"
              )}
            >
              <TabsTrigger value="profile">{t({ ko: "프로필", en: "Profile" })}</TabsTrigger>
              {!isCreating ? (
                <TabsTrigger value="system">{t({ ko: "시스템", en: "System" })}</TabsTrigger>
              ) : null}
            </TabsList>
          </div>
          <div className="flex-1 min-h-0 relative overflow-hidden">
            <ScrollArea className="h-full w-full">
              <div className="pl-4 pr-4 pb-4 space-y-4">
                <TabsContent value="profile" className="space-y-4 mt-0">
                  {isBuiltIn && (
                    <div className="flex items-center gap-2 p-2 rounded-md bg-muted/30 border">
                      <Badge variant="secondary" className="text-xs">Built-in</Badge>
                      <span className="text-xs text-muted-foreground">
                        Built-in roles cannot be deleted.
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
                          User ID (사번) *
                        </Label>
                        <Input
                          id="roleUserId"
                          value={userId}
                          onChange={(e) => {
                            setUserId(e.target.value);
                            if (userIdError) setUserIdError(undefined);
                          }}
                          placeholder="e.g. emp-12345"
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
                          <p className="text-[10px] text-muted-foreground">User ID cannot be changed after creation.</p>
                        )}
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="displayName" className="text-sm">{t({ ko: "표시명", en: "Display Name" })}</Label>
                        <Input
                          id="displayName"
                          value={displayName}
                          onChange={(e) => setDisplayName(e.target.value)}
                          placeholder="e.g. Flight Dispatcher"
                          className="h-9 text-sm"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="roleDesc" className="text-sm">{t({ ko: "설명", en: "Description" })}</Label>
                        <Textarea
                          id="roleDesc"
                          value={description}
                          onChange={(e) => setDescription(e.target.value)}
                          placeholder="Describe role responsibilities"
                          className="resize-none text-sm"
                          rows={2}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="permLevel" className="text-sm">{t({ ko: "권한 레벨", en: "Permission Level" })}</Label>
                        <Select
                          value={String(permissionLevel)}
                          onValueChange={(v) => setPermissionLevel(Number(v))}
                        >
                          <SelectTrigger id="permLevel" className="h-9 text-sm">
                            <SelectValue placeholder="Select level" />
                          </SelectTrigger>
                          <SelectContent>
                            {PERMISSION_LEVELS.map((lv) => (
                              <SelectItem key={lv} value={String(lv)}>
                                {lv} — Level {lv}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>
                </TabsContent>

                {!isCreating && role ? (
                  <TabsContent value="system" className="space-y-4 mt-0">
                    <div className="rounded-lg border p-3 space-y-2 bg-muted/30">
                      <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                        <Settings className="h-4 w-4 text-primary" />
                        {t({ ko: "시스템 정보", en: "System Info" })}
                      </h3>
                      <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                        <dt className="text-muted-foreground">{t({ ko: "역할 ID", en: "Role ID" })}</dt>
                        <dd className="font-mono break-all">{role.id ?? "-"}</dd>
                        <dt className="text-muted-foreground">{t({ ko: "내장 여부", en: "Built-in" })}</dt>
                        <dd>
                          {isBuiltIn ? (
                            <Badge variant="secondary" className="text-[10px]">
                              Built-in
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-[10px]">
                              Custom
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
            {t({ ko: "취소", en: "Cancel" })}
          </Button>
          <Button type="submit" disabled={isLoading}>
            {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            {t({ ko: "역할 저장", en: "Save Role" })}
          </Button>
        </div>
      </form>
    </div>
  );
}

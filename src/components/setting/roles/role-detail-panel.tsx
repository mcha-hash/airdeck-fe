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
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import type { RoleResponse, RoleRequest } from "@/services/role";
import { ConfirmationModal } from "@/components/common/confirm-dialog";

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

  const [isLoading, setIsLoading] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [name, setName] = React.useState("");
  const [displayName, setDisplayName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [permissionLevel, setPermissionLevel] = React.useState(0);
  const [nameError, setNameError] = React.useState<string | undefined>();

  React.useEffect(() => {
    if (role) {
      setName(role.name ?? "");
      setDisplayName(role.displayName ?? "");
      setDescription(role.description ?? "");
      setPermissionLevel(role.permissionLevel ?? 0);
    } else {
      setName("");
      setDisplayName("");
      setDescription("");
      setPermissionLevel(0);
    }
    setNameError(undefined);
  }, [role]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim()) {
      setNameError("필수 항목입니다.");
      toast.error("필수 항목을 입력해주세요.");
      return;
    }

    setNameError(undefined);
    setIsLoading(true);
    const body: RoleRequest = {
      name,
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
        title="역할 삭제"
        description="이 역할을 삭제하시겠습니까?"
        type="danger"
        confirmText="삭제"
        onConfirm={() => {
          onDelete(role!.name!);
        }}
      />
      {/* 1. Header */}
      <div className="flex-none flex items-center justify-between border-b border-border p-4">
        <div>
          <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" />
            {isCreating ? "New Role" : "Role Settings"}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {isCreating ? "Define a new system role" : `Role: ${role.name}`}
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
        <ScrollArea className="flex-1">
          <div className="p-4 space-y-4">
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
                    htmlFor="roleName"
                    className={cn(
                      "text-sm",
                      nameError && "text-destructive"
                    )}
                  >
                    Role Name (ID) *
                  </Label>
                  <Input
                    id="roleName"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (nameError) setNameError(undefined);
                    }}
                    placeholder="e.g. flight_dispatcher"
                    required
                    disabled={!isCreating}
                    aria-invalid={!!nameError}
                    className={cn(
                      "h-9 text-sm font-mono",
                      nameError &&
                        "border-destructive focus-visible:ring-destructive/50"
                    )}
                  />
                  {nameError && (
                    <p className="text-destructive text-xs">{nameError}</p>
                  )}
                  {!isCreating && !nameError && (
                    <p className="text-[10px] text-muted-foreground">Role name cannot be changed after creation.</p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="displayName" className="text-sm">Display Name</Label>
                  <Input
                    id="displayName"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g. Flight Dispatcher"
                    className="h-9 text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="roleDesc" className="text-sm">Description</Label>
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
                  <Label htmlFor="permLevel" className="text-sm">Permission Level</Label>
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
          </div>
        </ScrollArea>

        {/* 3. Footer */}
        <div className="border-t border-border p-4 bg-background flex items-center justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button type="submit" disabled={isLoading}>
            {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            Save Role
          </Button>
        </div>
      </form>
    </div>
  );
}

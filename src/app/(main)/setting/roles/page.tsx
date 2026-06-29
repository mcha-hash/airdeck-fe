"use client";

import * as React from "react";
import { toast } from "sonner";
import { ResizablePanel } from "@/components/ui/resizable-panel";
import { RoleListPanel } from "@/components/setting/roles/role-list-panel";
import { RoleDetailPanel } from "@/components/setting/roles/role-detail-panel";
import type { RoleResponse, RoleRequest } from "@/services/role";
import {
  useRoleList,
  useCreateRole,
  useUpdateRole,
  useDeleteRole,
} from "@/services/role";
import { Button } from "@/components/ui/button";
import { Plus, ShieldCheck, AlertCircle, Loader2 } from "lucide-react";
import { useLanguage } from "@/components/layout/language-provider";
import { RequirePermission } from "@/components/common/require-permission";

export default function RolesPage() {
  // 가드가 막으면 RolesPageInner 가 마운트되지 않아 useRoleList 호출도 발생하지 않는다.
  return (
    <RequirePermission module="setting">
      <RolesPageInner />
    </RequirePermission>
  );
}

function RolesPageInner() {
  const { t } = useLanguage();
  const [leftPanelWidth, setLeftPanelWidth] = React.useState(50);
  const [selectedItem, setSelectedItem] = React.useState<RoleResponse | null>(null);
  const [isCreating, setIsCreating] = React.useState(false);

  const { data: roles = [], isLoading, isError } = useRoleList();
  const createRole = useCreateRole();
  const updateRole = useUpdateRole();
  const deleteRole = useDeleteRole();

  const handleSelectItem = (item: RoleResponse) => {
    setSelectedItem(item);
    setIsCreating(false);
  };

  const handleCreate = () => {
    setSelectedItem(null);
    setIsCreating(true);
  };

  const handleCloseDetail = () => {
    setIsCreating(false);
    setSelectedItem(null);
  };

  const handleSave = (data: RoleRequest, creating: boolean) => {
    if (creating) {
      createRole.mutate(data, {
        onSuccess: () => {
          setIsCreating(false);
          setSelectedItem(null);
          toast.success(t({ ko: "역할이 등록되었습니다.", en: "Role registered successfully." }));
        },
      });
    } else if (selectedItem?.userId) {
      updateRole.mutate(
        { userId: selectedItem.userId, body: data },
        {
          onSuccess: (updated) => {
            setSelectedItem(updated);
            toast.success(t({ ko: "역할 정보가 저장되었습니다.", en: "Role info saved successfully." }));
          },
        }
      );
    }
  };

  const handleDelete = (roleName: string) => {
    deleteRole.mutate(roleName, {
      onSuccess: () => {
        setSelectedItem(null);
        setIsCreating(false);
        toast.success(t({ ko: "역할이 삭제되었습니다.", en: "Role deleted successfully." }));
      },
    });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center text-muted-foreground">
          <AlertCircle className="h-8 w-8 mx-auto mb-2 opacity-50" />
          <p className="text-sm">{t({ ko: "역할 목록을 불러오지 못했습니다", en: "Failed to load roles" })}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-0 p-0 w-full h-full overflow-hidden">
      <div className="flex-1 overflow-hidden">
        <ResizablePanel
          leftPanelWidth={leftPanelWidth}
          onResize={setLeftPanelWidth}
          minWidth={25}
          maxWidth={60}
          mobileShow={selectedItem || isCreating ? "right" : "left"}
          leftPanel={
            <RoleListPanel
              roles={roles}
              selectedId={selectedItem?.id ?? null}
              onSelect={handleSelectItem}
              onCreate={handleCreate}
            />
          }
          rightPanel={
            selectedItem || isCreating ? (
              <RoleDetailPanel
                role={isCreating ? null : selectedItem}
                onClose={handleCloseDetail}
                onSave={handleSave}
                onDelete={handleDelete}
              />
            ) : (
              <div className="flex-1 flex items-center justify-center p-8 h-full bg-muted/10">
                <div className="text-center text-muted-foreground">
                  <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center mx-auto mb-4 opacity-50">
                    <ShieldCheck className="h-6 w-6" />
                  </div>
                  <p className="text-sm font-medium mb-2">{t({ ko: "선택된 역할 없음", en: "No Role Selected" })}</p>
                  <p className="text-xs mb-4">
                    {t({
                      ko: "리스트에서 역할을 선택하면 권한을 보거나 편집할 수 있습니다",
                      en: "Select a role from the list to view or edit permissions",
                    })}
                  </p>
                  <Button onClick={handleCreate} variant="outline" size="sm">
                    <Plus className="mr-2 h-4 w-4" />
                    {t({ ko: "새 역할 정의", en: "Define New Role" })}
                  </Button>
                </div>
              </div>
            )
          }
        />
      </div>
    </div>
  );
}

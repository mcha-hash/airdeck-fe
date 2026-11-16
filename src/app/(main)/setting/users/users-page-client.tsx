"use client";

import * as React from "react";
import { useSearchParams } from "@/lib/navigation";
import { toast } from "sonner";
import { ResizablePanel } from "@/components/ui/resizable-panel";
import { UserListPanel } from "@/components/setting/users/user-list-panel";
import { UserDetailPanel } from "@/components/setting/users/user-detail-panel";
import type { UserResponse, UserCreateRequest, UserUpdateRequest } from "@/services/user";
import {
  useUserList,
  useCreateUser,
  useUpdateUser,
  useDeleteUser,
} from "@/services/user";
import { Button } from "@/components/ui/button";
import { Plus, AlertCircle, Loader2 } from "lucide-react";
import { useLanguage } from "@/components/layout/language-provider";
import type { FilterRecord } from "@/components/common/dynamic-filters";

export default function UsersPageClient() {
  const { t } = useLanguage();
  const searchParams = useSearchParams();
  const initialLoginId = searchParams.get("loginId");

  const [leftPanelWidth, setLeftPanelWidth] = React.useState(50);
  const [selectedItem, setSelectedItem] = React.useState<UserResponse | null>(null);
  const [isCreating, setIsCreating] = React.useState(false);
  const [viewMode, setViewMode] = React.useState<"card" | "grid">("grid");
  const [filters, setFilters] = React.useState<FilterRecord>({});

  const { data: users = [], isLoading, isError } = useUserList();
  const createUser = useCreateUser();
  const updateUser = useUpdateUser();
  const deleteUser = useDeleteUser();

  // 쿼리(?loginId=...) 가 있으면 해당 user 를 자동 선택 (최초 1회)
  const autoSelectedRef = React.useRef(false);
  React.useEffect(() => {
    if (autoSelectedRef.current) return;
    if (!initialLoginId || users.length === 0) return;
    const matched = users.find((u) => u.userId === initialLoginId);
    if (matched) {
      setSelectedItem(matched);
      setIsCreating(false);
      autoSelectedRef.current = true;
    }
  }, [initialLoginId, users]);

  // 클라이언트 사이드 필터링
  const fullNameFilter = typeof filters.fullName === "string" ? filters.fullName : undefined;
  const userIdFilter = typeof filters.userId === "string" ? filters.userId : undefined;
  const roleFilter = typeof filters.role === "string" ? filters.role : undefined;

  let filteredUsers = [...users];
  if (fullNameFilter) {
    filteredUsers = filteredUsers.filter((u) =>
      (u.fullName ?? "").toLowerCase().includes(fullNameFilter.toLowerCase())
    );
  }
  if (userIdFilter) {
    filteredUsers = filteredUsers.filter((u) =>
      (u.userId ?? "").toLowerCase().includes(userIdFilter.toLowerCase())
    );
  }
  if (roleFilter && roleFilter !== "All") {
    filteredUsers = filteredUsers.filter((u) => (u.roles ?? []).includes(roleFilter));
  }

  const handleFilter = (f: FilterRecord) => setFilters(f);

  const handleSelectItem = (item: UserResponse) => {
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

  const handleSave = (data: UserCreateRequest | UserUpdateRequest, creating: boolean) => {
    if (creating) {
      createUser.mutate(data as UserCreateRequest, {
        onSuccess: () => {
          setIsCreating(false);
          setSelectedItem(null);
          toast.success(t({ ko: "사용자가 등록되었습니다.", en: "User registered successfully." }));
        },
      });
    } else if (selectedItem?.id) {
      updateUser.mutate(
        { id: selectedItem.id, body: data as UserUpdateRequest },
        {
          onSuccess: (updated) => {
            setSelectedItem(updated);
            toast.success(t({ ko: "사용자 정보가 저장되었습니다.", en: "User info saved successfully." }));
          },
        }
      );
    }
  };

  const handleDelete = (id: string) => {
    deleteUser.mutate(id, {
      onSuccess: () => {
        setSelectedItem(null);
        setIsCreating(false);
        toast.success(t({ ko: "사용자가 삭제되었습니다.", en: "User deleted successfully." }));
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
          <p className="text-sm">{t({ ko: "사용자 목록을 불러오지 못했습니다", en: "Failed to load users" })}</p>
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
          minWidth={30}
          maxWidth={70}
          mobileShow={selectedItem || isCreating ? "right" : "left"}
          leftPanel={
            <UserListPanel
              users={filteredUsers}
              selectedId={selectedItem?.id ?? null}
              viewMode={viewMode}
              onViewModeChange={setViewMode}
              onFilter={handleFilter}
              onSelect={handleSelectItem}
              onCreate={handleCreate}
            />
          }
          rightPanel={
            selectedItem || isCreating ? (
              <UserDetailPanel
                user={isCreating ? null : selectedItem}
                onClose={handleCloseDetail}
                onSave={handleSave}
                onDelete={handleDelete}
              />
            ) : (
              <div className="flex-1 flex items-center justify-center p-8 h-full bg-muted/10">
                <div className="text-center text-muted-foreground">
                  <p className="text-sm font-medium mb-2">{t({ ko: "선택된 사용자 없음", en: "No User Selected" })}</p>
                  <p className="text-xs mb-4">
                    {t({
                      ko: "리스트에서 사용자를 선택하면 계정을 관리할 수 있습니다",
                      en: "Select a user from the list to manage their account",
                    })}
                  </p>
                  <Button onClick={handleCreate} variant="outline" size="sm">
                    <Plus className="mr-2 h-4 w-4" />
                    {t({ ko: "새 사용자 생성", en: "Create New User" })}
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

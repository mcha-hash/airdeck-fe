"use client";

import type { TFn } from "@/lib/i18n";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Plus,
  Users,
  LayoutList,
  TableOfContents,
} from "lucide-react";
import { UserFilters } from "./user-filters";
import type { UserResponse } from "@/services/user";
import { DataTable, ColumnDef } from "@/components/common/data-table";
import { UserCard } from "./user-card";
import { Badge } from "@/components/ui/badge";
import type { FilterRecord } from "@/components/common/dynamic-filters";
import { useIsMobileView } from "@/hooks/use-mobile";
import { useLanguage } from "@/components/layout/language-provider";
import { L } from "@/lib/i18n/common";

interface UserListPanelProps {
  users: UserResponse[];
  selectedId: string | null;
  viewMode: "card" | "grid";
  onViewModeChange: (mode: "card" | "grid") => void;
  onFilter: (filters: FilterRecord) => void;
  onSelect: (user: UserResponse) => void;
  onCreate: () => void;
}

function buildColumns(
  t: TFn
): ColumnDef<UserResponse>[] {
  return [
    {
      header: t("setting.users.user-list-panel.userId"),
      accessorKey: "userId",
      cellClassName: "font-mono text-xs",
    },
    {
      header: t("setting.users.user-list-panel.employeeNo"),
      accessorKey: "employeeNo",
      cellClassName: "font-mono text-xs",
    },
    {
      header: t("setting.users.user-list-panel.name"),
      accessorKey: "fullName",
      cellClassName: "font-semibold",
    },
    {
      header: t("setting.users.user-list-panel.email"),
      accessorKey: "email",
    },
    {
      header: t("setting.users.user-list-panel.role"),
      cell: (user) =>
        (user.roles ?? []).length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {(user.roles ?? []).map((role) => (
              <Badge
                key={role}
                variant="outline"
                className="text-xs px-2 py-0 h-5 uppercase"
              >
                {role}
              </Badge>
            ))}
          </div>
        ) : (
          "-"
        ),
    },
    {
      header: t("setting.users.user-list-panel.organization"),
      accessorKey: "organization",
    },
    {
      header: t(L.status),
      cell: (user) => (
        <Badge
          variant={user.status === "ACTIVE" ? "default" : "outline"}
          className="text-xs h-5"
        >
          {user.status ?? "-"}
        </Badge>
      ),
    },
  ];
}

export function UserListPanel({
  users,
  selectedId,
  viewMode,
  onViewModeChange,
  onFilter,
  onSelect,
  onCreate,
}: UserListPanelProps) {
  const { t } = useLanguage();
  const isMobileView = useIsMobileView();
  const effectiveViewMode = isMobileView === true ? "card" : viewMode;
  const columns = buildColumns(t);
  return (
    <div className="h-full min-h-0 flex flex-col p-4 pl-0 gap-4 overflow-hidden">
      <div className="flex-none space-y-4">
        <UserFilters onFilter={onFilter} />
        <div className="flex justify-end items-center gap-2">
          <div className="flex items-center gap-1 border border-border rounded-lg p-0.5 bg-muted/20">
            <Button
              variant={effectiveViewMode === "card" ? "secondary" : "ghost"}
              size="sm"
              className="h-7 px-2 max-md:h-10 max-md:w-10"
              onClick={() => onViewModeChange("card")}
              aria-label={t(L.cardView)}
            >
              <LayoutList className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant={effectiveViewMode === "grid" ? "secondary" : "ghost"}
              size="sm"
              className="h-7 px-2 max-md:h-10 max-md:w-10"
              onClick={() => onViewModeChange("grid")}
              aria-label={t(L.gridView)}
            >
              <TableOfContents className="h-3.5 w-3.5" />
            </Button>
          </div>
          <Button size="sm" onClick={onCreate} className="h-8 text-xs">
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            {t("setting.users.user-list-panel.newUser")}
          </Button>
        </div>
      </div>

      <ScrollArea className="flex-1 min-h-0 pr-4">
        <div className="space-y-2 pb-4">
          {users.length === 0 ? (
            <Card className="p-12 border-dashed bg-muted/5 text-center">
              <Users className="h-12 w-12 mx-auto mb-3 opacity-20" />
              <p className="text-sm font-medium text-muted-foreground">
                {t("setting.users.user-list-panel.noUsersFound")}
              </p>
            </Card>
          ) : effectiveViewMode === "card" ? (
            users.map((user) => (
              <UserCard
                key={user.id}
                user={user}
                isSelected={selectedId === user.id}
                onSelect={onSelect}
              />
            ))
          ) : (
            <DataTable
              data={users as (UserResponse & { id: string })[]}
              columns={columns as ColumnDef<UserResponse & { id: string }>[]}
              selectedId={selectedId}
              onRowClick={onSelect as (item: UserResponse & { id: string }) => void}
            />
          )}
        </div>
      </ScrollArea>
    </div>
  );
}

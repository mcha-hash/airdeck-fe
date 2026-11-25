"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Plus,
  ShieldCheck,
} from "lucide-react";
import type { RoleResponse } from "@/services/role";
import { RoleCard } from "./role-card";
import { useLanguage } from "@/components/layout/language-provider";

interface RoleListPanelProps {
  roles: RoleResponse[];
  selectedId: string | null;
  onSelect: (role: RoleResponse) => void;
  onCreate: () => void;
}

export function RoleListPanel({
  roles,
  selectedId,
  onSelect,
  onCreate,
}: RoleListPanelProps) {
  const { t } = useLanguage();
  return (
    <div className="h-full min-h-0 flex flex-col p-4 pl-0 gap-4 overflow-hidden">
      <div className="flex-none flex items-center justify-between">
        <h3 className="text-sm font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-2">
          <ShieldCheck className="h-4 w-4" />
          {t("setting.roles.role-list-panel.systemRoles")}
        </h3>
        <Button size="sm" onClick={onCreate} className="h-8 text-xs">
          <Plus className="mr-1.5 h-3.5 w-3.5" />
          {t("setting.roles.role-list-panel.newRole")}
        </Button>
      </div>

      <ScrollArea className="flex-1 min-h-0 pr-4">
        <div className="space-y-2 pb-4">
          {roles.length === 0 ? (
            <Card className="p-12 border-dashed bg-muted/5 text-center">
              <ShieldCheck className="h-12 w-12 mx-auto mb-3 opacity-20" />
              <p className="text-sm font-medium text-muted-foreground">
                {t("setting.roles.role-list-panel.noRolesDefined")}
              </p>
            </Card>
          ) : (
            roles.map((role) => (
              <RoleCard
                key={role.id ?? role.userId}
                role={role}
                isSelected={selectedId === role.id}
                onSelect={onSelect}
              />
            ))
          )}
        </div>
      </ScrollArea>
    </div>
  );
}

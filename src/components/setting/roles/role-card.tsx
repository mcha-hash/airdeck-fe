"use client";

import * as React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ShieldCheck } from "lucide-react";
import type { RoleResponse } from "@/services/role";
import { useLanguage } from "@/components/layout/language-provider";

interface RoleCardProps {
  role: RoleResponse;
  isSelected: boolean;
  onSelect: (role: RoleResponse) => void;
}

export function RoleCard({ role, isSelected, onSelect }: RoleCardProps) {
  const { t } = useLanguage();
  return (
    <Card
      className={`cursor-pointer transition-all hover:shadow-md ${
        isSelected ? "border-primary bg-primary/5" : "hover:border-primary/30"
      }`}
      onClick={() => onSelect(role)}
    >
      <CardContent className="p-3">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <p className="text-sm font-bold leading-none">{role.displayName ?? role.userId}</p>
                {role.builtIn && (
                  <Badge variant="secondary" className="text-xs h-4 px-1">
                    {t("setting.roles.role-card.builtIn")}
                  </Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-1 line-clamp-1">{role.description}</p>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

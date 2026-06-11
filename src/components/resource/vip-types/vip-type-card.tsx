"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Crown } from "lucide-react";
import type { VipTypeResponse } from "@/services/vip-type";

interface VipTypeCardProps {
  vipType: VipTypeResponse;
  isSelected: boolean;
  onSelect: (vipType: VipTypeResponse) => void;
}

export function VipTypeCard({ vipType, isSelected, onSelect }: VipTypeCardProps) {
  return (
    <Card
      className={`cursor-pointer transition-all hover:shadow-md ${
        isSelected ? "border-primary bg-primary/5" : "hover:border-primary/30"
      }`}
      onClick={() => onSelect(vipType)}
    >
      <CardContent className="p-3">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-amber-500/10 flex items-center justify-center text-amber-600">
              <Crown className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <p className="text-sm font-bold leading-none">{vipType.name ?? vipType.code}</p>
              </div>
              {vipType.description && (
                <p className="text-xs text-muted-foreground mt-1 line-clamp-1">{vipType.description}</p>
              )}
            </div>
          </div>
          <Badge
            variant="outline"
            className="text-xs h-5 px-1.5 font-mono bg-amber-500/10 text-amber-700 border-amber-500/20 dark:text-amber-400 dark:border-amber-500/30"
          >
            {vipType.code}
          </Badge>
        </div>
      </CardContent>
    </Card>
  );
}

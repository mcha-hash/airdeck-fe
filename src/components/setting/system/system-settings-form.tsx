"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Construction } from "lucide-react";

export function SystemSettingsForm() {
  return (
    <div className="flex items-center justify-center h-full p-8">
      <Card className="max-w-md w-full border-dashed">
        <CardContent className="p-8 text-center">
          <Construction className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-50" />
          <h3 className="text-sm font-semibold mb-2">Backend Not Ready</h3>
          <p className="text-xs text-muted-foreground">
            시스템 설정 API(Phase 5.1) 백엔드 연동 대기 중
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

"use client";

import * as React from "react";
import { ShieldAlert } from "lucide-react";
import { Card } from "@/components/ui/card";
import { useLanguage } from "@/components/layout/language-provider";
import { usePermissions, type AppModule } from "@/hooks/use-permissions";

interface RequirePermissionProps {
  /** 진입에 필요한 모듈. canRead(module)=false 면 접근 차단 카드 노출. */
  module: AppModule;
  /** write 권한까지 요구할 경우 true (기본 false=read 로 충분). */
  requireWrite?: boolean;
  children: React.ReactNode;
}

/**
 * 페이지/영역 진입 권한 가드 (US-PERM-003).
 * 권한이 없으면 children 대신 "접근 권한 없음" 카드를 렌더한다.
 * LNB 숨김과 별개로, 직접 URL 진입에 대한 방어선.
 */
export function RequirePermission({
  module,
  requireWrite = false,
  children,
}: RequirePermissionProps) {
  const { t } = useLanguage();
  const { canRead, canWrite } = usePermissions();

  const allowed = requireWrite ? canWrite(module) : canRead(module);

  if (!allowed) {
    return (
      <div className="h-full flex items-center justify-center p-8">
        <Card className="max-w-md p-6 text-center space-y-2">
          <ShieldAlert className="h-8 w-8 text-muted-foreground mx-auto" />
          <h2 className="text-sm font-semibold">
            {t({ ko: "접근 권한 없음", en: "Access Denied" })}
          </h2>
          <p className="text-xs text-muted-foreground">
            {t({
              ko: "이 영역에 접근할 권한이 없습니다. 관리자에게 문의하세요.",
              en: "You do not have permission to access this area. Contact an administrator.",
            })}
          </p>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
}

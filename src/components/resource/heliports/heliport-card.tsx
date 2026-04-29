"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { Heliport } from "@/services/heliport";
import { StatusBadge } from "@/components/common/status-badge";
import { HELIPORT_STATUS } from "@/lib/status";
import { useLanguage } from "@/components/layout/language-provider";

interface HeliportCardProps {
  heliport: Heliport;
  isSelected: boolean;
  onSelect: (heliport: Heliport) => void;
}

/** 4분할 셀 — 라벨(작게) + 값. 빈 값은 "-" 표기. */
function Cell({
  label,
  value,
  mono,
}: {
  label: string;
  value: React.ReactNode;
  mono?: boolean;
}) {
  return (
    <div className="min-w-0 space-y-0.5">
      <p className="text-[10px] uppercase tracking-wide text-muted-foreground leading-none">
        {label}
      </p>
      <p
        className={`text-xs font-medium truncate ${
          mono ? "font-mono" : ""
        } ${value ? "text-foreground" : "text-muted-foreground/60"}`}
        title={typeof value === "string" ? value : undefined}
      >
        {value || "-"}
      </p>
    </div>
  );
}

export function HeliportCard({
  heliport,
  isSelected,
  onSelect,
}: HeliportCardProps) {
  const { t } = useLanguage();
  const location = heliport.region ?? heliport.address;

  return (
    <Card
      className={`py-0 cursor-pointer transition-all hover:shadow-md ${
        isSelected ? "border-primary bg-primary/5 shadow-md" : "hover:border-primary/50"
      }`}
      onClick={() => onSelect(heliport)}
    >
      <CardContent className="p-4 space-y-3">
        {/* 헤더: 코드 + 헬리포트명(우측) + 상태 배지 */}
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-bold text-base font-mono leading-tight flex items-center gap-2 min-w-0">
            <span className="truncate">{heliport.heliportCode ?? "-"}</span>
            {heliport.heliportName ? (
              <span className="text-xs font-sans font-normal text-muted-foreground truncate">
                {heliport.heliportName}
              </span>
            ) : null}
          </h3>
          <StatusBadge
            config={HELIPORT_STATUS}
            value={(heliport.status ?? "").toUpperCase()}
          />
        </div>

        {/* 핵심 운영 정보 — 4분할 가로 배치 */}
        <div className="grid grid-cols-4 gap-x-3 gap-y-2">
          <Cell label={t({ ko: "위치", en: "Location" })} value={location ?? ""} />
          <Cell label={t({ ko: "운영시간", en: "Op. Hours" })} value={heliport.operatingHours ?? ""} />
          <Cell label={t({ ko: "지면", en: "Surface" })} value={heliport.surfaceType ?? ""} />
          <Cell
            label={t({ ko: "최대중량", en: "Max Weight" })}
            value={
              typeof heliport.maxWeightTon === "number"
                ? `${heliport.maxWeightTon}t`
                : ""
            }
            mono
          />
        </div>

        {/* 야간운항 / 연료 가용 배지 */}
        {(heliport.nightOps != null || heliport.fuelAvailable != null) ? (
          <div className="flex flex-wrap gap-1.5">
            {heliport.nightOps != null ? (
              <Badge
                variant="outline"
                className={
                  heliport.nightOps
                    ? "text-[10px] px-1.5 py-0 border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300"
                    : "text-[10px] px-1.5 py-0 border-gray-400/30 bg-gray-500/10 text-gray-500"
                }
              >
                {t({ ko: "야간운항", en: "Night Ops" })} {heliport.nightOps ? "✓" : "✗"}
              </Badge>
            ) : null}
            {heliport.fuelAvailable != null ? (
              <Badge
                variant="outline"
                className={
                  heliport.fuelAvailable
                    ? "text-[10px] px-1.5 py-0 border-green-500/30 bg-green-500/10 text-green-700 dark:text-green-300"
                    : "text-[10px] px-1.5 py-0 border-gray-400/30 bg-gray-500/10 text-gray-500"
                }
              >
                {t({ ko: "연료", en: "Fuel" })} {heliport.fuelAvailable ? "✓" : "✗"}
              </Badge>
            ) : null}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

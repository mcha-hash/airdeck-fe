"use client";

import { Card, CardContent } from "@/components/ui/card";
import type { Aircraft } from "@/services/aircraft";
import { StatusBadge } from "@/components/common/status-badge";
import { FLEET_STATUS } from "@/lib/status";
import { useLanguage } from "@/components/layout/language-provider";

interface FleetCardProps {
  aircraft: Aircraft;
  isSelected: boolean;
  onSelect: (aircraft: Aircraft) => void;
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

export function FleetCard({ aircraft, isSelected, onSelect }: FleetCardProps) {
  const { t } = useLanguage();
  const model = aircraft.aircraftModel ?? aircraft.aircraftType;

  return (
    <Card
      className={`py-0 cursor-pointer transition-all hover:shadow-md group ${
        isSelected ? "border-primary bg-primary/5 shadow-md" : "hover:border-primary/50"
      }`}
      onClick={() => onSelect(aircraft)}
    >
      <CardContent className="p-4 space-y-3">
        {/* 헤더: 등록번호 + 기종·제조사(우측) + 상태 배지 */}
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-bold text-base font-mono leading-tight flex items-center gap-2 min-w-0">
            <span className="truncate">{aircraft.registrationNo ?? "-"}</span>
            {(model ?? aircraft.manufacturer) ? (
              <span className="text-xs font-sans font-normal text-muted-foreground truncate">
                {[model, aircraft.manufacturer].filter(Boolean).join(" · ")}
              </span>
            ) : null}
          </h3>
          <StatusBadge
            config={FLEET_STATUS}
            value={(aircraft.status ?? "").toUpperCase()}
          />
        </div>

        {/* 핵심 운영 정보 — 4분할 가로 배치 */}
        <div className="grid grid-cols-4 gap-x-3 gap-y-2">
          <Cell
            label={t({ ko: "최대 승객", en: "Max PAX" })}
            value={
              typeof aircraft.maxPassenger === "number"
                ? t({ ko: `${aircraft.maxPassenger}명`, en: `${aircraft.maxPassenger}` })
                : ""
            }
          />
          <Cell
            label="MTOW"
            value={
              typeof aircraft.maxWeightKg === "number"
                ? `${aircraft.maxWeightKg.toLocaleString()}kg`
                : ""
            }
            mono
          />
          <Cell
            label={t({ ko: "총 비행시간", en: "Total Hours" })}
            value={
              typeof aircraft.totalFlightHours === "number"
                ? `${aircraft.totalFlightHours.toFixed(1)}h`
                : ""
            }
            mono
          />
          <Cell label="AOC" value={aircraft.aocNo ?? ""} mono />
        </div>
      </CardContent>
    </Card>
  );
}

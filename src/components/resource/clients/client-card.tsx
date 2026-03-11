"use client";

import * as React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar"; //🟩 아바타 컴포넌트 추가
import {
  User,
  Phone,
  Mail,
  MapPin,
  CheckCircle2,
  Clock,
  XCircle,
  TrendingUp,
  FileText,
} from "lucide-react"; //🟩 아이콘 추가
import type { Client } from "@/types/mock-types";
import { cn } from "@/lib/utils";

interface ClientCardProps {
  client: Client;
  isSelected: boolean;
  onSelect: (client: Client) => void;
}

//🟩 상태별 스타일 및 아이콘 설정 객체
const statusConfig = {
  active: {
    label: "Active",
    icon: CheckCircle2,
    color: "text-green-600",
    bgColor: "bg-green-500/10",
    borderColor: "border-green-500/30",
    barColor: "bg-green-500",
  },
  pending: {
    label: "Pending",
    icon: Clock,
    color: "text-yellow-600",
    bgColor: "bg-yellow-500/10",
    borderColor: "border-yellow-500/30",
    barColor: "bg-yellow-500",
  },
  expired: {
    label: "Expired",
    icon: XCircle,
    color: "text-red-600",
    bgColor: "bg-red-500/10",
    borderColor: "border-red-500/30",
    barColor: "bg-red-500",
  },
};

export function ClientCard({ client, isSelected, onSelect }: ClientCardProps) {
  //🟩 상태 설정 추출
  const config =
    statusConfig[client.contractStatus as keyof typeof statusConfig] ||
    statusConfig.pending;
  const StatusIcon = config.icon;

  //🟩 회사명에서 이니셜을 추출하는 함수
  const companyInitials = client.companyName
    .split(" ")
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <Card
      className={cn(
        "relative overflow-hidden transition-all hover:shadow-md cursor-pointer border-2",
        isSelected
          ? "border-primary bg-primary/5"
          : "hover:border-primary/30 border-transparent"
      )} //🟩 선택 상태에 따른 스타일 적용
      onClick={() => onSelect(client)}
    >
      {/* 🟩 상단 상태 표시 바 */}
      <div
        className={cn("absolute top-0 left-0 right-0 h-1", config.barColor)}
      />

      <CardContent className="p-4 pt-5">
        <div className="flex items-start gap-3">
          {/* 🟩 기업 아바타 섹션 */}
          <Avatar
            className={cn("h-12 w-12 rounded-lg border", config.borderColor)}
          >
            <AvatarFallback
              className={cn(
                "rounded-lg text-sm font-bold",
                config.bgColor,
                config.color
              )}
            >
              {companyInitials}
            </AvatarFallback>
          </Avatar>

          {/* 🟩 기본 정보 섹션 */}
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <div className="truncate">
                <h3 className="font-bold text-sm text-foreground truncate">
                  {client.companyName}
                </h3>
                <Badge
                  variant="outline"
                  className={cn(
                    "mt-1 text-[10px] h-5",
                    config.bgColor,
                    config.color,
                    config.borderColor
                  )}
                >
                  <StatusIcon className="mr-1 h-3 w-3" />
                  {config.label}
                </Badge>
              </div>
            </div>
          </div>
        </div>

        {/* 🟩 담당자 및 연락처 섹션 (참고 코드의 디자인 반영) */}
        <div className="mt-4 p-2.5 rounded-md bg-muted/40 border space-y-2">
          <div className="flex items-center gap-2">
            <User className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-xs font-medium">{client.contactPerson}</span>
          </div>
          <div className="grid grid-cols-1 gap-1.5">
            <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
              <Mail className="h-3 w-3" />
              <span className="truncate">{client.contactEmail}</span>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
              <Phone className="h-3 w-3" />
              <span>{client.contactPhone}</span>
            </div>
          </div>
        </div>

        {/* 🟩 하단 통계 섹션 (Grid 적용) */}
        <div className="mt-4 pt-3 border-t grid grid-cols-2 gap-2">
          <div className="text-center">
            <div className="flex items-center justify-center gap-1">
              <FileText className="h-3 w-3 text-muted-foreground" />
              <span className="text-sm font-bold">{client.flightCount}</span>
            </div>
            <p className="text-[10px] text-muted-foreground">Total Flights</p>
          </div>
          <div className="text-center border-l">
            <div className="flex items-center justify-center gap-1">
              <TrendingUp className="h-3 w-3 text-muted-foreground" />
              <span className="text-sm font-bold">
                ₩{(client.totalRevenue / 10000).toFixed(0)}만
              </span>
            </div>
            <p className="text-[10px] text-muted-foreground">Revenue</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

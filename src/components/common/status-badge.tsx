// src/components/common/status-badge.tsx
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type Status = "PENDING" | "Flying" | "COMPLETED" | "CANCELED";

interface StatusBadgeProps {
  status: Status;
}

const statusMap: Record<Status, { label: string; className: string }> = {
  PENDING: {
    label: "대기중",
    className:
      "bg-yellow-500/15 text-yellow-700 hover:bg-yellow-500/25 border-yellow-200",
  },
  Flying: {
    label: "운항중",
    className:
      "bg-blue-500/15 text-blue-700 hover:bg-blue-500/25 border-blue-200",
  },
  COMPLETED: {
    label: "운항종료",
    className:
      "bg-green-500/15 text-green-700 hover:bg-green-500/25 border-green-200",
  },
  CANCELED: {
    label: "취소됨",
    className: "bg-red-500/15 text-red-700 hover:bg-red-500/25 border-red-200",
  },
};

export function StatusBadge({ status }: StatusBadgeProps) {
  const config = statusMap[status] || {
    label: status,
    className: "bg-gray-100",
  };

  return (
    <Badge
      variant="outline"
      className={cn("font-medium border", config.className)}
    >
      {config.label}
    </Badge>
  );
}

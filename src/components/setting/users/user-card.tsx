"use client";

import * as React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { User as UserIcon, Shield } from "lucide-react";
import type { User } from "@/types/mock-types";

interface UserCardProps {
  user: User;
  isSelected: boolean;
  onSelect: (user: User) => void;
}

export function UserCard({ user, isSelected, onSelect }: UserCardProps) {
  return (
    <Card
      className={`cursor-pointer transition-all hover:shadow-md ${
        isSelected ? "border-primary bg-primary/5" : "hover:border-primary/30"
      }`}
      onClick={() => onSelect(user)}
    >
      <CardContent className="p-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-full bg-primary/10 flex items-center justify-center text-primary">
              <UserIcon className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold leading-none">{user.name}</p>
              <p className="text-xs text-muted-foreground mt-1">{user.email}</p>
            </div>
          </div>
          <div className="text-right">
            <Badge variant="secondary" className="text-[10px] h-5 uppercase">
              {user.role}
            </Badge>
            <p className="text-[10px] text-muted-foreground mt-1 font-mono">{user.username}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

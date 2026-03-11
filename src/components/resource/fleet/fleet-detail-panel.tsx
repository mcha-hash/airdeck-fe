"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Loader2,
  X,
  Trash2,
  Save,
  Plane,
  Wrench,
  Tag,
  MapPin,
  Info,
  ShieldAlert,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import type { Aircraft } from "@/types/mock-types";

interface FleetDetailPanelProps {
  aircraft: Aircraft | null;
  onClose: () => void;
  onSave: (aircraft: Partial<Aircraft>) => void;
  onDelete: (aircraftId: string) => void;
}

const aircraftStatuses: readonly Aircraft["status"][] = [
  "available",
  "in-flight",
  "maintenance",
  "grounded",
];

const statusInfo: Record<
  Aircraft["status"],
  { color: string; icon: React.ElementType }
> = {
  available: { color: "bg-green-500/10 text-green-600 border-green-500/20", icon: Plane },
  "in-flight": { color: "bg-blue-500/10 text-blue-600 border-blue-500/20", icon: Plane },
  maintenance: { color: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20", icon: Wrench },
  grounded: { color: "bg-red-500/10 text-red-600 border-red-500/20", icon: ShieldAlert },
};

export function FleetDetailPanel({
  aircraft,
  onClose,
  onSave,
  onDelete,
}: FleetDetailPanelProps) {
  const [isLoading, setIsLoading] = React.useState(false);
  const [formData, setFormData] = React.useState<Partial<Aircraft>>({});

  React.useEffect(() => {
    if (aircraft) {
      setFormData(aircraft);
    } else {
      setFormData({
        registrationMark: "",
        model: "",
        status: "available",
        homeBase: "",
      });
    }
  }, [aircraft]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    // Simulate API call
    await new Promise((resolve) => setTimeout(resolve, 500));
    onSave(formData);
    setIsLoading(false);
  };

  const updateField = (field: keyof Aircraft, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const isCreating = aircraft === null;

  return (
    <div className="h-full flex flex-col overflow-hidden bg-background">
      {/* 1. Header */}
      <div className="flex-none flex items-center justify-between border-b border-border p-4">
        <div>
          <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
            <Plane className="h-5 w-5 text-primary" />
            {isCreating ? "New Aircraft" : "Edit Aircraft"}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {isCreating ? "Register a new aircraft to the fleet" : `Aircraft ID: ${aircraft.id}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {!isCreating && (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={() => {
                if (confirm("Are you sure you want to delete this aircraft?")) {
                  onDelete(aircraft.id);
                  onClose();
                }
              }}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* 2. Form Area */}
      <form onSubmit={handleSubmit} className="flex-1 min-h-0 flex flex-col overflow-hidden">
        <Tabs defaultValue="basic" className="flex-1 flex flex-col min-h-0 overflow-hidden">
          <div className="px-4 mt-4 mb-4 flex-none">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="basic">Basic Info</TabsTrigger>
              <TabsTrigger value="status">Maintenance & Ops</TabsTrigger>
            </TabsList>
          </div>

          <div className="flex-1 min-h-0 relative overflow-hidden mt-0">
            <ScrollArea className="h-full w-full">
              <div className="pl-4 pr-4 pb-4">
                <TabsContent value="basic" className="space-y-4 mt-0">
                  {/* Fleet Information */}
                  <div className="rounded-lg border p-3 space-y-3 bg-card">
                    <h3 className="text-md font-semibold text-foreground flex items-center gap-2">
                      <Tag className="h-4 w-4 text-primary" />
                      Identification
                    </h3>
                    <div className="grid gap-3 grid-cols-2">
                      <div className="space-y-1.5 col-span-2">
                        <Label htmlFor="registrationMark" className="text-sm">Registration Mark *</Label>
                        <Input
                          id="registrationMark"
                          value={formData.registrationMark || ""}
                          onChange={(e) => updateField("registrationMark", e.target.value)}
                          placeholder="e.g. HL-9201"
                          required
                          className="h-9 text-sm font-mono"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="model" className="text-sm">Aircraft Model *</Label>
                        <Input
                          id="model"
                          value={formData.model || ""}
                          onChange={(e) => updateField("model", e.target.value)}
                          placeholder="e.g. AW139"
                          required
                          className="h-9 text-sm"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="homeBase" className="text-sm">Home Base *</Label>
                        <Input
                          id="homeBase"
                          value={formData.homeBase || ""}
                          onChange={(e) => updateField("homeBase", e.target.value)}
                          placeholder="e.g. GMP"
                          required
                          className="h-9 text-sm"
                        />
                      </div>
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="status" className="space-y-4 mt-0">
                  <div className="rounded-lg border p-3 space-y-3 bg-card">
                    <h3 className="text-md font-semibold text-foreground flex items-center gap-2">
                      <Info className="h-4 w-4 text-primary" />
                      Operational Status
                    </h3>
                    <div className="space-y-1.5">
                      <Label htmlFor="status" className="text-sm">Current Status *</Label>
                      <Select
                        value={formData.status || "available"}
                        onValueChange={(value) => updateField("status", value)}
                      >
                        <SelectTrigger className="h-9 text-sm">
                          <SelectValue>
                            <div className="flex items-center gap-2">
                              {formData.status && React.createElement(statusInfo[formData.status as keyof typeof statusInfo].icon, { className: "h-4 w-4" })}
                              <Badge variant="outline" className={cn(statusInfo[formData.status as keyof typeof statusInfo]?.color, "border-none px-2 py-0 h-5 text-[10px] uppercase")}>
                                {formData.status}
                              </Badge>
                            </div>
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          {aircraftStatuses.map((status) => (
                            <SelectItem key={status} value={status}>
                              <div className="flex items-center gap-2">
                                {React.createElement(statusInfo[status].icon, { className: "h-4 w-4" })}
                                <Badge variant="outline" className={cn(statusInfo[status].color, "border-none px-2 py-0 h-5 text-[10px] uppercase")}>
                                  {status}
                                </Badge>
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </TabsContent>
              </div>
            </ScrollArea>
          </div>
        </Tabs>

        {/* 3. Footer */}
        <div className="border-t border-border p-4 bg-background flex items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isLoading}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={isLoading}>
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="mr-2 h-4 w-4" />
                Save Aircraft
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}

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
  User,
  Star,
  Phone,
  Info,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import type { CrewMember } from "@/types/mock-types";

interface CrewDetailPanelProps {
  crewMember: CrewMember | null;
  onClose: () => void;
  onSave: (crewMember: Partial<CrewMember>) => void;
  onDelete: (crewMemberId: string) => void;
}

const crewRoles: readonly CrewMember["role"][] = ["pic", "sic", "crew"];

const roleColors: Record<string, string> = {
  pic: "bg-blue-500/10 text-blue-600 border-blue-500/20",
  sic: "bg-green-500/10 text-green-600 border-green-500/20",
  crew: "bg-gray-500/10 text-gray-600 border-gray-500/20",
};

export function CrewDetailPanel({
  crewMember,
  onClose,
  onSave,
  onDelete,
}: CrewDetailPanelProps) {
  const [isLoading, setIsLoading] = React.useState(false);
  const [formData, setFormData] = React.useState<any>({});

  React.useEffect(() => {
    if (crewMember) {
      setFormData({
        ...crewMember,
        qualifications: Array.isArray(crewMember.qualifications) 
          ? crewMember.qualifications.join(", ") 
          : "",
      });
    } else {
      setFormData({
        name: "",
        employeeId: "",
        role: "crew",
        qualifications: "",
        flightHours: 0,
        contactInfo: "",
      });
    }
  }, [crewMember]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    
    // Qualifications: string -> array
    const dataToSave = {
      ...formData,
      qualifications: typeof formData.qualifications === 'string' 
        ? formData.qualifications.split(',').map((q: string) => q.trim()).filter(Boolean)
        : [],
    };

    // Simulate API delay
    await new Promise((resolve) => setTimeout(resolve, 500));
    onSave(dataToSave);
    setIsLoading(false);
  };

  const updateField = (field: string, value: any) => {
    setFormData((prev: any) => ({ ...prev, [field]: value }));
  };

  const isCreating = crewMember === null;

  return (
    <div className="h-full flex flex-col overflow-hidden bg-background">
      {/* 1. Header */}
      <div className="flex-none flex items-center justify-between border-b border-border p-4">
        <div>
          <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
            <User className="h-5 w-5 text-primary" />
            {isCreating ? "New Crew Member" : "Edit Crew Profile"}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {isCreating ? "Register a new crew member" : `Employee ID: ${crewMember.employeeId}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {!isCreating && (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={() => {
                if (confirm("Are you sure you want to delete this crew member?")) {
                  onDelete(crewMember.id);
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
              <TabsTrigger value="experience">Experience & Certs</TabsTrigger>
            </TabsList>
          </div>

          <div className="flex-1 min-h-0 relative overflow-hidden mt-0">
            <ScrollArea className="h-full w-full">
              <div className="pl-4 pr-4 pb-4">
                <TabsContent value="basic" className="space-y-4 mt-0">
                  {/* Personnel Details */}
                  <div className="rounded-lg border p-3 space-y-3 bg-card">
                    <h3 className="text-md font-semibold text-foreground flex items-center gap-2">
                      <Info className="h-4 w-4 text-primary" />
                      Personnel Details
                    </h3>
                    <div className="grid gap-3 grid-cols-2">
                      <div className="space-y-1.5 col-span-2">
                        <Label htmlFor="name" className="text-sm">Full Name *</Label>
                        <Input
                          id="name"
                          value={formData.name || ""}
                          onChange={(e) => updateField("name", e.target.value)}
                          placeholder="e.g. John Smith"
                          required
                          className="h-9 text-sm"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="employeeId" className="text-sm">Employee ID *</Label>
                        <Input
                          id="employeeId"
                          value={formData.employeeId || ""}
                          onChange={(e) => updateField("employeeId", e.target.value)}
                          placeholder="P-000"
                          required
                          className="h-9 text-sm font-mono"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="role" className="text-sm">Assigned Role *</Label>
                        <Select
                          value={formData.role || "crew"}
                          onValueChange={(value) => updateField("role", value)}
                        >
                          <SelectTrigger className="h-9 text-sm">
                            <SelectValue>
                              <Badge variant="outline" className={cn(roleColors[formData.role || "crew"], "border-none px-2 py-0 h-5 text-[10px] uppercase")}>
                                {formData.role}
                              </Badge>
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            {crewRoles.map((role) => (
                              <SelectItem key={role} value={role}>
                                <Badge variant="outline" className={cn(roleColors[role], "border-none px-2 py-0 h-5 text-[10px] uppercase")}>
                                  {role}
                                </Badge>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1.5 col-span-2">
                        <Label htmlFor="contactInfo" className="text-sm">Contact Number</Label>
                        <Input
                          id="contactInfo"
                          value={formData.contactInfo || ""}
                          onChange={(e) => updateField("contactInfo", e.target.value)}
                          placeholder="+82-10-XXXX-XXXX"
                          className="h-9 text-sm"
                        />
                      </div>
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="experience" className="space-y-4 mt-0">
                  <div className="rounded-lg border p-3 space-y-3 bg-card">
                    <h3 className="text-md font-semibold text-foreground flex items-center gap-2">
                      <Star className="h-4 w-4 text-primary" />
                      Qualifications
                    </h3>
                    <div className="space-y-3">
                      <div className="space-y-1.5">
                        <Label htmlFor="qualifications" className="text-sm">Certs & Ratings (Comma separated)</Label>
                        <Input
                          id="qualifications"
                          value={formData.qualifications || ""}
                          onChange={(e) => updateField("qualifications", e.target.value)}
                          placeholder="e.g. AW139, H160, IFR, Night"
                          className="h-9 text-sm"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="flightHours" className="text-sm">Accumulated Flight Hours</Label>
                        <div className="flex items-center gap-2">
                          <Input
                            id="flightHours"
                            type="number"
                            value={formData.flightHours ?? 0}
                            onChange={(e) => updateField("flightHours", parseInt(e.target.value) || 0)}
                            className="h-9 text-sm w-32"
                          />
                          <span className="text-xs text-muted-foreground font-medium">Logged Hours</span>
                        </div>
                      </div>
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
                Save Crew Member
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}

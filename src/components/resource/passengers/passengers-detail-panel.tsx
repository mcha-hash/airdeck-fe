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
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Loader2,
  X,
  Trash2,
  Save,
  User,
  Building2,
  Phone,
  Briefcase,
  MapPin,
  ShieldCheck,
  Info,
  CalendarDays,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import type { Passenger } from "@/types/mock-types";
import { DatePickerHybrid } from "@/components/ui/custom/date-picker-hybrid";

interface PassengersDetailPanelProps {
  passenger: Passenger | null;
  onClose: () => void;
  onSave: (passenger: Partial<Passenger>) => void;
  onDelete: (passengerId: string) => void;
}

const passengerGroups: readonly Passenger["group"][] = ["internal", "external"];

const groupColors: Record<string, string> = {
  internal: "bg-blue-500/10 text-blue-600 border-blue-500/20",
  external: "bg-green-500/10 text-green-600 border-green-500/20",
};

export function PassengersDetailPanel({
  passenger,
  onClose,
  onSave,
  onDelete,
}: PassengersDetailPanelProps) {
  const [isLoading, setIsLoading] = React.useState(false);
  const [formData, setFormData] = React.useState<Partial<Passenger>>({});

  React.useEffect(() => {
    if (passenger) {
      setFormData(passenger);
    } else {
      setFormData({
        name: "",
        dob: "",
        phone: "",
        company: "",
        position: "",
        group: "external",
        address: "",
        privacyConsent: false,
        dataExpiryDate: "",
      });
    }
  }, [passenger]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    // Simulate API call
    await new Promise((resolve) => setTimeout(resolve, 500));
    onSave(formData);
    setIsLoading(false);
  };

  const updateField = (field: keyof Passenger, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const isCreating = passenger === null;

  return (
    <div className="h-full flex flex-col overflow-hidden bg-background">
      {/* 1. Header */}
      <div className="flex-none flex items-center justify-between border-b border-border p-4">
        <div>
          <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
            <User className="h-5 w-5 text-primary" />
            {isCreating ? "New Passenger" : "Edit Passenger"}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {isCreating ? "Register a new passenger" : `Passenger ID: ${passenger.id}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {!isCreating && (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={() => {
                if (confirm("Are you sure you want to delete this passenger?")) {
                  onDelete(passenger.id);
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
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="basic">Basic Info</TabsTrigger>
              <TabsTrigger value="contact">Contact</TabsTrigger>
              <TabsTrigger value="privacy">Privacy</TabsTrigger>
            </TabsList>
          </div>

          <div className="flex-1 min-h-0 relative overflow-hidden mt-0">
            <ScrollArea className="h-full w-full">
              <div className="pl-4 pr-4 pb-4">
                <TabsContent value="basic" className="space-y-4 mt-0">
                  {/* Personal Information */}
                  <div className="rounded-lg border p-3 space-y-3 bg-card">
                    <h3 className="text-md font-semibold text-foreground flex items-center gap-2">
                      <User className="h-4 w-4 text-primary" />
                      Personal Info
                    </h3>
                    <div className="grid gap-3 grid-cols-2">
                      <div className="space-y-1.5 col-span-2">
                        <Label htmlFor="name" className="text-sm">Full Name *</Label>
                        <Input
                          id="name"
                          value={formData.name || ""}
                          onChange={(e) => updateField("name", e.target.value)}
                          placeholder="Enter name"
                          required
                          className="h-9 text-sm"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="dob" className="text-sm">Date of Birth</Label>
                        <DatePickerHybrid
                          value={formData.dob || ""}
                          onChange={(date) => updateField("dob", date)}
                          className="h-9 text-sm"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="group" className="text-sm">Group *</Label>
                        <Select
                          value={formData.group || "external"}
                          onValueChange={(value) => updateField("group", value)}
                        >
                          <SelectTrigger className="h-9 text-sm">
                            <SelectValue>
                              <Badge variant="outline" className={cn(groupColors[formData.group || "external"], "border-none px-2 py-0 h-5 text-[10px] uppercase")}>
                                {formData.group}
                              </Badge>
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            {passengerGroups.map((group) => (
                              <SelectItem key={group} value={group}>
                                <Badge variant="outline" className={cn(groupColors[group], "border-none px-2 py-0 h-5 text-[10px] uppercase")}>
                                  {group}
                                </Badge>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>

                  {/* Employment Information */}
                  <div className="rounded-lg border p-3 space-y-3 bg-card">
                    <h3 className="text-md font-semibold text-foreground flex items-center gap-2">
                      <Building2 className="h-4 w-4 text-primary" />
                      Employment
                    </h3>
                    <div className="grid gap-3 grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="company" className="text-sm">Company</Label>
                        <Input
                          id="company"
                          value={formData.company || ""}
                          onChange={(e) => updateField("company", e.target.value)}
                          placeholder="Company name"
                          className="h-9 text-sm"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="position" className="text-sm">Position</Label>
                        <Input
                          id="position"
                          value={formData.position || ""}
                          onChange={(e) => updateField("position", e.target.value)}
                          placeholder="Job title"
                          className="h-9 text-sm"
                        />
                      </div>
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="contact" className="space-y-4 mt-0">
                  <div className="rounded-lg border p-3 space-y-3 bg-card">
                    <h3 className="text-md font-semibold text-foreground flex items-center gap-2">
                      <Phone className="h-4 w-4 text-primary" />
                      Contact & Address
                    </h3>
                    <div className="space-y-3">
                      <div className="space-y-1.5">
                        <Label htmlFor="phone" className="text-sm">Mobile Phone *</Label>
                        <Input
                          id="phone"
                          value={formData.phone || ""}
                          onChange={(e) => updateField("phone", e.target.value)}
                          placeholder="+82-10-XXXX-XXXX"
                          required
                          className="h-9 text-sm"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="address" className="text-sm">Home Address</Label>
                        <Input
                          id="address"
                          value={formData.address || ""}
                          onChange={(e) => updateField("address", e.target.value)}
                          placeholder="Full address"
                          className="h-9 text-sm"
                        />
                      </div>
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="privacy" className="space-y-4 mt-0">
                  <div className="rounded-lg border p-3 space-y-3 bg-card">
                    <h3 className="text-md font-semibold text-foreground flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-primary" />
                      Privacy Compliance
                    </h3>
                    <div className="space-y-4">
                      <div className="flex items-center justify-between rounded-md border p-3 bg-muted/30">
                        <div className="space-y-0.5">
                          <Label htmlFor="privacyConsent" className="text-sm font-medium">Privacy Consent</Label>
                          <p className="text-xs text-muted-foreground">Agreement to data processing</p>
                        </div>
                        <Switch
                          id="privacyConsent"
                          checked={formData.privacyConsent || false}
                          onCheckedChange={(checked) => updateField("privacyConsent", checked)}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="dataExpiryDate" className="text-sm">Data Expiry Date</Label>
                        <DatePickerHybrid
                          value={formData.dataExpiryDate || ""}
                          onChange={(date) => updateField("dataExpiryDate", date)}
                          className="h-9 text-sm"
                        />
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
                Save Passenger
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}

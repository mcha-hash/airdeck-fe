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
  Building2,
  User,
  Phone,
  Mail,
  MapPin,
  Info,
  ShieldCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import type { Client } from "@/types/mock-types";

interface ClientsDetailPanelProps {
  client: Client | null;
  onClose: () => void;
  onSave: (client: Partial<Client>) => void;
  onDelete: (clientId: string) => void;
}

const contractStatuses: readonly Client["contractStatus"][] = [
  "active",
  "pending",
  "expired",
];

const statusColors: Record<string, string> = {
  active: "bg-green-500/10 text-green-600 border-green-500/20",
  pending: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20",
  expired: "bg-red-500/10 text-red-600 border-red-500/20",
};

export function ClientsDetailPanel({
  client,
  onClose,
  onSave,
  onDelete,
}: ClientsDetailPanelProps) {
  const [isLoading, setIsLoading] = React.useState(false);
  const [formData, setFormData] = React.useState<Partial<Client>>({});

  React.useEffect(() => {
    if (client) {
      setFormData(client);
    } else {
      setFormData({
        companyName: "",
        contactPerson: "",
        contactEmail: "",
        contactPhone: "",
        address: "",
        contractStatus: "pending",
        flightCount: 0,
        totalRevenue: 0,
      });
    }
  }, [client]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    // Simulate API call
    await new Promise((resolve) => setTimeout(resolve, 500));
    onSave(formData);
    setIsLoading(false);
  };

  const updateField = (field: keyof Client, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const isCreating = client === null;

  return (
    <div className="h-full flex flex-col overflow-hidden bg-background">
      {/* 1. Header */}
      <div className="flex-none flex items-center justify-between border-b border-border p-4">
        <div>
          <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
            <Building2 className="h-5 w-5 text-primary" />
            {isCreating ? "New Client" : "Edit Client"}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {isCreating ? "Register a new corporate client" : `Client ID: ${client.id}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {!isCreating && (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={() => {
                if (confirm("Are you sure you want to delete this client?")) {
                  onDelete(client.id);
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
        <Tabs defaultValue="general" className="flex-1 flex flex-col min-h-0 overflow-hidden">
          <div className="px-4 mt-4 mb-4 flex-none">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="general">General Info</TabsTrigger>
              <TabsTrigger value="stats">Account Stats</TabsTrigger>
            </TabsList>
          </div>

          <div className="flex-1 min-h-0 relative overflow-hidden mt-0">
            <ScrollArea className="h-full w-full">
              <div className="pl-4 pr-4 pb-4">
                <TabsContent value="general" className="space-y-4 mt-0">
                  {/* Company Information */}
                  <div className="rounded-lg border p-3 space-y-3 bg-card">
                    <h3 className="text-md font-semibold text-foreground flex items-center gap-2">
                      <Building2 className="h-4 w-4 text-primary" />
                      Company Details
                    </h3>
                    <div className="grid gap-3 grid-cols-2">
                      <div className="space-y-1.5 col-span-2">
                        <Label htmlFor="companyName" className="text-sm">Company Name *</Label>
                        <Input
                          id="companyName"
                          value={formData.companyName || ""}
                          onChange={(e) => updateField("companyName", e.target.value)}
                          placeholder="e.g. Samsung Electronics"
                          required
                          className="h-9 text-sm"
                        />
                      </div>
                      <div className="space-y-1.5 col-span-2">
                        <Label htmlFor="address" className="text-sm">Office Address</Label>
                        <Input
                          id="address"
                          value={formData.address || ""}
                          onChange={(e) => updateField("address", e.target.value)}
                          placeholder="Full address"
                          className="h-9 text-sm"
                        />
                      </div>
                      <div className="space-y-1.5 col-span-2">
                        <Label htmlFor="contractStatus" className="text-sm">Contract Status *</Label>
                        <Select
                          value={formData.contractStatus || "pending"}
                          onValueChange={(value) => updateField("contractStatus", value)}
                        >
                          <SelectTrigger className="h-9 text-sm">
                            <SelectValue>
                              <Badge variant="outline" className={cn(statusColors[formData.contractStatus || "pending"], "border-none px-2 py-0 h-5 text-[10px] uppercase")}>
                                {formData.contractStatus}
                              </Badge>
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            {contractStatuses.map((status) => (
                              <SelectItem key={status} value={status}>
                                <Badge variant="outline" className={cn(statusColors[status], "border-none px-2 py-0 h-5 text-[10px] uppercase")}>
                                  {status}
                                </Badge>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>

                  {/* Primary Contact */}
                  <div className="rounded-lg border p-3 space-y-3 bg-card">
                    <h3 className="text-md font-semibold text-foreground flex items-center gap-2">
                      <User className="h-4 w-4 text-primary" />
                      Primary Contact
                    </h3>
                    <div className="grid gap-3 grid-cols-2">
                      <div className="space-y-1.5 col-span-2">
                        <Label htmlFor="contactPerson" className="text-sm">Contact Name *</Label>
                        <Input
                          id="contactPerson"
                          value={formData.contactPerson || ""}
                          onChange={(e) => updateField("contactPerson", e.target.value)}
                          placeholder="Full name"
                          required
                          className="h-9 text-sm"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="contactEmail" className="text-sm">Email *</Label>
                        <Input
                          id="contactEmail"
                          type="email"
                          value={formData.contactEmail || ""}
                          onChange={(e) => updateField("contactEmail", e.target.value)}
                          placeholder="name@company.com"
                          required
                          className="h-9 text-sm"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="contactPhone" className="text-sm">Phone *</Label>
                        <Input
                          id="contactPhone"
                          value={formData.contactPhone || ""}
                          onChange={(e) => updateField("contactPhone", e.target.value)}
                          placeholder="+82-10-XXXX-XXXX"
                          required
                          className="h-9 text-sm"
                        />
                      </div>
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="stats" className="space-y-4 mt-0">
                  <div className="rounded-lg border p-3 space-y-3 bg-card">
                    <h3 className="text-md font-semibold text-foreground flex items-center gap-2">
                      <Info className="h-4 w-4 text-primary" />
                      Account Statistics
                    </h3>
                    <div className="grid gap-4 grid-cols-2">
                      <div className="space-y-1.5">
                        <Label className="text-sm">Total Flights</Label>
                        <div className="h-9 flex items-center px-3 rounded-md bg-muted/50 text-sm font-medium">
                          {formData.flightCount || 0}
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-sm">Total Revenue</Label>
                        <div className="h-9 flex items-center px-3 rounded-md bg-muted/50 text-sm font-medium">
                          ${(formData.totalRevenue || 0).toLocaleString()}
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
                Save Client
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}

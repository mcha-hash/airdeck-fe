"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
  Plus,
  Trash2,
  Calendar,
  Save,
  X as CloseIcon,
  Plane,
  Clock,
  Users,
  Fuel,
  AlertTriangle,
  Info,
  CalendarDays,
  CheckCircle2,
  PlaneLanding,
  Ban,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { FlightSchedule, FlightStatus } from "@/types/mock-types";
import { DatePickerHybrid } from "../ui/custom/date-picker-hybrid";
import { TimePickerHybrid } from "../ui/custom/time-picker-hybrid";

interface ScheduleDetailPanelProps {
  schedule: FlightSchedule | null;
  onSave: (data: Partial<FlightSchedule>) => void;
  onClose: () => void;
  onDelete: (id: string) => void;
}

const flightStatuses: readonly FlightStatus[] = [
  "planned",
  "confirmed",
  "in-flight",
  "finished",
  "canceled",
  "pending",
];

const getFlightStatusIcon = (status: string) => {
  switch (status) {
    case "planned":
      return <CalendarDays className="h-4 w-4 text-primary" />;
    case "confirmed":
      return <CheckCircle2 className="h-4 w-4 text-success" />;
    case "in-flight":
      return <Plane className="h-4 w-4 text-primary" />;
    case "finished":
      return <PlaneLanding className="h-4 w-4 text-success" />;
    case "canceled":
      return <Ban className="h-4 w-4 text-destructive" />;
    case "pending":
      return <Clock className="h-4 w-4 text-warning" />;
    default:
      return null;
  }
};

export function ScheduleDetailPanel({
  schedule,
  onSave,
  onClose,
  onDelete,
}: ScheduleDetailPanelProps) {
  const [isLoading, setIsLoading] = React.useState(false);
  const [formData, setFormData] = React.useState<Partial<FlightSchedule>>({});

  React.useEffect(() => {
    if (schedule) {
      setFormData(schedule);
    } else {
      const today = new Date().toISOString().split("T")[0];
      setFormData({
        scheduledDate: today,
        status: "planned",
        aircraftId: "",
        origin: "",
        destination: "",
        pic: "",
        sic: "",
        pax: 0,
        etd: "",
        eta: "",
        atd: "",
        ata: "",
        ete: "",
        departureFuel: 0,
        arrivalFuel: 0,
        fuelConsumed: 0,
        delayMinutes: 0,
        delayReason: "",
        cancellationReason: "",
        flightRemarks: "",
      });
    }
  }, [schedule]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    // Simulate API call
    await new Promise((resolve) => setTimeout(resolve, 500));
    onSave(formData);
    setIsLoading(false);
  };

  const updateField = (field: keyof FlightSchedule, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const isCreating = schedule === null;

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* 1. Header */}
      <div className="flex-none flex items-center justify-between border-b border-border p-4">
        <div>
          <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
            <Plane className="h-5 w-5 text-primary" />
            {isCreating ? "New Schedule" : "Edit Schedule"}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {isCreating ? "Create a new flight schedule" : `Schedule ID: ${schedule.id}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {!isCreating && (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={() => {
                if (confirm("Are you sure you want to delete this schedule?")) {
                  onDelete(schedule.id);
                  onClose();
                }
              }}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            <CloseIcon className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* 2. Form Area */}
      <form onSubmit={handleSubmit} className="flex-1 min-h-0 flex flex-col overflow-hidden">
        <Tabs defaultValue="basic" className="flex-1 flex flex-col min-h-0 overflow-hidden">
          <div className="px-4 mt-4 mb-4 flex-none">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="basic">Basic Info</TabsTrigger>
              <TabsTrigger value="timings">Timings</TabsTrigger>
              <TabsTrigger value="ops">Operations</TabsTrigger>
            </TabsList>
          </div>

          <div className="flex-1 min-h-0 relative overflow-hidden mt-0">
            <ScrollArea className="h-full w-full">
              <div className="pl-4 pr-4 pb-4">
                <TabsContent value="basic" className="space-y-4 mt-0">
                  {/* Flight Information */}
                  <div className="rounded-lg border p-3 space-y-3 bg-card">
                    <h3 className="text-md font-semibold text-foreground flex items-center gap-2">
                      <Plane className="h-4 w-4 text-primary" />
                      Flight Information
                    </h3>
                    <div className="grid gap-3 grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="aircraftId" className="text-sm">Aircraft ID *</Label>
                        <Input
                          id="aircraftId"
                          value={formData.aircraftId || ""}
                          onChange={(e) => updateField("aircraftId", e.target.value)}
                          placeholder="HLXXXX"
                          required
                          className="h-9 text-sm"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="status" className="text-sm">Status *</Label>
                        <Select
                          value={formData.status || "planned"}
                          onValueChange={(value) => updateField("status", value)}
                        >
                          <SelectTrigger className="h-9 text-sm">
                            <SelectValue>
                              <div className="flex items-center gap-2">
                                {formData.status && getFlightStatusIcon(formData.status)}
                                <span>{formData.status ? formData.status.charAt(0).toUpperCase() + formData.status.slice(1) : "Select status"}</span>
                              </div>
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            {flightStatuses.map((status) => (
                              <SelectItem key={status} value={status}>
                                <div className="flex items-center gap-2">
                                  {getFlightStatusIcon(status)}
                                  <span>{status.charAt(0).toUpperCase() + status.slice(1)}</span>
                                </div>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="origin" className="text-sm">Origin *</Label>
                        <Input
                          id="origin"
                          value={formData.origin || ""}
                          onChange={(e) => updateField("origin", e.target.value)}
                          placeholder="GMP"
                          required
                          className="h-9 text-sm"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="destination" className="text-sm">Destination *</Label>
                        <Input
                          id="destination"
                          value={formData.destination || ""}
                          onChange={(e) => updateField("destination", e.target.value)}
                          placeholder="PUS"
                          required
                          className="h-9 text-sm"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="scheduledDate" className="text-sm">Scheduled Date *</Label>
                        <DatePickerHybrid
                          value={formData.scheduledDate || ""}
                          onChange={(date) => updateField("scheduledDate", date)}
                          className="h-9 text-sm"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="routeCode" className="text-sm">Route Code</Label>
                        <Input
                          id="routeCode"
                          value={formData.routeCode || ""}
                          onChange={(e) => updateField("routeCode", e.target.value)}
                          placeholder="RT-001"
                          className="h-9 text-sm"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Crew & Passengers */}
                  <div className="rounded-lg border p-3 space-y-3 bg-card">
                    <h3 className="text-md font-semibold text-foreground flex items-center gap-2">
                      <Users className="h-4 w-4 text-primary" />
                      Crew & Passengers
                    </h3>
                    <div className="grid gap-3 grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="pic" className="text-sm">PIC (Captain)</Label>
                        <Input
                          id="pic"
                          value={formData.pic || ""}
                          onChange={(e) => updateField("pic", e.target.value)}
                          placeholder="Capt. Name"
                          className="h-9 text-sm"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="sic" className="text-sm">SIC (First Officer)</Label>
                        <Input
                          id="sic"
                          value={formData.sic || ""}
                          onChange={(e) => updateField("sic", e.target.value)}
                          placeholder="FO Name"
                          className="h-9 text-sm"
                        />
                      </div>
                      <div className="space-y-1.5 col-span-2">
                        <Label htmlFor="pax" className="text-sm">Passenger Count</Label>
                        <Input
                          id="pax"
                          type="number"
                          value={formData.pax ?? 0}
                          onChange={(e) => updateField("pax", parseInt(e.target.value) || 0)}
                          min="0"
                          className="h-9 text-sm"
                        />
                      </div>
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="timings" className="space-y-4 mt-0">
                  <div className="rounded-lg border p-3 space-y-3 bg-card">
                    <h3 className="text-md font-semibold text-foreground flex items-center gap-2">
                      <Clock className="h-4 w-4 text-primary" />
                      Flight Timings
                    </h3>
                    <div className="grid gap-4 grid-cols-2">
                      <div className="space-y-1.5">
                        <Label className="text-sm">ETD (Estimated Departure)</Label>
                        <TimePickerHybrid
                          value={formData.etd || ""}
                          onChange={(time) => updateField("etd", time)}
                          className="h-9 text-sm"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-sm">ETA (Estimated Arrival)</Label>
                        <TimePickerHybrid
                          value={formData.eta || ""}
                          onChange={(time) => updateField("eta", time)}
                          className="h-9 text-sm"
                        />
                      </div>
                      <Separator className="col-span-2" />
                      <div className="space-y-1.5">
                        <Label className="text-sm">ATD (Actual Departure)</Label>
                        <TimePickerHybrid
                          value={formData.atd || ""}
                          onChange={(time) => updateField("atd", time)}
                          className="h-9 text-sm"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-sm">ATA (Actual Arrival)</Label>
                        <TimePickerHybrid
                          value={formData.ata || ""}
                          onChange={(time) => updateField("ata", time)}
                          className="h-9 text-sm"
                        />
                      </div>
                      <div className="space-y-1.5 col-span-2">
                        <Label htmlFor="ete" className="text-sm">ETE (Estimated Time Enroute)</Label>
                        <Input
                          id="ete"
                          value={formData.ete || ""}
                          onChange={(e) => updateField("ete", e.target.value)}
                          placeholder="01:30"
                          className="h-9 text-sm"
                        />
                      </div>
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="ops" className="space-y-4 mt-0">
                  {/* Fuel Information */}
                  <div className="rounded-lg border p-3 space-y-3 bg-card">
                    <h3 className="text-md font-semibold text-foreground flex items-center gap-2">
                      <Fuel className="h-4 w-4 text-primary" />
                      Fuel Information (lbs/kg)
                    </h3>
                    <div className="grid gap-3 grid-cols-3">
                      <div className="space-y-1.5">
                        <Label htmlFor="departureFuel" className="text-sm">Departure</Label>
                        <Input
                          id="departureFuel"
                          type="number"
                          value={formData.departureFuel ?? 0}
                          onChange={(e) => updateField("departureFuel", parseInt(e.target.value) || 0)}
                          className="h-9 text-sm"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="arrivalFuel" className="text-sm">Arrival</Label>
                        <Input
                          id="arrivalFuel"
                          type="number"
                          value={formData.arrivalFuel ?? 0}
                          onChange={(e) => updateField("arrivalFuel", parseInt(e.target.value) || 0)}
                          className="h-9 text-sm"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="fuelConsumed" className="text-sm">Consumed</Label>
                        <Input
                          id="fuelConsumed"
                          type="number"
                          value={formData.fuelConsumed ?? 0}
                          onChange={(e) => updateField("fuelConsumed", parseInt(e.target.value) || 0)}
                          className="h-9 text-sm"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Irregular Operations */}
                  <div className="rounded-lg border p-3 space-y-3 bg-card">
                    <h3 className="text-md font-semibold text-foreground flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4 text-warning" />
                      Irregular Operations
                    </h3>
                    <div className="grid gap-3 grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="delayMinutes" className="text-sm">Delay (minutes)</Label>
                        <Input
                          id="delayMinutes"
                          type="number"
                          value={formData.delayMinutes ?? 0}
                          onChange={(e) => updateField("delayMinutes", parseInt(e.target.value) || 0)}
                          className="h-9 text-sm"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="delayReason" className="text-sm">Delay Reason</Label>
                        <Input
                          id="delayReason"
                          value={formData.delayReason || ""}
                          onChange={(e) => updateField("delayReason", e.target.value)}
                          placeholder="e.g. Weather"
                          className="h-9 text-sm"
                        />
                      </div>
                      <div className="space-y-1.5 col-span-2">
                        <Label htmlFor="cancellationReason" className="text-sm">Cancellation Reason</Label>
                        <Input
                          id="cancellationReason"
                          value={formData.cancellationReason || ""}
                          onChange={(e) => updateField("cancellationReason", e.target.value)}
                          placeholder="Reason if canceled"
                          className="h-9 text-sm"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Remarks */}
                  <div className="rounded-lg border p-3 space-y-3 bg-card">
                    <h3 className="text-md font-semibold text-foreground flex items-center gap-2">
                      <Info className="h-4 w-4 text-primary" />
                      Remarks
                    </h3>
                    <div className="space-y-1.5">
                      <Textarea
                        id="flightRemarks"
                        value={formData.flightRemarks || ""}
                        onChange={(e) => updateField("flightRemarks", e.target.value)}
                        placeholder="Additional notes for this flight..."
                        rows={4}
                        className="resize-none text-sm"
                      />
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
                Save Schedule
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}

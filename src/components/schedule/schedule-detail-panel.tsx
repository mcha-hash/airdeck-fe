"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { FlightSchedule, FlightStatus } from "@/types/mock-types";
import { X, Plane, Calendar, Clock, Users, Fuel, AlertTriangle, Info, Pencil, Save, Trash2 } from "lucide-react";
import { mockFlightSchedules } from "@/data/mock-data";

const flightStatuses: readonly FlightStatus[] = [
  "planned",
  "confirmed",
  "in-flight",
  "finished",
  "canceled",
  "pending",
];

interface ScheduleDetailPanelProps {
  schedule: FlightSchedule | null;
  onClose: () => void;
  onSave: (schedule: Partial<FlightSchedule>) => void;
  onDelete: (scheduleId: string) => void;
}

const statusColors: Record<FlightStatus, string> = {
  planned: "bg-gray-500/10 text-gray-600 border-gray-500/20",
  confirmed: "bg-blue-500/10 text-blue-600 border-blue-500/20",
  "in-flight": "bg-green-500/10 text-green-600 border-green-500/20",
  finished: "bg-purple-500/10 text-purple-600 border-purple-500/20",
  canceled: "bg-red-500/10 text-red-600 border-red-500/20",
  pending: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20",
};

const EditableDetailRow = ({
  label,
  value,
  isEditing,
  name,
  onChange,
  type = "text",
  options,
}: {
  label: string;
  value: React.ReactNode;
  isEditing: boolean;
  name: keyof FlightSchedule;
  onChange: (e: React.ChangeEvent<HTMLInputElement> | { target: { name: string; value: string } }) => void;
  type?: "text" | "number" | "select";
  options?: readonly string[];
}) => (
  <div className="grid grid-cols-3 items-center gap-2 py-1">
    <Label htmlFor={name} className="text-sm text-muted-foreground">{label}</Label>
    <div className="col-span-2">
      {isEditing ? (
        type === "select" ? (
          <Select
            name={name}
            value={String(value)}
            onValueChange={(val) => onChange({ target: { name, value: val } })}
          >
            <SelectTrigger id={name}>
              <SelectValue placeholder={`Select ${label}`} />
            </SelectTrigger>
            <SelectContent>
              {options?.map((option) => (
                <SelectItem key={option} value={option}>
                  {option}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <Input
            id={name}
            name={name}
            type={type}
            value={String(value ?? '')}
            onChange={onChange}
            className="h-8"
          />
        )
      ) : (
        <div className="text-sm font-medium text-foreground text-right">{value || "-"}</div>
      )}
    </div>
  </div>
);


export function ScheduleDetailPanel({ schedule, onClose, onSave, onDelete }: ScheduleDetailPanelProps) {
  const [isEditing, setIsEditing] = React.useState(false);
  const [editableSchedule, setEditableSchedule] = React.useState<Partial<FlightSchedule> | null>(null);

  React.useEffect(() => {
    setEditableSchedule(schedule ? { ...schedule } : null);
    // Exit edit mode when a new schedule is selected
    setIsEditing(false);
  }, [schedule]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement> | { target: { name: string, value: string } }) => {
    const { name, value } = e.target;
    setEditableSchedule(prev => prev ? { ...prev, [name]: value } : null);
  };
  
  const handleSave = () => {
    if (editableSchedule) {
      onSave(editableSchedule);
      setIsEditing(false);
    }
  };

  const handleCancel = () => {
    setEditableSchedule(schedule ? { ...schedule } : null);
    setIsEditing(false);
  };
  
  const handleDelete = () => {
    if (schedule) {
      onDelete(schedule.id);
    }
  };

  const isCreating = schedule === null;

  return (
    <div className="p-4 h-full flex flex-col">
      <div className="flex justify-between items-center mb-4 flex-none">
        <h2 className="text-xl font-semibold">
          {isCreating ? "New Schedule" : `Schedule Details`}
        </h2>
        <div className="flex items-center gap-2">
          {isCreating ? null : isEditing ? (
            <>
              <Button variant="outline" size="sm" onClick={handleCancel}>Cancel</Button>
              <Button size="sm" onClick={handleSave}><Save className="h-4 w-4 mr-2" /> Save</Button>
            </>
          ) : (
            <>
              <Button variant="outline" size="icon" onClick={() => setIsEditing(true)}>
                <Pencil className="h-4 w-4" />
              </Button>
              <Button variant="destructive" size="icon" onClick={handleDelete}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </>
          )}
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>
      <ScrollArea className="flex-1 min-h-0">
        <div className="space-y-6 pr-4">
          {isCreating ? (
            <div className="border rounded-lg p-4 h-full bg-background text-center text-muted-foreground">
              <p>Form for creating a new schedule will appear here.</p>
            </div>
          ) : editableSchedule ? (
            <>
              <Card>
                <CardHeader className="pb-4">
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Plane className="h-5 w-5" /> Flight Information
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-1">
                  <EditableDetailRow isEditing={false} label="Flight ID" value={editableSchedule.id} name="id" onChange={handleInputChange} />
                  <EditableDetailRow isEditing={isEditing} label="Aircraft ID" value={editableSchedule.aircraftId} name="aircraftId" onChange={handleInputChange} />
                  <EditableDetailRow isEditing={isEditing} label="Origin" value={editableSchedule.origin} name="origin" onChange={handleInputChange} />
                  <EditableDetailRow isEditing={isEditing} label="Destination" value={editableSchedule.destination} name="destination" onChange={handleInputChange} />
                  <EditableDetailRow isEditing={isEditing} label="Route Code" value={editableSchedule.routeCode} name="routeCode" onChange={handleInputChange} />
                  <EditableDetailRow isEditing={isEditing} label="Scheduled Date" value={editableSchedule.scheduledDate} name="scheduledDate" onChange={handleInputChange} />
                  <EditableDetailRow
                    isEditing={isEditing}
                    label="Status"
                    value={isEditing ? editableSchedule.status : <Badge variant="outline" className={statusColors[editableSchedule.status as FlightStatus]}>{editableSchedule.status}</Badge>}
                    name="status"
                    onChange={handleInputChange}
                    type="select"
                    options={flightStatuses}
                  />
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-4">
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Clock className="h-5 w-5" /> Timings
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-1">
                  <EditableDetailRow isEditing={isEditing} label="ETD" value={editableSchedule.etd} name="etd" onChange={handleInputChange} />
                  <EditableDetailRow isEditing={isEditing} label="ATD" value={editableSchedule.atd} name="atd" onChange={handleInputChange} />
                  <EditableDetailRow isEditing={isEditing} label="ETA" value={editableSchedule.eta} name="eta" onChange={handleInputChange} />
                  <EditableDetailRow isEditing={isEditing} label="ATA" value={editableSchedule.ata} name="ata" onChange={handleInputChange} />
                  <EditableDetailRow isEditing={isEditing} label="ETE" value={editableSchedule.ete} name="ete" onChange={handleInputChange} />
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-4">
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Users className="h-5 w-5" /> Crew & Passengers
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-1">
                  <EditableDetailRow isEditing={isEditing} label="PIC" value={editableSchedule.pic} name="pic" onChange={handleInputChange} />
                  <EditableDetailRow isEditing={isEditing} label="SIC" value={editableSchedule.sic} name="sic" onChange={handleInputChange} />
                  <EditableDetailRow isEditing={isEditing} label="Passengers" value={editableSchedule.pax} name="pax" onChange={handleInputChange} type="number" />
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-4">
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Fuel className="h-5 w-5" /> Fuel Information
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-1">
                  <EditableDetailRow isEditing={isEditing} label="Departure Fuel" value={editableSchedule.departureFuel} name="departureFuel" onChange={handleInputChange} type="number" />
                  <EditableDetailRow isEditing={isEditing} label="Arrival Fuel" value={editableSchedule.arrivalFuel} name="arrivalFuel" onChange={handleInputChange} type="number" />
                  <EditableDetailRow isEditing={isEditing} label="Fuel Consumed" value={editableSchedule.fuelConsumed} name="fuelConsumed" onChange={handleInputChange} type="number" />
                </CardContent>
              </Card>

              <Card>
                 <CardHeader className="pb-4">
                    <CardTitle className="flex items-center gap-2 text-lg">
                      <AlertTriangle className="h-5 w-5" /> Irregular Operations
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-1">
                    <EditableDetailRow isEditing={isEditing} label="Delayed" value={editableSchedule.isDelayed} name="isDelayed" onChange={handleInputChange} />
                    <EditableDetailRow isEditing={isEditing} label="Delay (min)" value={editableSchedule.delayMinutes} name="delayMinutes" onChange={handleInputChange} type="number" />
                    <EditableDetailRow isEditing={isEditing} label="Delay Reason" value={editableSchedule.delayReason} name="delayReason" onChange={handleInputChange} />
                    <EditableDetailRow isEditing={isEditing} label="Cancellation Reason" value={editableSchedule.cancellationReason} name="cancellationReason" onChange={handleInputChange} />
                  </CardContent>
              </Card>
              
              <Card>
                <CardHeader className="pb-4">
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Info className="h-5 w-5" /> Remarks
                  </CardTitle>
                </CardHeader>
                <CardContent>
                   <EditableDetailRow isEditing={isEditing} label="Flight Remarks" value={editableSchedule.flightRemarks} name="flightRemarks" onChange={handleInputChange} />
                </CardContent>
              </Card>
            </>
          ) : null}
        </div>
      </ScrollArea>
    </div>
  );
}
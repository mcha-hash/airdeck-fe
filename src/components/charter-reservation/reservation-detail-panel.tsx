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
  Upload,
  X,
  FileIcon,
  Plus,
  Trash2,
  Calendar,
  Save,
  X as CloseIcon,
  CalendarDays,
  CheckCircle2,
  Plane,
  PlaneLanding,
  Ban,
  Clock,
  Route,
  ChevronUp,
  ChevronDown,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import type {
  Reservation,
  FlightSegment,
  PassengerInfo,
} from "../../types/mock-types";
import { FlightSegmentsVisual } from "./flight-segments-visual";
import { DatePicker } from "../../components/ui/date-picker";
import { DatePickerWithSelect } from "../ui/custom/date-picker-with-select";
import { DatePickerHybrid } from "../ui/custom/date-picker-hybrid";
import { TimePickerHybrid } from "../ui/custom/time-picker-hybrid";
interface ReservationDetailPanelProps {
  reservation: Reservation | null;
  onSave: (data: Partial<Reservation>) => void;
  onClose: () => void;
  onDelete: (id: string) => void;
}

const flightPurposes = [
  "VIP",
  "Medical",
  "Cargo",
  "Survey",
  "Training",
  "Charter",
  "Emergency",
];
const permitStatuses = ["Pending", "Approved", "Rejected", "In Review"];
const flightRegions = [
  "Seoul Metropolitan",
  "Gyeonggi Province",
  "Busan/Ulsan",
  "Jeju Island",
  "Offshore",
  "Other",
];
const departments = [
  "Operations",
  "Medical Services",
  "Logistics",
  "Administration",
  "Technical",
];
const flightStatuses = [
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

export function ReservationDetailPanel({
  reservation,
  onSave,
  onClose,
  onDelete,
}: ReservationDetailPanelProps) {
  const [isLoading, setIsLoading] = React.useState(false);
  const [formData, setFormData] = React.useState<Partial<Reservation>>({});
  const [attachments, setAttachments] = React.useState<string[]>([]);
  const [flightSegments, setFlightSegments] = React.useState<FlightSegment[]>(
    []
  );
  const [passengers, setPassengers] = React.useState<PassengerInfo[]>([]);
  const [isRouteOverviewExpanded, setIsRouteOverviewExpanded] =
    React.useState(true);

  React.useEffect(() => {
    if (reservation) {
      setFormData(reservation);
      setAttachments(reservation.attachments || []);
      setFlightSegments(reservation.flightSegments || []);
      setPassengers(reservation.passengers || []);
    } else {
      const today = new Date().toISOString().split("T")[0];
      setFormData({
        reservationNo: `RES-${new Date().getFullYear()}-${String(
          Math.floor(Math.random() * 1000)
        ).padStart(3, "0")}`,
        reservationDate: today,
        userType: "external",
        permitStatus: "Pending",
        flightPeriodStart: today,
        flightPeriodEnd: today,
      });
      setAttachments([]);
      setFlightSegments([]);
      setPassengers([]);
    }
  }, [reservation]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    await new Promise((resolve) => setTimeout(resolve, 500));
    onSave({ ...formData, attachments, flightSegments, passengers });
    setIsLoading(false);
  };

  const handleAddAttachment = () => {
    const fileName = `document-${attachments.length + 1}.pdf`;
    setAttachments([...attachments, fileName]);
  };

  const handleRemoveAttachment = (index: number) => {
    setAttachments(attachments.filter((_, i) => i !== index));
  };

  const updateField = (field: keyof Reservation, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const addFlightSegment = () => {
    const newSegment: FlightSegment = {
      id: `FS-${Date.now()}`,
      registrationMark: "",
      departureDate: formData.flightPeriodStart || "",
      origin: "",
      etd: "",
      destination: "",
      eta: "",
      ete: "",
      pax: 1,
      flightStatus: "planned",
    };
    setFlightSegments([...flightSegments, newSegment]);
  };

  const removeFlightSegment = (id: string) => {
    setFlightSegments(flightSegments.filter((seg) => seg.id !== id));
  };

  const updateFlightSegment = (
    id: string,
    field: keyof FlightSegment,
    value: any
  ) => {
    setFlightSegments(
      flightSegments.map((seg) =>
        seg.id === id ? { ...seg, [field]: value } : seg
      )
    );
  };

  const addPassenger = () => {
    const newPassenger: PassengerInfo = {
      id: `PAX-${Date.now()}`,
      name: "",
      dob: "",
      phone: "",
      company: "",
      position: "",
      group: "external",
      address: "",
      privacyConsent: false,
      dataExpiryDate: "",
      deleteFlag: false,
    };
    setPassengers([...passengers, newPassenger]);
  };

  const removePassenger = (id: string) => {
    setPassengers(passengers.filter((pax) => pax.id !== id));
  };

  const updatePassenger = (
    id: string,
    field: keyof PassengerInfo,
    value: any
  ) => {
    setPassengers(
      passengers.map((pax) =>
        pax.id === id ? { ...pax, [field]: value } : pax
      )
    );
  };

  return (
    <div className="h-full flex flex-col overflow-hidden ">
      {/* 1. Header (Fixed Height) */}
      <div className="flex-none flex items-center justify-between border-b border-border p-4 ">
        <div>
          <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
            <Calendar className="h-5 w-5 text-primary" />
            {reservation ? "Edit Reservation" : "New Reservation"}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Complete all sections to save the reservation
          </p>
        </div>
        <div className="flex items-center gap-2">
          {reservation && (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={() => {
                if (
                  confirm("Are you sure you want to delete this reservation?")
                ) {
                  onDelete(reservation.id);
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

      {/* 2. Form Area (Flex-1 to take remaining space) */}
      <form
        onSubmit={handleSubmit}
        className="flex-1 min-h-0 flex flex-col overflow-hidden"
      >
        <Tabs
          defaultValue="basic"
          className="flex-1 flex flex-col min-h-0 overflow-hidden"
        >
          {/* Tabs List (Fixed) */}
          <div className="px-4 mt-4 mb-4 flex-none">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="basic">Basic Info</TabsTrigger>
              <TabsTrigger value="segments">
                Segments ({flightSegments.length})
              </TabsTrigger>
              <TabsTrigger value="passengers">
                Passengers ({passengers.length})
              </TabsTrigger>
            </TabsList>
          </div>

          {/* 🟩 수정됨: ScrollArea Wrapper */}
          <div className="flex-1 min-h-0 relative overflow-hidden mt-0">
            <ScrollArea className="h-full w-full">
              {/* ScrollArea 내부 패딩은 여기에 줍니다 */}
              <div className="pl-4 pr-4 pb-4">
                <TabsContent value="basic" className="space-y-4 mt-0">
                  <div className="rounded-lg border p-3 space-y-3 bg-card">
                    <h3 className="text-md font-semibold text-foreground">
                      Reservation Details
                    </h3>
                    <div className="grid gap-3 grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="reservationNo" className="text-sm">
                          Reservation No. *
                        </Label>
                        <Input
                          id="reservationNo"
                          value={formData.reservationNo || ""}
                          onChange={(e) =>
                            updateField("reservationNo", e.target.value)
                          }
                          placeholder="RES-2024-001"
                          required
                          className="h-9 text-sm"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="reservationDate" className="text-sm">
                          Reservation Date *
                        </Label>

                        <DatePickerHybrid
                          value={formData.reservationDate}
                          onChange={(dateString) =>
                            updateField("reservationDate", dateString)
                          }
                          className="h-8 text-sm"
                          placeholder="YYYY-MM-DD"
                        />
                      </div>
                      <div className="space-y-1.5 col-span-2">
                        <Label htmlFor="consultationAgent" className="text-sm">
                          Consultation Agent *
                        </Label>
                        <Input
                          id="consultationAgent"
                          value={formData.consultationAgent || ""}
                          onChange={(e) =>
                            updateField("consultationAgent", e.target.value)
                          }
                          placeholder="Agent name"
                          required
                          className="h-9 text-sm"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="rounded-lg border p-3 space-y-3 bg-card">
                    <h3 className="text-md font-semibold text-foreground">
                      Flight Period & Company
                    </h3>
                    <div className="grid gap-3 grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="flightPeriodStart" className="text-sm">
                          Period Start *
                        </Label>
                        <DatePickerHybrid
                          value={formData.flightPeriodStart}
                          onChange={(dateString) =>
                            updateField("flightPeriodStart", dateString)
                          }
                          className="h-8 text-sm"
                          placeholder="YYYY-MM-DD"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="flightPeriodEnd" className="text-sm">
                          Period End *
                        </Label>
                        <DatePickerHybrid
                          value={formData.flightPeriodEnd}
                          onChange={(dateString) =>
                            updateField("flightPeriodEnd", dateString)
                          }
                          className="h-8 text-sm"
                          placeholder="YYYY-MM-DD"
                        />
                      </div>
                      <div className="space-y-1.5 col-span-2">
                        <Label htmlFor="companyName" className="text-sm">
                          Company Name *
                        </Label>
                        <Input
                          id="companyName"
                          value={formData.companyName || ""}
                          onChange={(e) =>
                            updateField("companyName", e.target.value)
                          }
                          placeholder="Enter company name"
                          required
                          className="h-9 text-sm"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="rounded-lg border p-3 space-y-3 bg-card">
                    <h3 className="text-md font-semibold text-foreground">
                      Contact Information
                    </h3>
                    <div className="grid gap-3 grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="contactName" className="text-sm">
                          Contact Person *
                        </Label>
                        <Input
                          id="contactName"
                          value={formData.contactName || ""}
                          onChange={(e) =>
                            updateField("contactName", e.target.value)
                          }
                          placeholder="Contact name"
                          required
                          className="h-9 text-sm"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="contactPhone" className="text-sm">
                          Mobile Phone *
                        </Label>
                        <Input
                          id="contactPhone"
                          value={formData.contactPhone || ""}
                          onChange={(e) =>
                            updateField("contactPhone", e.target.value)
                          }
                          placeholder="+82-10-XXXX-XXXX"
                          required
                          className="h-9 text-sm"
                        />
                      </div>
                      <div className="space-y-1.5 col-span-2">
                        <Label htmlFor="department" className="text-sm">
                          Department *
                        </Label>
                        <Select
                          value={formData.department}
                          onValueChange={(value) =>
                            updateField("department", value)
                          }
                        >
                          <SelectTrigger className="h-9 text-sm">
                            <SelectValue placeholder="Select department" />
                          </SelectTrigger>
                          <SelectContent>
                            {departments.map((dept) => (
                              <SelectItem key={dept} value={dept}>
                                {dept}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-lg border p-3 space-y-3 bg-card">
                    <h3 className="text-md font-semibold text-foreground">
                      Flight Details
                    </h3>
                    <div className="grid gap-3 grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="flightPurpose" className="text-sm">
                          Flight Purpose *
                        </Label>
                        <Select
                          value={formData.flightPurpose}
                          onValueChange={(value) =>
                            updateField("flightPurpose", value)
                          }
                        >
                          <SelectTrigger className="h-9 text-sm">
                            <SelectValue placeholder="Select Purpose" />
                          </SelectTrigger>
                          <SelectContent>
                            {flightPurposes.map((purpose) => (
                              <SelectItem key={purpose} value={purpose}>
                                {purpose}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="userType" className="text-sm">
                          User Type *
                        </Label>
                        <Select
                          value={formData.userType}
                          onValueChange={(value) =>
                            updateField("userType", value)
                          }
                        >
                          <SelectTrigger className="h-9 text-sm">
                            <SelectValue placeholder="Select type" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="internal">Internal</SelectItem>
                            <SelectItem value="external">External</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="flightRegion" className="text-sm">
                          Flight Region *
                        </Label>
                        <Select
                          value={formData.flightRegion}
                          onValueChange={(value) =>
                            updateField("flightRegion", value)
                          }
                        >
                          <SelectTrigger className="h-9 text-sm">
                            <SelectValue placeholder="Select region" />
                          </SelectTrigger>
                          <SelectContent>
                            {flightRegions.map((region) => (
                              <SelectItem key={region} value={region}>
                                {region}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="permitStatus" className="text-sm">
                          Permit Status *
                        </Label>
                        <Select
                          value={formData.permitStatus}
                          onValueChange={(value) =>
                            updateField("permitStatus", value)
                          }
                        >
                          <SelectTrigger className="h-9 text-sm">
                            <SelectValue placeholder="Select status" />
                          </SelectTrigger>
                          <SelectContent>
                            {permitStatuses.map((status) => (
                              <SelectItem key={status} value={status}>
                                {status}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-lg border p-3 space-y-3 bg-card">
                    <h3 className="text-md font-semibold text-foreground">
                      Notes & Attachments
                    </h3>
                    <div className="space-y-3">
                      <div className="space-y-1.5">
                        <Label htmlFor="consultationNotes" className="text-sm">
                          Consultation Notes
                        </Label>
                        <Textarea
                          id="consultationNotes"
                          value={formData.consultationNotes || ""}
                          onChange={(e) =>
                            updateField("consultationNotes", e.target.value)
                          }
                          placeholder="Include aircraft type, users, purpose..."
                          rows={4}
                          className="resize-none text-sm"
                        />
                      </div>
                      <Separator />
                      <div className="space-y-2">
                        <Label className="text-sm">File Attachments</Label>
                        {attachments.length > 0 && (
                          <div className="space-y-1.5">
                            {attachments.map((file, index) => (
                              <div
                                key={index}
                                className="flex items-center justify-between rounded-md bg-muted border px-2 py-1.5"
                              >
                                <div className="flex items-center gap-2 flex-1 min-w-0">
                                  <FileIcon className="h-3.5 w-3.5 text-primary shrink-0" />
                                  <span className="text-sm text-foreground truncate">
                                    {file}
                                  </span>
                                </div>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="h-6 w-6 shrink-0"
                                  onClick={() => handleRemoveAttachment(index)}
                                >
                                  <X className="h-3 w-3" />
                                </Button>
                              </div>
                            ))}
                          </div>
                        )}
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={handleAddAttachment}
                          className="h-8 text-sm bg-transparent"
                        >
                          <Upload className="mr-2 h-3.5 w-3.5" />
                          Add Attachment
                        </Button>
                      </div>
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="segments" className="space-y-3 mt-0">
                  <div className="flex items-center justify-between rounded-lg border p-3 bg-muted/30">
                    <div>
                      <h3 className="text-md font-semibold text-foreground">
                        Flight Segments
                      </h3>
                      <p className="text-sm text-muted-foreground mt-0.5">
                        Add flight routes for this reservation
                      </p>
                    </div>
                    <Button
                      type="button"
                      onClick={addFlightSegment}
                      size="sm"
                      className="h-8 text-sm"
                    >
                      <Plus className="mr-1.5 h-3.5 w-3.5" />
                      Add
                    </Button>
                  </div>

                  {flightSegments.length > 0 && (
                    <div className="rounded-lg border p-2.5 bg-card">
                      <h4 className="text-md font-semibold text-foreground flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Route className="h-4 w-4 text-primary" />
                          Route Overview
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-6 w-6 p-0"
                          onClick={() =>
                            setIsRouteOverviewExpanded(!isRouteOverviewExpanded)
                          }
                        >
                          {isRouteOverviewExpanded ? (
                            <ChevronUp className="h-4 w-4" />
                          ) : (
                            <ChevronDown className="h-4 w-4" />
                          )}
                        </Button>
                      </h4>
                      {isRouteOverviewExpanded && (
                        <FlightSegmentsVisual segments={flightSegments} />
                      )}
                    </div>
                  )}

                  {flightSegments.map((segment, index) => (
                    <div
                      key={segment.id}
                      className="rounded-lg border p-3 space-y-3 bg-card"
                    >
                      <div className="flex items-center justify-between">
                        <Badge
                          variant="outline"
                          className="text-sm bg-secondary/50"
                        >
                          Segment {index + 1}
                        </Badge>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() => removeFlightSegment(segment.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                      <div className="grid gap-2 grid-cols-2">
                        <div className="space-y-1.5">
                          <Label className="text-sm">Registration Mark *</Label>
                          <Input
                            value={segment.registrationMark}
                            onChange={(e) =>
                              updateFlightSegment(
                                segment.id,
                                "registrationMark",
                                e.target.value
                              )
                            }
                            placeholder="HL-XXXX"
                            className="h-8 text-sm"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-sm">Departure Date *</Label>
                          <DatePickerHybrid
                            value={segment.departureDate}
                            onChange={(dateString) =>
                              updateFlightSegment(
                                segment.id,
                                "departureDate",
                                dateString
                              )
                            }
                            className="h-8 text-sm"
                            placeholder="YYYY-MM-DD"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-sm">Origin *</Label>
                          <Input
                            value={segment.origin}
                            onChange={(e) =>
                              updateFlightSegment(
                                segment.id,
                                "origin",
                                e.target.value
                              )
                            }
                            placeholder="RKSS"
                            className="h-8 text-sm"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-sm">ETD *</Label>
                          <TimePickerHybrid
                            value={segment.etd}
                            onChange={(timeString) =>
                              updateFlightSegment(segment.id, "etd", timeString)
                            }
                            className="h-8 text-sm"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-sm">Destination *</Label>
                          <Input
                            value={segment.destination}
                            onChange={(e) =>
                              updateFlightSegment(
                                segment.id,
                                "destination",
                                e.target.value
                              )
                            }
                            placeholder="RKPC"
                            className="h-8 text-sm"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-sm">ETA *</Label>
                          <TimePickerHybrid
                            value={segment.eta}
                            onChange={(timeString) =>
                              updateFlightSegment(segment.id, "eta", timeString)
                            }
                            className="h-8 text-sm "
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-sm">ETE</Label>
                          <Input
                            value={segment.ete}
                            onChange={(e) =>
                              updateFlightSegment(
                                segment.id,
                                "ete",
                                e.target.value
                              )
                            }
                            placeholder="01:30"
                            className="h-8 text-sm"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-sm">PAX *</Label>
                          <Input
                            type="number"
                            value={segment.pax}
                            onChange={(e) =>
                              updateFlightSegment(
                                segment.id,
                                "pax",
                                Number.parseInt(e.target.value) || 0
                              )
                            }
                            min="0"
                            className="h-8 text-sm"
                          />
                        </div>
                        <div className="space-y-1.5 col-span-2">
                          <Label className="text-sm">Flight Status</Label>
                          <Select
                            value={segment.flightStatus}
                            onValueChange={(value) =>
                              updateFlightSegment(
                                segment.id,
                                "flightStatus",
                                value
                              )
                            }
                          >
                            <SelectTrigger className="h-8 text-sm">
                              <SelectValue>
                                {/* 선택된 값에 따라 아이콘과 텍스트 보여주기 */}
                                <div className="flex items-center gap-2">
                                  {getFlightStatusIcon(segment.flightStatus)}
                                  <span>
                                    {segment.flightStatus
                                      .charAt(0)
                                      .toUpperCase() +
                                      segment.flightStatus.slice(1)}
                                  </span>
                                </div>
                              </SelectValue>
                            </SelectTrigger>
                            <SelectContent>
                              {flightStatuses.map((status) => (
                                <SelectItem key={status} value={status}>
                                  <div className="flex items-center gap-2">
                                    {/* 드롭다운 목록 아이콘 */}
                                    {getFlightStatusIcon(status)}
                                    <span>
                                      {status.charAt(0).toUpperCase() +
                                        status.slice(1)}
                                    </span>
                                  </div>
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    </div>
                  ))}

                  {flightSegments.length === 0 && (
                    <div className="rounded-lg border border-dashed p-8 text-center">
                      <p className="text-md text-muted-foreground">
                        No flight segments added yet
                      </p>
                      <p className="text-sm text-muted-foreground mt-1">
                        Click "Add" to create a flight segment
                      </p>
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="passengers" className="space-y-3 mt-0">
                  <div className="flex items-center justify-between rounded-lg border p-3 bg-muted/30">
                    <div>
                      <h3 className="text-md font-semibold text-foreground">
                        Passenger Information
                      </h3>
                      <p className="text-sm text-muted-foreground mt-0.5">
                        Add passenger details with privacy consent
                      </p>
                    </div>
                    <Button
                      type="button"
                      onClick={addPassenger}
                      size="sm"
                      className="h-8 text-sm"
                    >
                      <Plus className="mr-1.5 h-3.5 w-3.5" />
                      Add
                    </Button>
                  </div>

                  {passengers.map((passenger, index) => (
                    <div
                      key={passenger.id}
                      className="rounded-lg border p-3 space-y-3 bg-card"
                    >
                      <div className="flex items-center justify-between">
                        <Badge
                          variant="outline"
                          className="text-sm bg-secondary/50"
                        >
                          Passenger {index + 1}
                        </Badge>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() => removePassenger(passenger.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                      <div className="grid gap-2 grid-cols-2">
                        <div className="space-y-1.5">
                          <Label className="text-sm">Name *</Label>
                          <Input
                            value={passenger.name}
                            onChange={(e) =>
                              updatePassenger(
                                passenger.id,
                                "name",
                                e.target.value
                              )
                            }
                            placeholder="Full name"
                            className="h-8 text-sm"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-sm">Date of Birth *</Label>
                          <DatePickerHybrid
                            value={passenger.dob}
                            onChange={(dateString) =>
                              updatePassenger(passenger.id, "dob", dateString)
                            }
                            className="h-8 text-sm"
                            placeholder="YYYY-MM-DD"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-sm">Mobile Phone *</Label>
                          <Input
                            value={passenger.phone}
                            onChange={(e) =>
                              updatePassenger(
                                passenger.id,
                                "phone",
                                e.target.value
                              )
                            }
                            placeholder="+82-10-XXXX-XXXX"
                            className="h-8 text-sm"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-sm">Company</Label>
                          <Input
                            value={passenger.company}
                            onChange={(e) =>
                              updatePassenger(
                                passenger.id,
                                "company",
                                e.target.value
                              )
                            }
                            placeholder="Company name"
                            className="h-8 text-sm"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-sm">Position</Label>
                          <Input
                            value={passenger.position}
                            onChange={(e) =>
                              updatePassenger(
                                passenger.id,
                                "position",
                                e.target.value
                              )
                            }
                            placeholder="Job title"
                            className="h-8 text-sm"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-sm">Group Type *</Label>
                          <Select
                            value={passenger.group}
                            onValueChange={(value) =>
                              updatePassenger(passenger.id, "group", value)
                            }
                          >
                            <SelectTrigger className="h-8 text-sm">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="internal">Internal</SelectItem>
                              <SelectItem value="external">External</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-1.5 col-span-2">
                          <Label className="text-sm">Address</Label>
                          <Input
                            value={passenger.address}
                            onChange={(e) =>
                              updatePassenger(
                                passenger.id,
                                "address",
                                e.target.value
                              )
                            }
                            placeholder="Full address"
                            className="h-8 text-sm"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-sm">Data Expiry Date</Label>
                          <DatePickerHybrid
                            value={passenger.dataExpiryDate}
                            onChange={(dateString) =>
                              updatePassenger(
                                passenger.id,
                                "dataExpiryDate",
                                dateString
                              )
                            }
                            className="h-8 text-sm"
                            placeholder="YYYY-MM-DD"
                          />
                        </div>
                        <div className=" flex items-center  gap-3 pt-5">
                          <div className="flex items-center gap-2">
                            <Checkbox
                              id={`privacy-${passenger.id}`}
                              checked={passenger.privacyConsent}
                              onCheckedChange={(
                                checked: boolean | "indeterminate"
                              ) =>
                                updatePassenger(
                                  passenger.id,
                                  "privacyConsent",
                                  checked === true
                                )
                              }
                            />
                            <Label
                              htmlFor={`privacy-${passenger.id}`}
                              className="text-sm font-normal cursor-pointer"
                            >
                              Privacy Consent
                            </Label>
                          </div>
                          <div className="flex items-center gap-2">
                            <Checkbox
                              id={`delete-${passenger.id}`}
                              checked={passenger.deleteFlag}
                              onCheckedChange={(
                                checked: boolean | "indeterminate"
                              ) =>
                                updatePassenger(
                                  passenger.id,
                                  "deleteFlag",
                                  checked === true
                                )
                              }
                            />
                            <Label
                              htmlFor={`delete-${passenger.id}`}
                              className="text-sm font-normal cursor-pointer"
                            >
                              Delete Flag
                            </Label>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </TabsContent>
              </div>
            </ScrollArea>
          </div>
        </Tabs>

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
                Save Reservation
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}

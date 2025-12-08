import { Plane, MapPin, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { FlightSegment } from "../../types/mock-types";

interface FlightSegmentsVisualProps {
  segments: FlightSegment[];
  compact?: boolean;
}

const flightStatusColors: Record<string, string> = {
  confirmed:
    "bg-status-confirmed/15 text-status-confirmed border-status-confirmed/30",
  planned: "bg-status-planned/15 text-status-planned border-status-planned/30",
  "in-flight":
    "bg-status-in-flight/15 text-status-in-flight border-status-in-flight/30",
  finished:
    "bg-status-finished/15 text-status-finished border-status-finished/30",
  canceled:
    "bg-status-canceled/15 text-status-canceled border-status-canceled/30",
  pending: "bg-status-pending/15 text-status-pending border-status-pending/30",
};

export function FlightSegmentsVisual({
  segments,
  compact = false,
}: FlightSegmentsVisualProps) {
  console.log("[v0] FlightSegmentsVisual rendering:", {
    segmentsCount: segments?.length,
    compact,
    segments,
  });

  if (!segments || segments.length === 0) {
    return (
      <div className="flex items-center justify-center py-4 text-sm text-muted-foreground">
        No flight segments
      </div>
    );
  }

  if (compact) {
    return (
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {segments.map((segment, index) => (
          <div key={segment.id} className="flex items-center gap-2 shrink-0">
            {/* Origin */}
            <div className="flex flex-col items-center gap-1 rounded-lg bg-muted px-3 py-2 min-w-[80px]">
              <MapPin className="h-3.5 w-3.5 text-primary" />
              <span className="text-xs font-mono font-bold">
                {segment.origin}
              </span>
              <span className="text-[10px] text-muted-foreground">
                {segment.etd}
              </span>
            </div>

            {/* Arrow with flight info */}
            <div className="flex flex-col items-center gap-0.5 px-2">
              <Plane className="h-4 w-4 text-muted-foreground rotate-90" />
              <span className="text-[10px] text-muted-foreground whitespace-nowrap">
                {segment.ete}
              </span>
            </div>

            {/* Destination */}
            <div className="flex flex-col items-center gap-1 rounded-lg bg-muted px-3 py-2 min-w-[80px]">
              <MapPin className="h-3.5 w-3.5 text-primary" />
              <span className="text-xs font-mono font-bold">
                {segment.destination}
              </span>
              <span className="text-[10px] text-muted-foreground">
                {segment.eta}
              </span>
            </div>

            {/* Connector to next segment */}
            {index < segments.length - 1 && (
              <div className="flex items-center px-1">
                <div className="h-px w-4 bg-border" />
              </div>
            )}
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {segments.map((segment, index) => (
        <div key={segment.id} className="relative">
          {/* Segment Card */}
          <div className="rounded border border-border bg-card p-2 shadow-sm">
            <div className="flex items-start justify-between gap-2">
              {/* Left: Route Info */}
              <div className="flex-1 space-y-1.5">
                {/* Route */}
                <div className="flex items-center gap-1.5">
                  <div className="flex items-center gap-1.5 rounded bg-muted px-2 py-1">
                    <MapPin className="h-3.5 w-3.5 text-primary" />
                    <span className="font-mono text-xs font-bold">
                      {segment.origin}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 flex-1">
                    <div className="h-px flex-1 bg-border" />
                    <Plane className="h-3.5 w-3.5 text-muted-foreground rotate-45" />
                    <div className="h-px flex-1 bg-border" />
                  </div>
                  <div className="flex items-center gap-1.5 rounded bg-muted px-2 py-1">
                    <MapPin className="h-3.5 w-3.5 text-primary" />
                    <span className="font-mono text-xs font-bold">
                      {segment.destination}
                    </span>
                  </div>
                </div>

                {/* Details */}
                <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
                  <div className="flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    <span>ETD: {segment.etd}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    <span>ETA: {segment.eta}</span>
                  </div>
                  <div>
                    <span className="font-medium text-foreground">
                      {segment.ete}
                    </span>{" "}
                    flight
                  </div>
                  <div>
                    <span className="font-medium text-foreground">
                      {segment.pax}
                    </span>{" "}
                    pax
                  </div>
                </div>
              </div>

              {/* Right: Status & Aircraft */}
              <div className="flex flex-col items-end gap-1">
                <Badge
                  variant="outline"
                  className={`text-[10px] py-0 px-1.5 ${
                    flightStatusColors[segment.flightStatus] || ""
                  }`}
                >
                  {segment.flightStatus}
                </Badge>
                <div className="text-[10px] text-muted-foreground">
                  AC:{" "}
                  <span className="font-mono font-medium text-foreground">
                    {segment.registrationMark}
                  </span>
                </div>
                <div className="text-[10px] text-muted-foreground">
                  {segment.departureDate}
                </div>
              </div>
            </div>
          </div>

          {/* Connector Line to Next Segment */}
          {index < segments.length - 1 && (
            <div className="flex justify-center py-1">
              <div className="flex flex-col items-center gap-0.5">
                <div className="h-2 w-px bg-border" />
                <div className="rounded-full bg-muted p-0.5">
                  <Plane className="h-2.5 w-2.5 text-muted-foreground rotate-135" />
                </div>
                <div className="h-2 w-px bg-border" />
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

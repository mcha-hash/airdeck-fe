import { ChevronDown, Plane, MapPin, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { FlightSegment } from "../../types/mock-types";

interface FlightSegmentsVisualProps {
  segments: FlightSegment[];
  compact?: boolean;
}

const flightStatusColors: Record<string, string> = {
  confirmed: "bg-primary/15 text-primary border-primary/30",
  planned:
    "bg-secondary/15 text-secondary-foreground border-secondary-foreground/30",
  "in-flight": "bg-accent/15 text-accent border-accent/30",
  finished: "bg-primary/15 text-primary border-primary/30",
  canceled: "bg-destructive/15 text-destructive border-destructive/30",
  pending: "bg-muted/15 text-muted-foreground border-muted-foreground/30",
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
            <div className="flex flex-col items-center gap-1 rounded-lg bg-muted px-3 py-2 w-[80px] shrink-0">
              <MapPin className="h-3.5 w-3.5 text-primary" />
              <span className="text-xs font-bold truncate w-full text-center ">
                {segment.origin}
              </span>
              <span className="text-xs text-muted-foreground">
                {segment.etd}
              </span>
            </div>

            {/* Arrow with flight info */}
            <div className="flex flex-col items-center gap-0.5 px-2 shrink-0">
              <Plane className="h-4 w-4 text-muted-foreground rotate-90" />
              <span className="text-xs text-muted-foreground whitespace-nowrap">
                {segment.ete}
              </span>
            </div>

            {/* Destination */}
            <div className="flex flex-col items-center gap-1 rounded-lg bg-muted px-3 py-2 w-[80px] shrink-0">
              <MapPin className="h-3.5 w-3.5 text-primary" />
              <span className="text-xs font-bold truncate w-full text-center">
                {segment.destination}
              </span>
              <span className="text-xs text-muted-foreground">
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
    <div className="space-y-0 pt-2">
      {segments.map((segment, index) => (
        <div key={segment.id} className="relative">
          {/* Segment Card */}
          <div className="rounded border border-border bg-card p-2 shadow-sm">
            <div className="flex items-stretch justify-between gap-4 ">
              {/* Left: Route Info */}
              <div className="flex-1 flex flex-col justify-between">
                {/* Route */}
                <div className="flex items-center gap-1.5">
                  <div className="flex items-center gap-1.5 rounded bg-muted px-2 py-1 shrink-0 w-[100px] ">
                    <MapPin className="h-3.5 w-3.5 text-primary shrink-0" />
                    <span className="text-xs font-bold truncate">
                      {segment.origin}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 flex-1">
                    <div className="h-px flex-1 bg-border" />
                    <Plane className="h-3.5 w-3.5 text-muted-foreground rotate-45 shrink-0" />
                    <div className="h-px flex-1 bg-border" />
                  </div>
                  <div className="flex items-center gap-1.5 rounded bg-muted px-2 py-1 shrink-0 w-[100px]">
                    <MapPin className="h-3.5 w-3.5 text-primary shrink-0" />
                    <span
                      className="
                    text-xs font-bold truncate"
                    >
                      {segment.destination}
                    </span>
                  </div>
                </div>

                {/* Details */}
                <div className="flex items-center gap-4 text-xs text-muted-foreground">
                  <div className="flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    <span>ETD {segment.etd}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    <span>ETA {segment.eta}</span>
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
              <div className="flex flex-col items-end justify-between gap-1 shrink-0 w-[100px]">
                <Badge
                  variant="outline"
                  className={`text-xs py-0 px-1.5 ${
                    flightStatusColors[segment.flightStatus] || ""
                  }`}
                >
                  {segment.flightStatus}
                </Badge>
                <div className="text-xs text-muted-foreground w-full flex items-center justify-end gap-1">
                  <span>AC:</span>
                  <span
                    className="font-medium text-foreground truncate min-w-0 max-w-full"
                    title={segment.registrationMark}
                  >
                    {segment.registrationMark}
                  </span>
                </div>
                <div className="text-xs text-muted-foreground">
                  {segment.departureDate}
                </div>
              </div>
            </div>
          </div>

          {/* Connector Line to Next Segment */}
          {index < segments.length - 1 && (
            <div className="flex justify-center py-0">
              <div className="flex flex-col items-center gap-0.5">
                <div className="h-1 w-px bg-border" />
                <div className="rounded-full bg-muted p-0.5">
                  <ChevronDown className="h-2.5 w-2.5 text-muted-foreground" />
                </div>
                <div className="h-1 w-px bg-border" />
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

"use client";

import { useReverseGeocode } from "@/hooks/use-reverse-geocode";
import { useLanguage } from "@/components/layout/language-provider";

interface WaypointAddressCellProps {
  latitude: number | undefined;
  longitude: number | undefined;
}

export function WaypointAddressCell({
  latitude,
  longitude,
}: WaypointAddressCellProps) {
  const { lang } = useLanguage();
  const { data, isLoading, isError } = useReverseGeocode(
    latitude,
    longitude,
    lang,
  );

  if (typeof latitude !== "number" || typeof longitude !== "number") {
    return <span className="text-muted-foreground">-</span>;
  }
  if (isLoading) {
    return <span className="text-muted-foreground">…</span>;
  }
  if (isError || !data?.address) {
    return <span className="text-muted-foreground">-</span>;
  }
  return (
    <span className="truncate block" title={data.address}>
      {data.address}
    </span>
  );
}

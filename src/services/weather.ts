import { useQuery } from "@tanstack/react-query";

const TZ = "Asia/Seoul";

export interface HourlyWeatherPoint {
  hour: number; // 0..23 (Asia/Seoul)
  temperature: number; // °C
  precipitation: number; // mm
}

interface OpenMeteoResponse {
  hourly?: {
    time?: string[];
    temperature_2m?: number[];
    precipitation?: number[];
  };
}

export const weatherKeys = {
  all: ["weather"] as const,
  point: (lat: number, lon: number, date: string) =>
    [...weatherKeys.all, lat, lon, date] as const,
};

async function fetchHourly(
  lat: number,
  lon: number,
  date: string
): Promise<HourlyWeatherPoint[]> {
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", String(lat));
  url.searchParams.set("longitude", String(lon));
  url.searchParams.set("hourly", "temperature_2m,precipitation");
  url.searchParams.set("timezone", TZ);
  url.searchParams.set("start_date", date);
  url.searchParams.set("end_date", date);

  const res = await fetch(url.toString());
  if (!res.ok) throw new Error(`Open-Meteo ${res.status}`);
  const data = (await res.json()) as OpenMeteoResponse;

  const times = data.hourly?.time ?? [];
  const temps = data.hourly?.temperature_2m ?? [];
  const precs = data.hourly?.precipitation ?? [];

  return times.map((t, i) => {
    const time = t.split("T")[1] ?? "00:00";
    const hour = Number.parseInt(time.slice(0, 2), 10) || 0;
    return {
      hour,
      temperature: temps[i] ?? 0,
      precipitation: precs[i] ?? 0,
    };
  });
}

export function useHourlyWeather(lat: number, lon: number, date: string) {
  return useQuery({
    queryKey: weatherKeys.point(lat, lon, date),
    queryFn: () => fetchHourly(lat, lon, date),
    staleTime: 10 * 60_000,
    gcTime: 30 * 60_000,
  });
}

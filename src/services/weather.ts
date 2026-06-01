import { useQuery } from "@tanstack/react-query";

const TZ = "Asia/Seoul";

export interface HourlyWeatherPoint {
  hour: number; // 0..23 (Asia/Seoul)
  temperature: number; // °C
  precipitation: number; // mm
}

export interface HourlyWeatherResult {
  points: HourlyWeatherPoint[];
  sunrise: string | null; // "HH:mm" (Asia/Seoul) — null 이면 미제공
  sunset: string | null; // "HH:mm" (Asia/Seoul)
}

interface OpenMeteoResponse {
  hourly?: {
    time?: string[];
    temperature_2m?: number[];
    precipitation?: number[];
  };
  daily?: {
    sunrise?: string[];
    sunset?: string[];
  };
}

export const weatherKeys = {
  all: ["weather"] as const,
  point: (lat: number, lon: number, date: string) =>
    [...weatherKeys.all, lat, lon, date] as const,
};

// Open-Meteo daily.sunrise/sunset 은 timezone 파라미터가 명시된 경우
// "YYYY-MM-DDTHH:mm" 형식. 시각부만 떼서 "HH:mm" 반환.
function extractClockTime(iso?: string): string | null {
  if (!iso) return null;
  const time = iso.split("T")[1];
  if (!time) return null;
  return time.slice(0, 5);
}

async function fetchHourly(
  lat: number,
  lon: number,
  date: string
): Promise<HourlyWeatherResult> {
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", String(lat));
  url.searchParams.set("longitude", String(lon));
  url.searchParams.set("hourly", "temperature_2m,precipitation");
  url.searchParams.set("daily", "sunrise,sunset");
  url.searchParams.set("timezone", TZ);
  url.searchParams.set("start_date", date);
  url.searchParams.set("end_date", date);

  const res = await fetch(url.toString());
  if (!res.ok) throw new Error(`Open-Meteo ${res.status}`);
  const data = (await res.json()) as OpenMeteoResponse;

  const times = data.hourly?.time ?? [];
  const temps = data.hourly?.temperature_2m ?? [];
  const precs = data.hourly?.precipitation ?? [];

  const points: HourlyWeatherPoint[] = times.map((t, i) => {
    const time = t.split("T")[1] ?? "00:00";
    const hour = Number.parseInt(time.slice(0, 2), 10) || 0;
    return {
      hour,
      temperature: temps[i] ?? 0,
      precipitation: precs[i] ?? 0,
    };
  });

  return {
    points,
    sunrise: extractClockTime(data.daily?.sunrise?.[0]),
    sunset: extractClockTime(data.daily?.sunset?.[0]),
  };
}

export function useHourlyWeather(lat: number, lon: number, date: string) {
  return useQuery({
    queryKey: weatherKeys.point(lat, lon, date),
    queryFn: () => fetchHourly(lat, lon, date),
    staleTime: 10 * 60_000,
    gcTime: 30 * 60_000,
  });
}

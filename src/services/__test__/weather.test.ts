// weather.ts 의 METAR/TAF·aipErrorReason·fetchAipSources 는 weather-aip.test.ts 에서 이미 다룬다.
// 이 파일은 나머지 미검증 영역 — 시간별 예보(hourly/batch), 바람격자(grid), 구조화 NOTAM(location/fir/route),
// kstDateTime, 캐시 키 팩토리들을 다룬다.
import {
  fetchHourly,
  fetchHourlyBatch,
  useForecastGrid,
  fetchAipNotam,
  fetchNotamRoute,
  kstDateTime,
  weatherKeys,
  forecastGridKeys,
  aipNotamKeys,
  notamRouteKeys,
  externalWeatherKeys,
} from "@/services/weather";
import { ApiError } from "@/lib/api/types";

const getMock = jest.fn();
const postMock = jest.fn();

jest.mock("@/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => getMock(...args),
    post: (...args: unknown[]) => postMock(...args),
  },
}));

// fetchForecastGrid 는 모듈 비공개(export 되지 않음) — useForecastGrid 가 useQuery 에 넘기는
// queryFn 을 그대로 호출해서 검증한다. useQuery 를 "옵션 객체를 그대로 반환"으로 목킹하면
// React 렌더 컨텍스트 없이도 queryFn 을 꺼내 실행할 수 있다.
jest.mock("@tanstack/react-query", () => ({
  useQuery: (opts: unknown) => opts,
  keepPreviousData: "keepPreviousData",
}));

interface GridQueryOpts {
  queryFn: () => Promise<{
    cells: {
      lat: number;
      lon: number;
      speed: number[];
      dir: number[];
      precip: number[];
    }[];
  }>;
}

beforeEach(() => {
  getMock.mockReset();
  postMock.mockReset();
});

describe("fetchHourly", () => {
  test("GET /api/v1/aip/weather/hourly — latitude/longitude/date 쿼리", async () => {
    getMock.mockResolvedValue({
      hourly: [
        {
          time: "2026-07-30T09:00",
          temperature: 23.4,
          precipitation: 0,
          windSpeed: 8.5,
          windDirection: 270,
          windGusts: 14.2,
        },
      ],
      sunrise: "05:11",
      sunset: "19:56",
    });

    const r = await fetchHourly(37.5665, 126.978, "2026-07-30");

    expect(getMock).toHaveBeenCalledWith("/api/v1/aip/weather/hourly", {
      query: { latitude: 37.5665, longitude: 126.978, date: "2026-07-30" },
      skipErrorToast: true,
    });
    expect(r.points).toEqual([
      {
        hour: 9,
        temperature: 23.4,
        precipitation: 0,
        windSpeed: 8.5,
        windDirection: 270,
        windGust: 14.2,
      },
    ]);
    expect(r.sunrise).toBe("05:11");
    expect(r.sunset).toBe("19:56");
  });

  test("time 필드가 없으면 hour=0 으로 방어(파싱 실패해도 throw 하지 않음)", async () => {
    getMock.mockResolvedValue({ hourly: [{ temperature: 1 }] });
    const r = await fetchHourly(0, 0, "2026-07-30");
    expect(r.points[0].hour).toBe(0);
  });

  test("hourly/sunrise/sunset 미제공 시 빈 배열/null 로 정규화", async () => {
    getMock.mockResolvedValue({});
    const r = await fetchHourly(0, 0, "2026-07-30");
    expect(r.points).toEqual([]);
    expect(r.sunrise).toBeNull();
    expect(r.sunset).toBeNull();
  });
});

describe("fetchHourlyBatch", () => {
  test("지점 없으면 apiClient 호출 없이 빈 결과", async () => {
    const r = await fetchHourlyBatch([], "2026-07-30");
    expect(r).toEqual({ data: {}, failed: {} });
    expect(getMock).not.toHaveBeenCalled();
  });

  test("여러 지점을 code 별로 병렬 조회해 data 에 매핑", async () => {
    getMock
      .mockResolvedValueOnce({ hourly: [], sunrise: "05:00", sunset: "19:00" })
      .mockResolvedValueOnce({ hourly: [], sunrise: "05:10", sunset: "19:10" });

    const r = await fetchHourlyBatch(
      [
        { code: "RKSS", lat: 1, lon: 1 },
        { code: "RKSW", lat: 2, lon: 2 },
      ],
      "2026-07-30"
    );

    expect(getMock).toHaveBeenCalledTimes(2);
    expect(r.data.RKSS.sunrise).toBe("05:00");
    expect(r.data.RKSW.sunrise).toBe("05:10");
    expect(r.failed).toEqual({});
  });

  test("한 지점 실패는 failed 에 사유와 함께 담기고 나머지 조회는 막지 않는다(allSettled)", async () => {
    getMock
      .mockResolvedValueOnce({ hourly: [] })
      .mockRejectedValueOnce(
        new ApiError(503, "게이트웨이 문구", { message: "KMA 수집 실패" })
      );

    const r = await fetchHourlyBatch(
      [
        { code: "RKSS", lat: 1, lon: 1 },
        { code: "RKSW", lat: 2, lon: 2 },
      ],
      "2026-07-30"
    );

    expect(Object.keys(r.data)).toEqual(["RKSS"]);
    expect(r.failed).toEqual({ RKSW: "KMA 수집 실패" });
  });

  test("좌표(소수 4자리)가 같은 지점은 1회만 호출하고 결과를 각 code 에 되돌린다", async () => {
    getMock.mockResolvedValueOnce({
      hourly: [],
      sunrise: "05:20",
      sunset: "19:20",
    });

    // mid:A>B / mid:B>A — 평균 좌표라 순서 무관하게 동일 지점.
    const r = await fetchHourlyBatch(
      [
        { code: "mid:A>B", lat: 37.48856, lon: 127.08564 },
        { code: "mid:B>A", lat: 37.48856, lon: 127.08564 },
        { code: "HX049", lat: 37.4886, lon: 127.0856 },
      ],
      "2026-07-30"
    );

    expect(getMock).toHaveBeenCalledTimes(1);
    expect(r.data["mid:A>B"].sunrise).toBe("05:20");
    expect(r.data["mid:B>A"].sunrise).toBe("05:20");
    expect(r.data.HX049.sunrise).toBe("05:20");
  });

  test("같은 좌표 지점이 실패하면 그 좌표를 쓰는 모든 code 가 동일 사유로 failed 에 담긴다", async () => {
    getMock.mockRejectedValueOnce(
      new ApiError(503, "게이트웨이 문구", { message: "일일 한도 초과" })
    );

    const r = await fetchHourlyBatch(
      [
        { code: "HS01", lat: 37.4886, lon: 127.0856 },
        { code: "HX049", lat: 37.4886, lon: 127.0856 },
      ],
      "2026-07-30"
    );

    expect(getMock).toHaveBeenCalledTimes(1);
    expect(r.failed).toEqual({
      HS01: "일일 한도 초과",
      HX049: "일일 한도 초과",
    });
  });
});

describe("fetchForecastGrid (useForecastGrid 의 queryFn 을 통해 검증) — level/wind/precip 파라미터 변환", () => {
  test("level=null && precip=false 면 apiClient 호출 없이 빈 셀 반환(가드)", async () => {
    const opts = useForecastGrid(
      [126.9, 37.3, 127.0, 37.6],
      "2026-07-30",
      null,
      false,
      2,
      true
    ) as unknown as GridQueryOpts;
    const r = await opts.queryFn();
    expect(r.cells).toEqual([]);
    expect(getMock).not.toHaveBeenCalled();
  });

  test("level 지정 시 — 언더스코어 없는 levelParam('10m')로 변환 + wind=true", async () => {
    getMock.mockResolvedValue([]);
    const opts = useForecastGrid(
      [126.9, 37.3, 127.0, 37.6],
      "2026-07-30",
      "agl10",
      false,
      2,
      true
    ) as unknown as GridQueryOpts;
    await opts.queryFn();

    expect(getMock).toHaveBeenCalledWith(
      "/api/v1/aip/weather/grid",
      expect.objectContaining({
        query: expect.objectContaining({
          date: "2026-07-30",
          level: "10m",
          wind: true,
          precip: false,
        }),
        skipErrorToast: true,
      })
    );
  });

  test("850hPa 레벨 — levelParam 도 hPa 접미사를 그대로 보존", async () => {
    getMock.mockResolvedValue([]);
    const opts = useForecastGrid(
      [126.9, 37.3, 127.0, 37.6],
      "2026-07-30",
      "p850",
      false,
      2,
      true
    ) as unknown as GridQueryOpts;
    await opts.queryFn();
    const call = getMock.mock.calls[0][1] as { query: { level: string } };
    expect(call.query.level).toBe("850hPa");
  });

  test("precip 단독(level=null) — wind=false, level 쿼리는 undefined", async () => {
    getMock.mockResolvedValue([]);
    const opts = useForecastGrid(
      [126.9, 37.3, 127.0, 37.6],
      "2026-07-30",
      null,
      true,
      2,
      true
    ) as unknown as GridQueryOpts;
    await opts.queryFn();
    const call = getMock.mock.calls[0][1] as {
      query: { level?: string; wind: boolean; precip: boolean };
    };
    expect(call.query.wind).toBe(false);
    expect(call.query.precip).toBe(true);
    expect(call.query.level).toBeUndefined();
  });

  test("응답(open-meteo passthrough) 을 시각 인덱스 기준으로 파싱 — hour=time 의 HH 부분", async () => {
    getMock.mockResolvedValue([
      {
        latitude: 37.3,
        longitude: 126.9,
        hourly: {
          time: ["2026-07-30T09:00", "2026-07-30T10:00"],
          wind_speed_10m: [5, 6],
          wind_direction_10m: [100, 110],
        },
      },
    ]);
    const opts = useForecastGrid(
      [126.9, 37.3, 127.0, 37.6],
      "2026-07-30",
      "agl10",
      false,
      2,
      true
    ) as unknown as GridQueryOpts;
    const r = await opts.queryFn();
    expect(r.cells).toHaveLength(1);
    expect(r.cells[0].speed[9]).toBe(5);
    expect(r.cells[0].speed[10]).toBe(6);
    expect(r.cells[0].dir[9]).toBe(100);
  });

  test("단일 객체(배열 아님) 응답도 배열로 감싸 동일하게 처리", async () => {
    getMock.mockResolvedValue({
      latitude: 37.3,
      longitude: 126.9,
      hourly: { time: ["2026-07-30T09:00"], wind_speed_10m: [5], wind_direction_10m: [100] },
    });
    const opts = useForecastGrid(
      [126.9, 37.3, 127.0, 37.6],
      "2026-07-30",
      "agl10",
      false,
      2,
      true
    ) as unknown as GridQueryOpts;
    const r = await opts.queryFn();
    expect(r.cells).toHaveLength(1);
  });

  test("speed/precip 이 모두 빈 지점(파싱 실패)은 결과에서 제외", async () => {
    getMock.mockResolvedValue([
      { latitude: 0, longitude: 0, hourly: { time: [] } },
    ]);
    const opts = useForecastGrid(
      [126.9, 37.3, 127.0, 37.6],
      "2026-07-30",
      "agl10",
      false,
      2,
      true
    ) as unknown as GridQueryOpts;
    const r = await opts.queryFn();
    expect(r.cells).toEqual([]);
  });
});

describe("fetchAipNotam", () => {
  test("GET /api/v1/aip/notam — location/fir 쿼리 전달", async () => {
    getMock.mockResolvedValue([]);
    await fetchAipNotam({ location: "RKSI" });
    expect(getMock).toHaveBeenCalledWith("/api/v1/aip/notam", {
      query: { location: "RKSI" },
      skipErrorToast: true,
    });
  });

  test("fir 단독 조회", async () => {
    getMock.mockResolvedValue([]);
    await fetchAipNotam({ fir: "RKRR" });
    expect(getMock).toHaveBeenCalledWith("/api/v1/aip/notam", {
      query: { fir: "RKRR" },
      skipErrorToast: true,
    });
  });
});

describe("fetchNotamRoute", () => {
  test("POST /api/v1/aip/notam/route — date/corridorNm/points body", async () => {
    postMock.mockResolvedValue([]);
    const points = [
      { code: "RKSS", latitude: 37.5, longitude: 126.9 },
      { code: "RKSW", latitude: 37.3, longitude: 127.0 },
    ];
    await fetchNotamRoute({ date: "2026-07-28", corridorNm: 30, points });
    expect(postMock).toHaveBeenCalledWith(
      "/api/v1/aip/notam/route",
      { date: "2026-07-28", corridorNm: 30, points },
      { skipErrorToast: true }
    );
  });
});

describe("kstDateTime", () => {
  test("date + HH:mm → 오프셋 없는 로컬 표기(Date 객체 미경유)", () => {
    expect(kstDateTime("2026-07-28", "09:00")).toBe("2026-07-28T09:00");
  });

  test("HH:mm:ss 도 시:분까지만 취해서 조합", () => {
    expect(kstDateTime("2026-07-28", "09:00:30")).toBe("2026-07-28T09:00");
  });

  test("date 또는 time 누락 시 undefined", () => {
    expect(kstDateTime(undefined, "09:00")).toBeUndefined();
    expect(kstDateTime("2026-07-28", undefined)).toBeUndefined();
  });

  test("time 형식이 HH:mm 이 아니면 undefined", () => {
    expect(kstDateTime("2026-07-28", "9am")).toBeUndefined();
  });
});

describe("캐시 키 팩토리", () => {
  test("weatherKeys.point — 좌표+날짜 조합", () => {
    expect(weatherKeys.point(37.5, 127.0, "2026-07-30")).toEqual([
      "weather",
      37.5,
      127.0,
      "2026-07-30",
    ]);
  });

  test("weatherKeys.batch — 코드 집합은 순서 무관(정렬)", () => {
    expect(weatherKeys.batch(["RKSW", "RKSS"], "2026-07-30")).toEqual(
      weatherKeys.batch(["RKSS", "RKSW"], "2026-07-30")
    );
  });

  test("forecastGridKeys.grid — bbox 소수 3자리 고정 + level/precip 라벨", () => {
    const k = forecastGridKeys.grid(
      [126.9, 37.3, 127.1, 37.6],
      "2026-07-30",
      "agl10",
      true,
      4
    );
    expect(k).toEqual([
      "forecast-grid",
      "126.900,37.300,127.100,37.600",
      "2026-07-30",
      "agl10",
      "precip",
      4,
    ]);
  });

  test("forecastGridKeys.grid — bbox=null 은 'none'", () => {
    const k = forecastGridKeys.grid(null, "2026-07-30", null, false, 4);
    expect(k[1]).toBe("none");
    expect(k[3]).toBe("none");
    expect(k[4]).toBe("noprecip");
  });

  test("aipNotamKeys — fir/location 분리", () => {
    expect(aipNotamKeys.fir("RKRR")).toEqual(["aip-notam", "fir", "RKRR"]);
    expect(aipNotamKeys.location("RKSI")).toEqual([
      "aip-notam",
      "loc",
      "RKSI",
    ]);
  });

  test("notamRouteKeys.route — points 는 객체 참조가 달라도 좌표·시각이 같으면 동일 키", () => {
    const p1 = [{ code: "RKSS", latitude: 37.5, longitude: 126.9 }];
    const p2 = [{ code: "RKSS", latitude: 37.5, longitude: 126.9 }];
    expect(notamRouteKeys.route("2026-07-28", 30, p1)).toEqual(
      notamRouteKeys.route("2026-07-28", 30, p2)
    );
  });

  test("externalWeatherKeys — icaoCode+dataType 로 구분", () => {
    expect(externalWeatherKeys.metarTaf("RKSI", "METAR")).toEqual([
      "external-weather",
      "RKSI",
      "METAR",
    ]);
  });
});

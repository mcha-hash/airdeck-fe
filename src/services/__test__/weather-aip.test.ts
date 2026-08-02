import {
  fetchAirportWeather,
  fetchAipSources,
  externalWeatherKeys,
  aipErrorReason,
} from "@/services/weather";
import { ApiError } from "@/lib/api/types";

const getMock = jest.fn();

jest.mock("@/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => getMock(...args),
  },
}));

beforeEach(() => {
  getMock.mockReset();
});

// sync-api 2026-07-30 — /external/weather 폐기 → /aip/metar/{icao} · /aip/taf/{icao} 분리.
// 두 DTO 의 원문 필드명이 비대칭(METAR=msgText, TAF=rawText)이라 정규화 계층이 핵심.
describe("fetchAirportWeather — AIP endpoint 이관", () => {
  test("METAR — /aip/metar/{icao} 를 호출하고 msgText 를 원문으로 읽는다", async () => {
    getMock.mockResolvedValue({
      icao: "RKSI",
      msgText: "METAR RKSI 300500Z 09006KT 9999 FEW030 24/19 Q1008 NOSIG=",
      issueTime: "2026-07-30T05:00:00",
    });

    const r = await fetchAirportWeather("RKSI", "METAR");

    expect(getMock).toHaveBeenCalledWith("/api/v1/aip/metar/RKSI", {
      skipErrorToast: true,
    });
    expect(r.rawText).toContain("METAR RKSI");
    expect(r.dataType).toBe("METAR");
    expect(r.icaoCode).toBe("RKSI");
    expect(r.observedAt).toBe("2026-07-30T05:00:00");
  });

  test("TAF — /aip/taf/{icao} 를 호출하고 rawText 를 원문으로 읽는다", async () => {
    getMock.mockResolvedValue({
      icao: "RKSI",
      rawText: "TAF RKSI 300500Z 3006/3106 10008KT 9999 SCT030=",
      issueTime: "2026-07-30T05:00:00",
    });

    const r = await fetchAirportWeather("RKSI", "TAF");

    expect(getMock).toHaveBeenCalledWith("/api/v1/aip/taf/RKSI", {
      skipErrorToast: true,
    });
    expect(r.rawText).toContain("TAF RKSI");
    expect(r.dataType).toBe("TAF");
  });

  test("METAR 응답에 rawText 가 있어도 msgText 가 없으면 null — 필드 혼동 방지", async () => {
    getMock.mockResolvedValue({ icao: "RKSI", rawText: "이건 TAF 필드" });
    const r = await fetchAirportWeather("RKSI", "METAR");
    expect(r.rawText).toBeNull();
  });

  test("빈 응답이어도 throw 하지 않고 rawText=null 로 정규화", async () => {
    getMock.mockResolvedValue({});
    const r = await fetchAirportWeather("RKSS", "TAF");
    expect(r.rawText).toBeNull();
    expect(r.observedAt).toBeNull();
  });

  test("icao 는 URL 인코딩된다", async () => {
    getMock.mockResolvedValue({});
    await fetchAirportWeather("RK SI", "METAR");
    expect(getMock).toHaveBeenCalledWith("/api/v1/aip/metar/RK%20SI", {
      skipErrorToast: true,
    });
  });

  test("503(AIP_503) 은 그대로 전파 — 호출부가 사유를 표시한다", async () => {
    getMock.mockRejectedValue(new Error("KMA 수집 실패: 연결 시간 초과"));
    await expect(fetchAirportWeather("RKSI", "METAR")).rejects.toThrow(
      "KMA 수집 실패",
    );
  });
});

// apiClient 는 502/503/504 를 게이트웨이 장애로 보고 body 파싱 전에 message 를 고정 문구로
// 덮어쓴다(lib/api/client.ts extractErrorMessage). 그래서 사유는 body 에서만 건질 수 있다.
describe("aipErrorReason — 503 사유는 message 가 아니라 body 에서 읽는다", () => {
    const GATEWAY_MSG = "서버에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.";

  test("503 의 message 가 게이트웨이 문구로 덮여도 body.message 의 실제 사유를 되살린다", () => {
    const err = new ApiError(503, GATEWAY_MSG, {
      code: "AIP_503",
      message: "KMA 수집 실패: connect timed out (대상 RKSI)",
    });
    expect(aipErrorReason(err)).toBe(
      "KMA 수집 실패: connect timed out (대상 RKSI)",
    );
    // 회귀 방지 — 게이트웨이 문구가 그대로 노출되면 안 된다.
    expect(aipErrorReason(err)).not.toBe(GATEWAY_MSG);
  });

  test("BE 공통 래퍼 { error: { message } } 형태도 지원", () => {
    const err = new ApiError(503, GATEWAY_MSG, {
      error: { code: "AIP_503", message: "해당 공항 TAF 미발행" },
    });
    expect(aipErrorReason(err)).toBe("해당 공항 TAF 미발행");
  });

  test("body 가 문자열이면 그대로 사용", () => {
    expect(aipErrorReason(new ApiError(503, GATEWAY_MSG, "NOAA 응답 없음"))).toBe(
      "NOAA 응답 없음",
    );
  });

  test("사유가 없으면 undefined — 화면은 '정보 없음' 만 표시", () => {
    expect(aipErrorReason(new ApiError(503, GATEWAY_MSG, null))).toBeUndefined();
    expect(aipErrorReason(new ApiError(503, GATEWAY_MSG, {}))).toBeUndefined();
    expect(aipErrorReason(new Error("네트워크 오류"))).toBeUndefined();
    expect(aipErrorReason(undefined)).toBeUndefined();
  });
});

describe("externalWeatherKeys", () => {
  test("icaoCode 와 dataType 이 모두 캐시 키에 포함", () => {
    expect(externalWeatherKeys.metarTaf("RKSI", "METAR")).not.toEqual(
      externalWeatherKeys.metarTaf("RKSI", "TAF"),
    );
    expect(externalWeatherKeys.metarTaf("RKSI", "METAR")).not.toEqual(
      externalWeatherKeys.metarTaf("RKSS", "METAR"),
    );
  });
});

describe("fetchAipSources", () => {
  test("/aip/sources 를 skipErrorToast 로 호출", async () => {
    getMock.mockResolvedValue([
      { source: "KMA_METAR", status: "DOWN", lastFailureReason: "timeout" },
    ]);
    const r = await fetchAipSources();
    expect(getMock).toHaveBeenCalledWith("/api/v1/aip/sources", {
      skipErrorToast: true,
    });
    expect(r[0].status).toBe("DOWN");
  });
});

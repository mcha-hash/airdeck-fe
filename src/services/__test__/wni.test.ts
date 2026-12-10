import { apiClient } from "@/lib/api/client";
import {
  fetchWniDashboard,
  fetchWniHeliportLowLevel,
  fetchWniUpperHazard,
  fetchWniVerticalSection,
  wniKeys,
} from "../wni";

jest.mock("@/lib/api/client", () => ({
  apiClient: { get: jest.fn() },
}));

const get = apiClient.get as jest.Mock;

describe("wniKeys", () => {
  test("모든 키는 wni 도메인 아래에 있다", () => {
    expect(wniKeys.dashboard("2026-12-10")).toEqual(["wni", "dashboard", "2026-12-10"]);
    expect(wniKeys.briefing("id-1")).toEqual(["wni", "briefing", "id-1"]);
    expect(wniKeys.heliportLowLevel("HX040")).toEqual(["wni", "heliport-low-level", "HX040"]);
    expect(wniKeys.upperHazard("turb", "stf")).toEqual(["wni", "upper-hazard", "turb", "stf"]);
  });
});

describe("wni fetch 함수 — 백엔드 경로만 부른다", () => {
  beforeEach(() => get.mockReset().mockResolvedValue({}));

  test("dashboard 는 date 를 쿼리로 넘긴다", async () => {
    await fetchWniDashboard("2026-12-10");
    expect(get).toHaveBeenCalledWith("/api/v1/aip/wni/dashboard", {
      skipErrorToast: true,
      query: { date: "2026-12-10" },
    });
  });

  test("vertical-section 은 스케줄 ID 를 경로에, 선택 값을 쿼리에 넣는다", async () => {
    await fetchWniVerticalSection("ea39ec92", { stepM: 150 });
    expect(get).toHaveBeenCalledWith(
      "/api/v1/aip/wni/schedules/ea39ec92/vertical-section",
      { skipErrorToast: true, query: { stepM: 150 } },
    );
  });

  test("헬리포트 코드는 경로에 인코딩해 넣는다", async () => {
    await fetchWniHeliportLowLevel("HX 040");
    expect(get).toHaveBeenCalledWith("/api/v1/aip/wni/heliports/HX%20040/low-level", {
      skipErrorToast: true,
    });
  });

  test("upper-hazard 는 element·term 을 쿼리로 넘긴다", async () => {
    await fetchWniUpperHazard("turb", "stf");
    expect(get).toHaveBeenCalledWith("/api/v1/aip/wni/upper-hazard", {
      skipErrorToast: true,
      query: { element: "turb", term: "stf" },
    });
  });
});

/**
 * ScheduleBriefingTab — hydrate / 버전 전환 결함 후보 탐지 테스트.
 *
 * 대상 결함 패턴:
 *   2/4) scheduleId 전환 시 폼 필드(RiskLevel/텍스트)는 useEffect([scheduleId, briefingKey])
 *        로 리셋되지만, `charts`(SIGWX/Wind·Temp/NOTAM 첨부 이미지) state 는 리셋 대상에서
 *        빠져있다 — 이전 스케줄에서 첨부한 차트 이미지가 다음 스케줄로 전환해도 그대로 남는지 검증.
 *        (ScheduleBriefingTab 은 schedule-detail-panel 에서 key={scheduleId} 없이 렌더되므로
 *         실제로 언마운트 없이 scheduleId prop 만 바뀔 수 있다.)
 *   4) 버전 전환 시 폼 필드가 새 버전 값으로 완전히 교체되는지 검증 (잔류 없음).
 */
import React from "react";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "@/__test-utils__/render";
import { ScheduleBriefingTab } from "@/components/schedule/schedule-briefing-tab";

const getMock = jest.fn();
const postMock = jest.fn();
const putMock = jest.fn();
const patchMock = jest.fn();

jest.mock("@/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => getMock(...(args as [string])),
    post: (...args: unknown[]) => postMock(...args),
    put: (...args: unknown[]) => putMock(...args),
    patch: (...args: unknown[]) => patchMock(...args),
    delete: jest.fn().mockResolvedValue(undefined),
  },
}));

jest.mock("sonner", () => ({
  toast: { success: jest.fn(), warning: jest.fn(), error: jest.fn() },
}));

// 차트 브라우저 보관소(IndexedDB) — jsdom 에 IndexedDB 가 없어 메모리 Map 으로 대체.
const chartStore = new Map<string, unknown>();
jest.mock("@/lib/briefing-chart-store", () => {
  const actual = jest.requireActual("@/lib/briefing-chart-store");
  return {
    ...actual,
    loadBriefingCharts: async (key: string) => chartStore.get(key) ?? null,
    saveBriefingCharts: async (key: string, charts: unknown) => {
      chartStore.set(key, charts);
    },
  };
});

function scheduleDetailFor(id: string) {
  return {
    id,
    aircraftId: undefined,
    flightDate: "2026-08-05",
    tripId: undefined,
    callsign: undefined,
  };
}

function setupMocks(versionsByScheduleId: Record<string, unknown[]>) {
  getMock.mockImplementation((url: string) => {
    if (url === "/api/v1/operational-schedules") return Promise.resolve([]);
    if (url.startsWith("/api/v1/operational-schedules/")) {
      const id = url.split("/").pop() as string;
      return Promise.resolve(scheduleDetailFor(id));
    }
    if (url.includes("/briefing-sheets/") && url.endsWith("/versions")) {
      const id = url.split("/").slice(-2)[0];
      return Promise.resolve(versionsByScheduleId[id] ?? []);
    }
    if (url.includes("/documents/briefing-sheet")) return Promise.resolve([]);
    if (url.includes("/flightplans/")) {
      return Promise.reject(Object.assign(new Error("Not Found"), { status: 404 }));
    }
    if (url.includes("/heliports")) return Promise.resolve([]);
    if (url.includes("/aircrafts/")) {
      return Promise.reject(Object.assign(new Error("Not Found"), { status: 404 }));
    }
    return Promise.resolve([]);
  });
  postMock.mockResolvedValue({ id: "brief-1", version: 1 });
  putMock.mockResolvedValue({ id: "brief-1", version: 1 });
  patchMock.mockResolvedValue({ id: "brief-1", version: 1, picConfirmed: true });
}

async function waitForFormMounted() {
  await waitFor(() =>
    expect(screen.getByTestId("briefing-charts-section")).toBeInTheDocument(),
  );
}

// PNG 1x1 dummy 파일 — jsdom FileReader.readAsDataURL 로 data URL 변환됨.
function makePngFile(name: string): File {
  return new File([new Uint8Array([137, 80, 78, 71])], name, { type: "image/png" });
}

describe("ScheduleBriefingTab — scheduleId 전환 시 charts 첨부 리셋 (패턴 2/4)", () => {
  beforeEach(() => {
    getMock.mockReset();
    postMock.mockReset();
    putMock.mockReset();
    patchMock.mockReset();
    chartStore.clear();
    setupMocks({ "sch-1": [], "sch-2": [] });
  });

  test("스케줄 A 에서 NOTAM 차트를 첨부한 뒤 (언마운트 없이) 스케줄 B 로 전환하면 첨부 이미지가 비워진다", async () => {
    const user = userEvent.setup();
    const { rerender } = renderWithProviders(
      <ScheduleBriefingTab scheduleId="sch-1" />,
    );
    await waitForFormMounted();

    const chartsSection = screen.getByTestId("briefing-charts-section");
    const fileInputEls = Array.from(
      chartsSection.querySelectorAll('input[type="file"]'),
    ) as HTMLInputElement[];
    expect(fileInputEls.length).toBe(3);

    // 3번째 슬롯 = NOTAM 지도
    const notamInput = fileInputEls[2];
    await user.upload(notamInput, makePngFile("notam.png"));

    // 업로드 완료 — 미리보기 이미지(alt="NOTAM 지도"? en 기준 "NOTAM Map") 렌더 대기
    const notamImg = await screen.findByAltText("NOTAM Map");
    expect(notamImg).toBeInTheDocument();

    // 스케줄 전환 (부모가 key 없이 scheduleId prop 만 바꾸는 실제 상황 재현)
    rerender(<ScheduleBriefingTab scheduleId="sch-2" />);
    await waitForFormMounted();

    // charts 는 BE 미저장 로컬 업로드라 hydrate 로 덮이지 않는다. 리셋 effect 가 비우지 않으면
    // 스케줄 B 의 브리핑 PDF 에 A 의 차트가 그대로 임베드·업로드된다(회귀 방지).
    const imgAfterSwitch = screen.queryByAltText("NOTAM Map");
    expect(imgAfterSwitch).not.toBeInTheDocument();
  });

  test("첨부한 차트는 브리핑 문서별로 보관돼 그 스케줄로 돌아오면 복원된다", async () => {
    const user = userEvent.setup();
    const { rerender } = renderWithProviders(
      <ScheduleBriefingTab scheduleId="sch-1" />,
    );
    await waitForFormMounted();
    const inputs = screen
      .getByTestId("briefing-charts-section")
      .querySelectorAll('input[type="file"]');
    await user.upload(inputs[0] as HTMLInputElement, makePngFile("sigwx.png"));
    expect(await screen.findByAltText("Low-Level SIGWX")).toBeInTheDocument();

    rerender(<ScheduleBriefingTab scheduleId="sch-2" />);
    await waitForFormMounted();
    expect(screen.queryByAltText("Low-Level SIGWX")).not.toBeInTheDocument();

    rerender(<ScheduleBriefingTab scheduleId="sch-1" />);
    expect(await screen.findByAltText("Low-Level SIGWX")).toBeInTheDocument();
  });
});

describe("ScheduleBriefingTab — 버전 전환 잔류 (패턴 4)", () => {
  const V1 = {
    id: "brief-1",
    version: 1,
    riskLevel: "LOW",
    riskAssessment: "V1 위험평가",
    crewBriefing: "V1 승무원 브리핑",
    passengerBriefing: "V1 승객 브리핑",
    specialInstructions: "V1 특이사항",
    picConfirmed: false,
  };
  const V2 = {
    id: "brief-2",
    version: 2,
    riskLevel: "HIGH",
    riskAssessment: "V2 위험평가",
    crewBriefing: "V2 승무원 브리핑",
    passengerBriefing: "V2 승객 브리핑",
    specialInstructions: "V2 특이사항",
    picConfirmed: true,
  };

  beforeEach(() => {
    getMock.mockReset();
    postMock.mockReset();
    putMock.mockReset();
    patchMock.mockReset();
    setupMocks({ "sch-1": [V2, V1] });
  });

  test("v2 조회 중 v1 로 전환하면 위험평가/브리핑 텍스트가 v2 잔류 없이 v1 값으로 완전히 교체된다", async () => {
    const user = userEvent.setup();
    renderWithProviders(<ScheduleBriefingTab scheduleId="sch-1" />);
    await waitForFormMounted();

    // 최신(v2) hydrate 확인
    await waitFor(() =>
      expect(screen.getByDisplayValue(V2.riskAssessment)).toBeInTheDocument(),
    );

    const versionTrigger = screen.getByTestId("briefing-version-select-trigger");
    await user.click(versionTrigger);
    const v1Row = await screen.findByTestId("briefing-version-row-1");
    await user.click(v1Row);

    await waitFor(() =>
      expect(screen.getByDisplayValue(V1.riskAssessment)).toBeInTheDocument(),
    );
    expect(screen.queryByDisplayValue(V2.riskAssessment)).not.toBeInTheDocument();
    expect(screen.getByDisplayValue(V1.crewBriefing)).toBeInTheDocument();
    expect(screen.getByDisplayValue(V1.passengerBriefing)).toBeInTheDocument();
    expect(screen.getByDisplayValue(V1.specialInstructions)).toBeInTheDocument();
  });
});

describe("ScheduleBriefingTab — NOTAM 선택 첨부", () => {
  const NOTAMS = [
    {
      notamNo: "A0001/26",
      location: "RKSS",
      fullText: "A0001/26 NOTAMN\nQ) RKRR/QMRLC/IV/NBO/A/000/999/\nE) RWY 14L CLSD",
      ecode: "RWY 14L CLSD",
      conflict: true,
    },
    {
      notamNo: "A0002/26",
      location: "RKPC",
      fullText: "A0002/26 NOTAMN\nQ) RKRR/QLRAS/IV/M/A/000/999/\nE) TWY LGT U/S",
      ecode: "TWY LGT U/S",
      conflict: true,
    },
  ];

  beforeEach(() => {
    getMock.mockReset();
    postMock.mockReset();
    localStorage.clear();
    getMock.mockImplementation((url: string) => {
      if (url.startsWith("/api/v1/operational-schedules/")) {
        return Promise.resolve({
          id: "sch-1",
          flightDate: "2026-08-05",
          departureHeliportId: "RKSS",
          arrivalHeliportId: "RKPC",
          etd: "09:00",
          eta: "10:00",
        });
      }
      if (url.includes("/heliports")) {
        return Promise.resolve([
          { heliportCode: "RKSS", latitude: 37.55, longitude: 126.8 },
          { heliportCode: "RKPC", latitude: 33.5, longitude: 126.49 },
        ]);
      }
      if (url.includes("/flightplans/") || url.includes("/aircrafts/")) {
        return Promise.reject(Object.assign(new Error("Not Found"), { status: 404 }));
      }
      return Promise.resolve([]);
    });
    postMock.mockImplementation((url: string) =>
      url.includes("/aip/notam/route")
        ? Promise.resolve(NOTAMS)
        : Promise.resolve({ id: "brief-1", version: 1 }),
    );
  });

  test("경로 NOTAM 이 기본 전부 체크로 나오고, 해제한 선택은 다시 열어도 유지된다", async () => {
    const user = userEvent.setup();
    const { unmount } = renderWithProviders(<ScheduleBriefingTab scheduleId="sch-1" />);

    const first = await screen.findByTestId("briefing-notam-A0001/26");
    const second = screen.getByTestId("briefing-notam-A0002/26");
    expect(first).toBeChecked();
    expect(second).toBeChecked();

    await user.click(second);
    expect(second).not.toBeChecked();

    unmount();
    renderWithProviders(<ScheduleBriefingTab scheduleId="sch-1" />);
    expect(await screen.findByTestId("briefing-notam-A0001/26")).toBeChecked();
    expect(screen.getByTestId("briefing-notam-A0002/26")).not.toBeChecked();
  });
});

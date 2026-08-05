/**
 * CrewScheduleDetailPanel — FDP(비행 근무 시간) 진척바 렌더 검증.
 *
 * fdpSegments()(src/lib/fdp-progress.ts)의 계산 결과가 실제로 DOM 에 반영되는지가
 * 이 테스트의 목적이다. 계산 로직 자체는 src/lib/__test__/fdp-progress.test.ts 가
 * 이미 전수 검증하므로, 여기서는 "한도 이내"와 "한도 초과" 두 케이스에서
 * segment 개수·색상·폭(%)·한도 눈금선(limitMarkerPct) 유무만 DOM 기준으로 확인한다.
 *
 * flightHours(월간/연간 completed·planned)는 detail-panel 내부에서 schedules prop 을
 * referenceDate 기준으로 직접 집계하므로(BE 쿼리 무관), API mock 은 "호출이 실패해도
 * 크래시하지 않는지"만 보장하면 된다 — 실제 값 제어는 schedules prop 으로 한다.
 */
import { screen, waitFor } from "@testing-library/react";
import { renderWithProviders } from "@/__test-utils__/render";
import { CrewScheduleDetailPanel } from "@/components/crew-schedule/crew-schedule-detail-panel";
import type { Crew } from "@/services/crew";
import type { Schedule } from "@/services/schedule";

const getMock = jest.fn();
const getBlobMock = jest.fn();

jest.mock("@/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => getMock(...args),
    getBlob: (...args: unknown[]) => getBlobMock(...args),
    post: jest.fn(),
    put: jest.fn(),
    patch: jest.fn(),
    delete: jest.fn(),
  },
}));

jest.mock("sonner", () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));

const crewMember: Crew = {
  id: "c1",
  employeeNo: "EMP001",
  crewName: "Kim Test",
  nameEn: "Kim Test",
  crewRole: "C",
  status: "ACTIVE",
} as Crew;

function makeSchedule(
  id: string,
  flightDate: string,
  etd: string,
  eta: string,
  status: string,
): Schedule {
  return {
    id,
    flightDate,
    etd,
    eta,
    status,
    crew: [{ crewId: "EMP001", role: "C" }],
  } as unknown as Schedule;
}

// FDP 카드 안의 진척바 컨테이너 2개(이번 달 / 누적 연) 를 순서대로 반환.
function getFdpBars(): { monthlyBar: Element; yearlyBar: Element } {
  const card = screen.getByText("Flight Duty Period (FDP)").closest("div")!;
  const bars = card.querySelectorAll(".h-2.rounded-full");
  expect(bars.length).toBe(2);
  return { monthlyBar: bars[0], yearlyBar: bars[1] };
}

function widthPct(el: Element): number {
  return parseFloat((el as HTMLElement).style.width);
}

function findMarker(bar: Element): HTMLElement | undefined {
  return Array.from(bar.children).find((el) =>
    el.className.toString().includes("bg-foreground/50"),
  ) as HTMLElement | undefined;
}

describe("CrewScheduleDetailPanel — FDP 진척바", () => {
  beforeEach(() => {
    getMock.mockReset();
    getBlobMock.mockReset();
    // BE 조회는 모두 실패시켜 crewMember prop 을 그대로 사용하도록 강제한다(fallback merge).
    getMock.mockRejectedValue(Object.assign(new Error("Not Found"), { status: 404 }));
    getBlobMock.mockRejectedValue(Object.assign(new Error("Not Found"), { status: 404 }));
  });

  test("한도 이내 — completed·planned 2개 segment 만 렌더되고 눈금선은 없다", async () => {
    const referenceDate = new Date("2026-07-15T00:00:00");
    const schedules: Schedule[] = [
      // 완료 10h (2026-07-05, 이번 달)
      makeSchedule("s1", "2026-07-05", "08:00", "18:00", "FINISHED"),
      // 예정 10h (2026-07-20, 이번 달)
      makeSchedule("s2", "2026-07-20", "09:00", "19:00", "CONFIRMED"),
    ];

    renderWithProviders(
      <CrewScheduleDetailPanel
        crewMember={crewMember}
        schedules={schedules}
        referenceDate={referenceDate}
      />,
    );

    await waitFor(() => {
      expect(
        screen.getByText("Flight Duty Period (FDP)"),
      ).toBeInTheDocument();
    });

    const { monthlyBar } = getFdpBars();
    const segments = Array.from(monthlyBar.children);

    // completed(10h/100h=10%) + planned(10h/100h=10%) 두 segment 만, overflow 없음.
    expect(segments).toHaveLength(2);
    expect(segments[0].className).toContain("bg-success");
    expect(widthPct(segments[0])).toBeCloseTo(10);
    expect(segments[1].className).toContain("bg-warning");
    expect(widthPct(segments[1])).toBeCloseTo(10);

    // 한도 초과가 없으므로 눈금선(bg-foreground/50)은 렌더되지 않는다.
    expect(findMarker(monthlyBar)).toBeUndefined();
  });

  test("한도 초과 — completed·planned·overflow 3개 segment + 한도 눈금선이 렌더된다", async () => {
    const referenceDate = new Date("2026-06-15T00:00:00");
    const schedules: Schedule[] = [
      // 완료 60h (20h × 3, 이번 달)
      makeSchedule("c1s", "2026-06-01", "00:00", "20:00", "FINISHED"),
      makeSchedule("c2s", "2026-06-02", "00:00", "20:00", "FINISHED"),
      makeSchedule("c3s", "2026-06-03", "00:00", "20:00", "FINISHED"),
      // 예정 60h (20h × 3, 이번 달) — 합계 120h 로 월 한도(100h) 초과
      makeSchedule("p1s", "2026-06-04", "00:00", "20:00", "CONFIRMED"),
      makeSchedule("p2s", "2026-06-05", "00:00", "20:00", "CONFIRMED"),
      makeSchedule("p3s", "2026-06-06", "00:00", "20:00", "CONFIRMED"),
    ];

    renderWithProviders(
      <CrewScheduleDetailPanel
        crewMember={crewMember}
        schedules={schedules}
        referenceDate={referenceDate}
      />,
    );

    await waitFor(() => {
      expect(
        screen.getByText("Flight Duty Period (FDP)"),
      ).toBeInTheDocument();
    });

    const { monthlyBar } = getFdpBars();
    const segments = Array.from(monthlyBar.children).filter(
      (el) => !el.className.toString().includes("bg-foreground/50"),
    );

    // completed(60) fits 그대로, planned(60) 은 남은 40 만큼만 fits, overflow=20.
    // total = max(100, 120) = 120 → completed 50%, planned 33.33%, overflow 16.67%.
    expect(segments).toHaveLength(3);
    expect(segments[0].className).toContain("bg-success");
    expect(widthPct(segments[0])).toBeCloseTo(50);
    expect(segments[1].className).toContain("bg-warning");
    expect(widthPct(segments[1])).toBeCloseTo((40 / 120) * 100);
    expect(segments[2].className).toContain("bg-destructive");
    expect(widthPct(segments[2])).toBeCloseTo((20 / 120) * 100);

    // 한도(100h) 지점 눈금선 — completed+planned 경계(=83.33%)와 일치.
    const marker = findMarker(monthlyBar);
    expect(marker).toBeDefined();
    expect(parseFloat(marker!.style.left)).toBeCloseTo((100 / 120) * 100);
  });
});

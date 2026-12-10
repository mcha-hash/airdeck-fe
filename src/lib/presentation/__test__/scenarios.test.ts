import { en } from "@/locales/en";
import { ja } from "@/locales/ja";
import { ko } from "@/locales/ko";
import type { Msg } from "@/lib/i18n";
import type { Schedule } from "@/services/schedule";
import {
  PRESENTATION_SCENARIOS,
  pickBriefingSchedule,
  pickFlightplanSchedule,
  pickReservationFlight,
  pickWniFlight,
} from "../scenarios";

// 서비스 모듈은 apiClient(브라우저 fetch)를 끌어오므로 대상 고르기 함수만 검증한다.
jest.mock("@/services/schedule", () => ({ fetchScheduleList: jest.fn() }));
jest.mock("@/services/reservation", () => ({ fetchReservationList: jest.fn() }));
jest.mock("@/services/aircraft", () => ({ fetchAircraftList: jest.fn() }));
jest.mock("@/services/wni", () => ({ fetchWniDashboard: jest.fn() }));

const key = (msg: Msg) => (typeof msg === "string" ? msg : msg.key);

function schedule(over: Partial<Schedule>): Schedule {
  return {
    id: "s1",
    flightDate: "2026-12-10",
    etd: "09:00:00",
    aircraftId: "HL9201",
    departureHeliportId: "GMP",
    arrivalHeliportId: "PUS",
    crew: [{ role: "C", crewId: "c1" }],
    ...over,
  } as Schedule;
}

describe("프레젠테이션 시나리오 규칙 (docs/16-presentation.md §8)", () => {
  it("시나리오 id 는 서로 다르다 — 겹치는 프레젠테이션을 두지 않는다", () => {
    const ids = PRESENTATION_SCENARIOS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each(PRESENTATION_SCENARIOS.map((s) => [s.id, s] as const))(
    "%s: 대시보드에서 시작하고 대시보드로 돌아온다",
    (_id, scenario) => {
      const first = scenario.steps[0];
      const last = scenario.steps[scenario.steps.length - 1];
      expect(first.route?.({})).toBe("/dashboard");
      expect(last.route?.({})).toBe("/dashboard");
    },
  );

  it.each(PRESENTATION_SCENARIOS.map((s) => [s.id, s] as const))(
    "%s: 모든 단계가 조작 대상을 가진다 — 어디를 보는지 모르는 단계가 없다",
    (_id, scenario) => {
      for (const step of scenario.steps) {
        expect(step.target).toBeDefined();
        // 결과를 보여주는 단계는 누르는 단계여야 한다.
        if (step.reveal) expect(["click", "select"]).toContain(step.action);
        if (step.action === "type") expect(step.text).toBeDefined();
        if (step.action === "select") expect(step.option ?? step.options).toBeDefined();
      }
    },
  );

  it.each(PRESENTATION_SCENARIOS.map((s) => [s.id, s] as const))(
    "%s: 다른 화면으로 들어갈 때는 주소 이동이 아니라 메뉴 클릭으로 들어간다",
    (_id, scenario) => {
      // 첫 단계(홈)만 주소로 시작하고, 그 뒤의 화면 이동은 모두 클릭을 동반한다.
      for (const step of scenario.steps.slice(1)) {
        if (step.route) expect(step.action).toBe("click");
      }
    },
  );

  it("값을 바꾸고·고르고·추가하고·지우는 모습이 들어 있다", () => {
    const actions = PRESENTATION_SCENARIOS.flatMap((s) => s.steps.map((step) => step.action));
    expect(actions).toContain("type");
    expect(actions).toContain("select");
    const steps = PRESENTATION_SCENARIOS.flatMap((s) => s.steps);
    expect(steps.some((st) => st.action === "type" && st.clear)).toBe(true); // 변경
    expect(steps.some((st) => st.action === "type" && !st.clear)).toBe(true); // 추가
  });

  it("모든 문구가 한국어·영어·일본어에 있다", () => {
    const keys = PRESENTATION_SCENARIOS.flatMap((s) => [
      key(s.title),
      key(s.summary),
      ...s.steps.flatMap((step) => [key(step.title), key(step.description)]),
      ...s.steps
        .map((step) => step.text)
        .filter((tx): tx is string => typeof tx === "string" && tx.startsWith("presentation.")),
    ]);
    for (const k of keys) {
      expect(ko[k as keyof typeof ko]).toBeTruthy();
      expect(en[k as keyof typeof en]).toBeTruthy();
      expect(ja[k as keyof typeof ja]).toBeTruthy();
    }
  });
});

describe("pickFlightplanSchedule", () => {
  it("비행계획서가 아직 없는 운항을 먼저 고른다", () => {
    const withFpl = schedule({ id: "a", fplId: "f1", flightDate: "2026-12-10" });
    const noFpl = schedule({ id: "b", fplId: undefined, flightDate: "2026-12-12" });
    expect(pickFlightplanSchedule([withFpl, noFpl], "2026-12-10")?.id).toBe("b");
  });

  it("모두 비행계획서가 있으면 가장 가까운 운항을 고른다", () => {
    const later = schedule({ id: "a", fplId: "f1", flightDate: "2026-12-15" });
    const sooner = schedule({ id: "b", fplId: "f2", flightDate: "2026-12-11" });
    expect(pickFlightplanSchedule([later, sooner], "2026-12-10")?.id).toBe("b");
  });

  it("기장이 없거나 지난 운항은 고르지 않는다", () => {
    const noPic = schedule({ id: "a", crew: [{ role: "F", crewId: "c2" }] as Schedule["crew"] });
    const past = schedule({ id: "b", flightDate: "2026-12-01" });
    expect(pickFlightplanSchedule([noPic, past], "2026-12-10")).toBeNull();
  });
});

describe("pickReservationFlight", () => {
  it("화면에 보이는 예약의, 앞으로 남은 가장 가까운 운항을 고른다", () => {
    const hidden = schedule({ id: "a", reservationContractId: "R9", flightDate: "2026-12-10" });
    const past = schedule({ id: "b", reservationContractId: "R1", flightDate: "2026-12-01" });
    const next = schedule({ id: "c", reservationContractId: "R1", flightDate: "2026-12-13" });
    const later = schedule({ id: "d", reservationContractId: "R1", flightDate: "2026-12-20" });
    expect(pickReservationFlight(["R1"], [hidden, past, later, next], "2026-12-10")?.id).toBe("c");
  });

  it("남은 운항이 없으면 고르지 않는다", () => {
    const past = schedule({ id: "b", reservationContractId: "R1", flightDate: "2026-12-01" });
    expect(pickReservationFlight(["R1"], [past], "2026-12-10")).toBeNull();
  });
});

describe("pickBriefingSchedule", () => {
  it("브리핑 시트가 있는 오늘 이후 운항만 고른다", () => {
    const none = schedule({ id: "a", briefingSheetId: undefined });
    const has = schedule({ id: "b", briefingSheetId: "bs1", flightDate: "2026-12-11" });
    expect(pickBriefingSchedule([none, has], "2026-12-10")?.id).toBe("b");
    expect(pickBriefingSchedule([none], "2026-12-10")).toBeNull();
  });
});

describe("pickWniFlight", () => {
  it("예보 값이 실제로 들어온 편만 고른다 — 상태가 OK 여도 값이 없으면 건너뛴다", () => {
    const flight = (scheduleId: string, cruiseMaxHeadwindKt: number | null, lowLevelStatus = "OK") =>
      ({ scheduleId, lowLevelStatus, cruiseMaxHeadwindKt }) as Parameters<typeof pickWniFlight>[0][number];
    expect(pickWniFlight([flight("a", null), flight("b", -2.5), flight("c", 9)])?.scheduleId).toBe("b");
    expect(pickWniFlight([flight("a", null), flight("b", 3, "UNAVAILABLE")])).toBeNull();
  });
});

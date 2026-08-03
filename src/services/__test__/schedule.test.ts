import {
  scheduleKeys,
  fetchScheduleList,
  fetchScheduleDetail,
  createSchedule,
  updateSchedule,
  deleteSchedule,
  changeScheduleStatus,
  recordActualTimes,
  fetchTimeline,
  fetchCalendar,
  fetchScheduleCrews,
  assignCrew,
  removeCrew,
  fetchSchedulePassengers,
  addSchedulePassenger,
  removeSchedulePassenger,
  divertSchedule,
  setDispatchApproval,
  recordOperation,
  formatLocalTime,
  parseLocalTime,
  fetchBriefingById,
  upsertBriefing,
  confirmBriefing,
} from "@/services/schedule";

const getMock = jest.fn();
const postMock = jest.fn();
const putMock = jest.fn();
const patchMock = jest.fn();
const deleteApiMock = jest.fn();

jest.mock("@/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => getMock(...args),
    post: (...args: unknown[]) => postMock(...args),
    put: (...args: unknown[]) => putMock(...args),
    patch: (...args: unknown[]) => patchMock(...args),
    delete: (...args: unknown[]) => deleteApiMock(...args),
  },
}));

describe("scheduleKeys", () => {
  test("계층 구조", () => {
    expect(scheduleKeys.all).toEqual(["schedule"]);
    expect(scheduleKeys.list({ status: "confirmed" })).toEqual([
      "schedule",
      "list",
      { status: "confirmed" },
    ]);
    expect(scheduleKeys.detail("s1")).toEqual(["schedule", "detail", "s1"]);
    expect(scheduleKeys.crews("s1")).toEqual([
      "schedule",
      "detail",
      "s1",
      "crew",
    ]);
    expect(scheduleKeys.passengers("s1")).toEqual([
      "schedule",
      "detail",
      "s1",
      "passengers",
    ]);
    expect(scheduleKeys.calendar({ year: 2026, month: 4 })).toEqual([
      "schedule",
      "calendar",
      { year: 2026, month: 4 },
    ]);
    expect(scheduleKeys.timeline({ startDate: "2026-04-01" })).toEqual([
      "schedule",
      "timeline",
      { startDate: "2026-04-01" },
    ]);
  });
});

describe("LocalTime 변환 헬퍼", () => {
  test("formatLocalTime: HH:mm:ss → HH:mm", () => {
    expect(formatLocalTime("09:05:00")).toBe("09:05");
    expect(formatLocalTime("14:30:00")).toBe("14:30");
    expect(formatLocalTime(undefined)).toBe("");
  });

  test("parseLocalTime: HH:mm → HH:mm:ss", () => {
    expect(parseLocalTime("09:05")).toBe("09:05:00");
    expect(parseLocalTime("")).toBeUndefined();
    expect(parseLocalTime("bad")).toBeUndefined();
  });
});

describe("schedule services", () => {
  beforeEach(() => {
    getMock.mockReset();
    postMock.mockReset();
    putMock.mockReset();
    patchMock.mockReset();
    deleteApiMock.mockReset();
  });

  test("목록 조회: 쿼리 파라미터 전달", async () => {
    getMock.mockResolvedValue([{ id: "s1" }]);
    await fetchScheduleList({
      startDate: "2026-04-01",
      endDate: "2026-04-30",
      status: "confirmed",
      aircraftId: "a1",
      page: 0,
      size: 20,
    });
    expect(getMock).toHaveBeenCalledWith("/api/v1/operational-schedules", {
      query: {
        startDate: "2026-04-01",
        endDate: "2026-04-30",
        status: "confirmed",
        aircraftId: "a1",
        page: 0,
        size: 20,
      },
    });
  });

  test("목록 조회: reservationContractId 서버 필터", async () => {
    getMock.mockResolvedValue([{ id: "s1", reservationContractId: "C-001" }]);
    await fetchScheduleList({
      startDate: "2026-04-01",
      endDate: "2026-04-30",
      reservationContractId: "C-001",
    });
    expect(getMock).toHaveBeenCalledWith("/api/v1/operational-schedules", {
      query: {
        startDate: "2026-04-01",
        endDate: "2026-04-30",
        reservationContractId: "C-001",
      },
    });
  });

  test("상세 조회: crew/passengers 포함 응답", async () => {
    getMock.mockResolvedValue({
      schedule: { id: "s1" },
      crew: [{ id: "c1" }],
      passengers: [{ id: "p1" }],
      hasFpl: false,
    });
    const result = await fetchScheduleDetail("s1");
    expect(getMock).toHaveBeenCalledWith("/api/v1/operational-schedules/s1");
    expect(result.crew).toHaveLength(1);
  });

  test("CRUD 호출", async () => {
    postMock.mockResolvedValue({ id: "s1" });
    putMock.mockResolvedValue({ id: "s1" });
    deleteApiMock.mockResolvedValue(undefined);

    const createBody = {
      aircraftId: "a1",
      departureHeliportId: "h1",
      arrivalHeliportId: "h2",
      flightDate: "2026-04-20",
    };
    await createSchedule(createBody);
    expect(postMock).toHaveBeenCalledWith(
      "/api/v1/operational-schedules",
      createBody,
      undefined
    );

    const updateBody = {
      aircraftId: "a1",
      departureHeliportId: "h1",
      arrivalHeliportId: "h2",
      flightDate: "2026-04-20",
      callsign: "KAV123",
    };
    await updateSchedule("s1", updateBody);
    expect(putMock).toHaveBeenCalledWith("/api/v1/operational-schedules/s1", updateBody);

    await deleteSchedule("s1");
    expect(deleteApiMock).toHaveBeenCalledWith("/api/v1/operational-schedules/s1");
  });

  test("상태/시간 PATCH", async () => {
    patchMock.mockResolvedValue({ id: "s1" });
    await changeScheduleStatus("s1", {
      status: "canceled",
      cancelReason: "weather",
    });
    expect(patchMock).toHaveBeenCalledWith("/api/v1/operational-schedules/s1/status", {
      status: "canceled",
      cancelReason: "weather",
    });

    await recordActualTimes("s1", {
      atd: "09:15:00",
      ata: "10:30:00",
    });
    expect(patchMock).toHaveBeenCalledWith("/api/v1/operational-schedules/s1/actual-times", {
      atd: "09:15:00",
      ata: "10:30:00",
    });

    // null clear — BE swagger 정통 (sync 2026-05-28): 키가 존재하면 (null 포함) 컬럼 갱신.
    await recordActualTimes("s1", { atd: null });
    expect(patchMock).toHaveBeenLastCalledWith("/api/v1/operational-schedules/s1/actual-times", {
      atd: null,
    });
    await recordActualTimes("s1", { ata: null });
    expect(patchMock).toHaveBeenLastCalledWith("/api/v1/operational-schedules/s1/actual-times", {
      ata: null,
    });
  });

  test("회항 PATCH: PATCH /operational-schedules/{id}/divert", async () => {
    patchMock.mockResolvedValue({
      id: "s1",
      divertedYn: true,
      divertReason: "도착지 기상 악화 (시정 미달)",
      arrivalHeliportId: "RKPK",
    });
    await divertSchedule("s1", {
      arrivalHeliportId: "RKPK",
      divertReason: "도착지 기상 악화 (시정 미달)",
    });
    expect(patchMock).toHaveBeenCalledWith(
      "/api/v1/operational-schedules/s1/divert",
      {
        arrivalHeliportId: "RKPK",
        divertReason: "도착지 기상 악화 (시정 미달)",
      }
    );
  });

  test("운항관리사 허가 PATCH: PATCH /operational-schedules/{id}/dispatch-approval", async () => {
    patchMock.mockResolvedValue({ id: "s1", dispatchApproved: true });
    await setDispatchApproval("s1", true);
    expect(patchMock).toHaveBeenCalledWith(
      "/api/v1/operational-schedules/s1/dispatch-approval",
      { approved: true }
    );

    await setDispatchApproval("s1", false);
    expect(patchMock).toHaveBeenLastCalledWith(
      "/api/v1/operational-schedules/s1/dispatch-approval",
      { approved: false }
    );
  });

  test("운항 실적 통합 기록 PATCH: PATCH /operational-schedules/{id}/operation", async () => {
    patchMock.mockResolvedValue({ id: "s1" });
    await recordOperation("s1", {
      atd: "09:15:00",
      ata: "10:30:00",
      takeoffBy: "EMP-001",
      takeoffCount: 1,
      landingBy: "EMP-002",
      landingCount: 1,
      departureFuel: 950,
      arrivalFuel: 720.5,
      fuelConsumed: 229.5,
      delayReason: "WX 기상 지연",
    });
    expect(patchMock).toHaveBeenCalledWith(
      "/api/v1/operational-schedules/s1/operation",
      {
        atd: "09:15:00",
        ata: "10:30:00",
        takeoffBy: "EMP-001",
        takeoffCount: 1,
        landingBy: "EMP-002",
        landingCount: 1,
        departureFuel: 950,
        arrivalFuel: 720.5,
        fuelConsumed: 229.5,
        delayReason: "WX 기상 지연",
      }
    );

    // has-flag merge-patch — 키가 있으면 null 포함 갱신, 없으면 미변경.
    await recordOperation("s1", { engineOn: null, delayReason: null });
    expect(patchMock).toHaveBeenLastCalledWith(
      "/api/v1/operational-schedules/s1/operation",
      { engineOn: null, delayReason: null }
    );
  });

  test("캘린더/타임라인 조회", async () => {
    getMock.mockResolvedValue([{ date: "2026-04-20", count: 2, schedules: [] }]);
    await fetchCalendar({ year: 2026, month: 4 });
    expect(getMock).toHaveBeenCalledWith("/api/v1/operational-schedules/calendar", {
      query: { year: 2026, month: 4 },
    });

    getMock.mockResolvedValue([{ aircraftId: "a1", items: [] }]);
    await fetchTimeline({ startDate: "2026-04-01", endDate: "2026-04-07" });
    expect(getMock).toHaveBeenCalledWith("/api/v1/operational-schedules/timeline", {
      query: { startDate: "2026-04-01", endDate: "2026-04-07" },
    });
  });

  test("승무원 배정/해제", async () => {
    getMock.mockResolvedValue([{ id: "ca1", crewName: "Kim" }]);
    await fetchScheduleCrews("s1");
    expect(getMock).toHaveBeenCalledWith("/api/v1/operational-schedules/s1/crew");

    postMock.mockResolvedValue({ id: "ca1" });
    await assignCrew("s1", { crewId: "c1", role: "C" });
    expect(postMock).toHaveBeenCalledWith("/api/v1/operational-schedules/s1/crew", {
      crewId: "c1",
      role: "C",
    }, { skipErrorToast: undefined });

    deleteApiMock.mockResolvedValue(undefined);
    await removeCrew("s1", "c1");
    expect(deleteApiMock).toHaveBeenCalledWith(
      "/api/v1/operational-schedules/s1/crew/c1",
      { skipErrorToast: undefined },
    );
  });

  test("탑승객 추가/제거", async () => {
    getMock.mockResolvedValue([{ id: "p1" }]);
    await fetchSchedulePassengers("s1");
    expect(getMock).toHaveBeenCalledWith("/api/v1/operational-schedules/s1/passengers");

    postMock.mockResolvedValue({ id: "p1" });
    await addSchedulePassenger("s1", {
      passengerId: "kim@example.com",
      passengerName: "John Doe",
      seatNo: "2A",
    });
    expect(postMock).toHaveBeenCalledWith(
      "/api/v1/operational-schedules/s1/passengers",
      {
        passengerId: "kim@example.com",
        passengerName: "John Doe",
        seatNo: "2A",
      }
    );

    deleteApiMock.mockResolvedValue(undefined);
    await removeSchedulePassenger("s1", "p1");
    expect(deleteApiMock).toHaveBeenCalledWith(
      "/api/v1/operational-schedules/s1/passengers/p1"
    );
  });
});

describe("briefing-sheets services (Phase C-2)", () => {
  beforeEach(() => {
    getMock.mockReset();
    postMock.mockReset();
    putMock.mockReset();
    patchMock.mockReset();
    deleteApiMock.mockReset();
  });

  test("fetchBriefingById: GET /api/v1/briefing-sheets/{id}", async () => {
    getMock.mockResolvedValue({ id: "b1", briefingNo: "BRF-001" });
    const result = await fetchBriefingById("b1");
    expect(getMock).toHaveBeenCalledWith("/api/v1/briefing-sheets/b1", {
      skipErrorToast: true,
    });
    expect(result.briefingNo).toBe("BRF-001");
  });

  test("upsertBriefing: POST 신규 생성 (briefingId 없음) — scheduleId 쿼리 파라미터", async () => {
    postMock.mockResolvedValue({ id: "b1" });
    const body = { riskLevel: "LOW" };
    await upsertBriefing("s1", body);
    expect(postMock).toHaveBeenCalledWith(
      "/api/v1/briefing-sheets",
      body,
      { query: { scheduleId: "s1" } }
    );
  });

  test("upsertBriefing: PUT 수정 (briefingId 있음)", async () => {
    putMock.mockResolvedValue({ id: "b1" });
    const body = { riskLevel: "MEDIUM" };
    await upsertBriefing("s1", body, "b1");
    expect(putMock).toHaveBeenCalledWith("/api/v1/briefing-sheets/b1", body);
  });

  test("confirmBriefing: PATCH /api/v1/briefing-sheets/{id}/confirm-pic (version 미지정 → 최신)", async () => {
    patchMock.mockResolvedValue({ id: "b1", picConfirmed: true });
    await confirmBriefing("b1");
    expect(patchMock).toHaveBeenCalledWith(
      "/api/v1/briefing-sheets/b1/confirm-pic",
      undefined,
      undefined
    );
  });

  test("confirmBriefing: PATCH .../confirm-pic?version=N (특정 version 확정)", async () => {
    patchMock.mockResolvedValue({ id: "b1", picConfirmed: true });
    await confirmBriefing("b1", 5);
    expect(patchMock).toHaveBeenCalledWith(
      "/api/v1/briefing-sheets/b1/confirm-pic",
      undefined,
      { query: { version: 5 } }
    );
  });
});

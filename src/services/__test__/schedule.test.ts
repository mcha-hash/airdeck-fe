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
  formatLocalTime,
  parseLocalTime,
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
  test("formatLocalTime: { hour, minute } → HH:MM", () => {
    expect(formatLocalTime({ hour: 9, minute: 5 })).toBe("09:05");
    expect(formatLocalTime({ hour: 14, minute: 30 })).toBe("14:30");
    expect(formatLocalTime(undefined)).toBe("");
  });

  test("parseLocalTime: HH:MM → { hour, minute, second, nano }", () => {
    expect(parseLocalTime("09:05")).toEqual({
      hour: 9,
      minute: 5,
      second: 0,
      nano: 0,
    });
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
    expect(postMock).toHaveBeenCalledWith("/api/v1/operational-schedules", createBody);

    const updateBody = { callsign: "KAV123" };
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
      atd: { hour: 9, minute: 15 },
      ata: { hour: 10, minute: 30 },
    });
    expect(patchMock).toHaveBeenCalledWith("/api/v1/operational-schedules/s1/times", {
      atd: { hour: 9, minute: 15 },
      ata: { hour: 10, minute: 30 },
    });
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
    await assignCrew("s1", { crewId: "c1", role: "PIC" });
    expect(postMock).toHaveBeenCalledWith("/api/v1/operational-schedules/s1/crew", {
      crewId: "c1",
      role: "PIC",
    });

    deleteApiMock.mockResolvedValue(undefined);
    await removeCrew("s1", "c1");
    expect(deleteApiMock).toHaveBeenCalledWith("/api/v1/operational-schedules/s1/crew/c1");
  });

  test("탑승객 추가/제거", async () => {
    getMock.mockResolvedValue([{ id: "p1" }]);
    await fetchSchedulePassengers("s1");
    expect(getMock).toHaveBeenCalledWith("/api/v1/operational-schedules/s1/passengers");

    postMock.mockResolvedValue({ id: "p1" });
    await addSchedulePassenger("s1", {
      passengerName: "John Doe",
      seatNo: "2A",
    });
    expect(postMock).toHaveBeenCalledWith(
      "/api/v1/operational-schedules/s1/passengers",
      { passengerName: "John Doe", seatNo: "2A" }
    );

    deleteApiMock.mockResolvedValue(undefined);
    await removeSchedulePassenger("s1", "p1");
    expect(deleteApiMock).toHaveBeenCalledWith(
      "/api/v1/operational-schedules/s1/passengers/p1"
    );
  });
});

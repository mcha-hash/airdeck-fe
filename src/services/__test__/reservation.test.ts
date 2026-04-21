import {
  reservationKeys,
  fetchReservationList,
  fetchReservationDetail,
  createReservation,
  updateReservation,
  deleteReservation,
  confirmReservation,
  fetchReservationSchedules,
  addReservationSchedule,
  updateReservationSchedule,
  deleteReservationSchedule,
} from "@/services/reservation";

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

describe("reservationKeys", () => {
  test("계층 구조", () => {
    expect(reservationKeys.all).toEqual(["reservation"]);
    expect(reservationKeys.lists()).toEqual(["reservation", "list"]);
    expect(reservationKeys.list({ status: "Requested" })).toEqual([
      "reservation",
      "list",
      { status: "Requested" },
    ]);
    expect(reservationKeys.detail("r1")).toEqual([
      "reservation",
      "detail",
      "r1",
    ]);
    expect(reservationKeys.schedules("r1")).toEqual([
      "reservation",
      "detail",
      "r1",
      "schedules",
    ]);
  });
});

describe("reservation services", () => {
  beforeEach(() => {
    getMock.mockReset();
    postMock.mockReset();
    putMock.mockReset();
    patchMock.mockReset();
    deleteApiMock.mockReset();
  });

  test("목록 조회: status/companyId/startDate/endDate 쿼리 전달", async () => {
    getMock.mockResolvedValue([{ id: "r1", contractNo: "R-001" }]);
    const result = await fetchReservationList({
      status: "Requested",
      companyId: "c1",
      startDate: "2026-04-01",
      endDate: "2026-04-30",
    });
    expect(getMock).toHaveBeenCalledWith("/api/v1/reservation-contracts", {
      query: {
        status: "Requested",
        companyId: "c1",
        startDate: "2026-04-01",
        endDate: "2026-04-30",
      },
    });
    expect(result).toHaveLength(1);
    expect(result[0].contractNo).toBe("R-001");
  });

  test("상세 조회: schedules 포함 응답 반환", async () => {
    getMock.mockResolvedValue({
      id: "r1",
      contractNo: "R-001",
      schedules: [{ id: "s1" }],
    });
    const result = await fetchReservationDetail("r1");
    expect(getMock).toHaveBeenCalledWith("/api/v1/reservation-contracts/r1");
    expect(result.schedules).toHaveLength(1);
  });

  test("CRUD 호출", async () => {
    postMock.mockResolvedValue({ id: "r1" });
    putMock.mockResolvedValue({ id: "r1" });
    deleteApiMock.mockResolvedValue(undefined);

    const createBody = {
      companyId: "c1",
      startDate: "2026-04-20",
      endDate: "2026-04-21",
      purpose: "VIP",
    };
    await createReservation(createBody);
    expect(postMock).toHaveBeenCalledWith("/api/v1/reservation-contracts", createBody);

    const updateBody = { purpose: "Medical", memo: "수정" };
    await updateReservation("r1", updateBody);
    expect(putMock).toHaveBeenCalledWith(
      "/api/v1/reservation-contracts/r1",
      updateBody
    );

    await deleteReservation("r1");
    expect(deleteApiMock).toHaveBeenCalledWith("/api/v1/reservation-contracts/r1");
  });

  test("예약 확정: body 없이 POST /{id}/confirm 호출", async () => {
    postMock.mockResolvedValue(undefined);
    await confirmReservation("r1");
    expect(postMock).toHaveBeenCalledWith("/api/v1/reservation-contracts/r1/confirm");
  });

  test("스케줄 서브리소스: 목록/추가/수정/삭제", async () => {
    getMock.mockResolvedValue([{ id: "s1" }]);
    const listResult = await fetchReservationSchedules("r1");
    expect(getMock).toHaveBeenCalledWith(
      "/api/v1/reservation-contracts/r1/schedules"
    );
    expect(listResult).toHaveLength(1);

    const scheduleBody = {
      scheduleDate: "2026-04-20",
      departureHeliportId: "h1",
      arrivalHeliportId: "h2",
    };
    postMock.mockResolvedValue({ id: "s1" });
    await addReservationSchedule("r1", scheduleBody);
    expect(postMock).toHaveBeenCalledWith(
      "/api/v1/reservation-contracts/r1/schedules",
      scheduleBody
    );

    putMock.mockResolvedValue({ id: "s1" });
    await updateReservationSchedule("r1", "s1", scheduleBody);
    expect(putMock).toHaveBeenCalledWith(
      "/api/v1/reservation-contracts/r1/schedules/s1",
      scheduleBody
    );

    deleteApiMock.mockResolvedValue(undefined);
    await deleteReservationSchedule("r1", "s1");
    expect(deleteApiMock).toHaveBeenCalledWith(
      "/api/v1/reservation-contracts/r1/schedules/s1"
    );
  });
});

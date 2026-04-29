import {
  reservationKeys,
  fetchReservationList,
  fetchReservationDetail,
  createReservation,
  updateReservation,
  deleteReservation,
  confirmReservation,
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
    expect(reservationKeys.list({ status: "DRAFT" })).toEqual([
      "reservation",
      "list",
      { status: "DRAFT" },
    ]);
    expect(reservationKeys.detail("r1")).toEqual([
      "reservation",
      "detail",
      "r1",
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
      status: "DRAFT",
      companyId: "c1",
      startDate: "2026-04-01",
      endDate: "2026-04-30",
    });
    expect(getMock).toHaveBeenCalledWith("/api/v1/reservation-contracts", {
      query: {
        status: "DRAFT",
        companyId: "c1",
        startDate: "2026-04-01",
        endDate: "2026-04-30",
      },
    });
    expect(result).toHaveLength(1);
    expect(result[0].contractNo).toBe("R-001");
  });

  test("상세 조회: GET /{id}", async () => {
    getMock.mockResolvedValue({ id: "r1", contractNo: "R-001" });
    const result = await fetchReservationDetail("r1");
    expect(getMock).toHaveBeenCalledWith("/api/v1/reservation-contracts/r1");
    expect(result.id).toBe("r1");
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

    const updateBody = {
      companyId: "c1",
      startDate: "2026-04-20",
      endDate: "2026-04-21",
      purpose: "Medical",
      memo: "수정",
    };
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
});

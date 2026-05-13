import {
  wbKeys,
  fetchWeightBalance,
  createWeightBalance,
  updateWeightBalance,
} from "@/services/weight-balance";

const getMock = jest.fn();
const postMock = jest.fn();
const putMock = jest.fn();

jest.mock("@/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => getMock(...args),
    post: (...args: unknown[]) => postMock(...args),
    put: (...args: unknown[]) => putMock(...args),
  },
}));

beforeEach(() => {
  getMock.mockReset();
  postMock.mockReset();
  putMock.mockReset();
});

describe("wbKeys", () => {
  test("계층 구조", () => {
    expect(wbKeys.all).toEqual(["weight-balance"]);
    expect(wbKeys.detail("s1")).toEqual(["weight-balance", "detail", "s1"]);
  });
});

describe("weight-balance services", () => {
  test("fetchWeightBalance: GET /weight-balances/{scheduleId} (skipErrorToast — 404 정상 케이스)", async () => {
    getMock.mockResolvedValue({ id: "wb1", scheduleId: "s1" });
    const r = await fetchWeightBalance("s1");
    expect(getMock).toHaveBeenCalledWith("/api/v1/weight-balances/s1", {
      skipErrorToast: true,
    });
    expect(r.id).toBe("wb1");
  });

  test("createWeightBalance: POST /weight-balances?scheduleId=... (nested CreateRequest 스키마)", async () => {
    postMock.mockResolvedValue({ id: "wb1" });
    await createWeightBalance("s1", {
      aircraft: { type: "AW-139", regNo: "HL9609" },
      load: { fuelKg: 800, baggageKg: 150 },
      snapshot: {},
    });
    expect(postMock).toHaveBeenCalledWith(
      "/api/v1/weight-balances",
      { aircraft: { type: "AW-139", regNo: "HL9609" }, load: { fuelKg: 800, baggageKg: 150 }, snapshot: {} },
      { query: { scheduleId: "s1" } }
    );
  });

  test("updateWeightBalance: PUT /weight-balances/{scheduleId} (UpdateRequest — load + wbStatus)", async () => {
    putMock.mockResolvedValue({ id: "wb1", wbStatus: "APPROVED" });
    await updateWeightBalance("s1", {
      load: { fuelKg: 900, baggageKg: 160 },
      wbStatus: "APPROVED",
    });
    expect(putMock).toHaveBeenCalledWith(
      "/api/v1/weight-balances/s1",
      {
        load: { fuelKg: 900, baggageKg: 160 },
        wbStatus: "APPROVED",
      }
    );
  });
});

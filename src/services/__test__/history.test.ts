import { historyKeys, fetchFlightHistory } from "@/services/history";

const getMock = jest.fn();

jest.mock("@/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => getMock(...args),
    post: jest.fn(),
    put: jest.fn(),
    patch: jest.fn(),
    delete: jest.fn(),
  },
}));

describe("historyKeys (key factory)", () => {
  test("계층 구조가 일관된다", () => {
    expect(historyKeys.all).toEqual(["history"]);
    expect(historyKeys.flights()).toEqual(["history", "flights"]);
    expect(historyKeys.flightList({ aircraftId: "HL1001" })).toEqual([
      "history",
      "flights",
      { aircraftId: "HL1001" },
    ]);
  });
});

describe("fetchFlightHistory", () => {
  beforeEach(() => {
    getMock.mockReset();
  });

  test("GET /api/v1/history/flights 를 기간·기체 query 로 호출한다", async () => {
    getMock.mockResolvedValue([
      {
        scheduleId: "s-1",
        aircraftRegistrationNo: "HL1001",
        status: "FINISHED",
        flightTimeMinutes: 79,
      },
    ]);

    const result = await fetchFlightHistory({
      startDate: "2026-07-12",
      endDate: "2026-08-10",
      aircraftId: "HL1001",
    });

    expect(getMock).toHaveBeenCalledWith("/api/v1/history/flights", {
      query: {
        startDate: "2026-07-12",
        endDate: "2026-08-10",
        aircraftId: "HL1001",
      },
    });
    expect(result).toHaveLength(1);
    expect(result[0].aircraftRegistrationNo).toBe("HL1001");
  });
});

import { aircraftKeys, fetchAircraftList, fetchAircraftDetail, createAircraft, updateAircraft, deleteAircraft } from "@/services/aircraft";

const getMock = jest.fn();
const postMock = jest.fn();
const putMock = jest.fn();
const deleteMock = jest.fn();

jest.mock("@/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => getMock(...args),
    post: (...args: unknown[]) => postMock(...args),
    put: (...args: unknown[]) => putMock(...args),
    delete: (...args: unknown[]) => deleteMock(...args),
  },
}));

describe("aircraftKeys (key factory)", () => {
  test("계층 구조가 일관된다", () => {
    expect(aircraftKeys.all).toEqual(["aircraft"]);
    expect(aircraftKeys.lists()).toEqual(["aircraft", "list"]);
    expect(aircraftKeys.list({ keyword: "HL" })).toEqual([
      "aircraft",
      "list",
      { keyword: "HL" },
    ]);
    expect(aircraftKeys.details()).toEqual(["aircraft", "detail"]);
    expect(aircraftKeys.detail("abc")).toEqual(["aircraft", "detail", "abc"]);
  });
});

describe("aircraft service functions", () => {
  beforeEach(() => {
    getMock.mockReset();
    postMock.mockReset();
    putMock.mockReset();
    deleteMock.mockReset();
  });

  test("fetchAircraftList: /api/v1/aircrafts 에 keyword 전달, 배열 반환", async () => {
    getMock.mockResolvedValue([{ id: "1", registrationNo: "HL-9201" }]);

    const result = await fetchAircraftList({ keyword: "HL" });

    expect(getMock).toHaveBeenCalledWith("/api/v1/aircrafts", {
      query: { keyword: "HL" },
    });
    expect(result[0].registrationNo).toBe("HL-9201");
  });

  test("fetchAircraftDetail: /api/v1/aircrafts/{registrationNo} 호출", async () => {
    getMock.mockResolvedValue({ registrationNo: "HL-9202" });
    const result = await fetchAircraftDetail("HL-9202");
    expect(getMock).toHaveBeenCalledWith("/api/v1/aircrafts/HL-9202");
    expect(result.registrationNo).toBe("HL-9202");
  });

  test("createAircraft: POST 본문 전달", async () => {
    postMock.mockResolvedValue({ id: "new", registrationNo: "HL-9999" });
    await createAircraft({ registrationNo: "HL-9999" });
    expect(postMock).toHaveBeenCalledWith("/api/v1/aircrafts", {
      registrationNo: "HL-9999",
    });
  });

  test("updateAircraft: PUT /api/v1/aircrafts/{id}", async () => {
    putMock.mockResolvedValue({ id: "42", registrationNo: "HL-9200" });
    await updateAircraft("42", { registrationNo: "HL-9200" });
    expect(putMock).toHaveBeenCalledWith("/api/v1/aircrafts/42", {
      registrationNo: "HL-9200",
    });
  });

  test("deleteAircraft: DELETE /api/v1/aircrafts/{id}", async () => {
    deleteMock.mockResolvedValue(undefined);
    await deleteAircraft("42");
    expect(deleteMock).toHaveBeenCalledWith("/api/v1/aircrafts/42");
  });
});

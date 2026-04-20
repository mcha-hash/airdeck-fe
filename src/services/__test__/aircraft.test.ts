import { aircraftKeys, fetchAircraftList, fetchAircraftDetail, createAircraft, updateAircraft, deleteAircraft } from "@/services/aircraft";

const getMock = jest.fn();
const getPageMock = jest.fn();
const postMock = jest.fn();
const putMock = jest.fn();
const deleteMock = jest.fn();

jest.mock("@/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => getMock(...args),
    getPage: (...args: unknown[]) => getPageMock(...args),
    post: (...args: unknown[]) => postMock(...args),
    put: (...args: unknown[]) => putMock(...args),
    delete: (...args: unknown[]) => deleteMock(...args),
  },
}));

describe("aircraftKeys (key factory)", () => {
  test("계층 구조가 일관된다", () => {
    expect(aircraftKeys.all).toEqual(["aircraft"]);
    expect(aircraftKeys.lists()).toEqual(["aircraft", "list"]);
    expect(aircraftKeys.list({ page: 0, size: 20 })).toEqual([
      "aircraft",
      "list",
      { page: 0, size: 20 },
    ]);
    expect(aircraftKeys.details()).toEqual(["aircraft", "detail"]);
    expect(aircraftKeys.detail("abc")).toEqual(["aircraft", "detail", "abc"]);
  });
});

describe("aircraft service functions", () => {
  beforeEach(() => {
    getMock.mockReset();
    getPageMock.mockReset();
    postMock.mockReset();
    putMock.mockReset();
    deleteMock.mockReset();
  });

  test("fetchAircraftList: /api/v1/aircraft 에 query 파라미터 전달", async () => {
    getPageMock.mockResolvedValue({
      items: [{ id: "1", registrationNo: "HL-9201" }],
      page: { number: 0, size: 20, totalElements: 1, totalPages: 1 },
    });

    const result = await fetchAircraftList({ keyword: "HL", page: 0, size: 20 });

    expect(getPageMock).toHaveBeenCalledWith("/api/v1/aircraft", {
      query: { keyword: "HL", page: 0, size: 20 },
    });
    expect(result.items[0].registrationNo).toBe("HL-9201");
  });

  test("fetchAircraftDetail: /api/v1/aircraft/{id} 호출", async () => {
    getMock.mockResolvedValue({ id: "42", registrationNo: "HL-9202" });
    const result = await fetchAircraftDetail("42");
    expect(getMock).toHaveBeenCalledWith("/api/v1/aircraft/42");
    expect(result.id).toBe("42");
  });

  test("createAircraft: POST 본문 전달", async () => {
    postMock.mockResolvedValue({ id: "new", registrationNo: "HL-9999" });
    await createAircraft({ registrationNo: "HL-9999" });
    expect(postMock).toHaveBeenCalledWith("/api/v1/aircraft", {
      registrationNo: "HL-9999",
    });
  });

  test("updateAircraft: PUT /api/v1/aircraft/{id}", async () => {
    putMock.mockResolvedValue({ id: "42", registrationNo: "HL-9200" });
    await updateAircraft("42", { registrationNo: "HL-9200" });
    expect(putMock).toHaveBeenCalledWith("/api/v1/aircraft/42", {
      registrationNo: "HL-9200",
    });
  });

  test("deleteAircraft: DELETE /api/v1/aircraft/{id}", async () => {
    deleteMock.mockResolvedValue(undefined);
    await deleteAircraft("42");
    expect(deleteMock).toHaveBeenCalledWith("/api/v1/aircraft/42");
  });
});

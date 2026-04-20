import {
  passengerKeys,
  fetchPassengerList,
  createPassenger,
  updatePassenger,
  deletePassenger,
} from "@/services/passenger";

const getMock = jest.fn();
const getPageMock = jest.fn();
const postMock = jest.fn();
const putMock = jest.fn();
const deleteApiMock = jest.fn();

jest.mock("@/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => getMock(...args),
    getPage: (...args: unknown[]) => getPageMock(...args),
    post: (...args: unknown[]) => postMock(...args),
    put: (...args: unknown[]) => putMock(...args),
    delete: (...args: unknown[]) => deleteApiMock(...args),
  },
}));

describe("passengerKeys", () => {
  test("계층 구조", () => {
    expect(passengerKeys.all).toEqual(["passenger"]);
    expect(passengerKeys.detail("p1")).toEqual(["passenger", "detail", "p1"]);
  });
});

describe("passenger services", () => {
  beforeEach(() => {
    getMock.mockReset();
    getPageMock.mockReset();
    postMock.mockReset();
    putMock.mockReset();
    deleteApiMock.mockReset();
  });

  test("list 호출", async () => {
    getPageMock.mockResolvedValue({
      items: [],
      page: { number: 0, size: 20, totalElements: 0, totalPages: 0 },
    });
    await fetchPassengerList({
      keyword: "kim",
      companyId: "c1",
      page: 0,
      size: 20,
    });
    expect(getPageMock).toHaveBeenCalledWith("/api/v1/passengers", {
      query: { keyword: "kim", companyId: "c1", page: 0, size: 20 },
    });
  });

  test("CRUD 호출", async () => {
    postMock.mockResolvedValue({ id: "p1" });
    putMock.mockResolvedValue({ id: "p1" });
    deleteApiMock.mockResolvedValue(undefined);

    await createPassenger({ passengerName: "Kim" });
    expect(postMock).toHaveBeenCalledWith("/api/v1/passengers", {
      passengerName: "Kim",
    });

    await updatePassenger("p1", { passengerName: "Kim Updated" });
    expect(putMock).toHaveBeenCalledWith("/api/v1/passengers/p1", {
      passengerName: "Kim Updated",
    });

    await deletePassenger("p1");
    expect(deleteApiMock).toHaveBeenCalledWith("/api/v1/passengers/p1");
  });
});

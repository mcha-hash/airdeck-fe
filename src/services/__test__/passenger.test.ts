import {
  passengerKeys,
  fetchPassengerList,
  createPassenger,
  updatePassenger,
  deletePassenger,
} from "@/services/passenger";

const getMock = jest.fn();
const postMock = jest.fn();
const putMock = jest.fn();
const deleteApiMock = jest.fn();

jest.mock("@/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => getMock(...args),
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
    postMock.mockReset();
    putMock.mockReset();
    deleteApiMock.mockReset();
  });

  test("list 호출, 배열 반환", async () => {
    getMock.mockResolvedValue([]);
    await fetchPassengerList({
      keyword: "kim",
      companyId: "c1",
    });
    expect(getMock).toHaveBeenCalledWith("/api/v1/customer-passengers", {
      query: { keyword: "kim", companyId: "c1" },
    });
  });

  test("CRUD 호출", async () => {
    postMock.mockResolvedValue({ id: "p1" });
    putMock.mockResolvedValue({ id: "p1" });
    deleteApiMock.mockResolvedValue(undefined);

    await createPassenger({
      passengerName: "Kim",
      email: "kim@example.com",
    });
    expect(postMock).toHaveBeenCalledWith("/api/v1/customer-passengers", {
      passengerName: "Kim",
      email: "kim@example.com",
    });

    await updatePassenger("p1", {
      passengerName: "Kim Updated",
      email: "kim@example.com",
    });
    expect(putMock).toHaveBeenCalledWith("/api/v1/customer-passengers/p1", {
      passengerName: "Kim Updated",
      email: "kim@example.com",
    });

    await deletePassenger("p1");
    expect(deleteApiMock).toHaveBeenCalledWith("/api/v1/customer-passengers/p1");
  });
});

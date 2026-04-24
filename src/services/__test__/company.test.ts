import {
  companyKeys,
  fetchCompanyList,
  createCompany,
  updateCompany,
  deleteCompany,
} from "@/services/company";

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

describe("companyKeys", () => {
  test("계층 구조", () => {
    expect(companyKeys.all).toEqual(["company"]);
    expect(companyKeys.detail("co1")).toEqual(["company", "detail", "co1"]);
  });
});

describe("company services", () => {
  beforeEach(() => {
    getMock.mockReset();
    postMock.mockReset();
    putMock.mockReset();
    deleteApiMock.mockReset();
  });

  test("list 경로, 배열 반환", async () => {
    getMock.mockResolvedValue([]);
    await fetchCompanyList({ keyword: "acme" });
    expect(getMock).toHaveBeenCalledWith("/api/v1/customer-companies", {
      query: { keyword: "acme" },
    });
  });

  test("CRUD 호출", async () => {
    postMock.mockResolvedValue({ id: "co1" });
    putMock.mockResolvedValue({ id: "co1" });
    deleteApiMock.mockResolvedValue(undefined);

    await createCompany({
      companyName: "Acme",
      businessNo: "123-45-67890",
      email: "acme@example.com",
    });
    expect(postMock).toHaveBeenCalledWith("/api/v1/customer-companies", {
      companyName: "Acme",
      businessNo: "123-45-67890",
      email: "acme@example.com",
    });

    await updateCompany("co1", {
      companyName: "Acme Ltd",
      businessNo: "123-45-67890",
      email: "acme@example.com",
    });
    expect(putMock).toHaveBeenCalledWith("/api/v1/customer-companies/co1", {
      companyName: "Acme Ltd",
      businessNo: "123-45-67890",
      email: "acme@example.com",
    });

    await deleteCompany("co1");
    expect(deleteApiMock).toHaveBeenCalledWith("/api/v1/customer-companies/co1");
  });
});

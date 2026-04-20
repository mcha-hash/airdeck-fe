import {
  companyKeys,
  fetchCompanyList,
  createCompany,
  updateCompany,
  deleteCompany,
} from "@/services/company";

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

describe("companyKeys", () => {
  test("계층 구조", () => {
    expect(companyKeys.all).toEqual(["company"]);
    expect(companyKeys.detail("co1")).toEqual(["company", "detail", "co1"]);
  });
});

describe("company services", () => {
  beforeEach(() => {
    getMock.mockReset();
    getPageMock.mockReset();
    postMock.mockReset();
    putMock.mockReset();
    deleteApiMock.mockReset();
  });

  test("list 경로", async () => {
    getPageMock.mockResolvedValue({
      items: [],
      page: { number: 0, size: 20, totalElements: 0, totalPages: 0 },
    });
    await fetchCompanyList({ keyword: "acme", page: 0, size: 20 });
    expect(getPageMock).toHaveBeenCalledWith("/api/v1/companies", {
      query: { keyword: "acme", page: 0, size: 20 },
    });
  });

  test("CRUD 호출", async () => {
    postMock.mockResolvedValue({ id: "co1" });
    putMock.mockResolvedValue({ id: "co1" });
    deleteApiMock.mockResolvedValue(undefined);

    await createCompany({ companyName: "Acme" });
    expect(postMock).toHaveBeenCalledWith("/api/v1/companies", {
      companyName: "Acme",
    });

    await updateCompany("co1", { companyName: "Acme Ltd" });
    expect(putMock).toHaveBeenCalledWith("/api/v1/companies/co1", {
      companyName: "Acme Ltd",
    });

    await deleteCompany("co1");
    expect(deleteApiMock).toHaveBeenCalledWith("/api/v1/companies/co1");
  });
});

import { enumKeys, fetchEnums } from "@/services/enums";

const getMock = jest.fn();

jest.mock("@/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => getMock(...args),
  },
}));

beforeEach(() => {
  getMock.mockReset();
});

describe("enumKeys", () => {
  test("계층 구조", () => {
    expect(enumKeys.all).toEqual(["enums"]);
    expect(enumKeys.catalog()).toEqual(["enums", "catalog"]);
  });
});

describe("fetchEnums", () => {
  test("GET /api/v1/enums 호출, { [enumName]: { dto, options } } 형태 그대로 반환", async () => {
    const catalog = {
      flightRule: { dto: "ScheduleRequest/Response.flightRule", options: ["I", "V"] },
    };
    getMock.mockResolvedValue(catalog);
    const r = await fetchEnums();
    expect(getMock).toHaveBeenCalledWith("/api/v1/enums");
    expect(r).toEqual(catalog);
  });
});

import {
  crewExperienceKeys,
  fetchExperiences,
  createExperience,
  updateExperience,
  deleteExperience,
} from "@/services/crew-experience";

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

beforeEach(() => {
  getMock.mockReset();
  postMock.mockReset();
  putMock.mockReset();
  deleteApiMock.mockReset();
});

// crewExperienceKeys 는 crewKeys.detail(crewId) 를 상속한다 — 크루 상세 캐시와 계층 공유.
describe("crewExperienceKeys", () => {
  test("crewKeys.detail(crewId) 를 접두로 상속", () => {
    expect(crewExperienceKeys.all("c1")).toEqual([
      "crew",
      "detail",
      "c1",
      "experiences",
    ]);
    expect(crewExperienceKeys.detail("c1", "e1")).toEqual([
      "crew",
      "detail",
      "c1",
      "experiences",
      "e1",
    ]);
  });
});

describe("fetchExperiences", () => {
  test("GET /api/v1/crew-members/{crewId}/experiences — 배열 응답 그대로 반환", async () => {
    const list = [{ id: "e1", crewMemberId: "P001" }];
    getMock.mockResolvedValue(list);
    const r = await fetchExperiences("P001");
    expect(getMock).toHaveBeenCalledWith(
      "/api/v1/crew-members/P001/experiences"
    );
    expect(r).toEqual(list);
  });

  test("{ content: [...] } 래핑 응답은 벗겨서 반환", async () => {
    getMock.mockResolvedValue({ content: [{ id: "e1" }] });
    const r = await fetchExperiences("P001");
    expect(r).toEqual([{ id: "e1" }]);
  });

  test("content 도 없는 빈 객체는 빈 배열로 방어", async () => {
    getMock.mockResolvedValue({});
    expect(await fetchExperiences("P001")).toEqual([]);
  });
});

describe("create/update/delete", () => {
  test("createExperience — POST body 그대로 전달", async () => {
    postMock.mockResolvedValue({ id: "e1" });
    await createExperience("P001", {
      aircraftType: "AW-139",
      experienceType: "PIC",
    });
    expect(postMock).toHaveBeenCalledWith(
      "/api/v1/crew-members/P001/experiences",
      { aircraftType: "AW-139", experienceType: "PIC" }
    );
  });

  test("updateExperience — PUT /experiences/{expId}", async () => {
    putMock.mockResolvedValue({ id: "e1" });
    await updateExperience("P001", "e1", {
      aircraftType: "AW-139",
      experienceType: "PIC",
    });
    expect(putMock).toHaveBeenCalledWith(
      "/api/v1/crew-members/P001/experiences/e1",
      { aircraftType: "AW-139", experienceType: "PIC" }
    );
  });

  test("deleteExperience — DELETE /experiences/{expId}", async () => {
    deleteApiMock.mockResolvedValue(undefined);
    await deleteExperience("P001", "e1");
    expect(deleteApiMock).toHaveBeenCalledWith(
      "/api/v1/crew-members/P001/experiences/e1"
    );
  });
});

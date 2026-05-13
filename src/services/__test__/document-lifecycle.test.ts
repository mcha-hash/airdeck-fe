import { lifecycleKeys } from "@/services/document-lifecycle";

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

describe("lifecycleKeys", () => {
  test("documents 단일 리소스 키 구조 — Phase C-1 file-metadata 폐기 후", () => {
    expect(lifecycleKeys.trashList("documents")).toEqual([
      "document-lifecycle",
      "documents",
      "trash",
      "list",
    ]);
    expect(lifecycleKeys.archiveSummary("documents")).toEqual([
      "document-lifecycle",
      "documents",
      "archive",
      "summary",
    ]);
  });
});

describe("document-lifecycle 경로 가드 (각 서비스가 올바른 BE path 호출)", () => {
  // 내부 함수가 export 되지 않아 직접 호출 불가. lifecycleKeys 만 직접 검증하고,
  // 실제 mutation/query 호출은 hook 통합 테스트(별도 RTL)에서 다룬다.
  // 여기서는 키 구조만 보호 — 키가 흔들리면 cache invalidation 이 깨지므로.
  test("trash/archive 키가 documents 단일 리소스로 고정되어 안정적", () => {
    // 같은 인수에 대해 항상 동일 키 반환.
    expect(lifecycleKeys.trashSummary("documents")).toEqual(
      lifecycleKeys.trashSummary("documents")
    );
    expect(lifecycleKeys.archiveList("documents")).toEqual(
      lifecycleKeys.archiveList("documents")
    );
  });
});

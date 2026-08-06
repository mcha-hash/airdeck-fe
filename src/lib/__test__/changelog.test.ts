import fs from "node:fs";

jest.mock("node:fs");

const mockReadFileSync = fs.readFileSync as unknown as jest.Mock;

// release-please 표준 포맷 실 샘플 (CHANGELOG.md 발췌, 커밋 링크 포함)
const SAMPLE_CHANGELOG = `# Changelog

이 파일은 release-please 가 자동 관리합니다.

## [0.1.10](https://github.com/JH2305/AirDeck/compare/v0.1.9...v0.1.10) (2026-08-03)


### 새 기능

* **dashboard:** 운항 타임라인 블록에 호버 툴팁 ([7409ea0](https://github.com/JH2305/AirDeck/commit/7409ea0))
* **resource:** 이착륙장 허가 통합 목록 화면 ([72bf0c8](https://github.com/JH2305/AirDeck/commit/72bf0c8))


### 버그 수정

* **api:** 403 응답을 코드 대신 권한 안내 문구로 표시 ([81cd406](https://github.com/JH2305/AirDeck/commit/81cd406))

## [0.1.9](https://github.com/JH2305/AirDeck/compare/v0.1.8...v0.1.9) (2026-07-30)


### 새 기능

* NOTAM 화면 3분할 개편 ([8fcb28a](https://github.com/JH2305/AirDeck/commit/8fcb28a))
`;

function setupFs(opts: {
  changelog?: string | Error;
  releaseTimes?: string | Error;
}) {
  mockReadFileSync.mockImplementation((p: string) => {
    const path = String(p);
    if (path.endsWith("release-times.json")) {
      if (opts.releaseTimes instanceof Error) throw opts.releaseTimes;
      if (opts.releaseTimes === undefined) {
        throw Object.assign(new Error("ENOENT"), { code: "ENOENT" });
      }
      return opts.releaseTimes;
    }
    if (path.endsWith("CHANGELOG.md")) {
      if (opts.changelog instanceof Error) throw opts.changelog;
      if (opts.changelog === undefined) {
        throw Object.assign(new Error("ENOENT"), { code: "ENOENT" });
      }
      return opts.changelog;
    }
    throw new Error(`unexpected path: ${path}`);
  });
}

// jest 모듈 캐시 때문에 매 테스트마다 새로 import (파일 스코프 상태 없음 확인 겸 격리)
function loadGetChangelog() {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return (require("../changelog") as typeof import("../changelog")).getChangelog;
}

afterEach(() => {
  jest.resetAllMocks();
});

describe("getChangelog — CHANGELOG.md 파싱 (release-please 포맷, docs 없음 → 실측 포맷 기준)", () => {
  test("버전 헤딩에서 version/date 를 추출한다", () => {
    setupFs({ changelog: SAMPLE_CHANGELOG });
    const entries = loadGetChangelog()();
    expect(entries[0].version).toBe("0.1.10");
    expect(entries[0].date).toBe("2026-08-03");
    expect(entries[1].version).toBe("0.1.9");
    expect(entries[1].date).toBe("2026-07-30");
  });

  test("섹션(### 새 기능/버그 수정) 과 항목을 함께 파싱한다", () => {
    setupFs({ changelog: SAMPLE_CHANGELOG });
    const entries = loadGetChangelog()();
    const first = entries[0];
    expect(first.sections.map((s) => s.heading)).toEqual(["새 기능", "버그 수정"]);
    expect(first.sections[0].items).toHaveLength(2);
    expect(first.sections[1].items).toHaveLength(1);
  });

  test("항목 끝의 커밋 해시/링크 접미부 '([hash](url))' 를 제거한다", () => {
    setupFs({ changelog: SAMPLE_CHANGELOG });
    const entries = loadGetChangelog()();
    expect(entries[0].sections[0].items[0].text).toBe(
      "운항 타임라인 블록에 호버 툴팁",
    );
    // 원본 텍스트에는 남아있으면 안 됨 (커밋 해시가 파싱 결과에 노출되지 않아야 함)
    expect(entries[0].sections[0].items[0].text).not.toMatch(/\[[0-9a-f]{7}\]/);
  });

  // release-please 는 conventional commit scope 를 `**scope:**` 로 넣는다. 다이얼로그는
  // 마크다운을 렌더하지 않으므로, 별표가 화면에 그대로 노출되면 안 된다.
  test("'**scope:**' 접두를 scope 로 분리하고 본문에서 별표를 제거한다", () => {
    setupFs({ changelog: SAMPLE_CHANGELOG });
    const entries = loadGetChangelog()();
    expect(entries[0].sections[0].items[0]).toEqual({
      scope: "dashboard",
      text: "운항 타임라인 블록에 호버 툴팁",
    });
    expect(entries[0].sections[1].items[0]).toEqual({
      scope: "api",
      text: "403 응답을 코드 대신 권한 안내 문구로 표시",
    });
  });

  test("scope 없는 항목은 scope 가 undefined 이고 본문만 남는다", () => {
    setupFs({ changelog: SAMPLE_CHANGELOG });
    const entries = loadGetChangelog()();
    expect(entries[1].sections[0].items[0]).toEqual({
      text: "NOTAM 화면 3분할 개편",
    });
  });

  test("본문 중간의 강조 표기도 남기지 않는다", () => {
    setupFs({
      changelog:
        "## 1.2.0 (2026-06-30)\n\n### 새 기능\n\n* **ofp:** 중량 **자동** 계산\n",
    });
    const entries = loadGetChangelog()();
    expect(entries[0].sections[0].items[0]).toEqual({
      scope: "ofp",
      text: "중량 자동 계산",
    });
  });

  test("대괄호/링크 없는 단순 버전 헤딩(`## 1.2.0 (날짜)`)도 인식한다", () => {
    setupFs({
      changelog:
        "## 1.2.0 (2026-06-30)\n\n### Features\n\n* 단순 헤딩 테스트\n",
    });
    const entries = loadGetChangelog()();
    expect(entries[0].version).toBe("1.2.0");
    expect(entries[0].date).toBe("2026-06-30");
  });

  test("파일이 없거나 읽기 실패하면 빈 배열을 반환한다 (throw 하지 않음)", () => {
    setupFs({ changelog: undefined });
    expect(loadGetChangelog()()).toEqual([]);
  });

  test("섹션/항목이 없는 버전도 sections: [] 로 정상 포함된다", () => {
    setupFs({ changelog: "## 0.0.1 (2026-01-01)\n" });
    const entries = loadGetChangelog()();
    expect(entries).toHaveLength(1);
    expect(entries[0].sections).toEqual([]);
  });

  test("10개 초과 버전은 최신 10개만 반환한다 (MAX_VERSIONS)", () => {
    const many = Array.from(
      { length: 15 },
      (_, i) => `## 0.0.${15 - i} (2026-01-${String(i + 1).padStart(2, "0")})\n`,
    ).join("\n");
    setupFs({ changelog: many });
    const entries = loadGetChangelog()();
    expect(entries).toHaveLength(10);
    expect(entries[0].version).toBe("0.0.15");
    expect(entries[9].version).toBe("0.0.6");
  });
});

describe("getChangelog — release-times.json 병합 (dateTime)", () => {
  test("release-times.json 에 해당 버전이 있으면 dateTime 을 채운다", () => {
    setupFs({
      changelog: SAMPLE_CHANGELOG,
      releaseTimes: JSON.stringify({ "0.1.10": "2026-08-03T05:00:00Z" }),
    });
    const entries = loadGetChangelog()();
    expect(entries[0].dateTime).toBe("2026-08-03T05:00:00Z");
  });

  test("release-times.json 에 없는 버전은 dateTime 이 undefined 로 남는다", () => {
    setupFs({
      changelog: SAMPLE_CHANGELOG,
      releaseTimes: JSON.stringify({ "9.9.9": "2026-01-01T00:00:00Z" }),
    });
    const entries = loadGetChangelog()();
    expect(entries[0].dateTime).toBeUndefined();
  });

  test("release-times.json 이 없어도(로컬/dev) CHANGELOG 파싱 자체는 실패하지 않는다", () => {
    setupFs({ changelog: SAMPLE_CHANGELOG, releaseTimes: undefined });
    const entries = loadGetChangelog()();
    expect(entries[0].version).toBe("0.1.10");
    expect(entries[0].dateTime).toBeUndefined();
  });

  test("release-times.json 이 유효하지 않은 JSON 이어도 CHANGELOG 파싱은 정상 동작한다", () => {
    setupFs({ changelog: SAMPLE_CHANGELOG, releaseTimes: "{invalid json" });
    const entries = loadGetChangelog()();
    expect(entries[0].version).toBe("0.1.10");
    expect(entries[0].dateTime).toBeUndefined();
  });
});

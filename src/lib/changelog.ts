// Server-only — "use client" 금지
import fs from "node:fs";
import path from "node:path";

export interface ChangelogSection {
  heading: string;
  items: string[];
}

export interface ChangelogEntry {
  version: string;
  date: string;
  /** 릴리스 시각(ISO). release-times.json(GitHub Releases published_at) 에서 병합. 없으면 undefined. */
  dateTime?: string;
  sections: ChangelogSection[];
}

const MAX_VERSIONS = 10;

/**
 * 커밋 해시/링크 접미부 `([sha](url))` 제거.
 * 예: `* 설명 text ([abc1234](https://...))` → `설명 text`
 */
function stripCommitSuffix(line: string): string {
  // `([hash](url))` 패턴 제거 — 줄 끝에 위치
  return line.replace(/\s*\(\[[^\]]+\]\([^)]+\)\)\s*$/, "").trim();
}

/**
 * 프로젝트 루트 CHANGELOG.md 를 읽어 release-please 포맷으로 파싱.
 * 파일이 없거나 오류 발생 시 빈 배열 반환.
 */
export function getChangelog(): ChangelogEntry[] {
  try {
    const filePath = path.resolve(process.cwd(), "CHANGELOG.md");
    const raw = fs.readFileSync(filePath, "utf-8");
    const entries = parseChangelog(raw);
    // 버전별 릴리스 시각 병합 — 모든 버전에 날짜+시각을 표기하기 위함.
    const times = getReleaseTimes();
    for (const e of entries) {
      const iso = times[e.version];
      if (iso) e.dateTime = iso;
    }
    return entries;
  } catch {
    return [];
  }
}

/**
 * 버전 → 릴리스 시각(ISO) 맵. CI(deploy.yml)가 GitHub Releases 의 published_at 으로
 * `release-times.json` 을 생성해 이미지에 포함. 파일이 없으면(로컬/dev) 빈 맵 →
 * 다이얼로그가 최신 항목은 빌드 시각, 그 외는 CHANGELOG 날짜로 폴백한다.
 */
function getReleaseTimes(): Record<string, string> {
  try {
    const p = path.resolve(process.cwd(), "release-times.json");
    const parsed: unknown = JSON.parse(fs.readFileSync(p, "utf-8"));
    return parsed && typeof parsed === "object"
      ? (parsed as Record<string, string>)
      : {};
  } catch {
    return {};
  }
}

function parseChangelog(raw: string): ChangelogEntry[] {
  const lines = raw.split(/\r?\n/);
  const entries: ChangelogEntry[] = [];

  let current: ChangelogEntry | null = null;
  let currentSection: ChangelogSection | null = null;

  // release-please 버전 헤딩: `## [1.2.0](url) (2026-06-30)`
  // 또는 단순: `## [1.2.0] (2026-06-30)` / `## 1.2.0 (2026-06-30)`
  const versionRe = /^##\s+\[?([^\](\s]+)\]?(?:\([^)]*\))?\s*\((\d{4}-\d{2}-\d{2})\)/;
  // 섹션 헤딩: `### Features` 등
  const sectionRe = /^###\s+(.+)/;
  // 항목: `* 설명` 또는 `- 설명`
  const itemRe = /^[*-]\s+(.+)/;

  for (const line of lines) {
    const versionMatch = versionRe.exec(line);
    if (versionMatch) {
      // 이전 섹션 flush
      if (currentSection && current) {
        current.sections.push(currentSection);
        currentSection = null;
      }
      // 이전 버전 flush
      if (current) {
        entries.push(current);
        if (entries.length >= MAX_VERSIONS) break;
      }
      current = {
        version: versionMatch[1],
        date: versionMatch[2],
        sections: [],
      };
      continue;
    }

    if (!current) continue;

    const sectionMatch = sectionRe.exec(line);
    if (sectionMatch) {
      if (currentSection) {
        current.sections.push(currentSection);
      }
      currentSection = { heading: sectionMatch[1].trim(), items: [] };
      continue;
    }

    const itemMatch = itemRe.exec(line);
    if (itemMatch && currentSection) {
      const cleaned = stripCommitSuffix(itemMatch[1]);
      if (cleaned) {
        currentSection.items.push(cleaned);
      }
    }
  }

  // 마지막 블록 flush
  if (entries.length < MAX_VERSIONS) {
    if (currentSection && current) {
      current.sections.push(currentSection);
    }
    if (current) {
      entries.push(current);
    }
  }

  return entries;
}

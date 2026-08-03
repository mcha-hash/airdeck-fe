import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";
import type { components } from "@/types/api";

// 2026-05-26 sync-api: BE 가 settings 를 SERVER/FRONT 두 scope 로 분리.
// FE 는 scope 인자로 server-settings / frontend-settings endpoint 를 switch.
export type SettingScope = "SERVER" | "FRONT";

// 통합 응답/요청 타입 — server/frontend 모두 동일 DTO 사용.
export type SettingResponse = components["schemas"]["ServerSettingResponse"];
export type SettingsSingleUpdateRequest =
  components["schemas"]["SettingsSingleUpdateRequest"];
export type SettingsGroupResponse =
  components["schemas"]["SettingsGroupResponse"];

// 호환 alias — 기존 system-settings-form 의 import 보존.
export type FrontendSettingResponse = SettingResponse;
export type FrontendSettingRequest = SettingsSingleUpdateRequest;

function basePath(scope: SettingScope): string {
  return scope === "SERVER" ? "/api/v1/server-settings" : "/api/v1/frontend-settings";
}

export const settingsKeys = {
  all: ["settings"] as const,
  scope: (scope: SettingScope) => [...settingsKeys.all, scope] as const,
  list: (scope: SettingScope) => [...settingsKeys.scope(scope), "list"] as const,
  grouped: (scope: SettingScope) =>
    [...settingsKeys.scope(scope), "grouped"] as const,
  restart: (scope: SettingScope) =>
    [...settingsKeys.scope(scope), "restart-pending"] as const,
};

// ─── Fetch ────────────────────────────────────────────────────────────────────

export async function fetchSettings(
  scope: SettingScope,
  /**
   * 설정 화면 밖(대시보드 등)에서 곁다리로 읽을 때 쓴다. 설정 모듈은 ADMIN 전용이라
   * OPERATOR·VIEWER 호출이 403 이 될 수 있는데, 그 경우 화면의 주 기능과 무관한
   * 토스트가 뜨는 것을 막고 호출부가 기본값으로 조용히 폴백하게 한다.
   */
  options?: { skipErrorToast?: boolean },
): Promise<SettingResponse[]> {
  // BE 가 /server-settings 와 /frontend-settings 두 path 를 두지만 swagger description 이 동일하고
  // 실제로 같은 데이터(전체 settings)를 반환하는 케이스 관찰됨 (path-level scope 필터링 미적용).
  // FE 가 응답을 s.scope 로 한 번 더 필터링해 정합 보장. scope 미지정(null) 응답은 category 기반
  // BE 자동 결정에 위임된 항목이므로 SERVER scope 호출 시에만 포함시켜 누락 방지.
  const list = await apiClient.get<SettingResponse[]>(basePath(scope), {
    skipErrorToast: options?.skipErrorToast,
  });
  return list.filter((s) => {
    const responseScope = (s.scope ?? "").toUpperCase();
    if (responseScope === "SERVER") return scope === "SERVER";
    if (responseScope === "FRONT" || responseScope === "FRONTEND")
      return scope === "FRONT";
    // scope 누락 — SERVER 호출 시에만 fallback 포함
    return scope === "SERVER";
  });
}

export async function fetchGroupedSettings(
  scope: SettingScope,
): Promise<SettingsGroupResponse[]> {
  return apiClient.get<SettingsGroupResponse[]>(`${basePath(scope)}/grouped`);
}

export async function fetchRestartPending(
  scope: SettingScope,
): Promise<boolean> {
  return apiClient.get<boolean>(`${basePath(scope)}/restart-pending`);
}

export async function exportSettings(
  scope: SettingScope,
): Promise<Record<string, string>> {
  return apiClient.get<Record<string, string>>(`${basePath(scope)}/export`);
}

// ─── Mutate ───────────────────────────────────────────────────────────────────

export async function updateSetting(
  scope: SettingScope,
  key: string,
  body: SettingsSingleUpdateRequest,
): Promise<SettingResponse> {
  return apiClient.put<SettingResponse>(`${basePath(scope)}/${key}`, body);
}

export async function resetSingleSetting(
  scope: SettingScope,
  key: string,
): Promise<SettingResponse> {
  return apiClient.post<SettingResponse>(
    `${basePath(scope)}/${key}/reset`,
    undefined,
  );
}

export async function resetAllSettings(scope: SettingScope): Promise<void> {
  await apiClient.post<void>(`${basePath(scope)}/reset`, undefined);
}

export async function importSettings(
  scope: SettingScope,
  body: Record<string, string>,
): Promise<unknown> {
  return apiClient.post<unknown>(`${basePath(scope)}/import`, body);
}

// ─── Hooks ────────────────────────────────────────────────────────────────────

export function useSettings(
  scope: SettingScope,
  options?: { skipErrorToast?: boolean },
) {
  return useQuery<SettingResponse[]>({
    queryKey: settingsKeys.list(scope),
    queryFn: () => fetchSettings(scope, options),
    placeholderData: (prev) => prev,
  });
}

export function useGroupedSettings(scope: SettingScope) {
  return useQuery<SettingsGroupResponse[]>({
    queryKey: settingsKeys.grouped(scope),
    queryFn: () => fetchGroupedSettings(scope),
    placeholderData: (prev) => prev,
  });
}

export function useRestartPending(scope: SettingScope) {
  return useQuery<boolean>({
    queryKey: settingsKeys.restart(scope),
    queryFn: () => fetchRestartPending(scope),
    // 재시작 상태는 5분마다 자동 갱신 — 운영자가 다른 채널로 재시작 시 자동 반영.
    refetchInterval: 5 * 60 * 1000,
  });
}

export function useUpdateSettingScoped(scope: SettingScope) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      key,
      body,
    }: {
      key: string;
      body: SettingsSingleUpdateRequest;
    }) => updateSetting(scope, key, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: settingsKeys.scope(scope) });
    },
  });
}

export function useResetSingleSetting(scope: SettingScope) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (key: string) => resetSingleSetting(scope, key),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: settingsKeys.scope(scope) });
    },
  });
}

export function useResetAllSettings(scope: SettingScope) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => resetAllSettings(scope),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: settingsKeys.scope(scope) });
    },
  });
}

export function useImportSettings(scope: SettingScope) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Record<string, string>) => importSettings(scope, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: settingsKeys.scope(scope) });
    },
  });
}

// ─── 호환 alias (기존 호출처 보존) ──────────────────────────────────────────────
// system-settings-form.tsx 는 SERVER scope 를 기본으로 사용해 왔으므로 SERVER 로 alias.
export function useSettingsList() {
  return useSettings("SERVER");
}

export function useUpdateSetting() {
  return useUpdateSettingScoped("SERVER");
}

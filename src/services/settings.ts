import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";
import type { components } from "@/types/api";

export type AppSettingRequest = components["schemas"]["AppSettingRequest"];
export type AppSettingResponse = components["schemas"]["AppSettingResponse"];

const BASE = "/api/v1/app-settings";

export const settingsKeys = {
  all: ["app-setting"] as const,
  lists: () => [...settingsKeys.all, "list"] as const,
  list: () => [...settingsKeys.lists()] as const,
  details: () => [...settingsKeys.all, "detail"] as const,
  detail: (key: string) => [...settingsKeys.details(), key] as const,
};

export async function fetchSettingsList(): Promise<AppSettingResponse[]> {
  return apiClient.get<AppSettingResponse[]>(BASE);
}

export async function fetchSettingDetail(key: string): Promise<AppSettingResponse> {
  return apiClient.get<AppSettingResponse>(`${BASE}/${key}`);
}

export async function updateSetting(
  key: string,
  body: AppSettingRequest
): Promise<AppSettingResponse> {
  return apiClient.put<AppSettingResponse>(`${BASE}/${key}`, body);
}

export function useSettingsList() {
  return useQuery<AppSettingResponse[]>({
    queryKey: settingsKeys.list(),
    queryFn: fetchSettingsList,
    placeholderData: (prev) => prev,
  });
}

export function useUpdateSetting() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ key, body }: { key: string; body: AppSettingRequest }) =>
      updateSetting(key, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: settingsKeys.lists() });
    },
  });
}

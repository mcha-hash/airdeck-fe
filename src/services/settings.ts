import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";
import type { components } from "@/types/api";

export type FrontendSettingRequest =
  components["schemas"]["FrontendSettingRequest"];
export type FrontendSettingResponse =
  components["schemas"]["FrontendSettingResponse"];

const BASE = "/api/v1/frontend-settings";

export const settingsKeys = {
  all: ["frontend-setting"] as const,
  lists: () => [...settingsKeys.all, "list"] as const,
  list: () => [...settingsKeys.lists()] as const,
  details: () => [...settingsKeys.all, "detail"] as const,
  detail: (key: string) => [...settingsKeys.details(), key] as const,
};

export async function fetchSettingsList(): Promise<FrontendSettingResponse[]> {
  return apiClient.get<FrontendSettingResponse[]>(BASE);
}

export async function fetchSettingDetail(
  key: string
): Promise<FrontendSettingResponse> {
  return apiClient.get<FrontendSettingResponse>(`${BASE}/${key}`);
}

export async function updateSetting(
  key: string,
  body: FrontendSettingRequest
): Promise<FrontendSettingResponse> {
  return apiClient.put<FrontendSettingResponse>(`${BASE}/${key}`, body);
}

export function useSettingsList() {
  return useQuery<FrontendSettingResponse[]>({
    queryKey: settingsKeys.list(),
    queryFn: fetchSettingsList,
    placeholderData: (prev) => prev,
  });
}

export function useUpdateSetting() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      key,
      body,
    }: {
      key: string;
      body: FrontendSettingRequest;
    }) => updateSetting(key, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: settingsKeys.lists() });
    },
  });
}

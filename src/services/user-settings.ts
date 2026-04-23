import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";
import type { components } from "@/types/api";

export type UserSettingResponse =
  components["schemas"]["UserSettingResponse"];
export type UserSettingUpdateRequest =
  components["schemas"]["UserSettingUpdateRequest"];

const BASE = "/api/v1/user-settings";

export const userSettingsKeys = {
  all: ["user-setting"] as const,
  detail: () => [...userSettingsKeys.all, "detail"] as const,
};

export async function fetchUserSetting(): Promise<UserSettingResponse> {
  return apiClient.get<UserSettingResponse>(BASE);
}

export async function updateUserSetting(
  body: UserSettingUpdateRequest
): Promise<UserSettingResponse> {
  return apiClient.put<UserSettingResponse>(BASE, body);
}

export function useUserSetting() {
  return useQuery<UserSettingResponse>({
    queryKey: userSettingsKeys.detail(),
    queryFn: fetchUserSetting,
    placeholderData: (prev) => prev,
  });
}

export function useUpdateUserSetting() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: UserSettingUpdateRequest) => updateUserSetting(body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: userSettingsKeys.detail() });
    },
  });
}

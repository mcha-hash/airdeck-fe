import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";
import type { components } from "@/types/api";

export type UserResponse = components["schemas"]["UserResponse"];
export type UserCreateRequest = components["schemas"]["UserCreateRequest"];
export type UserUpdateRequest = components["schemas"]["UserUpdateRequest"];
export type PasswordResetRequest = components["schemas"]["PasswordResetRequest"];

const BASE = "/api/v1/users";

export const userKeys = {
  all: ["user"] as const,
  lists: () => [...userKeys.all, "list"] as const,
  list: () => [...userKeys.lists()] as const,
  details: () => [...userKeys.all, "detail"] as const,
  detail: (id: string) => [...userKeys.details(), id] as const,
};

export async function fetchUserList(): Promise<UserResponse[]> {
  return apiClient.get<UserResponse[]>(BASE);
}

export async function fetchUserDetail(id: string): Promise<UserResponse> {
  return apiClient.get<UserResponse>(`${BASE}/${id}`);
}

export async function createUser(body: UserCreateRequest): Promise<UserResponse> {
  return apiClient.post<UserResponse>(BASE, body);
}

export async function updateUser(
  id: string,
  body: UserUpdateRequest
): Promise<UserResponse> {
  return apiClient.put<UserResponse>(`${BASE}/${id}`, body);
}

export async function deleteUser(id: string): Promise<void> {
  await apiClient.delete<void>(`${BASE}/${id}`);
}

export async function resetUserPassword(
  id: string,
  body: PasswordResetRequest
): Promise<void> {
  await apiClient.put<void>(`${BASE}/${id}/password`, body);
}

export function useUserList() {
  return useQuery<UserResponse[]>({
    queryKey: userKeys.list(),
    queryFn: fetchUserList,
    placeholderData: (prev) => prev,
  });
}

export function useUserDetail(id: string | null | undefined) {
  return useQuery<UserResponse>({
    queryKey: userKeys.detail(id ?? ""),
    queryFn: () => fetchUserDetail(id as string),
    enabled: Boolean(id),
  });
}

export function useCreateUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: UserCreateRequest) => createUser(body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: userKeys.lists() });
    },
  });
}

export function useUpdateUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UserUpdateRequest }) =>
      updateUser(id, body),
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: userKeys.lists() });
      qc.invalidateQueries({ queryKey: userKeys.detail(variables.id) });
    },
  });
}

export function useDeleteUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteUser(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: userKeys.lists() });
    },
  });
}

export function useResetUserPassword() {
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: PasswordResetRequest }) =>
      resetUserPassword(id, body),
  });
}

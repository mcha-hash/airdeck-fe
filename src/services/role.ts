import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";
import type { components } from "@/types/api";

export type RoleResponse = components["schemas"]["RoleResponse"];
export type RoleRequest = components["schemas"]["RoleRequest"];

const BASE = "/api/v1/user-roles";

export const roleKeys = {
  all: ["role"] as const,
  lists: () => [...roleKeys.all, "list"] as const,
  list: () => [...roleKeys.lists()] as const,
  details: () => [...roleKeys.all, "detail"] as const,
  detail: (userId: string) => [...roleKeys.details(), userId] as const,
};

export async function fetchRoleList(): Promise<RoleResponse[]> {
  return apiClient.get<RoleResponse[]>(BASE);
}

export async function fetchRoleDetail(userId: string): Promise<RoleResponse> {
  return apiClient.get<RoleResponse>(`${BASE}/${userId}`);
}

export async function createRole(body: RoleRequest): Promise<RoleResponse> {
  return apiClient.post<RoleResponse>(BASE, body);
}

export async function updateRole(
  userId: string,
  body: RoleRequest
): Promise<RoleResponse> {
  return apiClient.put<RoleResponse>(`${BASE}/${userId}`, body);
}

export async function deleteRole(userId: string): Promise<void> {
  await apiClient.delete<void>(`${BASE}/${userId}`);
}

export function useRoleList() {
  return useQuery<RoleResponse[]>({
    queryKey: roleKeys.list(),
    queryFn: fetchRoleList,
    placeholderData: (prev) => prev,
  });
}

export function useRoleDetail(userId: string | null | undefined) {
  return useQuery<RoleResponse>({
    queryKey: roleKeys.detail(userId ?? ""),
    queryFn: () => fetchRoleDetail(userId as string),
    enabled: Boolean(userId),
  });
}

export function useCreateRole() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: RoleRequest) => createRole(body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: roleKeys.lists() });
    },
  });
}

export function useUpdateRole() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, body }: { userId: string; body: RoleRequest }) =>
      updateRole(userId, body),
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: roleKeys.lists() });
      qc.invalidateQueries({ queryKey: roleKeys.detail(variables.userId) });
    },
  });
}

export function useDeleteRole() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) => deleteRole(userId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: roleKeys.lists() });
    },
  });
}

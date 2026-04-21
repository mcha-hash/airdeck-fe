import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";
import type { components } from "@/types/api";

export type RoleResponse = components["schemas"]["RoleResponse"];
export type RoleRequest = components["schemas"]["RoleRequest"];

const BASE = "/api/v1/roles";

export const roleKeys = {
  all: ["role"] as const,
  lists: () => [...roleKeys.all, "list"] as const,
  list: () => [...roleKeys.lists()] as const,
  details: () => [...roleKeys.all, "detail"] as const,
  detail: (name: string) => [...roleKeys.details(), name] as const,
};

export async function fetchRoleList(): Promise<RoleResponse[]> {
  return apiClient.get<RoleResponse[]>(BASE);
}

export async function fetchRoleDetail(name: string): Promise<RoleResponse> {
  return apiClient.get<RoleResponse>(`${BASE}/${name}`);
}

export async function createRole(body: RoleRequest): Promise<RoleResponse> {
  return apiClient.post<RoleResponse>(BASE, body);
}

export async function updateRole(
  name: string,
  body: RoleRequest
): Promise<RoleResponse> {
  return apiClient.put<RoleResponse>(`${BASE}/${name}`, body);
}

export async function deleteRole(name: string): Promise<void> {
  await apiClient.delete<void>(`${BASE}/${name}`);
}

export function useRoleList() {
  return useQuery<RoleResponse[]>({
    queryKey: roleKeys.list(),
    queryFn: fetchRoleList,
    placeholderData: (prev) => prev,
  });
}

export function useRoleDetail(name: string | null | undefined) {
  return useQuery<RoleResponse>({
    queryKey: roleKeys.detail(name ?? ""),
    queryFn: () => fetchRoleDetail(name as string),
    enabled: Boolean(name),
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
    mutationFn: ({ name, body }: { name: string; body: RoleRequest }) =>
      updateRole(name, body),
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: roleKeys.lists() });
      qc.invalidateQueries({ queryKey: roleKeys.detail(variables.name) });
    },
  });
}

export function useDeleteRole() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => deleteRole(name),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: roleKeys.lists() });
    },
  });
}

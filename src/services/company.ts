import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";
import type { UnwrappedPage } from "@/lib/api/types";
import type { components } from "@/types/api";

export type Company = components["schemas"]["CompanyResponse"];
export type CompanyRequest = components["schemas"]["CompanyRequest"];

export interface CompanyListParams {
  keyword?: string;
  status?: string;
  page?: number;
  size?: number;
  sort?: string;
  direction?: "ASC" | "DESC";
}

const BASE = "/api/v1/companies";

export const companyKeys = {
  all: ["company"] as const,
  lists: () => [...companyKeys.all, "list"] as const,
  list: (params: CompanyListParams) => [...companyKeys.lists(), params] as const,
  details: () => [...companyKeys.all, "detail"] as const,
  detail: (id: string) => [...companyKeys.details(), id] as const,
};

export async function fetchCompanyList(
  params: CompanyListParams
): Promise<UnwrappedPage<Company>> {
  return apiClient.getPage<Company>(BASE, { query: { ...params } });
}

export async function fetchCompanyDetail(id: string): Promise<Company> {
  return apiClient.get<Company>(`${BASE}/${id}`);
}

export async function createCompany(body: CompanyRequest): Promise<Company> {
  return apiClient.post<Company>(BASE, body);
}

export async function updateCompany(
  id: string,
  body: CompanyRequest
): Promise<Company> {
  return apiClient.put<Company>(`${BASE}/${id}`, body);
}

export async function deleteCompany(id: string): Promise<void> {
  await apiClient.delete<void>(`${BASE}/${id}`);
}

export function useCompanyList(params: CompanyListParams) {
  return useQuery<UnwrappedPage<Company>>({
    queryKey: companyKeys.list(params),
    queryFn: () => fetchCompanyList(params),
    placeholderData: (prev) => prev,
  });
}

export function useCompanyDetail(id: string | null | undefined) {
  return useQuery<Company>({
    queryKey: companyKeys.detail(id ?? ""),
    queryFn: () => fetchCompanyDetail(id as string),
    enabled: Boolean(id),
  });
}

export function useCreateCompany() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CompanyRequest) => createCompany(body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: companyKeys.lists() });
    },
  });
}

export function useUpdateCompany() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: CompanyRequest }) =>
      updateCompany(id, body),
    onSuccess: (_data, v) => {
      qc.invalidateQueries({ queryKey: companyKeys.lists() });
      qc.invalidateQueries({ queryKey: companyKeys.detail(v.id) });
    },
  });
}

export function useDeleteCompany() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteCompany(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: companyKeys.lists() });
    },
  });
}

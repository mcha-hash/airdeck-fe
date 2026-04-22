import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";
import type { components } from "@/types/api";
import { crewKeys } from "@/services/crew";

export type CrewExperience = components["schemas"]["CrewExperienceResponse"];
export type CrewExperienceRequest =
  components["schemas"]["CrewExperienceRequest"];

const base = (crewId: string) =>
  `/api/v1/crew-members/${crewId}/experiences`;

export const crewExperienceKeys = {
  all: (crewId: string) =>
    [...crewKeys.detail(crewId), "experiences"] as const,
  detail: (crewId: string, expId: string) =>
    [...crewKeys.detail(crewId), "experiences", expId] as const,
};

export async function fetchExperiences(
  crewId: string
): Promise<CrewExperience[]> {
  const raw = await apiClient.get<
    { content?: CrewExperience[] } | CrewExperience[]
  >(base(crewId));
  if (Array.isArray(raw)) return raw;
  return raw?.content ?? [];
}

export async function createExperience(
  crewId: string,
  body: CrewExperienceRequest
): Promise<CrewExperience> {
  return apiClient.post<CrewExperience>(base(crewId), body);
}

export async function updateExperience(
  crewId: string,
  expId: string,
  body: CrewExperienceRequest
): Promise<CrewExperience> {
  return apiClient.put<CrewExperience>(`${base(crewId)}/${expId}`, body);
}

export async function deleteExperience(
  crewId: string,
  expId: string
): Promise<void> {
  await apiClient.delete<void>(`${base(crewId)}/${expId}`);
}

export function useCrewExperiences(crewId: string | null | undefined) {
  return useQuery<CrewExperience[]>({
    queryKey: crewExperienceKeys.all(crewId ?? ""),
    queryFn: () => fetchExperiences(crewId as string),
    enabled: Boolean(crewId),
  });
}

export function useCreateCrewExperience(crewId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CrewExperienceRequest) => createExperience(crewId, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: crewExperienceKeys.all(crewId) });
    },
  });
}

export function useUpdateCrewExperience(crewId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      expId,
      body,
    }: {
      expId: string;
      body: CrewExperienceRequest;
    }) => updateExperience(crewId, expId, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: crewExperienceKeys.all(crewId) });
    },
  });
}

export function useDeleteCrewExperience(crewId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (expId: string) => deleteExperience(crewId, expId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: crewExperienceKeys.all(crewId) });
    },
  });
}

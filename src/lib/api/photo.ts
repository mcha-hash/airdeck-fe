// 리소스 사진 업로드/조회/삭제 공통 헬퍼.
// BE: GET/PUT/DELETE /api/v1/{resource}/{id}/photo
// - GET: binary blob (*/*)
// - PUT: multipart/form-data `file` (image/jpeg|png|webp, 5MB max) → PhotoInfoResponse
// - DELETE: 204
import { apiClient, currentLang } from "@/lib/api/client";
import { translate, type Msg } from "@/lib/i18n";
import type { components } from "@/types/api";

export type PhotoInfo = components["schemas"]["PhotoInfoResponse"];

export const PHOTO_ACCEPTED_MIME = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;
export const PHOTO_MAX_BYTES = 5 * 1024 * 1024;

export class PhotoValidationError extends Error {
  /** 문구 키 — React 안에서는 t(err.msg) 로 화면 언어를 따를 수 있다. */
  readonly msg: Msg;
  constructor(msg: Msg) {
    super(translate(currentLang(), msg));
    this.name = "PhotoValidationError";
    this.msg = msg;
  }
}

export function validatePhotoFile(file: File): void {
  if (
    !PHOTO_ACCEPTED_MIME.includes(
      file.type as (typeof PHOTO_ACCEPTED_MIME)[number]
    )
  ) {
    throw new PhotoValidationError("lib.api.photo.unsupportedFormat");
  }
  if (file.size > PHOTO_MAX_BYTES) {
    throw new PhotoValidationError("lib.api.photo.fileTooLarge");
  }
}

/**
 * 사진 binary GET. 404 (사진 미등록) 은 throw 하지만 자동 toast 는 억제.
 * 호출부(react-query)에서 retry=false 와 함께 사용하면 "사진 없음" 을 placeholder 로 graceful 처리 가능.
 */
export async function fetchPhotoBlob(
  basePath: string,
  id: string
): Promise<Blob> {
  return apiClient.getBlob(`${basePath}/${encodeURIComponent(id)}/photo`, {
    skipErrorToast: true,
  });
}

export async function uploadPhoto(
  basePath: string,
  id: string,
  file: File
): Promise<PhotoInfo> {
  validatePhotoFile(file);
  const form = new FormData();
  form.append("file", file);
  return apiClient.put<PhotoInfo>(
    `${basePath}/${encodeURIComponent(id)}/photo`,
    form
  );
}

export async function deletePhoto(
  basePath: string,
  id: string
): Promise<void> {
  await apiClient.delete<void>(`${basePath}/${encodeURIComponent(id)}/photo`);
}

export interface ApiResponse<T> {
  data?: T;
  timestamp?: string;
}

export interface PageInfo {
  number: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first?: boolean;
  last?: boolean;
}

export interface PageResponse<T> {
  data?: T[];
  page?: PageInfo;
  timestamp?: string;
}

export interface UnwrappedPage<T> {
  items: T[];
  page: PageInfo;
}

export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(status: number, message: string, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

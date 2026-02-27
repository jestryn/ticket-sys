import type { ApiError } from '../types/api';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000';

export class HttpError extends Error {
  status: number;
  code: string;
  details: unknown;

  constructor(status: number, code: string, message: string, details: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export async function fetchJson<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      'content-type': 'application/json',
      ...(init.headers ?? {}),
    },
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as ApiError | null;
    throw new HttpError(
      response.status,
      payload?.error.code ?? 'HTTP_ERROR',
      payload?.error.message ?? 'Request failed',
      payload?.error.details ?? null,
    );
  }

  return (await response.json()) as T;
}

export async function fetchJsonNoContent(path: string, init: RequestInit = {}): Promise<void> {
  await fetchJson<Record<string, unknown>>(path, init);
}

export async function uploadFile<T>(path: string, file: File): Promise<T> {
  const body = new FormData();
  body.append('file', file);

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: 'POST',
    credentials: 'include',
    body,
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as ApiError | null;
    throw new HttpError(
      response.status,
      payload?.error.code ?? 'HTTP_ERROR',
      payload?.error.message ?? 'Upload failed',
      payload?.error.details ?? null,
    );
  }

  return (await response.json()) as T;
}

export function fileDownloadUrl(attachmentId: string): string {
  return `${API_BASE_URL}/api/attachments/${attachmentId}/download`;
}

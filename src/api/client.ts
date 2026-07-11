import axios from 'axios';

const DEFAULT_BASE_URL = 'http://localhost:3001';
const REQUEST_TIMEOUT_MS = 15_000;

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? DEFAULT_BASE_URL,
  timeout: REQUEST_TIMEOUT_MS,
});

/** Extract a human-readable message from any thrown error. */
export function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    if (error.response) {
      return `Request failed (${error.response.status})`;
    }
    if (error.code === 'ECONNABORTED') {
      return 'Request timed out. Please try again.';
    }
    return 'Cannot reach the server. Check your connection.';
  }
  if (error instanceof Error) return error.message;
  return 'Unexpected error';
}

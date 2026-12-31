import type { ServerResult } from '../types/api';

export async function callServer<T>(promise: Promise<ServerResult<T>>): Promise<T> {
  const result = await promise;
  if (!result.ok) {
    const error = new Error(result.error) as Error & { status: number };
    error.status = result.status;
    throw error;
  }
  return result.data;
}

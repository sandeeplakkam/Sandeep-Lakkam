import { auth, getPhoneSession } from './firebase.ts';

export async function getFreshIdToken(): Promise<string> {
  const user = auth.currentUser;
  if (user) {
    return user.getIdToken();
  }
  const phoneSession = getPhoneSession();
  if (phoneSession?.token) {
    return phoneSession.token;
  }
  throw new Error('Please sign in to continue.');
}

export async function apiFetch<T>(
  path: string,
  options?: {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    body?: unknown;
  }
): Promise<T> {
  const token = await getFreshIdToken();
  const res = await fetch(path, {
    method: options?.method ?? 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options?.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(options?.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      (payload as { error?: string }).error || `Request failed (${res.status})`
    );
  }
  return payload as T;
}

import { getAuthHeaders } from '../../services/api';

export function fetchWithAuth(url: string, init?: RequestInit): Promise<Response> {
  return fetch(url, {
    ...init,
    credentials: 'include',
    headers: getAuthHeaders(init?.headers),
  });
}

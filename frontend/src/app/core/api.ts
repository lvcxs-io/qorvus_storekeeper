const localApiBase =
  typeof window !== 'undefined' && window.location.port === '4200'
    ? 'http://127.0.0.1:8000/api'
    : '/api';

export const API_BASE_URL = localApiBase;
export const AUTH_TOKEN_KEY = 'qorvus.access_token';

export function resolveImageUrl(path: string | null | undefined): string {
  if (!path) {
    return '';
  }
  if (/^https?:\/\//i.test(path)) {
    return path;
  }
  if (path.startsWith('/imagens/itens/')) {
    return path;
  }
  if (path.startsWith('imagens/itens/')) {
    return `/${path}`;
  }
  if (path.startsWith('/')) {
    return `${API_BASE_URL}${path}`;
  }
  return path;
}

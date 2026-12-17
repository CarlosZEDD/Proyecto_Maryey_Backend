// Centraliza todas las peticiones HTTP al backend NestJS.
export const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

export function imageUrl(path: string): string {
  if (!path) return '/fotos/photo-1483985988355-763728e1935b.jpg';
  const conocidas = [
    'photo-1542272604-787c3835535d',
    'photo-1496747611176-843222e1e57c',
    'photo-1591047139829-d91aecb6caea',
    'photo-1483985988355-763728e1935b',
    'photo-1539109136881-3be0616acf4b',
    'photo-1539008835657-9e8e9680c956',
    'photo-1521572163474-6864f9cf17ab',
    'photo-1598032895397-b9472444bf93',
  ];
  const foto = conocidas.find((id) => path.startsWith('https://images.unsplash.com/' + id + '?'));
  if (foto) return '/fotos/' + foto + '.jpg';
  return path.startsWith('/uploads/') ? API_URL + path : path;
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = sessionStorage.getItem('maryey_token');
  const isForm = options.body instanceof FormData;
  const response = await fetch(`${API_URL}/api${path}`, {
    ...options,
    headers: {
      ...(isForm ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  if (!response.ok) {
    if (response.status === 401 && token && !path.startsWith('/auth/')) {
      sessionStorage.removeItem('maryey_token');
      sessionStorage.removeItem('maryey_usuario');
      location.replace('/#/login');
      location.reload();
    }
    const error = await response.json().catch(() => ({}));
    throw new Error(
      Array.isArray(error.message) ? error.message.join(', ') : error.message || 'Error del servidor',
    );
  }
  return response.json() as Promise<T>;
}

export async function downloadProtected(path: string, filename: string) {
  const response = await fetch(`${API_URL}/api${path}`, {
    headers: { Authorization: `Bearer ${sessionStorage.getItem('maryey_token') || ''}` },
  });
  if (!response.ok) throw new Error('No se pudo descargar el archivo');
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

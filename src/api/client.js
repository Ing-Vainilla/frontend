const API_BASE = import.meta.env.VITE_API_URL || '';

export async function apiRequest(path, options = {}) {
  const method = options.method || 'GET';
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });

  let body;
  try {
    body = await res.json();
  } catch {
    body = { ok: false, error: { message: 'Respuesta no JSON del servidor.' } };
  }

  return {
    httpStatus: res.status,
    method,
    path,
    timestamp: new Date().toLocaleTimeString(),
    ...body
  };
}

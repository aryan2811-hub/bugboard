// One place for every API call. It attaches the JWT, parses JSON, and turns
// backend errors ({ message }) into thrown Errors the UI can show as toasts.

// In production VITE_API_URL points at the deployed backend (including /api).
// Locally it is unset, so '/api' is used and Vite proxies to localhost:5000.
const API_BASE = import.meta.env.VITE_API_URL || '/api';

export const TOKEN_KEY = 'bugboard_token';
export const USER_KEY = 'bugboard_user';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

async function request(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, { ...options, headers });
  } catch {
    throw new Error('Cannot reach the server. Is the backend running?');
  }

  const data = await response.json().catch(() => ({}));

  if (response.status === 401) {
    // Token missing/expired: tell AuthContext to log out and go to /login.
    window.dispatchEvent(new Event('bugboard:unauthorized'));
    throw new Error(data.message || 'Session expired. Please log in again.');
  }
  if (!response.ok) {
    // Keep the full body on the error: the duplicate-warning flow needs
    // error.data.code and error.data.duplicates from the 409 response.
    const error = new Error(data.message || `Request failed (${response.status})`);
    error.status = response.status;
    error.data = data;
    throw error;
  }
  return data;
}

// Build "?a=1&b=2" from an object, skipping empty values.
function queryString(params = {}) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '' && value !== false) {
      search.set(key, value === true ? 'true' : String(value));
    }
  });
  const text = search.toString();
  return text ? `?${text}` : '';
}

export const api = {
  register: (body) => request('/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  login: (body) => request('/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  demo: (role) => request('/auth/demo', { method: 'POST', body: JSON.stringify({ role }) }),
  me: () => request('/auth/me'),

  getProjects: () => request('/projects'),
  createProject: (body) => request('/projects', { method: 'POST', body: JSON.stringify(body) }),
  updateProject: (id, body) => request(`/projects/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteProject: (id) => request(`/projects/${id}`, { method: 'DELETE' }),
  addMember: (id, email) =>
    request(`/projects/${id}/members`, { method: 'POST', body: JSON.stringify({ email }) }),
  removeMember: (id, userId) => request(`/projects/${id}/members/${userId}`, { method: 'DELETE' }),

  getBugs: (params) => request(`/bugs${queryString(params)}`),
  createBug: (body) => request('/bugs', { method: 'POST', body: JSON.stringify(body) }),
  getBug: (id) => request(`/bugs/${id}`),
  updateBug: (id, body) => request(`/bugs/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  updateBugStatus: (id, body) =>
    request(`/bugs/${id}/status`, { method: 'PATCH', body: JSON.stringify(body) }),
  addComment: (id, text) =>
    request(`/bugs/${id}/comments`, { method: 'POST', body: JSON.stringify({ text }) }),

  getDashboard: () => request('/dashboard'),
  getUsers: () => request('/users'),
  getActivity: (limit = 30) => request(`/activity${queryString({ limit })}`),
};

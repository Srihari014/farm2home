import axios from 'axios';

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || '/api/v1';
const apiOrigin = new URL(apiBaseUrl, window.location.origin).origin;

const resolveMediaPaths = (value) => {
  if (Array.isArray(value)) return value.map(resolveMediaPaths);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [
      key,
      typeof item === 'string' && item.startsWith('/uploads/')
        ? apiOrigin + item
        : resolveMediaPaths(item),
    ]));
  }
  return value;
};

const api = axios.create({
  baseURL: apiBaseUrl,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to attach JWT bearer token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('f2h_token');
    if (token) {
      config.headers['Authorization'] = 'Bearer ' + token;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Resolve backend-hosted uploads and handle expired sessions.
api.interceptors.response.use(
  (response) => {
    response.data = resolveMediaPaths(response.data);
    return response;
  },
  (error) => {
    if (error.response && error.response.status === 401) {
      if (localStorage.getItem('f2h_token')) {
        localStorage.removeItem('f2h_token');
        localStorage.removeItem('f2h_user');
        window.location.href = '/login?expired=1';
      }
    }
    return Promise.reject(error);
  }
);

export default api;
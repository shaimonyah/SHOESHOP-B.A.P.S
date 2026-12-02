import axios from 'axios';

const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api' });
api.interceptors.request.use((config) => {
  try {
    const saved = JSON.parse(localStorage.getItem('baps-auth') || 'null');
    const token = saved?.state?.token;
    if (token) config.headers.Authorization = `Bearer ${token}`;
  } catch (_error) { /* Ignore invalid local storage and continue as guest. */ }
  return config;
});

export const imageUrl = (url) => {
  if (!url) return '';
  if (url.startsWith('http')) return url;
  const apiBase = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
  const serverBase = apiBase.replace(/\/api\/?$/, '');
  return `${serverBase}${url}`;
};
export default api;

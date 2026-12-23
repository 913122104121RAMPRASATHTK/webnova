import axios from 'axios';
export const api = axios.create({ baseURL: '/api' });
api.interceptors.request.use((c) => {
  const s = JSON.parse(localStorage.getItem('session') || 'null');
  if (s) c.headers.Authorization = `Bearer ${s.token}`;
  return c;
});
export const rupees = (paise) => '₹' + (paise / 100).toLocaleString('en-IN');
export const errorText = (e) => e.response?.data?.message || 'Cannot reach the server';

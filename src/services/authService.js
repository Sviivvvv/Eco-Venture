import axios from 'axios';
const API = import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api';

export const getToken = () => localStorage.getItem('token');
export const setToken = (t) => t ? localStorage.setItem('token', t) : localStorage.removeItem('token');
export const authHeaders = () => {
  const t = getToken();
  return t ? { Authorization: `Bearer ${t}` } : {};
};
export const fetchMe = async () => (await axios.get(`${API}/auth/me`, { headers: authHeaders() })).data;

export default { getToken, setToken, authHeaders, fetchMe };
import { apiClient } from './client.js';

/**
 * Register a new organization using multipart/form-data (optional logo).
 * Note: Do not set Content-Type manually so Axios/browser sets the multipart boundary.
 */
export async function registerOrg(formData) {
  const { data } = await apiClient.post('/auth/register', formData);
  return data.organization;
}

export async function loginOrg(credentials) {
  const { data } = await apiClient.post('/auth/login', credentials);
  return data.organization;
}

export async function logoutOrg() {
  const { data } = await apiClient.post('/auth/logout');
  return data;
}

export async function fetchCurrentOrg() {
  const { data } = await apiClient.get('/auth/me');
  return data.organization;
}

export async function updateOrgProfile(formData) {
  const { data } = await apiClient.patch('/auth/me', formData);
  return data.organization;
}

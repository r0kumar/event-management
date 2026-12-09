import { apiClient } from './client.js';

export async function fetchDashboard() {
  const { data } = await apiClient.get('/dashboard');
  return data;
}

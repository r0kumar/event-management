import { apiClient } from './client.js';

export async function fetchPublicEvents(params = {}) {
  const { data } = await apiClient.get('/public/events', { params });
  return data;
}

export async function fetchPublicEvent(slug) {
  const { data } = await apiClient.get(`/public/events/${encodeURIComponent(slug)}`);
  return data.event;
}

export async function submitPublicRegistration(slug, payload) {
  const { data } = await apiClient.post(
    `/public/events/${encodeURIComponent(slug)}/register`,
    payload
  );
  return data.registration;
}

export async function fetchPublicRegistration(registrationId) {
  const { data } = await apiClient.get(
    `/public/registrations/${encodeURIComponent(registrationId)}`
  );
  return data.registration;
}

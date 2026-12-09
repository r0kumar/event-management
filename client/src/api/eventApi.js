import { apiClient } from './client.js';

export async function createEvent(formData) {
  const { data } = await apiClient.post('/events', formData);
  return data.event;
}

export async function fetchEvents(params = {}) {
  const { data } = await apiClient.get('/events', { params });
  return data;
}

export async function fetchEvent(eventId) {
  const { data } = await apiClient.get(`/events/${eventId}`);
  return data.event;
}

export async function patchEvent(eventId, payload) {
  const { data } = await apiClient.patch(`/events/${eventId}`, payload);
  return data.event;
}

export async function uploadEventMedia(eventId, formData) {
  const { data } = await apiClient.post(`/events/${eventId}/media`, formData);
  return data.event;
}

export async function cancelEvent(eventId) {
  const { data } = await apiClient.post(`/events/${eventId}/cancel`);
  return data.event;
}

export async function deleteEvent(eventId) {
  const { data } = await apiClient.delete(`/events/${eventId}`);
  return data;
}

export async function updateEventTickets(eventId, payload) {
  const { data } = await apiClient.put(`/events/${eventId}/tickets`, payload);
  return data.event;
}

export async function updateEventFormFields(eventId, formFields) {
  const { data } = await apiClient.put(`/events/${eventId}/form-fields`, {
    formFields,
  });
  return data.event;
}

export async function updateEventLandingPage(eventId, landingPage) {
  const { data } = await apiClient.put(
    `/events/${eventId}/landing-page`,
    landingPage
  );
  return data.event;
}

export async function fetchEventPreview(eventId) {
  const { data } = await apiClient.get(`/events/${eventId}/preview`);
  return data.event;
}

export async function publishEvent(eventId) {
  const { data } = await apiClient.post(`/events/${eventId}/publish`);
  return data;
}

export async function unpublishEvent(eventId) {
  const { data } = await apiClient.post(`/events/${eventId}/unpublish`);
  return data;
}

export async function closeEventRegistrations(eventId) {
  const { data } = await apiClient.post(
    `/events/${eventId}/close-registrations`
  );
  return data;
}

export async function reopenEventRegistrations(eventId) {
  const { data } = await apiClient.post(
    `/events/${eventId}/reopen-registrations`
  );
  return data;
}

export async function fetchEventStats(eventId) {
  const { data } = await apiClient.get(`/events/${eventId}/stats`);
  return data;
}

export async function fetchEventParticipants(eventId, params = {}) {
  const { data } = await apiClient.get(`/events/${eventId}/participants`, {
    params,
  });
  return data;
}

export async function fetchEventParticipantDetail(eventId, registrationId) {
  const { data } = await apiClient.get(
    `/events/${eventId}/participants/${encodeURIComponent(registrationId)}`
  );
  return data.participant;
}

export async function downloadParticipantsCsv(eventId, params = {}) {
  const response = await apiClient.get(
    `/events/${eventId}/participants/export`,
    {
      params,
      responseType: 'blob',
    }
  );
  return response;
}

export async function duplicateEvent(eventId) {
  const { data } = await apiClient.post(`/events/${eventId}/duplicate`);
  return data.event;
}

export async function updateParticipantStatus(eventId, registrationId, status) {
  const { data } = await apiClient.patch(
    `/events/${eventId}/participants/${encodeURIComponent(registrationId)}/status`,
    { status }
  );
  return data.participant;
}

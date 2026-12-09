import { apiClient } from './client.js';

/**
 * Upload a single JPEG/PNG/WebP image (<= 2MB) to /api/uploads.
 * Returns the relative public URL (e.g. "/uploads/xyz123.png").
 */
export async function uploadImage(file) {
  const formData = new FormData();
  formData.append('image', file);
  const { data } = await apiClient.post('/uploads', formData);
  return data.url;
}

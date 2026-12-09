import axios from 'axios';

// Use /api in local dev (proxied by Vite) or explicit URL in split-origin prod
const baseURL = import.meta.env.VITE_API_BASE_URL || '/api';

export const apiClient = axios.create({
  baseURL,
  // Required so httpOnly auth cookies are sent with cross-origin or proxied requests
  withCredentials: true,
});

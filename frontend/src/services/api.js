import axios from 'axios';

// TASK 2: Frontend and backend API integration.
// Centralized Axios instance configured with the backend REST API base URL.
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Automatically attach JWT from localStorage to every outgoing request
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('swiftparcel_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// TASK 2: API integration with backend endpoints
export const authAPI = {
  login: (credentials) => api.post('/auth/login', credentials),
  register: (userData) => api.post('/auth/register', userData),
};

export const hubAPI = {
  getHubs: () => api.get('/hubs'),
  createHub: (hubData) => api.post('/hubs', hubData),
};

export const parcelAPI = {
  bookParcel: (parcelData) => api.post('/parcels', parcelData),
  getMyParcels: () => api.get('/parcels/my'),
  cancelParcel: (id) => api.patch(`/parcels/${id}/cancel`),
  trackParcel: (trackingId) => api.get(`/parcels/${encodeURIComponent(trackingId)}`),
  getAllParcels: () => api.get('/parcels'),
  updateParcelStatus: (id, status, expectedStatus) =>
    api.patch(`/parcels/${id}/status`, { status, expectedStatus }),
};

export default api;

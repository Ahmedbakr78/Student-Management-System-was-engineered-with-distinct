/**
 * @fileoverview Axios API client with JWT interceptors, automatic token refresh,
 * and comprehensive service functions for auth, students, admin, and search.
 */

import axios, { AxiosInstance, AxiosError, InternalAxiosRequestConfig } from 'axios';

const BASE_URL = import.meta.env.VITE_API_URL ?? '';

/** Axios instance with base URL and credentials */
export const api: AxiosInstance = axios.create({
  baseURL: `${BASE_URL}/api/v1`,
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000,
});

// ─── Request Interceptor: attach access token ─────────────────────────────────
api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = localStorage.getItem('accessToken');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// ─── Response Interceptor: silent token refresh on 401 ───────────────────────
let isRefreshing = false;
let failedQueue: Array<{ resolve: (token: string) => void; reject: (err: unknown) => void }> = [];

function processQueue(err: unknown, token: string | null) {
  failedQueue.forEach((p) => (err ? p.reject(err) : p.resolve(token!)));
  failedQueue = [];
}

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };

    if (error.response?.status === 401 && !originalRequest._retry) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then((token) => {
          originalRequest.headers.Authorization = `Bearer ${token}`;
          return api(originalRequest);
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const { data } = await axios.post(
          `${BASE_URL}/api/v1/auth/refresh`,
          {},
          {
            withCredentials: true,
            headers: { Authorization: `Bearer ${localStorage.getItem('accessToken')}` },
          },
        );
        const newToken = data.data.accessToken;
        localStorage.setItem('accessToken', newToken);
        processQueue(null, newToken);
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        return api(originalRequest);
      } catch (refreshErr) {
        processQueue(refreshErr, null);
        localStorage.removeItem('accessToken');
        window.location.href = '/';
        return Promise.reject(refreshErr);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  },
);

// ─── Auth API ─────────────────────────────────────────────────────────────────

export const authApi = {
  login: (email: string, password: string) =>
    api.post('/auth/login', { email, password }).then((r) => r.data),

  register: (data: Record<string, unknown>) =>
    api.post('/auth/register', data).then((r) => r.data),

  logout: () => api.post('/auth/logout').then((r) => r.data),

  me: () => api.get('/auth/me').then((r) => r.data.data.user),

  getUsers: () => api.get('/auth/users').then((r) => r.data.data ?? r.data),

  updateUser: (userId: string, data: Record<string, unknown>) =>
    api.put(`/auth/users/${userId}`, data).then((r) => r.data),

  deleteUser: (userId: string) =>
    api.delete(`/auth/users/${userId}`).then((r) => r.data),
};

// ─── Students API ─────────────────────────────────────────────────────────────

export const studentsApi = {
  list: (params?: Record<string, unknown>) =>
    api.get('/students', { params }).then((r) => r.data),

  get: (id: string) =>
    api.get(`/students/${id}`).then((r) => r.data.data ?? r.data),

  create: (data: Record<string, unknown>) =>
    api.post('/students', data).then((r) => r.data.data ?? r.data),

  update: (id: string, data: Record<string, unknown>) =>
    api.put(`/students/${id}`, data).then((r) => r.data.data ?? r.data),

  delete: (id: string) => api.delete(`/students/${id}`).then((r) => r.data),

  dashboardStats: () =>
    api.get('/students/dashboard/stats').then((r) => r.data.data ?? r.data),
};

// ─── Admin API ────────────────────────────────────────────────────────────────

export const adminApi = {
  health: () => api.get('/admin/health').then((r) => r.data),

  auditLogs: (params?: Record<string, unknown>) =>
    api.get('/admin/audit-logs', { params }).then((r) => r.data),

  systemStats: () =>
    api.get('/admin/system-stats').then((r) => r.data.data ?? r.data),
};

// ─── Courses API ──────────────────────────────────────────────────────────────

export const coursesApi = {
  list: async () => {
    const c = JSON.parse(localStorage.getItem('mock_courses') || '[]');
    return c;
  },
  get: async (id: string) => {
    const c = JSON.parse(localStorage.getItem('mock_courses') || '[]');
    return c.find((x: any) => x.id === id);
  },
  create: async (data: any) => {
    const c = JSON.parse(localStorage.getItem('mock_courses') || '[]');
    const nc = { ...data, id: Math.random().toString(36).slice(2, 9), createdAt: new Date().toISOString() };
    localStorage.setItem('mock_courses', JSON.stringify([...c, nc]));
    return nc;
  },
  update: async (id: string, data: any) => {
    const c = JSON.parse(localStorage.getItem('mock_courses') || '[]');
    const updated = c.map((x: any) => x.id === id ? { ...x, ...data } : x);
    localStorage.setItem('mock_courses', JSON.stringify(updated));
    return updated.find((x: any) => x.id === id);
  },
  delete: async (id: string) => {
    const c = JSON.parse(localStorage.getItem('mock_courses') || '[]');
    localStorage.setItem('mock_courses', JSON.stringify(c.filter((x: any) => x.id !== id)));
    return { success: true };
  },
  enroll: async (studentId: string, courseId: string) => {
    const e = JSON.parse(localStorage.getItem('mock_enrollments') || '[]');
    const ne = { id: Math.random().toString(36).slice(2, 9), studentId, courseId };
    localStorage.setItem('mock_enrollments', JSON.stringify([...e, ne]));
    return ne;
  },
  grade: async (enrollmentId: string, data: any) => {
    const e = JSON.parse(localStorage.getItem('mock_enrollments') || '[]');
    const updated = e.map((x: any) => x.id === enrollmentId ? { ...x, ...data } : x);
    localStorage.setItem('mock_enrollments', JSON.stringify(updated));
    return updated.find((x: any) => x.id === enrollmentId);
  },
};

// ─── Search API ───────────────────────────────────────────────────────────────

export const searchApi = {
  students: (params: Record<string, unknown>) =>
    api.get('/search/students', { params }).then((r) => r.data),
  analytics: (days = 7) =>
    api.get('/search/analytics', { params: { days } }).then((r) => r.data.data ?? r.data),
};

export type ApiError = AxiosError<{ message: string; code: string }>;

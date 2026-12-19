import { request } from './client';

// One function per endpoint, so components never build URLs themselves.

export const authApi = {
  register: (data) => request('/auth/register', { method: 'POST', body: data }),
  login: (data) => request('/auth/login', { method: 'POST', body: data }),
  me: () => request('/auth/me'),
};

export const usersApi = {
  list: () => request('/users'),
};

export const dashboardApi = {
  summary: (query) => request('/dashboard', { query }),
};

export const projectsApi = {
  list: (query) => request('/projects', { query }),
  get: (id) => request(`/projects/${id}`),
  create: (data) => request('/projects', { method: 'POST', body: data }),
  update: (id, data) => request(`/projects/${id}`, { method: 'PATCH', body: data }),
};

export const ticketsApi = {
  list: (query) => request('/tickets', { query }),
  get: (id) => request(`/tickets/${id}`),
  create: (data) => request('/tickets', { method: 'POST', body: data }),
  update: (id, data) => request(`/tickets/${id}`, { method: 'PATCH', body: data }),
  remove: (id) => request(`/tickets/${id}`, { method: 'DELETE' }),
  comments: (id) => request(`/tickets/${id}/comments`),
  addComment: (id, body) => request(`/tickets/${id}/comments`, { method: 'POST', body: { body } }),
  deleteComment: (commentId) => request(`/comments/${commentId}`, { method: 'DELETE' }),
};

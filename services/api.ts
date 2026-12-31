/**
 * Client API service
 * All frontend API endpoints and request helpers live here.
 */

export const API_ENDPOINTS = {
  auth: {
    me: '/api/auth/me',
    google: '/api/auth/google',
    logout: '/api/auth/logout',
  },
  quotes: {
    list: '/api/quotes',
    byId: (id: string | number) => `/api/quotes/${id}`,
  },
  categories: '/api/categories',
  categoryGroups: '/api/category-groups',
  initialData: '/api/initial-data',
  stats: '/api/stats',
  reviews: '/api/reviews',
  feedback: '/api/feedback',
  contact: '/api/contact',
  track: '/api/track',
  user: {
    likes: '/api/user/likes',
    dislikes: '/api/user/dislikes',
    saved: '/api/user/saved',
    allPreferences: '/api/user/all-preferences',
    uploadBackground: '/api/user/upload-background',
    profile: '/api/user/profile',
    profilePicture: '/api/user/profile-picture',
    theme: '/api/user/theme',
  },
} as const;

type QueryValue = string | number | boolean | undefined | null;

type ApiRequestOptions = Omit<RequestInit, 'body'> & {
  body?: BodyInit | null;
  json?: unknown;
};

function withQuery(path: string, params: Record<string, QueryValue> = {}): string {
  const search = new URLSearchParams();

  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      search.set(key, String(value));
    }
  }

  const query = search.toString();
  return query ? `${path}?${query}` : path;
}

async function request(url: string, options: ApiRequestOptions = {}): Promise<Response> {
  const { json, headers, body, ...rest } = options;

  return fetch(url, {
    credentials: 'include',
    ...rest,
    headers:
      json !== undefined ? { 'Content-Type': 'application/json', ...(headers || {}) } : headers,
    body: json !== undefined ? JSON.stringify(json) : body,
  });
}

export const authApi = {
  me: (init?: RequestInit) => request(API_ENDPOINTS.auth.me, { method: 'GET', ...init }),
  google: (credential: string) =>
    request(API_ENDPOINTS.auth.google, { method: 'POST', json: { credential } }),
  logout: () => request(API_ENDPOINTS.auth.logout, { method: 'POST' }),
};

export const quotesApi = {
  list: (
    params?: {
      categories?: string;
      limit?: number;
      offset?: number;
      cursor?: string;
    },
    init?: RequestInit
  ) => request(withQuery(API_ENDPOINTS.quotes.list, params || {}), { method: 'GET', ...init }),
  getById: (id: string | number) =>
    request(API_ENDPOINTS.quotes.byId(id), { method: 'GET' }),
};

export const categoriesApi = {
  list: (params?: { onboarding?: boolean; refresh?: boolean }, init?: RequestInit) =>
    request(
      withQuery(API_ENDPOINTS.categories, {
        onboarding: params?.onboarding ? 'true' : undefined,
        refresh: params?.refresh ? 'true' : undefined,
      }),
      { method: 'GET', ...init }
    ),
  groups: (init?: RequestInit) =>
    request(API_ENDPOINTS.categoryGroups, { method: 'GET', ...init }),
};

export const initialDataApi = {
  get: (params?: { limit?: number; offset?: number; categories?: string }, init?: RequestInit) =>
    request(withQuery(API_ENDPOINTS.initialData, params || {}), { method: 'GET', ...init }),
};

export const statsApi = {
  get: (init?: RequestInit) => request(API_ENDPOINTS.stats, { method: 'GET', ...init }),
};

export const reviewsApi = {
  list: (init?: RequestInit) => request(API_ENDPOINTS.reviews, { method: 'GET', ...init }),
  create: (data: unknown) => request(API_ENDPOINTS.reviews, { method: 'POST', json: data }),
};

export const feedbackApi = {
  create: (data: unknown) => request(API_ENDPOINTS.feedback, { method: 'POST', json: data }),
};

export const contactApi = {
  send: (data: unknown) => request(API_ENDPOINTS.contact, { method: 'POST', json: data }),
};

export const trackApi = {
  visit: (data: unknown) => request(API_ENDPOINTS.track, { method: 'POST', json: data }),
};

export const likesApi = {
  list: (init?: RequestInit) => request(API_ENDPOINTS.user.likes, { method: 'GET', ...init }),
  add: (quoteId: string | number, customBackground?: string | null) =>
    request(API_ENDPOINTS.user.likes, {
      method: 'POST',
      json: { quoteId, customBackground },
    }),
  remove: (quoteId: string | number) =>
    request(API_ENDPOINTS.user.likes, { method: 'DELETE', json: { quoteId } }),
};

export const dislikesApi = {
  list: (init?: RequestInit) => request(API_ENDPOINTS.user.dislikes, { method: 'GET', ...init }),
  add: (quoteId: string | number, customBackground?: string | null) =>
    request(API_ENDPOINTS.user.dislikes, {
      method: 'POST',
      json: { quoteId, customBackground },
    }),
  remove: (quoteId: string | number) =>
    request(API_ENDPOINTS.user.dislikes, { method: 'DELETE', json: { quoteId } }),
};

export const savedApi = {
  list: (init?: RequestInit) => request(API_ENDPOINTS.user.saved, { method: 'GET', ...init }),
  add: (quoteId: string | number, customBackground?: string | null) =>
    request(API_ENDPOINTS.user.saved, {
      method: 'POST',
      json: { quoteId, customBackground },
    }),
  remove: (quoteId: string | number) =>
    request(API_ENDPOINTS.user.saved, { method: 'DELETE', json: { quoteId } }),
  updateBackground: (quoteId: string | number, customBackground: string | null) =>
    request(API_ENDPOINTS.user.saved, {
      method: 'PATCH',
      json: { quoteId, customBackground },
    }),
};

export const preferencesApi = {
  get: (init?: RequestInit) =>
    request(API_ENDPOINTS.user.allPreferences, { method: 'GET', ...init }),
  save: (data: Record<string, unknown>) =>
    request(API_ENDPOINTS.user.allPreferences, { method: 'POST', json: data }),
};

export const backgroundsApi = {
  list: (init?: RequestInit) =>
    request(API_ENDPOINTS.user.uploadBackground, { method: 'GET', ...init }),
  upload: (formData: FormData) =>
    request(API_ENDPOINTS.user.uploadBackground, { method: 'POST', body: formData }),
  remove: (backgroundId: string) =>
    request(API_ENDPOINTS.user.uploadBackground, {
      method: 'DELETE',
      json: { backgroundId },
    }),
};

export const profileApi = {
  get: (init?: RequestInit) => request(API_ENDPOINTS.user.profile, { method: 'GET', ...init }),
  update: (data: Record<string, unknown>) =>
    request(API_ENDPOINTS.user.profile, { method: 'PUT', json: data }),
  updatePicture: (profilePicture: string) =>
    request(API_ENDPOINTS.user.profilePicture, {
      method: 'PUT',
      json: { profile_picture: profilePicture },
    }),
  removePicture: () => request(API_ENDPOINTS.user.profilePicture, { method: 'DELETE' }),
};

export const themeApi = {
  get: (init?: RequestInit) => request(API_ENDPOINTS.user.theme, { method: 'GET', ...init }),
  save: (theme: string) =>
    request(API_ENDPOINTS.user.theme, { method: 'POST', json: { theme } }),
};

export const api = {
  endpoints: API_ENDPOINTS,
  auth: authApi,
  quotes: quotesApi,
  categories: categoriesApi,
  initialData: initialDataApi,
  stats: statsApi,
  reviews: reviewsApi,
  feedback: feedbackApi,
  contact: contactApi,
  track: trackApi,
  likes: likesApi,
  dislikes: dislikesApi,
  saved: savedApi,
  preferences: preferencesApi,
  backgrounds: backgroundsApi,
  profile: profileApi,
  theme: themeApi,
};

export default api;

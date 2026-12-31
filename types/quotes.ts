/**
 * Shared types for quotes, categories, and users
 * Used across multiple components
 */

export interface Quote {
  id: string | number;
  text: string;
  author: string;
  category: string;
  category_icon?: string;
  likes_count?: number;
  dislikes_count?: number;
  custom_background?: string | null;
}

export interface Category {
  id: string | number;
  name: string;
  icon: string;
  count: number;
}

export interface User {
  id: string | number;
  name: string;
  email: string;
  role?: 'user' | 'admin';
  auth_provider?: 'google' | 'email';
  profile_picture?: string | null;
}

export interface ShareQuote {
  id: number | string;
  text: string;
  author: string;
  category: string;
  category_icon?: string;
  likes_count?: number;
  custom_background?: string;
  background_id?: string;
}

export interface SwipeHistory {
  index: number;
  direction: 'left' | 'right';
}

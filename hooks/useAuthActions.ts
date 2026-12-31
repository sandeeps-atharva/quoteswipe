'use client';

import { useCallback, useRef } from 'react';
import toast from 'react-hot-toast';
import { User, Category } from '@/types/quotes';
import {
  CARD_THEMES,
  FONT_STYLES,
  BACKGROUND_IMAGES,
  CardTheme,
  FontStyle,
  BackgroundImage,
} from '@/lib/constants';
import { clearUserCache, setToCache, CACHE_PREFIX } from '@/lib/cache-utils';
import { resolveBackground } from './useCardStyle';
import { authApi, categoriesApi, quotesApi } from '@/services/api';

interface AuthStateSetters {
  setIsAuthenticated: (auth: boolean) => void;
  setUser: (user: User | null) => void;
  setShowAuthModal: (show: boolean) => void;
  setSwipeCount: (count: number) => void;
  setAuthenticatedSwipeCount: (count: number) => void;
  setIsLoggingOut: (loading: boolean) => void;
  setIsSidebarOpen: (open: boolean) => void;
  setCurrentIndex: (index: number) => void;
  setLikedQuotes: React.Dispatch<React.SetStateAction<any[]>>;
  setDislikedQuotes: React.Dispatch<React.SetStateAction<any[]>>;
  setSavedQuotes: React.Dispatch<React.SetStateAction<any[]>>;
  setSelectedCategories: (categories: string[]) => void;
  setPreferencesLoaded: (loaded: boolean) => void;
  setCardTheme: (theme: CardTheme) => void;
  setFontStyle: (font: FontStyle) => void;
  setBackgroundImage: (bg: BackgroundImage) => void;
  setSavedQuoteBackgrounds: React.Dispatch<React.SetStateAction<Record<string, BackgroundImage>>>;
  setViewMode: (mode: 'swipe' | 'feed') => void;
  setCategories: React.Dispatch<React.SetStateAction<Category[]>>;
  setTotalCategories: (count: number) => void;
  setQuotes: React.Dispatch<React.SetStateAction<any[]>>;
  setShowOnboarding: (show: boolean) => void;
  setAllCategoriesForOnboarding: (categories: Category[]) => void;
}

interface UseAuthActionsOptions {
  setters: AuthStateSetters;
  fetchUserData: () => Promise<void>;
  fetchCategories: () => Promise<void>;
  fetchAllPreferences: () => Promise<void>;
  isLoadingPreferences: React.MutableRefObject<boolean>;
  isLoggingIn: React.MutableRefObject<boolean>;
}

export function useAuthActions({
  setters,
  fetchUserData,
  fetchCategories,
  fetchAllPreferences,
  isLoadingPreferences,
  isLoggingIn,
}: UseAuthActionsOptions) {
  const {
    setIsAuthenticated,
    setUser,
    setShowAuthModal,
    setSwipeCount,
    setAuthenticatedSwipeCount,
    setIsLoggingOut,
    setIsSidebarOpen,
    setCurrentIndex,
    setLikedQuotes,
    setDislikedQuotes,
    setSavedQuotes,
    setSelectedCategories,
    setPreferencesLoaded,
    setCardTheme,
    setFontStyle,
    setBackgroundImage,
    setSavedQuoteBackgrounds,
    setViewMode,
    setCategories,
    setTotalCategories,
    setQuotes,
    setShowOnboarding,
    setAllCategoriesForOnboarding,
  } = setters;

  const handleAuthSuccess = useCallback(
    async (user: User, isNewUser: boolean) => {
      isLoggingIn.current = true;
      setIsAuthenticated(true);
      setUser(user);
      setShowAuthModal(false);
      setSwipeCount(0);
      setAuthenticatedSwipeCount(0);

      try {
        sessionStorage.removeItem(CACHE_PREFIX + 'categories_guest');
      } catch {}

      await Promise.all([
        fetchUserData(),
        fetchCategories(),
        ...(isNewUser ? [] : [fetchAllPreferences()]),
      ]);

      if (isNewUser) {
        isLoadingPreferences.current = false;
        isLoggingIn.current = false;
      }
    },
    [
      setters,
      fetchUserData,
      fetchCategories,
      fetchAllPreferences,
      isLoadingPreferences,
      isLoggingIn,
    ]
  );

  const handleGoogleSuccess = useCallback(
    async (googleUser: User) => {
      toast.success(`Welcome, ${googleUser.name}! 🎉`);
      await handleAuthSuccess(googleUser, false);
    },
    [handleAuthSuccess]
  );

  const handleLogout = useCallback(async () => {
    setIsLoggingOut(true);

    try {
      await authApi.logout();
      toast.success('You have been logged out. See you soon! 👋');
      clearUserCache();

      // Reset all state
      setIsAuthenticated(false);
      setUser(null);
      setIsSidebarOpen(false);
      setSwipeCount(0);
      setAuthenticatedSwipeCount(0);
      setCurrentIndex(0);
      setLikedQuotes([]);
      setDislikedQuotes([]);
      setSavedQuotes([]);
      setSelectedCategories([]);
      setPreferencesLoaded(false);
      setCardTheme(CARD_THEMES[0]);
      setFontStyle(FONT_STYLES[0]);
      setBackgroundImage(BACKGROUND_IMAGES[0]);
      setSavedQuoteBackgrounds({});
      setViewMode('swipe');

      // Fetch guest data in background
      categoriesApi.list()
        .then(async (response) => {
          if (response.ok) {
            const data = await response.json();
            const newCategories = data.categories || [];
            setCategories(newCategories);
            setTotalCategories(data.totalCategories || newCategories.length || 0);
            setToCache('categories_guest', {
              categories: newCategories,
              totalCategories: data.totalCategories || newCategories.length || 0,
            });

            if (newCategories.length > 0) {
              const quotesResponse = await quotesApi.list({
                categories: newCategories[0].name,
              });
              if (quotesResponse.ok) {
                const quotesData = await quotesResponse.json();
                setQuotes(quotesData.quotes || []);
                setToCache(`quotes_${newCategories[0].name}_guest`, quotesData.quotes || []);
              }
            }
          }
        })
        .catch(console.error);
    } catch (error) {
      console.error('Logout error:', error);
      toast.error('Failed to logout. Please try again.');
    } finally {
      setIsLoggingOut(false);
    }
  }, [setters]);

  return {
    handleGoogleSuccess,
    handleLogout,
  };
}

'use client';

import { useEffect, useRef, useCallback } from 'react';
import { Quote } from '@/types/quotes';
import { getFromCache, setToCache } from '@/lib/cache-utils';

// Regex patterns for URL matching
const QUOTE_PATH_REGEX = /^\/quote\/([a-zA-Z0-9_-]+)$/;

interface UrlState {
  quoteId: string | null;
}

interface UseQuoteUrlOptions {
  quotes: Quote[];
  currentIndex: number;
  isAppReady: boolean;
  onIndexChange: (index: number) => void;
}

interface UseQuoteUrlReturn {
  isRestoringFromUrl: React.MutableRefObject<boolean>;
  isInitialLoad: React.MutableRefObject<boolean>;
  getQuotePath: (id: string | number) => string;
  parseCurrentUrl: () => UrlState;
  updateUrlForQuote: (quote: Quote, index: number, useReplace?: boolean) => void;
}

/**
 * Hook for managing quote URLs and browser history
 * Handles URL parsing, restoration, and updates
 */
export function useQuoteUrl({
  quotes,
  currentIndex,
  isAppReady,
  onIndexChange,
}: UseQuoteUrlOptions): UseQuoteUrlReturn {
  const isRestoringFromUrl = useRef(false);
  const isInitialLoad = useRef(true);

  /**
   * Parse the current URL and extract quote ID
   */
  const parseCurrentUrl = useCallback((): UrlState => {
    const pathname = window.location.pathname;
    const urlParams = new URLSearchParams(window.location.search);

    const pathMatch = pathname.match(QUOTE_PATH_REGEX);
    const quoteIdParam = urlParams.get('quote');
    const quoteId = pathMatch?.[1] || quoteIdParam;

    return { quoteId };
  }, []);

  /**
   * Get the URL path for a quote
   */
  const getQuotePath = useCallback((id: string | number): string => {
    return `/quote/${id}`;
  }, []);

  /**
   * Update the URL to reflect the current quote
   */
  const updateUrlForQuote = useCallback(
    (quote: Quote, index: number, useReplace = false) => {
      const quoteId = quote.id;
      const newPath = getQuotePath(quoteId);
      const state = { quoteId, index };

      if (useReplace) {
        window.history.replaceState(state, '', newPath);
      } else {
        const currentPath = window.location.pathname;
        if (currentPath !== newPath) {
          window.history.pushState(state, '', newPath);
        }
      }
    },
    [getQuotePath]
  );

  // Restore URL from cache on mount
  useEffect(() => {
    if (window.location.pathname === '/' && quotes.length > 0) {
      const cachedPath = getFromCache<string>('currentQuotePath', 60 * 60 * 1000);
      if (cachedPath && cachedPath.includes('/quote/')) {
        window.history.replaceState({ index: currentIndex }, '', cachedPath);
      }
    }
  }, []); // Run only once on mount

  // Initialize URL state on first load
  useEffect(() => {
    const { quoteId } = parseCurrentUrl();

    // Convert query params to path format
    if (quoteId && !window.location.pathname.match(QUOTE_PATH_REGEX)) {
      window.history.replaceState({ quoteId }, '', `/quote/${quoteId}`);
    }

    if (quoteId) {
      isInitialLoad.current = true;
      isRestoringFromUrl.current = true;
    }
  }, []); // Run only once on mount

  // Find and set quote index when quotes are loaded from URL
  useEffect(() => {
    if (!isAppReady || quotes.length === 0) return;

    const { quoteId } = parseCurrentUrl();

    if (quoteId && isRestoringFromUrl.current) {
      const quoteIndex = quotes.findIndex((q) => String(q.id) === String(quoteId));

      if (quoteIndex !== -1 && currentIndex !== quoteIndex) {
        onIndexChange(quoteIndex);
        const quote = quotes[quoteIndex];
        updateUrlForQuote(quote, quoteIndex, true);
      } else if (quoteIndex === -1 && quotes.length > 0) {
        // Quote not found, redirect to first quote
        onIndexChange(0);
        updateUrlForQuote(quotes[0], 0, true);
      }

      isRestoringFromUrl.current = false;
      isInitialLoad.current = false;
    } else if (!quoteId && isInitialLoad.current) {
      // No quote ID in URL, update URL with current quote
      if (quotes[currentIndex]) {
        updateUrlForQuote(quotes[currentIndex], currentIndex, true);
      }
      isInitialLoad.current = false;
    }
  }, [quotes, isAppReady, currentIndex, parseCurrentUrl, updateUrlForQuote, onIndexChange]);

  // Update URL when quote changes
  useEffect(() => {
    if (!isAppReady || isInitialLoad.current || isRestoringFromUrl.current) return;

    if (quotes[currentIndex]) {
      updateUrlForQuote(quotes[currentIndex], currentIndex, false);
    }
  }, [currentIndex, isAppReady, quotes, updateUrlForQuote]);

  // Handle browser back/forward buttons
  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
      if (event.state?.index !== undefined) {
        onIndexChange(event.state.index);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [onIndexChange]);

  // Cache current index and path
  useEffect(() => {
    if (!isAppReady) return;
    setToCache('currentQuoteIndex', currentIndex);
    const path = window.location.pathname;
    if (path !== '/' && path.includes('/quote/')) {
      setToCache('currentQuotePath', path);
    }
  }, [currentIndex, isAppReady]);

  return {
    isRestoringFromUrl,
    isInitialLoad,
    getQuotePath,
    parseCurrentUrl,
    updateUrlForQuote,
  };
}

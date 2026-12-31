'use client';

import { useState } from 'react';
import Image from 'next/image';
import Modal from './Modal';
import GoogleSignInButton from './GoogleSignInButton';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onGoogleSuccess?: (
    user: { id: number; name: string; email: string },
    onboardingComplete?: boolean
  ) => void;
  swipeCount?: number;
}

export default function AuthModal({
  isOpen,
  onClose,
  onGoogleSuccess,
  swipeCount = 0,
}: AuthModalProps) {
  const [error, setError] = useState('');

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="md" variant="gradient">
      {/* Header with Logo */}
      <div className="text-center mb-4 sm:mb-6">
        <div className="relative inline-block">
          <div className="absolute inset-0 bg-gradient-to-br from-amber-400 to-rose-500 rounded-2xl blur-xl opacity-30 scale-110" />
          <Image
            src="/logo.svg"
            alt="QuoteSwipe"
            width={72}
            height={72}
            className="relative w-12 h-12 sm:w-16 sm:h-16 mx-auto"
          />
        </div>

        <h2 className="mt-3 sm:mt-4 text-xl sm:text-2xl md:text-3xl font-bold text-stone-800 dark:text-stone-100">
          {swipeCount >= 5 ? 'Loving the quotes?' : 'Welcome Back!'}
        </h2>
        <p className="mt-1.5 sm:mt-2 text-xs sm:text-sm text-stone-500 dark:text-stone-400 px-2">
          {swipeCount >= 5
            ? 'Sign in with Google to keep swiping and save your favorites!'
            : 'Sign in with Google to access all your saved quotes'}
        </p>
      </div>

      {/* Error Message */}
      {error && (
        <div className="mb-3 sm:mb-4 p-2.5 sm:p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800/50 rounded-lg sm:rounded-xl">
          <p className="text-red-600 dark:text-red-400 text-xs sm:text-sm">{error}</p>
        </div>
      )}

      {/* Google Sign In */}
      <GoogleSignInButton
        onSuccess={(response) => {
          if (onGoogleSuccess) {
            onGoogleSuccess(response.user, response.onboarding_complete);
          }
          onClose();
        }}
        onError={(googleError) => setError(googleError)}
      />

      {/* Footer Text */}
      <p className="mt-3 sm:mt-4 text-center text-[10px] sm:text-xs text-stone-400 px-2">
        By continuing, you agree to our{' '}
        <a href="/terms-of-service" className="text-amber-600 dark:text-amber-400 hover:underline">
          Terms
        </a>{' '}
        and{' '}
        <a href="/privacy-policy" className="text-amber-600 dark:text-amber-400 hover:underline">
          Privacy Policy
        </a>
      </p>
    </Modal>
  );
}

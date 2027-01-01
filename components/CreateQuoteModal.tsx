'use client';

import { useEffect, useState } from 'react';
import { PenLine, X } from 'lucide-react';

const QUOTE_MAX_LENGTH = 400;
const AUTHOR_MAX_LENGTH = 80;

interface CreateQuoteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onContinue: (text: string, author: string) => void;
}

export default function CreateQuoteModal({ isOpen, onClose, onContinue }: CreateQuoteModalProps) {
  const [text, setText] = useState('');
  const [author, setAuthor] = useState('');

  useEffect(() => {
    if (isOpen) {
      setText('');
      setAuthor('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const trimmedText = text.trim();
  const canContinue = trimmedText.length > 0;

  const handleContinue = () => {
    if (!canContinue) return;
    onContinue(trimmedText, author.trim());
  };

  return (
    <div className="fixed inset-0 z-[210] flex items-end sm:items-center justify-center">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-md" onClick={onClose}>
        <div className="absolute inset-0 bg-gradient-to-br from-amber-500/10 via-transparent to-rose-500/10" />
      </div>

      <div className="relative w-full sm:max-w-lg mx-0 sm:mx-4 bg-white dark:bg-stone-900 rounded-t-3xl sm:rounded-3xl shadow-2xl border border-stone-200/50 dark:border-stone-700/50 overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500" />

        <div className="flex justify-center pt-3 pb-1 sm:hidden">
          <div className="w-8 h-1 bg-stone-300 dark:bg-stone-700 rounded-full" />
        </div>

        <div className="px-5 pt-2 pb-3 sm:px-6 sm:pt-5 sm:pb-4 border-b border-stone-100 dark:border-stone-800">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-500 via-orange-500 to-rose-500 flex items-center justify-center shadow-lg shadow-orange-500/30">
                <PenLine size={20} className="text-white" />
              </div>
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-stone-900 dark:text-white tracking-tight">
                  Create Quote
                </h2>
                <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                  Write, customize, then share or download
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="w-9 h-9 rounded-xl bg-stone-100 dark:bg-stone-800 flex items-center justify-center hover:bg-stone-200 dark:hover:bg-stone-700 transition-all"
            >
              <X size={18} className="text-stone-500" />
            </button>
          </div>
        </div>

        <div className="px-5 py-4 sm:px-6 sm:py-5 space-y-4">
          <div>
            <label
              htmlFor="create-quote-text"
              className="block text-xs font-semibold text-stone-600 dark:text-stone-400 mb-1.5"
            >
              Quote
            </label>
            <textarea
              id="create-quote-text"
              value={text}
              onChange={(e) => setText(e.target.value.slice(0, QUOTE_MAX_LENGTH))}
              placeholder="Write your quote..."
              rows={5}
              className="w-full p-3 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl resize-none focus:ring-2 focus:ring-amber-500 focus:border-transparent outline-none"
            />
            <p className="mt-1 text-[10px] text-stone-400 text-right">
              {text.length}/{QUOTE_MAX_LENGTH}
            </p>
          </div>

          <div>
            <label
              htmlFor="create-quote-author"
              className="block text-xs font-semibold text-stone-600 dark:text-stone-400 mb-1.5"
            >
              Author <span className="font-normal text-stone-400">(optional)</span>
            </label>
            <input
              id="create-quote-author"
              type="text"
              value={author}
              onChange={(e) => setAuthor(e.target.value.slice(0, AUTHOR_MAX_LENGTH))}
              placeholder="Your name or author"
              className="w-full p-3 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl focus:ring-2 focus:ring-amber-500 focus:border-transparent outline-none"
            />
          </div>

          <p className="text-[11px] text-center text-stone-400 dark:text-stone-500">
            This quote is not saved. Closing the editor discards it.
          </p>
        </div>

        <div className="px-5 py-4 sm:px-6 sm:py-5 border-t border-stone-100 dark:border-stone-800">
          <div className="flex gap-3">
            <button
              onClick={onClose}
              className="flex-1 py-3 px-4 bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 font-semibold rounded-xl text-sm hover:bg-stone-200 dark:hover:bg-stone-700 transition-all active:scale-95"
            >
              Cancel
            </button>
            <button
              onClick={handleContinue}
              disabled={!canContinue}
              className="flex-1 py-3 px-4 bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 text-white font-semibold rounded-xl text-sm hover:shadow-lg hover:shadow-orange-500/30 transition-all active:scale-[0.98] disabled:opacity-50"
            >
              Customize
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

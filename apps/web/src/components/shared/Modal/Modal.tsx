import React, { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';

export type ModalColor = 'amber' | 'danger';

export interface ModalProps {
  title: React.ReactNode;
  color?: ModalColor;
  onDismiss: () => void;
  children: React.ReactNode;
}

const COLOR_CLASSES: Record<ModalColor, string> = {
  amber: 'border-[#ffb000] text-[#ffb000] shadow-[0_0_20px_rgba(255,176,0,0.3)]',
  danger: 'border-red-500 text-red-500 shadow-[0_0_20px_rgba(255,0,0,0.3)]',
};

function isTopModal(backdrop: HTMLElement | null): boolean {
  const openBackdrops = document.querySelectorAll('[data-modal-backdrop]');

  return openBackdrops[openBackdrops.length - 1] === backdrop;
}

export const Modal: React.FC<ModalProps> = ({ title, color = 'amber', onDismiss, children }) => {
  const titleId = useId();
  const backdropRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previouslyFocused = document.activeElement;

    dialogRef.current?.focus();

    return () => {
      if (previouslyFocused instanceof HTMLElement) {
        previouslyFocused.focus();
      }
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && isTopModal(backdropRef.current)) {
        onDismiss();
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onDismiss]);

  const handleBackdropClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) {
      onDismiss();
    }
  };

  return createPortal(
    <div
      ref={backdropRef}
      data-modal-backdrop
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4"
      onClick={handleBackdropClick}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`w-full max-w-md border-2 bg-black/95 p-6 font-terminal outline-hidden ${COLOR_CLASSES[color]}`}
      >
        <h2
          id={titleId}
          className="text-2xl md:text-3xl mb-4 border-b border-dashed border-current pb-2"
        >
          {title}
        </h2>
        {children}
      </div>
    </div>,
    document.body,
  );
};

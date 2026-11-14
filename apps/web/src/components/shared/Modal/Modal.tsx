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

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button',
  'input:not([type="hidden"])',
  'textarea',
  'select',
  '[tabindex]',
].join(', ');

function isHidden(element: HTMLElement, container: HTMLElement): boolean {
  if (getComputedStyle(element).visibility === 'hidden') {
    return true;
  }

  let current: HTMLElement | null = element;

  while (current && current !== container) {
    if (current.hidden || getComputedStyle(current).display === 'none') {
      return true;
    }

    current = current.parentElement;
  }

  return false;
}

function canTakeFocus(element: HTMLElement, container: HTMLElement): boolean {
  if (element.tabIndex < 0) {
    return false;
  }

  if (element.matches(':disabled') || element.closest('fieldset[disabled]')) {
    return false;
  }

  return !isHidden(element, container);
}

function focusableElementsIn(container: HTMLElement): HTMLElement[] {
  const candidates = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));

  return candidates.filter((element) => canTakeFocus(element, container));
}

function keepFocusInside(dialog: HTMLElement, event: KeyboardEvent): void {
  const focusableElements = focusableElementsIn(dialog);

  if (focusableElements.length === 0) {
    event.preventDefault();
    dialog.focus();
    return;
  }

  const firstElement = focusableElements[0];
  const lastElement = focusableElements[focusableElements.length - 1];
  const focusIsInside = dialog.contains(document.activeElement);

  if (event.shiftKey) {
    if (
      !focusIsInside ||
      document.activeElement === firstElement ||
      document.activeElement === dialog
    ) {
      event.preventDefault();
      lastElement.focus();
    }

    return;
  }

  if (!focusIsInside || document.activeElement === lastElement) {
    event.preventDefault();
    firstElement.focus();
  }
}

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
      if (previouslyFocused instanceof HTMLElement && previouslyFocused.isConnected) {
        previouslyFocused.focus();
      }
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!isTopModal(backdropRef.current)) {
        return;
      }

      if (event.key === 'Escape') {
        onDismiss();
        return;
      }

      if (event.key === 'Tab' && dialogRef.current) {
        keepFocusInside(dialogRef.current, event);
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

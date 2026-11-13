import React from 'react';
import { createRoot } from 'react-dom/client';
import { Button } from '@/components/shared/Button/Button';
import { Modal, type ModalColor } from './Modal';

export interface OpenModalOptions<Result> {
  title: React.ReactNode;
  color?: ModalColor;
  dismissValue: Result;
  render: (close: (result: Result) => void) => React.ReactNode;
}

export interface ConfirmModalOptions {
  title: React.ReactNode;
  message: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  color?: ModalColor;
}

export function openModal<Result>(options: OpenModalOptions<Result>): Promise<Result> {
  return new Promise<Result>((resolve) => {
    const container = document.createElement('div');
    document.body.appendChild(container);

    const root = createRoot(container);
    let isClosed = false;

    const close = (result: Result) => {
      if (isClosed) {
        return;
      }

      isClosed = true;
      resolve(result);

      queueMicrotask(() => {
        root.unmount();
        container.remove();
      });
    };

    root.render(
      <Modal
        title={options.title}
        color={options.color}
        onDismiss={() => close(options.dismissValue)}
      >
        {options.render(close)}
      </Modal>,
    );
  });
}

export function confirmModal(options: ConfirmModalOptions): Promise<boolean> {
  let color: ModalColor = 'amber';

  if (options.color) {
    color = options.color;
  }

  return openModal<boolean>({
    title: options.title,
    color,
    dismissValue: false,
    render: (close) => (
      <div className="grid gap-6">
        <p className="font-prime text-sm md:text-base">{options.message}</p>
        <div className="flex justify-end gap-3">
          <Button
            variant="outlined"
            color={color}
            onClick={() => close(false)}
          >
            {options.cancelLabel || 'CANCEL'}
          </Button>
          <Button
            color={color}
            onClick={() => close(true)}
          >
            {options.confirmLabel || 'CONFIRM'}
          </Button>
        </div>
      </div>
    ),
  });
}

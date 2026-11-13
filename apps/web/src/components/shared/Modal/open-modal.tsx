import React from 'react';
import { createRoot } from 'react-dom/client';

export interface ModalControlProps<Result> {
  onResolve: (result: Result) => void;
  onReject: (reason?: unknown) => void;
}

type ModalResult<Props> = Props extends ModalControlProps<infer Result> ? Result : never;

type OwnProps<Props> = Omit<Props, keyof ModalControlProps<unknown>>;

export class ModalClosedError extends Error {
  constructor() {
    super('The modal was closed before it answered');
    this.name = 'ModalClosedError';
  }
}

const openModalClosers = new Set<() => void>();

export function closeAllModals(): void {
  for (const closeModal of openModalClosers) {
    closeModal();
  }
}

export function openModal<Props extends ModalControlProps<never>>(
  Component: React.ComponentType<Props>,
  props: OwnProps<Props>,
): Promise<ModalResult<Props>> {
  return new Promise<ModalResult<Props>>((resolve, reject) => {
    const container = document.createElement('div');
    document.body.appendChild(container);

    const root = createRoot(container);
    let isSettled = false;

    const unmountLater = () => {
      queueMicrotask(() => {
        root.unmount();
        container.remove();
      });
    };

    const settle = (finish: () => void) => {
      if (isSettled) {
        return;
      }

      isSettled = true;
      openModalClosers.delete(closeFromOutside);
      finish();
      unmountLater();
    };

    const onResolve = (result: ModalResult<Props>) => {
      settle(() => resolve(result));
    };

    const onReject = (reason?: unknown) => {
      settle(() => reject(reason));
    };

    function closeFromOutside() {
      settle(() => reject(new ModalClosedError()));
    }

    openModalClosers.add(closeFromOutside);

    const componentProps = { ...props, onResolve, onReject } as unknown as Props;

    root.render(<Component {...componentProps} />);
  });
}

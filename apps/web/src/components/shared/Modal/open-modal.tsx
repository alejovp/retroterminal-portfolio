import React from 'react';
import { createRoot } from 'react-dom/client';

export interface ModalControlProps<Result> {
  onResolve: (result: Result) => void;
  onReject: (reason?: unknown) => void;
}

type ModalResult<Props> = Props extends ModalControlProps<infer Result> ? Result : never;

type OwnProps<Props> = Omit<Props, keyof ModalControlProps<unknown>>;

const openModalClosers = new Set<() => void>();

export function closeAllModals(): void {
  const newestFirst = Array.from(openModalClosers).reverse();

  for (const closeModal of newestFirst) {
    closeModal();
  }
}

export function openModal<Props extends ModalControlProps<never>>(
  Component: React.ComponentType<Props>,
  props: OwnProps<Props>,
): Promise<ModalResult<Props> | undefined> {
  return new Promise<ModalResult<Props> | undefined>((resolve, reject) => {
    const container = document.createElement('div');
    document.body.appendChild(container);

    const root = createRoot(container);
    let isSettled = false;

    const removeModal = () => {
      root.unmount();
      container.remove();
    };

    const onResolve = (result: ModalResult<Props>) => {
      if (isSettled) {
        return;
      }

      isSettled = true;
      openModalClosers.delete(closeFromOutside);
      resolve(result);
      queueMicrotask(removeModal);
    };

    const onReject = (reason?: unknown) => {
      if (isSettled) {
        return;
      }

      isSettled = true;
      openModalClosers.delete(closeFromOutside);
      reject(reason);
      queueMicrotask(removeModal);
    };

    function closeFromOutside() {
      if (isSettled) {
        return;
      }

      isSettled = true;
      openModalClosers.delete(closeFromOutside);
      resolve(undefined);
      removeModal();
    }

    openModalClosers.add(closeFromOutside);

    const componentProps = { ...props, onResolve, onReject } as unknown as Props;

    root.render(<Component {...componentProps} />);
  });
}

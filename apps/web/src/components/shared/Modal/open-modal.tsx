import React from 'react';
import { createRoot } from 'react-dom/client';

export interface ModalControlProps<Result> {
  onResolve: (result: Result) => void;
  onReject: (reason?: unknown) => void;
}

type ModalResult<Props> = Props extends ModalControlProps<infer Result> ? Result : never;

type OwnProps<Props> = Omit<Props, keyof ModalControlProps<unknown>>;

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

    const onResolve = (result: ModalResult<Props>) => {
      if (isSettled) {
        return;
      }

      isSettled = true;
      resolve(result);
      unmountLater();
    };

    const onReject = (reason?: unknown) => {
      if (isSettled) {
        return;
      }

      isSettled = true;
      reject(reason);
      unmountLater();
    };

    const componentProps = { ...props, onResolve, onReject } as unknown as Props;

    root.render(<Component {...componentProps} />);
  });
}

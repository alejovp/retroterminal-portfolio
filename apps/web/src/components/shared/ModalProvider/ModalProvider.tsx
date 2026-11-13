import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { Button } from '@/components/shared/Button/Button';
import { Modal, type ModalColor } from '@/components/shared/Modal/Modal';

export interface OpenModalOptions<Result> {
  title: React.ReactNode;
  color?: ModalColor;
  dismissValue: Result;
  render: (close: (result: Result) => void) => React.ReactNode;
}

export interface ConfirmOptions {
  title: React.ReactNode;
  message: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  color?: ModalColor;
}

interface ModalContextValue {
  openModal: <Result>(options: OpenModalOptions<Result>) => Promise<Result>;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
}

interface ActiveModal {
  title: React.ReactNode;
  color: ModalColor;
  content: React.ReactNode;
  dismiss: () => void;
}

const ModalContext = createContext<ModalContextValue | null>(null);

export const ModalProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeModal, setActiveModal] = useState<ActiveModal | null>(null);

  const openModal = useCallback(<Result,>(options: OpenModalOptions<Result>) => {
    return new Promise<Result>((resolve) => {
      const close = (result: Result) => {
        setActiveModal(null);
        resolve(result);
      };

      setActiveModal({
        title: options.title,
        color: options.color ?? 'amber',
        content: options.render(close),
        dismiss: () => close(options.dismissValue),
      });
    });
  }, []);

  const confirm = useCallback(
    (options: ConfirmOptions) => {
      const color = options.color ?? 'amber';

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
                {options.cancelLabel ?? 'CANCEL'}
              </Button>
              <Button
                color={color}
                onClick={() => close(true)}
              >
                {options.confirmLabel ?? 'CONFIRM'}
              </Button>
            </div>
          </div>
        ),
      });
    },
    [openModal],
  );

  const contextValue = useMemo(() => ({ openModal, confirm }), [openModal, confirm]);

  return (
    <ModalContext.Provider value={contextValue}>
      {children}
      {activeModal && (
        <Modal
          title={activeModal.title}
          color={activeModal.color}
          onDismiss={activeModal.dismiss}
        >
          {activeModal.content}
        </Modal>
      )}
    </ModalContext.Provider>
  );
};

export function useModal(): ModalContextValue {
  const modalContext = useContext(ModalContext);

  if (!modalContext) {
    throw new Error('useModal must be used inside ModalProvider');
  }

  return modalContext;
}

import React from 'react';
import { Button } from '@/components/shared/Button/Button';
import { Modal, type ModalColor } from '@/components/shared/Modal/Modal';
import type { ModalControlProps } from '@/components/shared/Modal/open-modal';

export interface ConfirmModalProps extends ModalControlProps<boolean> {
  title: React.ReactNode;
  message: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  color?: ModalColor;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  onResolve,
  title,
  message,
  confirmLabel = 'CONFIRM',
  cancelLabel = 'CANCEL',
  color = 'amber',
}) => {
  return (
    <Modal
      title={title}
      color={color}
      onDismiss={() => onResolve(false)}
    >
      <div className="grid gap-6">
        <p className="font-prime text-sm md:text-base">{message}</p>
        <div className="flex justify-end gap-3">
          <Button
            variant="outlined"
            color={color}
            onClick={() => onResolve(false)}
          >
            {cancelLabel}
          </Button>
          <Button
            color={color}
            onClick={() => onResolve(true)}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
};

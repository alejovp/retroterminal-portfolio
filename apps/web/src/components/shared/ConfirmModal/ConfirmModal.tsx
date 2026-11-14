import React from 'react';
import { Button } from '@/components/shared/Button/Button';
import { Modal, type ModalColor } from '@/components/shared/Modal/Modal';

export interface ConfirmModalProps {
  title: React.ReactNode;
  message: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  color?: ModalColor;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  title,
  message,
  confirmLabel = 'CONFIRM',
  cancelLabel = 'CANCEL',
  color = 'amber',
  onConfirm,
  onCancel,
}) => {
  return (
    <Modal
      title={title}
      color={color}
      onDismiss={onCancel}
    >
      <div className="grid gap-6">
        <p className="font-prime text-sm md:text-base">{message}</p>
        <div className="flex justify-end gap-3">
          <Button
            variant="outlined"
            color={color}
            onClick={onCancel}
          >
            {cancelLabel}
          </Button>
          <Button
            color={color}
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
};

import React from 'react';
import {
  controlClassName,
  labelClassName,
  type FieldColor,
} from '@/components/shared/TextField/field-classes';

export interface TextAreaProps extends Omit<
  React.TextareaHTMLAttributes<HTMLTextAreaElement>,
  'id' | 'color' | 'className'
> {
  id: string;
  label: React.ReactNode;
  hint?: string;
  color?: FieldColor;
  className?: string;
}

export const TextArea: React.FC<TextAreaProps> = ({
  id,
  label,
  hint,
  color = 'amber',
  className,
  ...textAreaProps
}) => {
  return (
    <div>
      <label
        htmlFor={id}
        className={labelClassName(color)}
      >
        {label}
        {hint && <span className="opacity-60"> ({hint})</span>}
      </label>
      <textarea
        {...textAreaProps}
        id={id}
        className={controlClassName(color, className)}
      />
    </div>
  );
};

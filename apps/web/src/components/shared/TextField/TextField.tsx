import React from 'react';
import { controlClassName, labelClassName, type FieldColor } from './field-classes';

export interface TextFieldProps extends Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  'id' | 'color' | 'className'
> {
  id: string;
  label: React.ReactNode;
  hint?: string;
  color?: FieldColor;
  className?: string;
}

export const TextField: React.FC<TextFieldProps> = ({
  id,
  label,
  hint,
  color = 'amber',
  className,
  type = 'text',
  ...inputProps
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
      <input
        {...inputProps}
        id={id}
        type={type}
        className={controlClassName(color, className)}
      />
    </div>
  );
};

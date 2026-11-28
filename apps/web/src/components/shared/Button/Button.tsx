import React from 'react';
import { Link, type LinkProps } from '@tanstack/react-router';

export type ButtonVariant = 'contained' | 'outlined';
export type ButtonColor = 'amber' | 'danger' | 'cyan';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonStyleProps {
  variant?: ButtonVariant;
  color?: ButtonColor;
  size?: ButtonSize;
  fullWidth?: boolean;
  disabled?: boolean;
  className?: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
}

type NativeButtonProps = Omit<
  React.ButtonHTMLAttributes<HTMLButtonElement>,
  'color' | 'disabled' | 'className' | 'children'
>;

interface ActionButtonProps extends ButtonStyleProps, NativeButtonProps {
  to?: never;
  href?: never;
}

interface RouteButtonProps extends ButtonStyleProps {
  to: NonNullable<LinkProps['to']>;
  href?: never;
}

interface ExternalButtonProps extends ButtonStyleProps {
  href: string;
  openInNewTab?: boolean;
  to?: never;
}

export type ButtonProps = ActionButtonProps | RouteButtonProps | ExternalButtonProps;

const BASE_CLASSES =
  'inline-flex items-center justify-center gap-2 border font-terminal uppercase transition-colors';

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'px-2 py-0.5 text-sm md:text-base',
  md: 'px-4 py-1.5 text-base md:text-lg',
  lg: 'px-6 py-2 md:px-8 md:py-3 text-xl md:text-2xl',
};

const COLOR_CLASSES: Record<ButtonVariant, Record<ButtonColor, string>> = {
  contained: {
    amber: 'bg-[#ffb000] border-[#ffb000] text-[#1a1815] font-bold',
    danger: 'bg-red-500 border-red-500 text-black font-bold',
    cyan: 'bg-cyan-400 border-cyan-400 text-black font-bold',
  },
  outlined: {
    amber: 'bg-transparent border-[#ffb000] text-[#ffb000]',
    danger: 'bg-transparent border-red-500 text-red-500',
    cyan: 'bg-transparent border-cyan-400 text-cyan-400',
  },
};

const HOVER_CLASSES: Record<ButtonVariant, Record<ButtonColor, string>> = {
  contained: {
    amber: 'hover:bg-[#ffcc00] hover:border-[#ffcc00]',
    danger: 'hover:bg-red-400 hover:border-red-400',
    cyan: 'hover:bg-cyan-300 hover:border-cyan-300',
  },
  outlined: {
    amber: 'hover:bg-[#ffb000] hover:text-[#1a1815]',
    danger: 'hover:bg-red-500 hover:text-black',
    cyan: 'hover:bg-cyan-400 hover:text-black',
  },
};

const DISABLED_CLASSES = 'opacity-50 cursor-not-allowed';

const ENABLED_CLASSES = 'cursor-pointer';

function buildClassName(
  variant: ButtonVariant,
  color: ButtonColor,
  size: ButtonSize,
  fullWidth: boolean,
  disabled: boolean,
  className: string | undefined,
): string {
  const classes = [BASE_CLASSES, SIZE_CLASSES[size], COLOR_CLASSES[variant][color]];

  if (disabled) {
    classes.push(DISABLED_CLASSES);
  } else {
    classes.push(ENABLED_CLASSES, HOVER_CLASSES[variant][color]);
  }

  if (fullWidth) {
    classes.push('w-full');
  }

  if (className) {
    classes.push(className);
  }

  return classes.join(' ');
}

export const Button: React.FC<ButtonProps> = (props) => {
  const {
    variant = 'contained',
    color = 'amber',
    size = 'md',
    fullWidth = false,
    disabled = false,
    className,
    icon,
    children,
    ...elementProps
  } = props;

  const content = (
    <>
      {icon && (
        <span
          aria-hidden="true"
          className="shrink-0"
        >
          {icon}
        </span>
      )}
      {children}
    </>
  );

  const buttonClassName = buildClassName(variant, color, size, fullWidth, disabled, className);
  const isLink = elementProps.to !== undefined || elementProps.href !== undefined;

  if (isLink && disabled) {
    return (
      <span
        aria-disabled="true"
        className={buttonClassName}
      >
        {content}
      </span>
    );
  }

  if (elementProps.to !== undefined) {
    return (
      <Link
        to={elementProps.to}
        className={buttonClassName}
      >
        {content}
      </Link>
    );
  }

  if (elementProps.href !== undefined) {
    if (elementProps.openInNewTab) {
      return (
        <a
          href={elementProps.href}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonClassName}
        >
          {content}
        </a>
      );
    }

    return (
      <a
        href={elementProps.href}
        className={buttonClassName}
      >
        {content}
      </a>
    );
  }

  const { type = 'button', ...buttonProps } = elementProps;

  return (
    <button
      {...buttonProps}
      type={type}
      disabled={disabled}
      className={buttonClassName}
    >
      {content}
    </button>
  );
};

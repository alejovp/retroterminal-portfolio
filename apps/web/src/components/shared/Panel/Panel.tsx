import React from 'react';

export type PanelColor = 'amber' | 'danger';
export type PanelBorder = 'single' | 'double';

export interface PanelProps {
  color?: PanelColor;
  border?: PanelBorder;
  title?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}

const COLOR_CLASSES: Record<PanelColor, string> = {
  amber: 'border-[#ffb000] bg-[#1a1815]/90 text-[#ffb000] shadow-2xl',
  danger: 'border-red-500 bg-black/90 text-red-500 shadow-[0_0_20px_rgba(255,0,0,0.3)]',
};

const BORDER_CLASSES: Record<PanelBorder, string> = {
  single: 'border',
  double: 'border-2 md:border-4 border-double',
};

export const Panel: React.FC<PanelProps> = ({
  color = 'amber',
  border = 'single',
  title,
  className,
  children,
}) => {
  const classes = [
    'relative p-4 md:p-8 backdrop-blur-sm',
    BORDER_CLASSES[border],
    COLOR_CLASSES[color],
  ];

  if (className) {
    classes.push(className);
  }

  return (
    <section className={classes.join(' ')}>
      {title && (
        <h2 className="text-2xl md:text-4xl font-terminal mb-4 md:mb-6 border-b border-dashed border-current pb-2">
          {title}
        </h2>
      )}
      {children}
    </section>
  );
};

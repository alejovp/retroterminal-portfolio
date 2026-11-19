import React from 'react';

export type Pixel = [x: number, y: number, width: number, height: number];

export type IconSize = 'sm' | 'md' | 'lg' | 'xl';

export interface IconProps {
  size?: IconSize;
}

const iconSizeClassNames: Record<IconSize, string> = {
  sm: 'text-base',
  md: 'text-2xl',
  lg: 'text-5xl',
  xl: 'text-8xl',
};

export const PixelIcon: React.FC<IconProps & { pixels: Pixel[] }> = ({ pixels, size }) => {
  let sizeClassName: string | undefined;

  if (size) {
    sizeClassName = iconSizeClassNames[size];
  }

  return (
    <svg
      viewBox="0 0 16 16"
      width="1em"
      height="1em"
      fill="currentColor"
      aria-hidden="true"
      shapeRendering="crispEdges"
      className={sizeClassName}
    >
      {pixels.map(([x, y, width, height]) => (
        <rect
          key={`${x}-${y}-${width}-${height}`}
          x={x}
          y={y}
          width={width}
          height={height}
        />
      ))}
    </svg>
  );
};

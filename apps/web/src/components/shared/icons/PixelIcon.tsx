import React from 'react';

export type Pixel = [x: number, y: number, width: number, height: number];

export const PixelIcon: React.FC<{ pixels: Pixel[] }> = ({ pixels }) => {
  return (
    <svg
      viewBox="0 0 16 16"
      width="1em"
      height="1em"
      fill="currentColor"
      aria-hidden="true"
      shapeRendering="crispEdges"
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

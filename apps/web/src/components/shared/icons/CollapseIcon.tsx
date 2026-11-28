import React from 'react';
import { PixelIcon, type IconProps, type Pixel } from './PixelIcon';

const collapsePixels: Pixel[] = [
  [5, 1, 1, 4],
  [1, 5, 5, 1],
  [10, 1, 1, 4],
  [10, 5, 5, 1],
  [1, 10, 5, 1],
  [5, 11, 1, 4],
  [10, 10, 5, 1],
  [10, 11, 1, 4],
];

export const CollapseIcon: React.FC<IconProps> = ({ size }) => {
  return (
    <PixelIcon
      pixels={collapsePixels}
      size={size}
    />
  );
};

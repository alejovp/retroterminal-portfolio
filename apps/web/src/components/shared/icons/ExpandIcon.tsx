import React from 'react';
import { PixelIcon, type IconProps, type Pixel } from './PixelIcon';

const expandPixels: Pixel[] = [
  [1, 1, 5, 1],
  [1, 2, 1, 4],
  [10, 1, 5, 1],
  [14, 2, 1, 4],
  [1, 14, 5, 1],
  [1, 10, 1, 4],
  [10, 14, 5, 1],
  [14, 10, 1, 4],
];

export const ExpandIcon: React.FC<IconProps> = ({ size }) => {
  return (
    <PixelIcon
      pixels={expandPixels}
      size={size}
    />
  );
};

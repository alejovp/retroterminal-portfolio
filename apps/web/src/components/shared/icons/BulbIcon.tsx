import React from 'react';
import { PixelIcon, type IconProps, type Pixel } from './PixelIcon';

const bulbPixels: Pixel[] = [
  [6, 3, 3, 1],
  [5, 4, 1, 1],
  [9, 4, 1, 1],
  [4, 5, 1, 1],
  [10, 5, 1, 1],
  [4, 6, 1, 1],
  [7, 6, 1, 1],
  [10, 6, 1, 1],
  [4, 7, 1, 1],
  [7, 7, 1, 1],
  [10, 7, 1, 1],
  [5, 8, 1, 1],
  [7, 8, 1, 1],
  [9, 8, 1, 1],
  [6, 9, 1, 1],
  [8, 9, 1, 1],
  [6, 10, 3, 1],
  [6, 11, 3, 1],
  [7, 12, 1, 1],
];

export const BulbIcon: React.FC<IconProps> = ({ size }) => {
  return (
    <PixelIcon
      pixels={bulbPixels}
      size={size}
    />
  );
};

import React from 'react';
import { PixelIcon, type IconProps, type Pixel } from './PixelIcon';

const codePixels: Pixel[] = [
  [4, 4, 1, 1],
  [3, 5, 1, 1],
  [2, 6, 1, 1],
  [1, 7, 1, 2],
  [2, 9, 1, 1],
  [3, 10, 1, 1],
  [4, 11, 1, 1],
  [11, 4, 1, 1],
  [12, 5, 1, 1],
  [13, 6, 1, 1],
  [14, 7, 1, 2],
  [13, 9, 1, 1],
  [12, 10, 1, 1],
  [11, 11, 1, 1],
  [9, 2, 1, 2],
  [8, 4, 1, 3],
  [7, 7, 1, 3],
  [6, 10, 1, 3],
];

export const CodeIcon: React.FC<IconProps> = ({ size }) => {
  return (
    <PixelIcon
      pixels={codePixels}
      size={size}
    />
  );
};

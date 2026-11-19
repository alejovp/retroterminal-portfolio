import React from 'react';
import { PixelIcon, type IconProps, type Pixel } from './PixelIcon';

const chatPixels: Pixel[] = [
  [1, 2, 14, 1],
  [1, 3, 1, 8],
  [14, 3, 1, 8],
  [1, 10, 14, 1],
  [3, 11, 2, 1],
  [3, 12, 1, 1],
  [4, 6, 2, 2],
  [7, 6, 2, 2],
  [10, 6, 2, 2],
];

export const ChatIcon: React.FC<IconProps> = ({ size }) => {
  return (
    <PixelIcon
      pixels={chatPixels}
      size={size}
    />
  );
};

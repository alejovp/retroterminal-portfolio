import React from 'react';
import { PixelIcon, type IconProps, type Pixel } from './PixelIcon';

const folderPixels: Pixel[] = [
  [1, 2, 5, 1],
  [6, 3, 1, 1],
  [1, 3, 1, 1],
  [1, 4, 14, 1],
  [1, 5, 1, 9],
  [14, 5, 1, 9],
  [1, 13, 14, 1],
  [2, 6, 12, 1],
];

export const FolderIcon: React.FC<IconProps> = ({ size }) => {
  return (
    <PixelIcon
      pixels={folderPixels}
      size={size}
    />
  );
};

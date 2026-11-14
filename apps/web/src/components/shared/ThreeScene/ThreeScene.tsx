import React from 'react';
import { Canvas } from '@react-three/fiber';
import { CurvedGrid } from '@/components/shared/CurvedGrid/CurvedGrid';

export const ThreeScene: React.FC = () => {
  return (
    <div className="absolute inset-0 z-0 opacity-80">
      <Canvas
        camera={{ position: [0, 0, 8], fov: 45 }}
        resize={{ offsetSize: true }}
      >
        {/* @ts-ignore */}
        <color
          attach="background"
          args={['#110f0d']}
        />
        {/* @ts-ignore */}
        <fog
          attach="fog"
          args={['#110f0d', 5, 20]}
        />
        <ambientLight intensity={0.5} />
        <CurvedGrid />
      </Canvas>
    </div>
  );
};

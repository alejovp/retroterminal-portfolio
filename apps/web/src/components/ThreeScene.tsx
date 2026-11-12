import React, { useLayoutEffect, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const CurvedGrid = () => {
  const meshRef = useRef<THREE.Mesh>(null);
  const geomRef = useRef<THREE.PlaneGeometry>(null);

  useLayoutEffect(() => {
    if (geomRef.current) {
      const pos = geomRef.current.attributes.position;
      // Bend the plane to simulate a CRT curvature
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);

        // Curvature formula: z = -C * (x^2 + y^2)
        const z = -0.02 * (x * x + y * y);
        pos.setZ(i, z);
      }
      geomRef.current.computeVertexNormals();
      pos.needsUpdate = true;
    }
  }, []);

  useFrame((state) => {
    if (meshRef.current) {
      const { x, y } = state.pointer;
      // Gentle parallax rotation
      meshRef.current.rotation.x = THREE.MathUtils.lerp(
        meshRef.current.rotation.x,
        0.2 + -y * 0.05,
        0.05,
      );
      meshRef.current.rotation.y = THREE.MathUtils.lerp(meshRef.current.rotation.y, x * 0.05, 0.05);
    }
  });

  return (
    // @ts-ignore
    <mesh
      ref={meshRef}
      position={[0, -2, -5]}
      rotation={[0.2, 0, 0]}
    >
      {/* @ts-ignore */}
      <planeGeometry
        ref={geomRef}
        args={[50, 40, 40, 40]}
      />
      {/* @ts-ignore */}
      <meshBasicMaterial
        color="#ffaa00"
        wireframe
        transparent
        opacity={0.25}
        side={THREE.DoubleSide}
      />
      {/* @ts-ignore */}
    </mesh>
  );
};

const ThreeScene: React.FC = () => {
  return (
    <div className="absolute inset-0 z-0 opacity-80">
      <Canvas camera={{ position: [0, 0, 8], fov: 45 }}>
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

export default ThreeScene;

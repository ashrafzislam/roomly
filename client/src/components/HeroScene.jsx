// Three.js hero background (React Three Fiber): soft floating shapes behind the headline.
// It sits behind the content (pointer-events: none), so it is purely decorative.
import { Canvas, useFrame } from '@react-three/fiber';
import { Float, MeshDistortMaterial } from '@react-three/drei';
import { useRef } from 'react';

function Blob() {
  const ref = useRef();
  useFrame((state) => {
    ref.current.rotation.y = state.clock.elapsedTime * 0.12;
  });
  return (
    <Float speed={1.2} rotationIntensity={0.3} floatIntensity={0.8}>
      <mesh ref={ref} position={[1.6, 0.2, -1.5]}>
        <icosahedronGeometry args={[1.6, 5]} />
        <MeshDistortMaterial color="#7c5cff" distort={0.3} speed={1.2} roughness={0.25} metalness={0.5} />
      </mesh>
    </Float>
  );
}

function Shape({ position, color, geometry }) {
  return (
    <Float speed={1.5} rotationIntensity={1.2} floatIntensity={1.4}>
      <mesh position={position}>
        {geometry === 'torus' ? <torusGeometry args={[0.32, 0.12, 24, 48]} /> : <boxGeometry args={[0.45, 0.45, 0.45]} />}
        <meshStandardMaterial color={color} roughness={0.35} metalness={0.4} />
      </mesh>
    </Float>
  );
}

export default function HeroScene() {
  return (
    <Canvas camera={{ position: [0, 0, 5], fov: 50 }} dpr={[1, 1.5]} gl={{ antialias: true, alpha: true }}>
      <ambientLight intensity={0.5} />
      <directionalLight position={[3, 3, 5]} intensity={1.6} />
      <pointLight position={[-4, -2, -2]} intensity={25} color="#00e0b8" />
      <Blob />
      <Shape position={[3.2, 1.8, -1]} color="#00e0b8" geometry="torus" />
      <Shape position={[-3.4, -1.5, -1]} color="#ff6b9a" geometry="box" />
      <Shape position={[-2.8, 1.9, -2]} color="#ffd166" geometry="torus" />
    </Canvas>
  );
}

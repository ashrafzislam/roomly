// Three.js hero scene (React Three Fiber): floating shapes that follow the mouse
import { Canvas, useFrame } from '@react-three/fiber';
import { Float, MeshDistortMaterial, OrbitControls } from '@react-three/drei';
import { useRef } from 'react';

function Blob() {
  const ref = useRef();
  useFrame((state) => {
    ref.current.rotation.y = state.clock.elapsedTime * 0.25;
    // gently tilt toward the mouse
    ref.current.rotation.x += (state.pointer.y * 0.4 - ref.current.rotation.x) * 0.05;
  });
  return (
    <Float speed={2} rotationIntensity={0.6} floatIntensity={1.2}>
      <mesh ref={ref}>
        <icosahedronGeometry args={[1.4, 6]} />
        <MeshDistortMaterial color="#7c5cff" distort={0.35} speed={2} roughness={0.15} metalness={0.6} />
      </mesh>
    </Float>
  );
}

function Shape({ position, color, geometry }) {
  return (
    <Float speed={3} rotationIntensity={2} floatIntensity={2}>
      <mesh position={position}>
        {geometry === 'torus' ? <torusGeometry args={[0.35, 0.14, 32, 64]} /> : <boxGeometry args={[0.5, 0.5, 0.5]} />}
        <meshStandardMaterial color={color} roughness={0.3} metalness={0.5} />
      </mesh>
    </Float>
  );
}

export default function HeroScene() {
  return (
    <Canvas camera={{ position: [0, 0, 5], fov: 45 }} dpr={[1, 2]}>
      <ambientLight intensity={0.6} />
      <directionalLight position={[3, 3, 5]} intensity={2} />
      <pointLight position={[-4, -2, -2]} intensity={30} color="#00e0b8" />
      <Blob />
      <Shape position={[2.3, 1.1, -0.5]} color="#00e0b8" geometry="torus" />
      <Shape position={[-2.4, -1, 0]} color="#ff6b9a" geometry="box" />
      <Shape position={[-2, 1.4, -1]} color="#ffd166" geometry="torus" />
      <OrbitControls enableZoom={false} enablePan={false} autoRotate autoRotateSpeed={0.6} />
    </Canvas>
  );
}

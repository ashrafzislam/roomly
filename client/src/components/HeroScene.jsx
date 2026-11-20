// Three.js hero background (React Three Fiber): glassy, iridescent purple shapes that float
// slowly and lean toward the mouse. Decorative only (pointer-events: none).
//
// Performance:
//   - desktop: MeshTransmissionMaterial (real glass refraction), 4 shapes, DPR up to 1.75
//   - phones / low-power: MeshPhysicalMaterial (no extra render passes), 2 low-poly shapes, DPR 1
//   - stops rendering while the hero is scrolled out of view
//   - prefers-reduced-motion: no floating, renders only on demand
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Float, Lightformer, MeshTransmissionMaterial } from '@react-three/drei';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';

const pointer = { x: 0, y: 0 }; // -1..1, updated from window so text on top can still be selected

const isLite = () =>
  window.matchMedia('(max-width: 768px), (hover: none)').matches || (navigator.hardwareConcurrency || 8) <= 4;
const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function Glass({ lite, color }) {
  const bg = useMemo(() => new THREE.Color('#8F75F2'), []);
  if (lite) {
    return (
      <meshPhysicalMaterial
        color={color}
        roughness={0.12}
        metalness={0.05}
        clearcoat={1}
        clearcoatRoughness={0.08}
        iridescence={1}
        iridescenceIOR={1.4}
        iridescenceThicknessRange={[120, 900]}
        transparent
        opacity={0.82}
      />
    );
  }
  return (
    <MeshTransmissionMaterial
      background={bg}
      color={color}
      samples={4}
      resolution={256}
      thickness={0.9}
      roughness={0.06}
      ior={1.35}
      chromaticAberration={0.35}
      anisotropy={0.2}
      distortion={0.25}
      distortionScale={0.4}
      temporalDistortion={0.08}
      iridescence={1}
      iridescenceIOR={1.3}
      iridescenceThicknessRange={[0, 1400]}
    />
  );
}

function Rig({ children }) {
  const ref = useRef();
  useFrame((_, dt) => {
    const g = ref.current;
    g.rotation.y = THREE.MathUtils.damp(g.rotation.y, pointer.x * 0.3, 2.5, dt);
    g.rotation.x = THREE.MathUtils.damp(g.rotation.x, -pointer.y * 0.18, 2.5, dt);
    g.position.x = THREE.MathUtils.damp(g.position.x, pointer.x * 0.25, 2, dt);
  });
  return <group ref={ref}>{children}</group>;
}

function Shape({ position, scale = 1, speed = 1, lite, color, children, still }) {
  const ref = useRef();
  useFrame((_, dt) => {
    if (!still) ref.current.rotation.y += dt * 0.15 * speed;
  });
  return (
    <Float speed={still ? 0 : 1.1 * speed} rotationIntensity={still ? 0 : 0.6} floatIntensity={still ? 0 : 1.1}>
      <mesh ref={ref} position={position} scale={scale}>
        {children}
        <Glass lite={lite} color={color} />
      </mesh>
    </Float>
  );
}

function Lights() {
  return (
    <>
      <ambientLight intensity={0.6} />
      <directionalLight position={[4, 6, 5]} intensity={1.4} />
      <Environment resolution={128}>
        <group rotation={[-Math.PI / 3, 0, 1]}>
          <Lightformer form="circle" intensity={4} rotation-x={Math.PI / 2} position={[0, 5, -9]} scale={2} />
          <Lightformer form="circle" intensity={2} rotation-y={Math.PI / 2} position={[-5, 1, -1]} scale={2} />
          <Lightformer form="ring" color="#c4b5fd" intensity={6} rotation-y={Math.PI / 2} position={[-5, -1, -1]} scale={8} />
          <Lightformer form="rect" color="#ffffff" intensity={2.5} rotation-y={-Math.PI / 2} position={[10, 1, 0]} scale={[10, 10, 1]} />
        </group>
      </Environment>
    </>
  );
}

export default function HeroScene() {
  const wrap = useRef(null);
  const [visible, setVisible] = useState(true);
  const [lite] = useState(isLite);
  const [still] = useState(prefersReducedMotion);

  useEffect(() => {
    const onMove = (e) => {
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    if (!lite && !still) window.addEventListener('pointermove', onMove, { passive: true });
    const io = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    io.observe(wrap.current);
    return () => {
      window.removeEventListener('pointermove', onMove);
      io.disconnect();
    };
  }, [lite, still]);

  return (
    <div ref={wrap} className="hero-canvas">
      <Canvas
        camera={{ position: [0, 0, 7], fov: 40 }}
        dpr={lite ? 1 : [1, 1.75]}
        gl={{ antialias: true, alpha: true, powerPreference: lite ? 'low-power' : 'high-performance' }}
        frameloop={!visible ? 'never' : still ? 'demand' : 'always'}
      >
        <Lights />
        <Rig>
          <Shape lite={lite} still={still} position={lite ? [1.15, 1.75, -0.5] : [2.6, 0.6, 0]} scale={lite ? 0.62 : 1} color="#b9a6ff">
            <torusKnotGeometry args={[0.9, 0.32, lite ? 96 : 200, lite ? 16 : 32]} />
          </Shape>
          <Shape lite={lite} still={still} speed={0.7} position={lite ? [-1.3, -1.9, -1] : [-3.5, -1.9, -0.5]} scale={lite ? 0.75 : 1} color="#d9ccff">
            <sphereGeometry args={[0.85, lite ? 32 : 64, lite ? 32 : 64]} />
          </Shape>
          {!lite && (
            <>
              <Shape still={still} speed={1.3} position={[-1.2, 1.9, -1.5]} scale={0.8} color="#a88bff">
                <torusGeometry args={[0.6, 0.24, 32, 96]} />
              </Shape>
              <Shape still={still} speed={0.9} position={[0.6, -2.1, -1]} scale={0.7} color="#cbbef0">
                <icosahedronGeometry args={[0.8, 0]} />
              </Shape>
            </>
          )}
        </Rig>
      </Canvas>
    </div>
  );
}

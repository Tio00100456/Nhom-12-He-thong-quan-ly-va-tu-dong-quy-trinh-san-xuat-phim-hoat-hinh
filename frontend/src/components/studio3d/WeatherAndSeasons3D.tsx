"use client";

import React, { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { CampusEnvironmentState, SeasonType } from "./studioLayout";

function createSidewalkTileTexture(season: SeasonType): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 16;
  c.height = 16;
  const ctx = c.getContext("2d")!;
  const isWinter = season === "winter";
  ctx.fillStyle = isWinter ? "#E2E8F0" : "#CBD5E1";
  ctx.fillRect(0, 0, 16, 16);
  ctx.fillStyle = isWinter ? "#F8FAFC" : "#D8E0EA";
  ctx.fillRect(1, 1, 6, 6);
  ctx.fillRect(9, 9, 6, 6);
  ctx.fillStyle = "#94A3B8";
  ctx.fillRect(0, 7, 16, 1);
  ctx.fillRect(7, 0, 1, 16);
  ctx.fillRect(0, 15, 16, 1);
  ctx.fillRect(15, 0, 1, 16);
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(20, 16);
  return tex;
}

function SidewalkTree({
  position,
  season,
}: {
  position: [number, number, number];
  season: SeasonType;
}) {
  const leafPalette: Record<SeasonType, [string, string]> = {
    spring: ["#F9A8D4", "#F472B6"],
    summer: ["#16A34A", "#22C55E"],
    autumn: ["#EA580C", "#F59E0B"],
    winter: ["#E2E8F0", "#CBD5E1"],
  };
  const [c1, c2] = leafPalette[season];
  return (
    <group position={position}>
      {/* Sidewalk planter curb */}
      <mesh position={[0, 0.12, 0]} castShadow>
        <boxGeometry args={[1.1, 0.24, 1.1]} />
        <meshStandardMaterial color="#64748B" />
      </mesh>
      <mesh position={[0, 0.9, 0]} castShadow>
        <boxGeometry args={[0.32, 1.6, 0.32]} />
        <meshStandardMaterial color="#78350F" />
      </mesh>
      <mesh position={[0, 2.0, 0]} castShadow>
        <boxGeometry args={[1.45, 1.15, 1.45]} />
        <meshStandardMaterial color={c1} roughness={0.85} />
      </mesh>
      <mesh position={[0.12, 2.75, -0.1]} castShadow>
        <boxGeometry args={[0.98, 0.78, 0.98]} />
        <meshStandardMaterial color={c2} roughness={0.85} />
      </mesh>
    </group>
  );
}

function StreetLamp({
  position,
  isNight,
}: {
  position: [number, number, number];
  isNight: boolean;
}) {
  return (
    <group position={position}>
      <mesh position={[0, 1.5, 0]} castShadow>
        <boxGeometry args={[0.14, 3.0, 0.14]} />
        <meshStandardMaterial color="#1E293B" />
      </mesh>
      <mesh position={[0, 3.05, 0]}>
        <boxGeometry args={[0.42, 0.36, 0.42]} />
        <meshStandardMaterial
          color={isNight ? "#FEF08A" : "#E2E8F0"}
          emissive={isNight ? "#F59E0B" : "#000000"}
          emissiveIntensity={isNight ? 2.2 : 0}
        />
      </mesh>
      {isNight && (
        <pointLight position={[0, 2.8, 0]} color="#FDE68A" distance={9} intensity={2.2} />
      )}
    </group>
  );
}

/**
 * Surrounding 2.5D Pixel Art Urban Office Tower / Street Shop
 */
function CityBuilding({
  position,
  size,
  color,
  isNight,
  awningColor,
}: {
  position: [number, number, number];
  size: [number, number, number];
  color: string;
  isNight: boolean;
  awningColor?: string;
}) {
  const [w, h, d] = size;
  const rows = Math.max(2, Math.floor(h / 1.4));
  return (
    <group position={position}>
      <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial color={color} roughness={0.75} />
      </mesh>
      {/* Roof dark #1E293B trim */}
      <mesh position={[0, h + 0.08, 0]}>
        <boxGeometry args={[w + 0.16, 0.16, d + 0.16]} />
        <meshStandardMaterial color="#1E293B" />
      </mesh>
      {/* Pixel Windows Grid */}
      {Array.from({ length: rows }).map((_, r) => (
        <group key={r} position={[0, 1.2 + r * 1.25, d / 2 + 0.04]}>
          {[-w * 0.28, 0, w * 0.28].map((wx, c) => (
            <mesh key={c} position={[wx, 0, 0]}>
              <boxGeometry args={[w * 0.18, 0.55, 0.04]} />
              <meshStandardMaterial
                color={isNight ? "#FEF08A" : "#93C5FD"}
                emissive={isNight ? "#F59E0B" : "#38BDF8"}
                emissiveIntensity={isNight ? 1.3 : 0.25}
              />
            </mesh>
          ))}
        </group>
      ))}
      {/* Optional Street-Level Cafe/Shop Awning */}
      {awningColor && (
        <mesh position={[0, 1.35, d / 2 + 0.35]} rotation={[0.25, 0, 0]} castShadow>
          <boxGeometry args={[w * 0.85, 0.16, 0.72]} />
          <meshStandardMaterial color={awningColor} />
        </mesh>
      )}
    </group>
  );
}

/**
 * Animated Pixel Cars & City Bus cruising gently along the front avenue!
 */
function MovingCityTraffic({ isNight }: { isNight: boolean }) {
  const car1Ref = useRef<THREE.Group>(null);
  const car2Ref = useRef<THREE.Group>(null);
  const busRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (car1Ref.current) {
      car1Ref.current.position.x = ((t * 3.2) % 44) - 22;
    }
    if (car2Ref.current) {
      car2Ref.current.position.x = 22 - ((t * 2.6 + 15) % 44);
    }
    if (busRef.current) {
      busRef.current.position.x = ((t * 2.0 + 26) % 46) - 23;
    }
  });

  return (
    <group>
      {/* Red Compact Pixel Car (lane 1 -> east) */}
      <group ref={car1Ref} position={[0, 0.1, 14.3]}>
        <mesh position={[0, 0.35, 0]} castShadow>
          <boxGeometry args={[1.9, 0.55, 1.05]} />
          <meshStandardMaterial color="#EF4444" />
        </mesh>
        <mesh position={[-0.1, 0.78, 0]} castShadow>
          <boxGeometry args={[1.05, 0.42, 0.92]} />
          <meshStandardMaterial color="#FCA5A5" />
        </mesh>
        {/* Headlights */}
        <mesh position={[0.96, 0.35, 0]}>
          <boxGeometry args={[0.06, 0.18, 0.8]} />
          <meshStandardMaterial
            color="#FEF08A"
            emissive="#FACC15"
            emissiveIntensity={isNight ? 2.5 : 0.6}
          />
        </mesh>
      </group>

      {/* Sky Blue Sedan (lane 2 -> west) */}
      <group ref={car2Ref} position={[0, 0.1, 16.2]}>
        <mesh position={[0, 0.35, 0]} castShadow>
          <boxGeometry args={[2.0, 0.55, 1.05]} />
          <meshStandardMaterial color="#0EA5E9" />
        </mesh>
        <mesh position={[0.1, 0.78, 0]} castShadow>
          <boxGeometry args={[1.1, 0.42, 0.92]} />
          <meshStandardMaterial color="#BAE6FD" />
        </mesh>
        <mesh position={[-1.01, 0.35, 0]}>
          <boxGeometry args={[0.06, 0.18, 0.8]} />
          <meshStandardMaterial
            color="#FEF08A"
            emissive="#FACC15"
            emissiveIntensity={isNight ? 2.5 : 0.6}
          />
        </mesh>
      </group>

      {/* Yellow/White Pixel City Bus */}
      <group ref={busRef} position={[0, 0.1, 14.3]}>
        <mesh position={[0, 0.8, 0]} castShadow>
          <boxGeometry args={[3.6, 1.35, 1.25]} />
          <meshStandardMaterial color="#F59E0B" />
        </mesh>
        <mesh position={[0, 1.0, 0.64]}>
          <boxGeometry args={[3.1, 0.48, 0.04]} />
          <meshStandardMaterial color="#E0F2FE" emissive="#BAE6FD" emissiveIntensity={0.4} />
        </mesh>
      </group>
    </group>
  );
}

function WeatherParticles({ env }: { env: CampusEnvironmentState }) {
  const count = 160;
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const seeds = useMemo(() => {
    return Array.from({ length: count }, (_, i) => ({
      x: ((i * 73.1) % 38) - 19,
      y: ((i * 41.7) % 16) + 1,
      z: ((i * 59.3) % 32) - 14,
      speed: 0.7 + (i % 7) * 0.18,
    }));
  }, []);

  const mode =
    env.weather === "rain"
      ? "rain"
      : env.weather === "snow" || env.season === "winter"
      ? "snow"
      : env.season === "spring"
      ? "petals"
      : env.season === "autumn"
      ? "leaves"
      : "none";

  useFrame(({ clock }) => {
    if (!meshRef.current || mode === "none") return;
    const t = clock.getElapsedTime();
    seeds.forEach((s, i) => {
      const fallSpeed = mode === "rain" ? 13.0 : mode === "snow" ? 1.8 : 1.3;
      const y = 16 - ((s.y + t * fallSpeed * s.speed) % 16);
      const drift =
        mode === "rain" ? 0 : Math.sin(t * 1.4 + i) * (mode === "snow" ? 0.8 : 1.1);
      dummy.position.set(s.x + drift, y, s.z + drift * 0.5);
      if (mode === "rain") {
        dummy.scale.set(0.04, 0.55, 0.04);
      } else {
        dummy.scale.set(0.15, 0.15, 0.15);
        dummy.rotation.set(t + i, t * 0.7, 0);
      }
      dummy.updateMatrix();
      meshRef.current!.setMatrixAt(i, dummy.matrix);
    });
    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  if (mode === "none") return null;

  const color =
    mode === "rain"
      ? "#93C5FD"
      : mode === "snow"
      ? "#FFFFFF"
      : mode === "petals"
      ? "#F9A8D4"
      : "#F59E0B";

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]}>
      <boxGeometry args={[1, 1, 1]} />
      <meshBasicMaterial color={color} transparent opacity={mode === "rain" ? 0.65 : 0.9} />
    </instancedMesh>
  );
}

function FestiveDecorations({ event }: { event: CampusEnvironmentState["event"] }) {
  if (event === "none") return null;

  if (event === "christmas") {
    return (
      <group>
        {/* Giant Glowing 3D Christmas Tree in Open Central Atrium [0, 0, 2.3] */}
        <group position={[0, 0, 2.3]}>
          <mesh position={[0, 0.35, 0]} castShadow>
            <boxGeometry args={[0.45, 0.7, 0.45]} />
            <meshStandardMaterial color="#78350F" />
          </mesh>
          <mesh position={[0, 1.15, 0]} castShadow>
            <boxGeometry args={[1.9, 0.9, 1.9]} />
            <meshStandardMaterial color="#15803D" />
          </mesh>
          <mesh position={[0, 1.95, 0]} castShadow>
            <boxGeometry args={[1.35, 0.85, 1.35]} />
            <meshStandardMaterial color="#16A34A" />
          </mesh>
          <mesh position={[0, 2.65, 0]} castShadow>
            <boxGeometry args={[0.85, 0.7, 0.85]} />
            <meshStandardMaterial color="#22C55E" />
          </mesh>
          <mesh position={[0, 3.2, 0]}>
            <octahedronGeometry args={[0.28]} />
            <meshStandardMaterial color="#FDE047" emissive="#FACC15" emissiveIntensity={2.2} />
          </mesh>
          <pointLight position={[0, 2.2, 0]} color="#FDE047" distance={8} intensity={2.0} />
          <mesh position={[-0.85, 0.22, 0.75]} castShadow>
            <boxGeometry args={[0.44, 0.44, 0.44]} />
            <meshStandardMaterial color="#EF4444" />
          </mesh>
          <mesh position={[0.82, 0.2, 0.65]} castShadow>
            <boxGeometry args={[0.4, 0.4, 0.4]} />
            <meshStandardMaterial color="#3B82F6" />
          </mesh>
        </group>
      </group>
    );
  }

  if (event === "tet") {
    return (
      <group>
        {[
          { pos: [-1.4, 0, 2.3] as [number, number, number], col: "#F472B6" },
          { pos: [1.4, 0, 2.3] as [number, number, number], col: "#FACC15" },
        ].map((t, i) => (
          <group key={i} position={t.pos}>
            <mesh position={[0, 0.3, 0]} castShadow>
              <boxGeometry args={[0.65, 0.6, 0.65]} />
              <meshStandardMaterial color="#DC2626" />
            </mesh>
            <mesh position={[0, 1.05, 0]} castShadow>
              <boxGeometry args={[0.22, 0.95, 0.22]} />
              <meshStandardMaterial color="#78350F" />
            </mesh>
            <mesh position={[0, 1.8, 0]} castShadow>
              <boxGeometry args={[1.3, 1.0, 1.3]} />
              <meshStandardMaterial color={t.col} emissive={t.col} emissiveIntensity={0.25} />
            </mesh>
          </group>
        ))}
        {[-6.0, -2.0, 2.0, 6.0].map((lx, i) => (
          <mesh key={i} position={[lx, 3.2, 10.6]}>
            <boxGeometry args={[0.42, 0.56, 0.42]} />
            <meshStandardMaterial color="#DC2626" emissive="#EF4444" emissiveIntensity={1.5} />
          </mesh>
        ))}
      </group>
    );
  }

  if (event === "halloween") {
    return (
      <group>
        {[-1.5, 0, 1.5].map((px, i) => (
          <group key={i} position={[px, 0.35, 2.3]}>
            <mesh castShadow>
              <boxGeometry args={[0.68, 0.62, 0.68]} />
              <meshStandardMaterial color="#EA580C" emissive="#F97316" emissiveIntensity={1.3} />
            </mesh>
          </group>
        ))}
      </group>
    );
  }

  return (
    <group>
      {[-3.0, 0, 3.0].map((sx, i) => (
        <mesh key={i} position={[sx, 2.8, 2.3]}>
          <octahedronGeometry args={[0.38]} />
          <meshStandardMaterial color="#FACC15" emissive="#F59E0B" emissiveIntensity={1.7} />
        </mesh>
      ))}
    </group>
  );
}

export default function WeatherAndSeasons3D({
  env,
}: {
  env: CampusEnvironmentState;
}) {
  const sidewalkTex = useMemo(() => createSidewalkTileTexture(env.season), [env.season]);
  const isNight = env.timeOfDay === "night";

  const skyColor =
    env.timeOfDay === "night"
      ? "#0B1020"
      : env.timeOfDay === "sunset"
      ? "#431C3A"
      : env.timeOfDay === "dawn"
      ? "#2E3A59"
      : env.weather === "rain"
      ? "#1E293B"
      : "#1A2942";

  const sunIntensity =
    env.timeOfDay === "night"
      ? 0.38
      : env.timeOfDay === "sunset"
      ? 1.15
      : env.weather === "rain"
      ? 0.85
      : 1.55;

  const sunColor =
    env.timeOfDay === "sunset"
      ? "#FDBA74"
      : env.timeOfDay === "dawn"
      ? "#FDE68A"
      : env.timeOfDay === "night"
      ? "#93C5FD"
      : "#FFFBEB";

  return (
    <group>
      <color attach="background" args={[skyColor]} />
      <fog attach="fog" args={[skyColor, 46, 95]} />

      <ambientLight intensity={isNight ? 0.52 : 0.78} color={isNight ? "#CBD5E1" : "#FFF7ED"} />
      <hemisphereLight args={[isNight ? "#334155" : "#E0F2FE", "#475569", isNight ? 0.48 : 0.65]} />
      <directionalLight
        position={[18, 24, 16]}
        intensity={sunIntensity}
        color={sunColor}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-24}
        shadow-camera-right={24}
        shadow-camera-top={24}
        shadow-camera-bottom={-24}
        shadow-bias={-0.0005}
      />

      {(isNight || env.timeOfDay === "sunset") && (
        <>
          <pointLight position={[0, 5.5, -6.5]} color="#FEF08A" distance={20} intensity={2.4} />
          <pointLight position={[-9, 5.2, 1.0]} color="#FDE68A" distance={18} intensity={2.0} />
          <pointLight position={[9, 5.2, 1.0]} color="#BAE6FD" distance={18} intensity={2.0} />
        </>
      )}

      {/* === URBAN CITY SIDEWALK PLAZA === */}
      <mesh position={[0, -0.35, 1.5]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[48, 38]} />
        <meshStandardMaterial map={sidewalkTex} roughness={0.9} />
      </mesh>

      {/* === FRONT CITY AVENUE (ASPHALT + LANE MARKINGS + CROSSWALK) === */}
      <mesh position={[0, -0.32, 15.2]} receiveShadow>
        <boxGeometry args={[48, 0.06, 4.4]} />
        <meshStandardMaterial color="#1E293B" roughness={0.92} />
      </mesh>
      {/* Yellow dashed road dividers */}
      {[-18, -13, -8, -3, 3, 8, 13, 18].map((rx, i) => (
        <mesh key={i} position={[rx, -0.28, 15.2]}>
          <boxGeometry args={[2.4, 0.02, 0.16]} />
          <meshStandardMaterial color="#FACC15" />
        </mesh>
      ))}
      {/* Pedestrian Crosswalk Stripes in front of HQ entrance */}
      {[-1.5, -0.75, 0, 0.75, 1.5].map((cx, i) => (
        <mesh key={i} position={[cx, -0.28, 15.2]}>
          <boxGeometry args={[0.42, 0.02, 3.6]} />
          <meshStandardMaterial color="#F8FAFC" />
        </mesh>
      ))}

      {/* === BUS STOP SHELTER & TRAFFIC SIGNAL === */}
      <group position={[-8.5, -0.3, 12.2]}>
        <mesh position={[0, 1.15, -0.5]} castShadow>
          <boxGeometry args={[3.2, 2.3, 0.12]} />
          <meshStandardMaterial color="#38BDF8" transparent opacity={0.45} />
        </mesh>
        <mesh position={[0, 2.35, 0]} castShadow>
          <boxGeometry args={[3.4, 0.18, 1.2]} />
          <meshStandardMaterial color="#0284C7" />
        </mesh>
        {/* Bus bench */}
        <mesh position={[0, 0.45, -0.15]} castShadow>
          <boxGeometry args={[2.4, 0.16, 0.45]} />
          <meshStandardMaterial color="#F59E0B" />
        </mesh>
      </group>

      {/* Traffic Light Pole */}
      <group position={[5.8, -0.3, 12.5]}>
        <mesh position={[0, 1.8, 0]} castShadow>
          <boxGeometry args={[0.16, 3.6, 0.16]} />
          <meshStandardMaterial color="#334155" />
        </mesh>
        <mesh position={[0, 3.2, 0.14]}>
          <boxGeometry args={[0.42, 1.05, 0.28]} />
          <meshStandardMaterial color="#0F172A" />
        </mesh>
        <mesh position={[0, 3.5, 0.3]}>
          <boxGeometry args={[0.2, 0.2, 0.04]} />
          <meshStandardMaterial color="#EF4444" emissive="#EF4444" emissiveIntensity={1.5} />
        </mesh>
        <mesh position={[0, 3.2, 0.3]}>
          <boxGeometry args={[0.2, 0.2, 0.04]} />
          <meshStandardMaterial color="#FACC15" emissive="#FACC15" emissiveIntensity={0.4} />
        </mesh>
        <mesh position={[0, 2.9, 0.3]}>
          <boxGeometry args={[0.2, 0.2, 0.04]} />
          <meshStandardMaterial color="#22C55E" emissive="#22C55E" emissiveIntensity={1.8} />
        </mesh>
      </group>

      {/* === SURROUNDING PIXEL CITY BUILDINGS & SHOPS === */}
      {/* Left City Block */}
      <CityBuilding position={[-18.0, -0.3, -7.0]} size={[5.2, 9.5, 5.2]} color="#475569" isNight={isNight} />
      <CityBuilding position={[-18.0, -0.3, 0.5]} size={[5.0, 5.2, 5.4]} color="#B45309" isNight={isNight} awningColor="#DC2626" />
      <CityBuilding position={[-18.0, -0.3, 7.5]} size={[5.0, 6.8, 4.8]} color="#334155" isNight={isNight} awningColor="#0EA5E9" />
      {/* Right City Block */}
      <CityBuilding position={[18.0, -0.3, -7.0]} size={[5.2, 10.5, 5.2]} color="#334155" isNight={isNight} />
      <CityBuilding position={[18.0, -0.3, 0.5]} size={[5.0, 5.6, 5.4]} color="#0F766E" isNight={isNight} awningColor="#F59E0B" />
      <CityBuilding position={[18.0, -0.3, 7.5]} size={[5.0, 7.2, 4.8]} color="#475569" isNight={isNight} awningColor="#EC4899" />
      {/* Back Skyline Towers */}
      <CityBuilding position={[-10.5, -0.3, -15.5]} size={[6.0, 11.5, 4.6]} color="#1E293B" isNight={isNight} />
      <CityBuilding position={[0.0, -0.3, -16.0]} size={[7.2, 13.0, 4.8]} color="#334155" isNight={isNight} />
      <CityBuilding position={[10.5, -0.3, -15.5]} size={[6.0, 10.2, 4.6]} color="#1E293B" isNight={isNight} />

      {/* 4-Season Sidewalk Trees along Avenue */}
      {[-13.5, -4.5, 4.5, 13.5].map((tx, idx) => (
        <SidewalkTree key={idx} position={[tx, -0.3, 12.1]} season={env.season} />
      ))}

      {/* Street Lamps */}
      {[-11.0, -2.5, 2.5, 11.0].map((lx, idx) => (
        <StreetLamp key={idx} position={[lx, -0.3, 12.6]} isNight={isNight} />
      ))}

      {/* Moving Pixel Cars & City Bus */}
      <MovingCityTraffic isNight={isNight} />

      {/* Festive Event Decorations (in open Central Atrium!) */}
      <FestiveDecorations event={env.event} />

      {/* Dynamic Weather Particles */}
      <WeatherParticles env={env} />
    </group>
  );
}

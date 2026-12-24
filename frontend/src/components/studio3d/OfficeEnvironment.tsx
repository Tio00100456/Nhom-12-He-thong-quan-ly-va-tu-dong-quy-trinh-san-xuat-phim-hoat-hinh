"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Billboard } from "@react-three/drei";
import * as THREE from "three";
import { API_BASE } from "@/types/studio";
import {
  createBlueCarpetTexture,
  createBookshelfFaceTexture,
  createCardboardBoxTexture,
  createCreamDiamondTileTexture,
  createDeskTopTexture,
  createNavyCarpetTexture,
  createPaintingTexture,
  createPixelLabelTexture,
  createVendingFrontTexture,
  createVerticalWoodPlankTexture,
  createWallClockTexture,
  createWallTexture,
} from "./pixelTextures";
import { CAMPUS_ZONES } from "./studioLayout";

function ZoneSignSprite({
  text,
  color,
  position,
}: {
  text: string;
  color: string;
  position: [number, number, number];
}) {
  const { texture, aspect } = useMemo(
    () =>
      createPixelLabelTexture({
        title: text.toUpperCase(),
        bgColor: color,
        textColor: "#0B0F1A",
        borderColor: "#1E293B",
        maxWidthPx: 520,
      }),
    [text, color]
  );
  const h = 0.42;
  const w = Math.min(4.6, h * aspect);
  return (
    <Billboard position={position} lockX lockZ>
      <mesh>
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial map={texture} transparent depthTest={false} />
      </mesh>
    </Billboard>
  );
}

interface OfficeEnvironmentProps {
  isRunning: boolean;
  isCompleted: boolean;
  liveSceneUrl?: string | null;
  showInterior: boolean;
}

/**
 * Live 3D Studio Monitor Screen displaying the REAL latest generated scene image!
 */
function LiveSceneMonitorScreen({
  position,
  size,
  imageUrl,
  label,
}: {
  position: [number, number, number];
  size: [number, number];
  imageUrl?: string | null;
  label: string;
}) {
  const [tex, setTex] = useState<THREE.Texture | null>(null);

  useEffect(() => {
    if (!imageUrl) {
      setTex(null);
      return;
    }
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin("anonymous");
    let disposed = false;
    loader.load(
      `${API_BASE}${imageUrl}`,
      (loaded) => {
        if (disposed) {
          loaded.dispose();
          return;
        }
        loaded.colorSpace = THREE.SRGBColorSpace;
        setTex(loaded);
      },
      undefined,
      () => {}
    );
    return () => {
      disposed = true;
    };
  }, [imageUrl]);

  return (
    <group position={position}>
      {/* Dark #1E293B Monitor Bezel */}
      <mesh castShadow>
        <boxGeometry args={[size[0] + 0.2, size[1] + 0.2, 0.1]} />
        <meshStandardMaterial color="#1E293B" />
      </mesh>
      {/* Live Scene Canvas or Standby Glow */}
      <mesh position={[0, 0, 0.06]}>
        <planeGeometry args={size} />
        {tex ? (
          <meshBasicMaterial map={tex} />
        ) : (
          <meshStandardMaterial
            color="#0F172A"
            emissive="#1E3A8A"
            emissiveIntensity={0.45}
          />
        )}
      </mesh>
      <ZoneSignSprite
        text={tex ? `LIVE: ${label}` : `STANDBY • ${label}`}
        color={tex ? "#F59E0B" : "#94A3B8"}
        position={[0, size[1] / 2 + 0.24, 0.08]}
      />
    </group>
  );
}

function DarkTrimmedPartition({
  position,
  size,
}: {
  position: [number, number, number];
  size: [number, number, number];
}) {
  return (
    <group position={position}>
      <mesh position={[0, 0.36, 0]} castShadow>
        <boxGeometry args={[size[0], 0.72, size[2]]} />
        <meshStandardMaterial color="#334155" roughness={0.7} />
      </mesh>
      <mesh position={[0, 1.08, 0]}>
        <boxGeometry args={[size[0], 0.72, size[2] * 0.6]} />
        <meshStandardMaterial color="#BAE6FD" transparent opacity={0.32} roughness={0.12} />
      </mesh>
      <mesh position={[0, 1.46, 0]}>
        <boxGeometry args={[size[0] + 0.04, 0.08, size[2] + 0.04]} />
        <meshStandardMaterial color="#1E293B" />
      </mesh>
    </group>
  );
}

function WhiteCeramicPlant({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.24, 0]} castShadow>
        <boxGeometry args={[0.46, 0.48, 0.46]} />
        <meshStandardMaterial color="#F8FAFC" roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.49, 0]}>
        <boxGeometry args={[0.5, 0.05, 0.5]} />
        <meshStandardMaterial color="#1E293B" />
      </mesh>
      <mesh position={[0, 0.78, 0]} castShadow>
        <boxGeometry args={[0.6, 0.52, 0.6]} />
        <meshStandardMaterial color="#15803D" roughness={0.85} />
      </mesh>
      <mesh position={[0.08, 1.08, -0.05]} castShadow>
        <boxGeometry args={[0.4, 0.34, 0.4]} />
        <meshStandardMaterial color="#22C55E" roughness={0.85} />
      </mesh>
    </group>
  );
}

function PixelBookshelf({
  position,
  rotation = [0, 0, 0],
  tex,
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
  tex: ReturnType<typeof createBookshelfFaceTexture>;
}) {
  return (
    <group position={position} rotation={rotation}>
      <mesh position={[0, 0.95, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.35, 1.9, 0.44]} />
        <meshStandardMaterial color="#4A2511" roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.95, 0.225]}>
        <planeGeometry args={[1.3, 1.84]} />
        <meshBasicMaterial map={tex} />
      </mesh>
    </group>
  );
}

function CardboardStack({
  position,
  tex,
}: {
  position: [number, number, number];
  tex: ReturnType<typeof createCardboardBoxTexture>;
}) {
  return (
    <group position={position}>
      <mesh position={[0, 0.28, 0]} castShadow>
        <boxGeometry args={[0.56, 0.56, 0.56]} />
        <meshStandardMaterial map={tex} roughness={0.9} />
      </mesh>
      <mesh position={[0.58, 0.24, 0.08]} rotation={[0, 0.15, 0]} castShadow>
        <boxGeometry args={[0.48, 0.48, 0.48]} />
        <meshStandardMaterial map={tex} roughness={0.9} />
      </mesh>
      <mesh position={[0.12, 0.78, -0.04]} rotation={[0, -0.18, 0]} castShadow>
        <boxGeometry args={[0.44, 0.44, 0.44]} />
        <meshStandardMaterial map={tex} roughness={0.9} />
      </mesh>
    </group>
  );
}

function WaterDispenser({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.55, 0]} castShadow>
        <boxGeometry args={[0.52, 1.1, 0.5]} />
        <meshStandardMaterial color="#F8FAFC" roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.78, 0.255]}>
        <boxGeometry args={[0.36, 0.28, 0.02]} />
        <meshStandardMaterial color="#1E293B" />
      </mesh>
      <mesh position={[-0.08, 0.85, 0.27]}>
        <boxGeometry args={[0.06, 0.06, 0.04]} />
        <meshStandardMaterial color="#EF4444" />
      </mesh>
      <mesh position={[0.08, 0.85, 0.27]}>
        <boxGeometry args={[0.06, 0.06, 0.04]} />
        <meshStandardMaterial color="#3B82F6" />
      </mesh>
      <mesh position={[0, 1.38, 0]} castShadow>
        <cylinderGeometry args={[0.2, 0.2, 0.54, 10]} />
        <meshStandardMaterial color="#38BDF8" transparent opacity={0.78} roughness={0.15} />
      </mesh>
    </group>
  );
}

function ArcadeMachine({
  position,
  color,
}: {
  position: [number, number, number];
  color: string;
}) {
  return (
    <group position={position}>
      <mesh position={[0, 0.85, 0]} castShadow>
        <boxGeometry args={[0.72, 1.7, 0.68]} />
        <meshStandardMaterial color={color} roughness={0.4} />
      </mesh>
      <mesh position={[0, 1.15, 0.35]}>
        <boxGeometry args={[0.52, 0.42, 0.04]} />
        <meshStandardMaterial color="#38BDF8" emissive="#22D3EE" emissiveIntensity={1.5} />
      </mesh>
      <mesh position={[0, 0.78, 0.38]}>
        <boxGeometry args={[0.58, 0.1, 0.22]} />
        <meshStandardMaterial color="#1E293B" />
      </mesh>
    </group>
  );
}

export default function OfficeEnvironment({
  isRunning,
  liveSceneUrl,
  showInterior,
}: OfficeEnvironmentProps) {
  const verticalWoodTex = useMemo(() => createVerticalWoodPlankTexture(11, 9), []);
  const navyCarpetTex = useMemo(() => createNavyCarpetTexture(8, 3), []);
  const blueCarpetTex = useMemo(() => createBlueCarpetTexture(5, 3), []);
  const creamTileTex = useMemo(() => createCreamDiamondTileTexture(6, 4), []);
  const wallTex = useMemo(() => createWallTexture(), []);
  const shelfTex = useMemo(() => createBookshelfFaceTexture(), []);
  const boxTex = useMemo(() => createCardboardBoxTexture(), []);
  const vendingTex = useMemo(() => createVendingFrontTexture(), []);
  const clockTex = useMemo(() => createWallClockTexture(), []);
  const paintMtn = useMemo(() => createPaintingTexture("mountain"), []);
  const paintSun = useMemo(() => createPaintingTexture("sunset"), []);
  const paintSea = useMemo(() => createPaintingTexture("sea"), []);
  const boardTableTex = useMemo(() => createDeskTopTexture(false), []);

  return (
    <group>
      {/* === EXPANDED 1.5x+ SPACIOUS FLOOR SLAB (26.4 x 20.8) === */}
      <mesh position={[0, -0.17, -0.3]} receiveShadow>
        <boxGeometry args={[26.8, 0.34, 21.2]} />
        <meshStandardMaterial color="#1E293B" roughness={0.9} />
      </mesh>

      {/* Base Floor: Crisp Vertical Warm Wood Planks (Wide Corridors + 4 Departments) */}
      <mesh
        position={[0, 0.01, -0.3]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[26.2, 20.6]} />
        <meshStandardMaterial map={verticalWoodTex} roughness={0.82} />
      </mesh>

      {/* Executive Suite Floor: Deep Luxury Navy Carpet */}
      <mesh position={[0, 0.02, -7.8]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[12.4, 4.0]} />
        <meshStandardMaterial map={navyCarpetTex} roughness={0.92} />
      </mesh>

      {/* Boardroom Floor: Royal Blue Carpet */}
      <mesh position={[0, 0.02, -1.6]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[6.8, 4.4]} />
        <meshStandardMaterial map={blueCarpetTex} roughness={0.92} />
      </mesh>

      {/* Pantry & Lounge Floor: Cream-White Diamond Ceramic Tile */}
      <mesh position={[0, 0.02, 6.4]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[7.2, 4.8]} />
        <meshStandardMaterial map={creamTileTex} roughness={0.65} />
      </mesh>

      {/* Pure WebGL Pixel Zone Signboards (Only visible when interior is revealed) */}
      {showInterior &&
        CAMPUS_ZONES.map((z) => (
          <ZoneSignSprite
            key={z.id}
            text={z.nameVi}
            color={z.color}
            position={[z.center[0], 0.36, z.center[2] + z.rugSize[1] / 2 + 0.25]}
          />
        ))}

      {/* === EXTERIOR LOW 3D WALLS WITH #1E293B TOP CAP & WINDOWS === */}
      <group position={[0, 1.65, -10.6]}>
        <mesh receiveShadow castShadow>
          <boxGeometry args={[26.6, 3.3, 0.28]} />
          <meshStandardMaterial map={wallTex} roughness={0.85} />
        </mesh>
        <mesh position={[0, 1.68, 0]}>
          <boxGeometry args={[26.7, 0.1, 0.34]} />
          <meshStandardMaterial color="#1E293B" />
        </mesh>
        {[-9.2, -3.2, 3.2, 9.2].map((wx, i) => (
          <group key={i} position={[wx, 0.25, 0.15]}>
            <mesh>
              <boxGeometry args={[3.4, 1.75, 0.08]} />
              <meshStandardMaterial color="#1E293B" />
            </mesh>
            <mesh position={[0, 0, 0.02]}>
              <boxGeometry args={[3.16, 1.52, 0.06]} />
              <meshStandardMaterial color="#BAE6FD" emissive="#7DD3FC" emissiveIntensity={0.42} />
            </mesh>
          </group>
        ))}
      </group>

      <group position={[-13.1, 1.65, -0.3]}>
        <mesh receiveShadow castShadow>
          <boxGeometry args={[0.28, 3.3, 20.8]} />
          <meshStandardMaterial map={wallTex} roughness={0.85} />
        </mesh>
        <mesh position={[0, 1.68, 0]}>
          <boxGeometry args={[0.34, 0.1, 20.9]} />
          <meshStandardMaterial color="#1E293B" />
        </mesh>
      </group>

      {/* === ENCLOSED CORPORATE SHELL (RIGHT WALL, FRONT FACADE & ROOF) === */}
      {/* Visible when zoomed out & X-Ray is OFF; vanishes cleanly on zoom-in or X-Ray ON! */}
      {!showInterior && (
        <group>
          {/* Right Exterior Wall (x = +13.1) */}
          <group position={[13.1, 1.65, -0.3]}>
            <mesh receiveShadow castShadow>
              <boxGeometry args={[0.28, 3.3, 20.8]} />
              <meshStandardMaterial map={wallTex} roughness={0.85} />
            </mesh>
            <mesh position={[0, 1.68, 0]}>
              <boxGeometry args={[0.34, 0.1, 20.9]} />
              <meshStandardMaterial color="#1E293B" />
            </mesh>
            {[-6.5, -1.5, 3.5, 7.2].map((wz, i) => (
              <group key={i} position={[0.16, 0.2, wz]} rotation={[0, Math.PI / 2, 0]}>
                <mesh>
                  <boxGeometry args={[2.8, 1.7, 0.08]} />
                  <meshStandardMaterial color="#1E293B" />
                </mesh>
                <mesh position={[0, 0, 0.02]}>
                  <boxGeometry args={[2.56, 1.48, 0.06]} />
                  <meshStandardMaterial color="#BAE6FD" emissive="#7DD3FC" emissiveIntensity={0.45} />
                </mesh>
              </group>
            ))}
          </group>

          {/* Front Exterior Facade Wall (z = +10.0) with Grand Glass Entrance */}
          <group position={[0, 1.65, 10.0]}>
            <mesh receiveShadow castShadow>
              <boxGeometry args={[26.6, 3.3, 0.28]} />
              <meshStandardMaterial map={wallTex} roughness={0.85} />
            </mesh>
            <mesh position={[0, 1.68, 0]}>
              <boxGeometry args={[26.7, 0.1, 0.34]} />
              <meshStandardMaterial color="#1E293B" />
            </mesh>
            {/* Grand Central Glass Double Entrance Doors */}
            <group position={[0, -0.3, 0.18]}>
              <mesh>
                <boxGeometry args={[4.2, 2.7, 0.1]} />
                <meshStandardMaterial color="#1E293B" />
              </mesh>
              <mesh position={[0, 0, 0.03]}>
                <boxGeometry args={[3.8, 2.45, 0.06]} />
                <meshStandardMaterial color="#38BDF8" emissive="#0EA5E9" emissiveIntensity={0.5} />
              </mesh>
              {/* Entrance Canopy Awning */}
              <mesh position={[0, 1.55, 0.65]} castShadow>
                <boxGeometry args={[5.0, 0.16, 1.3]} />
                <meshStandardMaterial color="#F59E0B" />
              </mesh>
            </group>
            {/* Front Facade Windows */}
            {[-9.2, -5.2, 5.2, 9.2].map((wx, i) => (
              <group key={i} position={[wx, 0.2, 0.16]}>
                <mesh>
                  <boxGeometry args={[2.9, 1.7, 0.08]} />
                  <meshStandardMaterial color="#1E293B" />
                </mesh>
                <mesh position={[0, 0, 0.02]}>
                  <boxGeometry args={[2.66, 1.48, 0.06]} />
                  <meshStandardMaterial color="#BAE6FD" emissive="#7DD3FC" emissiveIntensity={0.45} />
                </mesh>
              </group>
            ))}
          </group>

          {/* Enclosed 3D Corporate Roof Slab with Parapet, Skylight, HVAC & HQ Sign */}
          <group position={[0, 3.42, -0.3]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[26.8, 0.28, 21.0]} />
              <meshStandardMaterial color="#334155" roughness={0.85} />
            </mesh>
            {/* Dark #1E293B Roof Border Trim */}
            <mesh position={[0, 0.18, -10.35]}>
              <boxGeometry args={[26.9, 0.22, 0.3]} />
              <meshStandardMaterial color="#1E293B" />
            </mesh>
            <mesh position={[0, 0.18, 10.35]}>
              <boxGeometry args={[26.9, 0.22, 0.3]} />
              <meshStandardMaterial color="#1E293B" />
            </mesh>
            <mesh position={[-13.25, 0.18, 0]}>
              <boxGeometry args={[0.3, 0.22, 21.0]} />
              <meshStandardMaterial color="#1E293B" />
            </mesh>
            <mesh position={[13.25, 0.18, 0]}>
              <boxGeometry args={[0.3, 0.22, 21.0]} />
              <meshStandardMaterial color="#1E293B" />
            </mesh>

            {/* Central Glass Skylight Frame */}
            <mesh position={[0, 0.22, -1.2]}>
              <boxGeometry args={[7.2, 0.18, 4.6]} />
              <meshStandardMaterial color="#1E293B" />
            </mesh>
            <mesh position={[0, 0.32, -1.2]}>
              <boxGeometry args={[6.6, 0.06, 4.0]} />
              <meshStandardMaterial color="#7DD3FC" emissive="#38BDF8" emissiveIntensity={0.35} />
            </mesh>

            {/* Rooftop Solar Panels & HVAC Units */}
            {[-8.5, -5.5].map((sx, idx) => (
              <mesh key={idx} position={[sx, 0.34, -5.0]} rotation={[0.18, 0, 0]} castShadow>
                <boxGeometry args={[2.4, 0.08, 3.2]} />
                <meshStandardMaterial color="#1D4ED8" roughness={0.25} metalness={0.5} />
              </mesh>
            ))}
            <mesh position={[8.5, 0.52, -5.5]} castShadow>
              <boxGeometry args={[2.2, 0.8, 1.8]} />
              <meshStandardMaterial color="#64748B" />
            </mesh>
            <mesh position={[8.5, 0.52, -2.5]} castShadow>
              <boxGeometry args={[1.6, 0.7, 1.6]} />
              <meshStandardMaterial color="#475569" />
            </mesh>

            {/* Glowing Rooftop Corporate Marquee Sign */}
            <ZoneSignSprite
              text="AI ANIME STUDIO HQ • PHÓNG TO HOẶC BẬT NHÌN THẤU ĐỂ XEM BÊN TRONG"
              color="#F59E0B"
              position={[0, 1.25, 8.8]}
            />
          </group>
        </group>
      )}

      {/* === DARK-TRIMMED INTERNAL GLASS PARTITIONS WITH WIDE DOORWAYS === */}
      {/* Executive Suite dividers (leaving wide doorways at x = ±3.2) */}
      <DarkTrimmedPartition position={[-5.4, 0, -5.8]} size={[1.6, 1.5, 0.1]} />
      <DarkTrimmedPartition position={[0, 0, -5.8]} size={[3.2, 1.5, 0.1]} />
      <DarkTrimmedPartition position={[5.4, 0, -5.8]} size={[1.6, 1.5, 0.1]} />
      <DarkTrimmedPartition position={[0, 0, -8.1]} size={[0.1, 1.5, 4.2]} />
      {/* Left Departments Divider (Content vs Art) */}
      <DarkTrimmedPartition position={[-9.2, 0, 1.2]} size={[6.2, 1.5, 0.1]} />
      <DarkTrimmedPartition position={[-5.8, 0, -4.2]} size={[0.1, 1.5, 2.2]} />
      <DarkTrimmedPartition position={[-5.8, 0, 0.2]} size={[0.1, 1.5, 2.0]} />
      <DarkTrimmedPartition position={[-5.8, 0, 2.6]} size={[0.1, 1.5, 2.0]} />
      <DarkTrimmedPartition position={[-5.8, 0, 7.2]} size={[0.1, 1.5, 2.2]} />
      {/* Right Departments Divider (Audio vs Post-Prod) */}
      <DarkTrimmedPartition position={[9.2, 0, 1.2]} size={[6.2, 1.5, 0.1]} />
      <DarkTrimmedPartition position={[5.8, 0, -4.2]} size={[0.1, 1.5, 2.2]} />
      <DarkTrimmedPartition position={[5.8, 0, 0.2]} size={[0.1, 1.5, 2.0]} />
      <DarkTrimmedPartition position={[5.8, 0, 2.6]} size={[0.1, 1.5, 2.0]} />
      <DarkTrimmedPartition position={[5.8, 0, 7.2]} size={[0.1, 1.5, 2.2]} />

      {/* === EXECUTIVE SUITE PROPS === */}
      <LiveSceneMonitorScreen
        position={[0, 2.25, -10.4]}
        size={[2.6, 1.45]}
        imageUrl={liveSceneUrl}
        label="CEO MASTER MONITOR"
      />
      <mesh position={[-5.4, 1.85, -10.42]}>
        <planeGeometry args={[1.45, 0.95]} />
        <meshBasicMaterial map={paintMtn} />
      </mesh>
      <mesh position={[5.4, 1.85, -10.42]}>
        <planeGeometry args={[1.45, 0.95]} />
        <meshBasicMaterial map={paintSun} />
      </mesh>
      <PixelBookshelf position={[-5.4, 0, -10.1]} tex={shelfTex} />
      <PixelBookshelf position={[5.4, 0, -10.1]} tex={shelfTex} />
      <group position={[0, 0, -10.1]}>
        <mesh position={[0, 0.7, 0]} castShadow>
          <boxGeometry args={[1.8, 1.4, 0.48]} />
          <meshStandardMaterial color="#451A03" />
        </mesh>
        {[-0.45, 0, 0.45].map((tx, i) => (
          <mesh key={i} position={[tx, 1.58, 0]} castShadow>
            <cylinderGeometry args={[0.12, 0.07, 0.36, 8]} />
            <meshStandardMaterial color="#FACC15" metalness={0.85} roughness={0.2} />
          </mesh>
        ))}
      </group>

      {/* === BOARDROOM ([0, 0, -1.6]) === */}
      <group position={[0, 0, -1.6]}>
        <mesh position={[0, 0.68, 0]} castShadow receiveShadow>
          <boxGeometry args={[3.2, 0.12, 1.5]} />
          <meshStandardMaterial map={boardTableTex} roughness={0.55} />
        </mesh>
        <mesh position={[-1.05, 0.34, 0]} castShadow>
          <boxGeometry args={[0.26, 0.68, 0.62]} />
          <meshStandardMaterial color="#1E293B" />
        </mesh>
        <mesh position={[1.05, 0.34, 0]} castShadow>
          <boxGeometry args={[0.26, 0.68, 0.62]} />
          <meshStandardMaterial color="#1E293B" />
        </mesh>

        {/* Open Laptops & Water Cups */}
        {[-0.95, 0.0, 0.95].map((lx, idx) => (
          <group key={idx} position={[lx, 0.76, idx % 2 === 0 ? -0.35 : 0.35]}>
            <mesh>
              <boxGeometry args={[0.42, 0.03, 0.28]} />
              <meshStandardMaterial color="#334155" />
            </mesh>
            <mesh position={[0, 0.14, idx % 2 === 0 ? -0.12 : 0.12]} rotation={[idx % 2 === 0 ? 0.2 : -0.2, 0, 0]}>
              <boxGeometry args={[0.4, 0.24, 0.03]} />
              <meshStandardMaterial color="#38BDF8" emissive="#38BDF8" emissiveIntensity={0.7} />
            </mesh>
            <mesh position={[0.32, 0.06, 0]}>
              <cylinderGeometry args={[0.05, 0.04, 0.12, 8]} />
              <meshStandardMaterial color="#BAE6FD" />
            </mesh>
          </group>
        ))}

        {/* Dusty-Rose / Terracotta Armchairs */}
        {[-0.95, 0.95].map((sx, i) => (
          <group key={i}>
            <group position={[sx, 0, -1.2]}>
              <mesh position={[0, 0.28, 0]} castShadow>
                <boxGeometry args={[1.05, 0.44, 0.64]} />
                <meshStandardMaterial color="#C06C6C" roughness={0.85} />
              </mesh>
              <mesh position={[0, 0.62, -0.26]} castShadow>
                <boxGeometry args={[1.05, 0.46, 0.18]} />
                <meshStandardMaterial color="#9E4B4B" roughness={0.85} />
              </mesh>
            </group>
            <group position={[sx, 0, 1.2]}>
              <mesh position={[0, 0.28, 0]} castShadow>
                <boxGeometry args={[1.05, 0.44, 0.64]} />
                <meshStandardMaterial color="#C06C6C" roughness={0.85} />
              </mesh>
              <mesh position={[0, 0.62, 0.26]} castShadow>
                <boxGeometry args={[1.05, 0.46, 0.18]} />
                <meshStandardMaterial color="#9E4B4B" roughness={0.85} />
              </mesh>
            </group>
          </group>
        ))}

        <PixelBookshelf position={[-2.9, 0, -1.5]} rotation={[0, Math.PI / 2, 0]} tex={shelfTex} />
        <PixelBookshelf position={[2.9, 0, -1.5]} rotation={[0, -Math.PI / 2, 0]} tex={shelfTex} />
        <LiveSceneMonitorScreen
          position={[0, 1.8, -2.0]}
          size={[2.2, 1.25]}
          imageUrl={liveSceneUrl}
          label="BOARDROOM LIVE SCREEN"
        />
      </group>

      {/* === 4 DEPARTMENTS: SHELVES, CARDBOARD BOXES & RENDER RACK === */}
      <PixelBookshelf position={[-12.5, 0, -3.5]} rotation={[0, Math.PI / 2, 0]} tex={shelfTex} />
      <CardboardStack position={[-12.1, 0, 0.2]} tex={boxTex} />
      <CardboardStack position={[-12.1, 0, 8.2]} tex={boxTex} />
      <CardboardStack position={[12.0, 0, 0.2]} tex={boxTex} />

      <group position={[12.2, 0, 4.4]}>
        <mesh position={[0, 1.0, 0]} castShadow>
          <boxGeometry args={[0.82, 2.0, 0.76]} />
          <meshStandardMaterial color="#1E293B" metalness={0.35} roughness={0.45} />
        </mesh>
        {[0.45, 0.85, 1.25, 1.65].map((sy, idx) => (
          <mesh key={idx} position={[-0.42, sy, 0]}>
            <boxGeometry args={[0.04, 0.1, 0.44]} />
            <meshStandardMaterial
              color={isRunning ? "#10B981" : "#38BDF8"}
              emissive={isRunning ? "#10B981" : "#38BDF8"}
              emissiveIntensity={isRunning ? 1.8 : 0.6}
            />
          </mesh>
        ))}
      </group>

      {/* === PANTRY & LOUNGE ZONE ([0, 0, 6.4]) === */}
      <group position={[0, 0, 6.4]}>
        <group position={[-2.6, 0, -1.65]}>
          <mesh position={[0, 1.0, 0]} castShadow>
            <boxGeometry args={[0.96, 2.0, 0.76]} />
            <meshStandardMaterial color="#B91C1C" roughness={0.4} />
          </mesh>
          <mesh position={[0, 1.0, 0.385]}>
            <planeGeometry args={[0.92, 1.94]} />
            <meshBasicMaterial map={vendingTex} />
          </mesh>
        </group>

        <WaterDispenser position={[-1.45, 0, -1.65]} />

        <group position={[-0.45, 0, -1.65]}>
          <mesh position={[0, 0.56, 0]} castShadow>
            <boxGeometry args={[0.74, 1.12, 0.68]} />
            <meshStandardMaterial color="#94A3B8" roughness={0.35} />
          </mesh>
          <mesh position={[0.25, 0.72, 0.35]}>
            <boxGeometry args={[0.06, 0.28, 0.04]} />
            <meshStandardMaterial color="#1E293B" />
          </mesh>
        </group>

        <group position={[0.95, 0, -1.65]}>
          <mesh position={[0, 0.45, 0]} castShadow>
            <boxGeometry args={[1.55, 0.9, 0.68]} />
            <meshStandardMaterial color="#CBD5E1" />
          </mesh>
          <mesh position={[0, 0.93, 0]} castShadow>
            <boxGeometry args={[1.62, 0.08, 0.74]} />
            <meshStandardMaterial color="#FFFFFF" roughness={0.2} />
          </mesh>
          <mesh position={[-0.38, 1.14, -0.05]} castShadow>
            <boxGeometry args={[0.32, 0.34, 0.28]} />
            <meshStandardMaterial color="#1E293B" />
          </mesh>
          <mesh position={[0.26, 1.04, 0.08]}>
            <cylinderGeometry args={[0.06, 0.06, 0.13, 8]} />
            <meshStandardMaterial color="#F59E0B" />
          </mesh>
        </group>

        <mesh position={[2.1, 0.22, -1.6]} castShadow>
          <cylinderGeometry args={[0.18, 0.14, 0.44, 8]} />
          <meshStandardMaterial color="#475569" />
        </mesh>

        <mesh position={[0.95, 1.85, -1.95]}>
          <planeGeometry args={[0.64, 0.64]} />
          <meshBasicMaterial map={clockTex} transparent alphaTest={0.2} />
        </mesh>

        <ArcadeMachine position={[2.75, 0, 0.15]} color="#4F46E5" />
        <ArcadeMachine position={[2.75, 0, 1.15]} color="#DB2777" />

        <group position={[-0.65, 0, 1.4]}>
          <mesh position={[0, 0.28, 0]} castShadow>
            <boxGeometry args={[2.3, 0.46, 0.68]} />
            <meshStandardMaterial color="#F59E0B" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.62, 0.26]} castShadow>
            <boxGeometry args={[2.3, 0.48, 0.2]} />
            <meshStandardMaterial color="#D97706" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.24, -0.82]} castShadow>
            <boxGeometry args={[1.4, 0.36, 0.58]} />
            <meshStandardMaterial color="#78350F" />
          </mesh>
        </group>
      </group>

      {/* === WHITE CERAMIC POTTED PLANTS ALONG CORRIDORS & ROOM CORNERS === */}
      <WhiteCeramicPlant position={[-12.3, 0, -9.8]} />
      <WhiteCeramicPlant position={[12.3, 0, -9.8]} />
      <WhiteCeramicPlant position={[-5.4, 0, -6.5]} />
      <WhiteCeramicPlant position={[5.4, 0, -6.5]} />
      <WhiteCeramicPlant position={[-4.2, 0, 2.3]} />
      <WhiteCeramicPlant position={[4.2, 0, 2.3]} />
      <WhiteCeramicPlant position={[-12.3, 0, 9.2]} />
      <WhiteCeramicPlant position={[12.3, 0, 9.2]} />
    </group>
  );
}

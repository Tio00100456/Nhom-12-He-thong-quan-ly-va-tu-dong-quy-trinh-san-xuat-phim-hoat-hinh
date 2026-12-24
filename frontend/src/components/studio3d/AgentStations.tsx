"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Billboard } from "@react-three/drei";
import * as THREE from "three";
import { AgentId, JobSummary } from "@/types/studio";
import { soundEngine } from "@/lib/soundEngine";
import { STAFF_ROSTER, StaffMemberConfig } from "./studioLayout";
import {
  ChibiAnimFrame,
  createChibi24x32Texture,
  createDeskTopTexture,
  createPixelCashStackTexture,
  createPixelCoinTexture,
  createPixelFireTexture,
  createPixelIconTexture,
  createPixelLabelTexture,
} from "./pixelTextures";

export interface StaffMoraleState {
  celebrateUntil: number;
  inspiredUntil: number;
  paydayLine: string;
}

export type StaffMoraleMap = Record<string, StaffMoraleState>;

interface AgentStationsProps {
  job: JobSummary | null;
  selectedAgent: AgentId | null;
  santaHats: boolean;
  moraleMap: StaffMoraleMap;
  staffPositionsRef: React.MutableRefObject<Record<string, [number, number, number]>>;
  onSelectStaff: (staff: StaffMemberConfig) => void;
}

function CrunchModeFire({ active }: { active: boolean }) {
  const flame0 = useMemo(() => createPixelFireTexture(0), []);
  const flame1 = useMemo(() => createPixelFireTexture(1), []);
  const refs = useRef<(THREE.Mesh | null)[]>([]);

  useFrame(({ clock }) => {
    if (!active) return;
    const t = clock.getElapsedTime();
    const frame = Math.floor(t * 10) % 2;
    refs.current.forEach((m, idx) => {
      if (!m) return;
      const mat = m.material as THREE.MeshBasicMaterial;
      mat.map = (frame + idx) % 2 === 0 ? flame0 : flame1;
      const pulse = 0.88 + Math.sin(t * 14 + idx * 2) * 0.16;
      m.scale.set(pulse, pulse * 1.15, 1);
    });
  });

  if (!active) return null;

  return (
    <group>
      <pointLight position={[0, 1.1, 0.2]} color="#FB923C" distance={3.8} intensity={2.0} />
      {[
        [-0.5, 0.68, 0.15],
        [0.5, 0.68, 0.15],
      ].map((pos, i) => (
        <Billboard key={i} position={pos as [number, number, number]} lockX lockZ>
          <mesh
            ref={(el) => {
              refs.current[i] = el;
            }}
          >
            <planeGeometry args={[0.62, 0.72]} />
            <meshBasicMaterial map={flame0} transparent alphaTest={0.15} side={THREE.DoubleSide} />
          </mesh>
        </Billboard>
      ))}
    </group>
  );
}

function FloatingPixelIcons({
  active,
  iconType,
  points,
}: {
  active: boolean;
  iconType: StaffMemberConfig["iconType"];
  points: number;
}) {
  const iconTex = useMemo(() => createPixelIconTexture(iconType), [iconType]);
  const spriteRefs = useRef<(THREE.Group | null)[]>([]);

  useFrame(({ clock }) => {
    if (!active) return;
    const t = clock.getElapsedTime();
    spriteRefs.current.forEach((grp, idx) => {
      if (!grp) return;
      const phase = (t * 0.65 + idx * 0.48) % 1;
      grp.position.y = 1.25 + phase * 1.4;
      grp.position.x = Math.sin(phase * Math.PI * 2 + idx * 2.1) * 0.42;
      const s = phase < 0.15 ? phase / 0.15 : phase > 0.8 ? (1 - phase) / 0.2 : 1;
      grp.scale.setScalar(Math.max(0.01, s));
    });
  });

  const xpBadge = useMemo(
    () =>
      createPixelLabelTexture({
        title: `+${points} XP`,
        bgColor: "#F59E0B",
        textColor: "#0F172A",
        borderColor: "#1E293B",
        maxWidthPx: 140,
      }),
    [points]
  );

  if (!active) return null;

  return (
    <group>
      {[0, 1].map((i) => (
        <group
          key={i}
          ref={(el) => {
            spriteRefs.current[i] = el;
          }}
        >
          <Billboard lockX lockZ>
            <mesh>
              <planeGeometry args={[0.38, 0.38]} />
              <meshBasicMaterial map={iconTex} transparent alphaTest={0.15} side={THREE.DoubleSide} />
            </mesh>
          </Billboard>
        </group>
      ))}
      <Billboard position={[0.56, 2.15, 0]} lockX lockZ>
        <mesh>
          <planeGeometry args={[0.34 * xpBadge.aspect, 0.34]} />
          <meshBasicMaterial map={xpBadge.texture} transparent depthTest={false} />
        </mesh>
      </Billboard>
    </group>
  );
}

function PaydayCelebrationFx({
  active,
  cashTex,
  coinTex,
  starTex,
}: {
  active: boolean;
  cashTex: THREE.CanvasTexture;
  coinTex: THREE.CanvasTexture;
  starTex: THREE.CanvasTexture;
}) {
  const cashRef = useRef<THREE.Group>(null);
  const particleRefs = useRef<(THREE.Group | null)[]>([]);

  useFrame(({ clock }) => {
    if (!active) return;
    const t = clock.getElapsedTime();
    if (cashRef.current) {
      cashRef.current.position.y = 1.68 + Math.abs(Math.sin(t * 9.5)) * 0.2;
      cashRef.current.rotation.z = Math.sin(t * 10) * 0.08;
    }
    particleRefs.current.forEach((grp, idx) => {
      if (!grp) return;
      const phase = (t * 1.15 + idx * 0.17) % 1;
      const angle = (idx / 6) * Math.PI * 2 + t * 0.8;
      const radius = 0.25 + phase * 0.85;
      grp.position.set(
        Math.cos(angle) * radius,
        1.15 + phase * 1.35,
        Math.sin(angle) * radius * 0.6
      );
      const scale = phase < 0.15 ? phase / 0.15 : phase > 0.78 ? (1 - phase) / 0.22 : 1;
      grp.scale.setScalar(Math.max(0.01, scale));
    });
  });

  if (!active) return null;

  return (
    <group>
      <pointLight position={[0, 1.8, 0.2]} color="#4ADE80" distance={4.2} intensity={2.2} />
      {/* Raised 24x24 Pixel Art Cash Stack held overhead */}
      <group ref={cashRef} position={[0, 1.68, 0.08]}>
        <Billboard lockX lockZ>
          <mesh>
            <planeGeometry args={[0.72, 0.72]} />
            <meshBasicMaterial map={cashTex} transparent alphaTest={0.1} side={THREE.DoubleSide} />
          </mesh>
        </Billboard>
      </group>
      {/* 6 Bursting Gold Coins & Stars */}
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <group
          key={i}
          ref={(el) => {
            particleRefs.current[i] = el;
          }}
        >
          <Billboard lockX lockZ>
            <mesh>
              <planeGeometry args={[0.3, 0.3]} />
              <meshBasicMaterial
                map={i % 2 === 0 ? coinTex : starTex}
                transparent
                alphaTest={0.1}
                side={THREE.DoubleSide}
              />
            </mesh>
          </Billboard>
        </group>
      ))}
    </group>
  );
}

function StaffWorkstationUnit({
  staff,
  job,
  santaHats,
  morale,
  isSelected,
  deskTex,
  execDeskTex,
  cashTex,
  coinTex,
  starTex,
  staffPositionsRef,
  onSelect,
}: {
  staff: StaffMemberConfig;
  job: JobSummary | null;
  santaHats: boolean;
  morale?: StaffMoraleState;
  isSelected: boolean;
  deskTex: THREE.CanvasTexture;
  execDeskTex: THREE.CanvasTexture;
  cashTex: THREE.CanvasTexture;
  coinTex: THREE.CanvasTexture;
  starTex: THREE.CanvasTexture;
  staffPositionsRef: React.MutableRefObject<Record<string, [number, number, number]>>;
  onSelect: () => void;
}) {
  const { camera } = useThree();
  const [hovered, setHovered] = useState(false);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const chibiRef = useRef<THREE.Mesh>(null);
  const walkerRef = useRef<THREE.Group>(null);
  const waypointsRef = useRef<[number, number][]>([]);
  const lastDestModeRef = useRef<string>("desk");
  const lastBubbleRef = useRef<string | null>(null);
  const worldPosRef = useRef(new THREE.Vector3(...staff.position));
  const lastTickSyncRef = useRef(0);

  const agentState =
    staff.linkedAgent !== "executive"
      ? job?.agents?.[staff.linkedAgent]
      : undefined;

  const isReceivingSalary = Boolean(morale && morale.celebrateUntil > nowTick);
  const isInspired = Boolean(morale && morale.inspiredUntil > nowTick);
  const isMeeting = !isReceivingSalary && Boolean(job?.is_meeting && staff.meetingSeat);
  const isWorking =
    !isReceivingSalary &&
    !isMeeting &&
    (staff.isExecutive
      ? job?.status === "running"
      : agentState?.status === "working");
  const isDone =
    !isReceivingSalary &&
    !isMeeting &&
    (staff.isExecutive
      ? job?.status === "completed"
      : agentState?.status === "done");
  const isChilling = !isReceivingSalary && !isMeeting && !isWorking && isDone;
  const energyPct = isReceivingSalary || isInspired ? 100 : isWorking ? 58 : isChilling ? 92 : 85;
  const stressPct = isReceivingSalary || isInspired ? 0 : isWorking ? 42 : isChilling ? 8 : 15;

  // Build all 5 crisp 24x32 Chibi Pixel Art frames (idle, type, walk1, walk2, celebrate)
  const frames = useMemo(() => {
    const map: Record<ChibiAnimFrame, THREE.CanvasTexture> = {
      idle: createChibi24x32Texture({
        hair: staff.hair,
        shirt: staff.shirt,
        accent: staff.accent,
        hat: staff.hat,
        santaHat: santaHats,
        frame: "idle",
      }),
      type: createChibi24x32Texture({
        hair: staff.hair,
        shirt: staff.shirt,
        accent: staff.accent,
        hat: staff.hat,
        santaHat: santaHats,
        frame: "type",
      }),
      walk1: createChibi24x32Texture({
        hair: staff.hair,
        shirt: staff.shirt,
        accent: staff.accent,
        hat: staff.hat,
        santaHat: santaHats,
        frame: "walk1",
      }),
      walk2: createChibi24x32Texture({
        hair: staff.hair,
        shirt: staff.shirt,
        accent: staff.accent,
        hat: staff.hat,
        santaHat: santaHats,
        frame: "walk2",
      }),
      celebrate: createChibi24x32Texture({
        hair: staff.hair,
        shirt: staff.shirt,
        accent: staff.accent,
        hat: staff.hat,
        santaHat: santaHats,
        frame: "celebrate",
      }),
      receiving_salary: createChibi24x32Texture({
        hair: staff.hair,
        shirt: staff.shirt,
        accent: staff.accent,
        hat: staff.hat,
        santaHat: santaHats,
        frame: "receiving_salary",
      }),
    };
    return map;
  }, [staff, santaHats]);

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();
    let isWalkingNow = false;

    // Build smooth corridor-following waypoints whenever destination mode changes
    const destMode = isMeeting && staff.meetingSeat ? "meeting" : isChilling ? "lounge" : "desk";
    if (destMode !== lastDestModeRef.current) {
      lastDestModeRef.current = destMode;
      const sx = staff.position[0];
      const sz = staff.position[2];
      const doorLocal: [number, number] = [
        staff.doorWaypoint[0] - sx,
        staff.doorWaypoint[2] - sz,
      ];

      if (destMode === "meeting" && staff.meetingSeat) {
        const hallEntry: [number, number] = [
          staff.doorWaypoint[0] - sx,
          -4.9 - sz,
        ];
        const seatLocal: [number, number] = [
          staff.meetingSeat[0] - sx,
          staff.meetingSeat[2] - sz,
        ];
        waypointsRef.current = [doorLocal, hallEntry, [0 - sx, -4.4 - sz], seatLocal];
      } else if (destMode === "lounge") {
        const hallEntry: [number, number] = [
          staff.doorWaypoint[0] - sx,
          2.3 - sz,
        ];
        const loungeLocal: [number, number] = [
          staff.loungeSpot[0] - sx,
          staff.loungeSpot[2] - sz,
        ];
        waypointsRef.current = [doorLocal, hallEntry, [0 - sx, 3.6 - sz], loungeLocal];
      } else {
        // Walk calmly back via corridor -> own room doorway -> desk
        waypointsRef.current = [[0 - sx, 2.3 - sz], doorLocal, [0, -0.18]];
      }
    }

    if (walkerRef.current && waypointsRef.current.length > 0) {
      const [wx, wz] = waypointsRef.current[0];
      const dx = wx - walkerRef.current.position.x;
      const dz = wz - walkerRef.current.position.z;
      const dist = Math.hypot(dx, dz);

      if (dist > 0.08) {
        isWalkingNow = true;
        // Slow, natural strolling walkSpeed (1.85 units/sec) along hallways!
        const walkSpeed = 1.85;
        const step = Math.min(dist, walkSpeed * Math.min(delta, 0.08));
        walkerRef.current.position.x += (dx / dist) * step;
        walkerRef.current.position.z += (dz / dist) * step;
      } else {
        walkerRef.current.position.x = wx;
        walkerRef.current.position.z = wz;
        waypointsRef.current.shift();
        isWalkingNow = waypointsRef.current.length > 0;
      }
    }

    if (chibiRef.current) {
      const mat = chibiRef.current.material as THREE.MeshBasicMaterial;
      let chosen: ChibiAnimFrame = "idle";
      let bounce = Math.sin(t * 2.2) * 0.015;

      // Refresh payday timer cleanly once per ~0.4s while celebrating/inspired
      if (morale && t - lastTickSyncRef.current > 0.4) {
        lastTickSyncRef.current = t;
        setNowTick(Date.now());
      }

      if (isReceivingSalary) {
        chosen = "receiving_salary";
        bounce = Math.abs(Math.sin(t * 9.5)) * 0.22;
      } else if (isWalkingNow) {
        // Gentle 4-frame RPG walking cycle synced to slow walkSpeed
        const cycle: ChibiAnimFrame[] = ["idle", "walk1", "idle", "walk2"];
        chosen = cycle[Math.floor(t * 5.2) % 4];
        bounce = Math.abs(Math.sin(t * 7.5)) * 0.06;
        if (Math.random() < 0.03) soundEngine.play("footsteps", 0.55);
      } else if (isDone && job?.status === "completed") {
        chosen = Math.floor(t * 4) % 2 === 0 ? "celebrate" : "idle";
        bounce = Math.abs(Math.sin(t * 7)) * 0.12;
      } else if (isWorking || isMeeting) {
        chosen = Math.floor(t * (isInspired ? 10 : 7)) % 2 === 0 ? "type" : "idle";
        bounce = Math.abs(Math.sin(t * (isInspired ? 12 : 9))) * 0.06;
        // Soft keyboard clicks when camera zooms near working staff
        if (isWorking && !staff.isExecutive && camera.position.distanceTo(worldPosRef.current) < 16.5) {
          if (Math.random() < 0.05) soundEngine.play("keyboard_typing", 0.7);
        }
      } else if (isChilling && Math.random() < 0.0018) {
        soundEngine.play("vending_sfx", 0.5);
      }

      mat.map = frames[chosen];
      chibiRef.current.position.y = 0.88 + bounce;
    }

    // Publish live world position for Follow-Cam tracking!
    if (walkerRef.current) {
      staffPositionsRef.current[staff.id] = [
        staff.position[0] + walkerRef.current.position.x,
        0.95,
        staff.position[2] + walkerRef.current.position.z,
      ];
    }
  });

  const bubbleText = isReceivingSalary
    ? morale?.paydayLine || "Cảm ơn Sếp Đạt! Lương về rồi!"
    : isMeeting
    ? staff.meetingLine
    : isWorking
    ? staff.isLead && agentState?.thought
      ? agentState.thought
      : staff.workBanter[Math.floor(Date.now() / 6000) % staff.workBanter.length]
    : isChilling
    ? staff.loungeLine
    : null;

  useEffect(() => {
    if (bubbleText && bubbleText !== lastBubbleRef.current && !isReceivingSalary) {
      soundEngine.play("chat_pop", 0.55);
    }
    lastBubbleRef.current = bubbleText ?? null;
  }, [bubbleText, isReceivingSalary]);

  const nameplateBg = isReceivingSalary
    ? "#22C55E"
    : isInspired
    ? "#10B981"
    : staff.isExecutive
    ? "#F59E0B"
    : isWorking
    ? staff.accent
    : "#1E293B";
  const nameplateFg =
    isReceivingSalary || isInspired || staff.isExecutive || isWorking ? "#0F172A" : "#F8FAFC";
  const showDetail = hovered || isSelected || isReceivingSalary || isInspired || Boolean(staff.isExecutive);

  const nameplateSprite = useMemo(
    () =>
      createPixelLabelTexture({
        title: isInspired ? `✨ ${staff.name}` : staff.name,
        subtitle: showDetail
          ? isInspired
            ? `Hưng phấn +50% • ⚡${energyPct}% • 😌${stressPct}%`
            : `${staff.skillBadge} • ⚡${energyPct}%`
          : undefined,
        bgColor: nameplateBg,
        textColor: nameplateFg,
        borderColor: "#1E293B",
        maxWidthPx: 320,
      }),
    [staff.name, staff.skillBadge, showDetail, isInspired, energyPct, stressPct, nameplateBg, nameplateFg]
  );

  const bubbleBg = isReceivingSalary
    ? "#DCFCE7"
    : isMeeting
    ? "#E0F2FE"
    : isChilling
    ? "#D1FAE5"
    : "#FFFBEB";
  const bubbleSprite = useMemo(
    () =>
      bubbleText
        ? createPixelLabelTexture({
            title: bubbleText,
            bgColor: bubbleBg,
            textColor: "#0F172A",
            borderColor: "#1E293B",
            maxWidthPx: 380,
          })
        : null,
    [bubbleText, bubbleBg]
  );

  return (
    <group
      position={staff.position}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = "auto";
      }}
    >
      {/* Pixel-Outlined Wooden / Executive Desk */}
      <mesh position={[0, 0.68, 0.4]} castShadow receiveShadow>
        <boxGeometry args={[staff.isExecutive ? 2.1 : 1.48, 0.1, 0.74]} />
        <meshStandardMaterial
          map={staff.isExecutive ? execDeskTex : deskTex}
          roughness={0.6}
        />
      </mesh>
      {[
        [-0.58, 0.34, 0.12],
        [0.58, 0.34, 0.12],
        [-0.58, 0.34, 0.68],
        [0.58, 0.34, 0.68],
      ].map((lp, idx) => (
        <mesh key={idx} position={lp as [number, number, number]} castShadow>
          <boxGeometry args={[0.09, 0.68, 0.09]} />
          <meshStandardMaterial color="#1E293B" />
        </mesh>
      ))}

      {/* Glowing PC / Laptop + Keyboard + Mouse + Coffee Mug + Papers */}
      <group position={[0, 0.96, 0.54]}>
        <mesh castShadow>
          <boxGeometry args={[0.68, 0.42, 0.07]} />
          <meshStandardMaterial color="#1E293B" />
        </mesh>
        <mesh position={[0, 0, -0.04]}>
          <boxGeometry args={[0.58, 0.34, 0.02]} />
          <meshStandardMaterial
            color={isWorking ? staff.accent : isDone ? "#10B981" : "#334155"}
            emissive={isWorking ? staff.accent : isDone ? "#10B981" : "#1E293B"}
            emissiveIntensity={isWorking ? 1.4 : isDone ? 0.65 : 0.25}
          />
        </mesh>
      </group>
      {/* Keyboard & Mouse */}
      <mesh position={[-0.04, 0.75, 0.28]}>
        <boxGeometry args={[0.42, 0.03, 0.14]} />
        <meshStandardMaterial color="#334155" />
      </mesh>
      <mesh position={[0.26, 0.75, 0.28]}>
        <boxGeometry args={[0.08, 0.03, 0.11]} />
        <meshStandardMaterial color="#475569" />
      </mesh>
      {/* Document stack */}
      <mesh position={[-0.48, 0.75, 0.42]}>
        <boxGeometry args={[0.24, 0.05, 0.3]} />
        <meshStandardMaterial color="#F8FAFC" />
      </mesh>
      {/* Tiny Coffee Mug */}
      <mesh position={[0.48, 0.78, 0.32]}>
        <cylinderGeometry args={[0.05, 0.05, 0.1, 8]} />
        <meshStandardMaterial color="#F59E0B" />
      </mesh>
      {/* Executive Desk Telephone (for CEO & VP) */}
      {staff.isExecutive && (
        <mesh position={[0.76, 0.78, 0.45]}>
          <boxGeometry args={[0.22, 0.1, 0.18]} />
          <meshStandardMaterial color="#1E293B" />
        </mesh>
      )}

      {/* Wooden Swivel Chair / Stool */}
      <mesh position={[0, 0.36, -0.32]} castShadow>
        <boxGeometry args={[0.52, 0.1, 0.48]} />
        <meshStandardMaterial color="#78350F" />
      </mesh>
      <mesh position={[0, 0.64, -0.52]} castShadow>
        <boxGeometry args={[0.48, 0.52, 0.09]} />
        <meshStandardMaterial color={staff.accent} />
      </mesh>

      {/* === 24x32 CHIBI PIXEL ART CHARACTER (CYLINDRICAL BILLBOARD + SOFT DROP SHADOW) === */}
      <group ref={walkerRef} position={[0, 0, -0.18]}>
        {/* Soft circular ground drop shadow under character feet */}
        <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.42, 16]} />
          <meshBasicMaterial color="#0F172A" transparent opacity={0.34} />
        </mesh>

        {/* Cylindrical Billboard (rotates around Y only so Chibi stays upright in top-down 3D!) */}
        <Billboard lockX lockZ>
          <mesh ref={chibiRef} position={[0, 0.88, 0]}>
            <planeGeometry args={[1.12, 1.48]} />
            <meshBasicMaterial
              map={frames.idle}
              transparent
              alphaTest={0.2}
              side={THREE.DoubleSide}
            />
          </mesh>
        </Billboard>

        <CrunchModeFire active={isWorking && !staff.isExecutive} />
        <PaydayCelebrationFx
          active={isReceivingSalary}
          cashTex={cashTex}
          coinTex={coinTex}
          starTex={starTex}
        />
        <FloatingPixelIcons
          active={isWorking && !staff.isExecutive}
          iconType={staff.iconType}
          points={staff.pointsPerTick}
        />

        {/* Pure WebGL RPG Nameplate & Dialogue Bubble (Zero React 19 unmount conflicts!) */}
        <Billboard position={[0, 1.92, 0]} lockX lockZ>
          <mesh>
            <planeGeometry
              args={[
                Math.min(2.6, (showDetail ? 0.56 : 0.38) * nameplateSprite.aspect),
                showDetail ? 0.56 : 0.38,
              ]}
            />
            <meshBasicMaterial map={nameplateSprite.texture} transparent depthTest={false} />
          </mesh>
        </Billboard>

        {bubbleSprite && (
          <Billboard position={[0, showDetail ? 2.48 : 2.34, 0]} lockX lockZ>
            <mesh>
              <planeGeometry
                args={[Math.min(3.3, 0.42 * bubbleSprite.aspect), 0.42]}
              />
              <meshBasicMaterial map={bubbleSprite.texture} transparent depthTest={false} />
            </mesh>
          </Billboard>
        )}
      </group>
    </group>
  );
}

function HandoffArcPackets({
  handoff,
}: {
  handoff: { from: AgentId; to: AgentId; label: string } | null;
}) {
  const orbRefs = useRef<(THREE.Mesh | null)[]>([]);
  const { start, end } = useMemo(() => {
    if (!handoff) {
      return { start: new THREE.Vector3(), end: new THREE.Vector3() };
    }
    const fStaff = STAFF_ROSTER.find((s) => s.linkedAgent === handoff.from && s.isLead);
    const tStaff = STAFF_ROSTER.find((s) => s.linkedAgent === handoff.to && s.isLead);
    const f = fStaff?.position ?? [-4, 0, -2];
    const t = tStaff?.position ?? [4, 0, 2];
    return {
      start: new THREE.Vector3(f[0], 1.4, f[2]),
      end: new THREE.Vector3(t[0], 1.4, t[2]),
    };
  }, [handoff]);

  useFrame(({ clock }) => {
    if (!handoff) return;
    const elapsed = clock.getElapsedTime();
    orbRefs.current.forEach((orb, idx) => {
      if (!orb) return;
      const p = (elapsed * 1.8 - idx * 0.12 + 10) % 1;
      orb.position.lerpVectors(start, end, p);
      orb.position.y += Math.sin(p * Math.PI) * 2.8;
      orb.scale.setScalar(Math.max(0.2, 1.0 - idx * 0.22));
    });
  });

  if (!handoff) return null;

  return (
    <group>
      {[0, 1, 2, 3].map((i) => (
        <mesh
          key={i}
          ref={(el) => {
            orbRefs.current[i] = el;
          }}
        >
          <sphereGeometry args={[0.22, 10, 10]} />
          <meshStandardMaterial color="#FDE047" emissive="#F59E0B" emissiveIntensity={2.2} />
        </mesh>
      ))}
    </group>
  );
}

export default function AgentStations({
  job,
  selectedAgent,
  santaHats,
  moraleMap,
  staffPositionsRef,
  onSelectStaff,
}: AgentStationsProps) {
  const deskTex = useMemo(() => createDeskTopTexture(false), []);
  const execDeskTex = useMemo(() => createDeskTopTexture(true), []);
  const cashTex = useMemo(() => createPixelCashStackTexture(), []);
  const coinTex = useMemo(() => createPixelCoinTexture("coin"), []);
  const starTex = useMemo(() => createPixelCoinTexture("star"), []);

  return (
    <group>
      {STAFF_ROSTER.map((staff) => (
        <StaffWorkstationUnit
          key={staff.id}
          staff={staff}
          job={job}
          santaHats={santaHats}
          morale={moraleMap[staff.id]}
          isSelected={
            staff.linkedAgent !== "executive" && selectedAgent === staff.linkedAgent
          }
          deskTex={deskTex}
          execDeskTex={execDeskTex}
          cashTex={cashTex}
          coinTex={coinTex}
          starTex={starTex}
          staffPositionsRef={staffPositionsRef}
          onSelect={() => onSelectStaff(staff)}
        />
      ))}
      <HandoffArcPackets handoff={job?.handoff ?? null} />
    </group>
  );
}

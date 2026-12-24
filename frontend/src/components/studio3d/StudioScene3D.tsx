"use client";

import React, { useEffect, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { AgentId, JobSummary } from "@/types/studio";
import OfficeEnvironment from "./OfficeEnvironment";
import AgentStations, { StaffMoraleMap } from "./AgentStations";
import WeatherAndSeasons3D from "./WeatherAndSeasons3D";
import {
  CampusEnvironmentState,
  DEFAULT_CAMERA_POS,
  DEFAULT_CAMERA_TARGET,
  StaffMemberConfig,
} from "./studioLayout";

export interface CameraFocusGoal {
  pos: [number, number, number];
  target: [number, number, number];
  nonce: number;
}

function CameraRig({
  goal,
  followStaffId,
  staffPositionsRef,
  controlsRef,
  onStopFollow,
  onAutoInsideChange,
}: {
  goal: CameraFocusGoal | null;
  followStaffId: string | null;
  staffPositionsRef: React.MutableRefObject<Record<string, [number, number, number]>>;
  controlsRef: React.RefObject<OrbitControlsImpl | null>;
  onStopFollow: () => void;
  onAutoInsideChange: (inside: boolean) => void;
}) {
  const { camera } = useThree();
  const desiredPos = useRef<THREE.Vector3 | null>(null);
  const desiredTarget = useRef<THREE.Vector3 | null>(null);
  const animating = useRef(false);
  const lastInsideRef = useRef<boolean>(false);
  const hqCenter = useRef(new THREE.Vector3(0, 1.0, -0.3));

  useEffect(() => {
    if (!goal) return;
    desiredPos.current = new THREE.Vector3(...goal.pos);
    desiredTarget.current = new THREE.Vector3(...goal.target);
    animating.current = true;
  }, [goal]);

  useFrame((_, delta) => {
    if (!controlsRef.current) return;

    // Auto-reveal interior when zoomed close into the company building (<= 22 units)
    const dist = camera.position.distanceTo(hqCenter.current);
    const isClose = dist <= 22.0;
    if (isClose !== lastInsideRef.current) {
      lastInsideRef.current = isClose;
      onAutoInsideChange(isClose);
    }

    // Live Follow-Cam Mode: smoothly tracks the chosen 24x32 Pixel Chibi staff!
    if (followStaffId) {
      const livePos = staffPositionsRef.current[followStaffId];
      if (livePos) {
        const targetVec = new THREE.Vector3(livePos[0], livePos[1], livePos[2]);
        const camVec = new THREE.Vector3(livePos[0] + 6.0, livePos[1] + 5.2, livePos[2] + 6.4);
        const alpha = Math.min(1, delta * 3.2);
        camera.position.lerp(camVec, alpha);
        controlsRef.current.target.lerp(targetVec, alpha);
        controlsRef.current.update();
      }
      return;
    }

    if (!animating.current || !desiredPos.current || !desiredTarget.current) {
      return;
    }
    const alpha = Math.min(1, delta * 5.0);
    camera.position.lerp(desiredPos.current, alpha);
    controlsRef.current.target.lerp(desiredTarget.current, alpha);
    controlsRef.current.update();

    if (
      camera.position.distanceTo(desiredPos.current) < 0.08 &&
      controlsRef.current.target.distanceTo(desiredTarget.current) < 0.08
    ) {
      animating.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      rotateSpeed={0.75}
      zoomSpeed={0.95}
      panSpeed={0.85}
      minDistance={5.5}
      maxDistance={48.0}
      minPolarAngle={0.22}
      maxPolarAngle={Math.PI / 2.12}
      target={DEFAULT_CAMERA_TARGET}
      onStart={() => {
        animating.current = false;
        if (followStaffId) onStopFollow();
      }}
    />
  );
}

interface StudioScene3DProps {
  job: JobSummary | null;
  selectedAgent: AgentId | null;
  cameraGoal: CameraFocusGoal | null;
  followStaffId: string | null;
  xrayMode: boolean;
  onStopFollow: () => void;
  env: CampusEnvironmentState;
  moraleMap: StaffMoraleMap;
  onFocusStaff: (staff: StaffMemberConfig) => void;
}

export default function StudioScene3D({
  job,
  selectedAgent,
  cameraGoal,
  followStaffId,
  xrayMode,
  onStopFollow,
  env,
  moraleMap,
  onFocusStaff,
}: StudioScene3DProps) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const staffPositionsRef = useRef<Record<string, [number, number, number]>>({});
  const [autoInside, setAutoInside] = React.useState(false);

  const showInterior = xrayMode || autoInside || Boolean(followStaffId);

  // Latest generated scene image shown LIVE on the 3D Boardroom & CEO Monitors!
  const latestSceneUrl =
    [...(job?.scenes || [])]
      .reverse()
      .find((s) => Boolean(s.background_url))?.background_url ?? null;

  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{
        position: DEFAULT_CAMERA_POS,
        fov: 32,
        near: 0.1,
        far: 150,
      }}
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping }}
      className="w-full h-full"
    >
      <WeatherAndSeasons3D env={env} />

      <OfficeEnvironment
        isRunning={job?.status === "running"}
        isCompleted={job?.status === "completed"}
        liveSceneUrl={latestSceneUrl}
        showInterior={showInterior}
      />

      {showInterior && (
        <AgentStations
          job={job}
          selectedAgent={selectedAgent}
          santaHats={env.event === "christmas"}
          moraleMap={moraleMap}
          staffPositionsRef={staffPositionsRef}
          onSelectStaff={onFocusStaff}
        />
      )}

      <CameraRig
        goal={cameraGoal}
        followStaffId={followStaffId}
        staffPositionsRef={staffPositionsRef}
        controlsRef={controlsRef}
        onStopFollow={onStopFollow}
        onAutoInsideChange={setAutoInside}
      />
    </Canvas>
  );
}

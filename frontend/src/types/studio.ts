export type StyleType = "papercraft_3d";
export type GenreType =
  | "healing_philosophy"
  | "urban_mystery"
  | "modern_fable"
  | "humanist_scifi"
  | "hidden_history";
export type AspectRatioType = "9:16" | "16:9" | "1:1";
export type AgentId = "showrunner" | "art_designer" | "voice_director" | "animator" | "render_qa";
export type AgentStatus = "idle" | "working" | "handoff" | "done" | "error";
export type JobStatus =
  | "queued"
  | "running"
  | "paused"
  | "awaiting_script_approval"
  | "awaiting_video_approval"
  | "completed"
  | "rejected"
  | "cancelled"
  | "failed";

export type ExecutiveTabId =
  | "overview"
  | "office"
  | "tasks"
  | "approvals"
  | "vault"
  | "settings";

export type DepartmentId =
  | "content_script"
  | "art_visual"
  | "audio_voice"
  | "post_production";

export interface ProductionRequest {
  topic: string;
  style: StyleType;
  genre: GenreType;
  aspect_ratio: AspectRatioType;
  target_duration: number; // 60..180s (1 to 3 minutes)
  simulation_mode: boolean;
  fps: number;
  require_approval: boolean;
  priority?: "normal" | "high";
  created_via?: "web" | "zalo";
  custom_script?: string;
  series_id?: string;
}

export interface SeriesBibleItem {
  series_id: string;
  name: string;
  description: string;
  characters: {
    character_id: string;
    name: string;
    role: string;
    voice: string;
    rate?: string;
    pitch?: string;
    palette: Record<string, string>;
  }[];
}

export interface BreakthroughIdea {
  id: number;
  genre: GenreType;
  genre_label: string;
  topic: string;
  hook: string;
  twist: string;
  style: StyleType;
  duration_sec: number;
  trend_score: number;
}

export interface CharacterProfile {
  character_id: string;
  name: string;
  role: string;
  palette: Record<string, string>;
  voice: string;
  expressions: Record<string, string>;
}

export interface SceneSpec {
  scene_id: number;
  chapter: string;
  duration: number;
  background_theme: string;
  background_prompt: string;
  character_id: string;
  character_name: string;
  character_pose: "happy" | "sad" | "shocked" | "talking" | "determined" | "thinking";
  dialogue_vi: string;
  dialogue_en: string;
  camera_motion: "zoom_in" | "zoom_out" | "pan_left" | "pan_right" | "static_drift";
  sfx: string;
  voice_emotion: string;
  framing_mode?: "character_center" | "character_corner_with_scenery" | "broll_fullscreen";
  bgm_mood?: "calm" | "mystery" | "intense" | "emotional";
  background_url?: string | null;
  character_url?: string | null;
  audio_url?: string | null;
  actual_duration?: number | null;
  clip_rendered?: boolean;
}

export interface AgentRuntimeState {
  agent_id: AgentId;
  name: string;
  role: string;
  status: AgentStatus;
  progress: number;
  thought: string;
  logs: string[];
  output_summary: Record<string, unknown>;
}

export interface JobSummary {
  job_id: string;
  topic: string;
  style: StyleType;
  aspect_ratio: AspectRatioType;
  target_duration: number;
  simulation_mode: boolean;
  require_approval?: boolean;
  priority?: "normal" | "high";
  created_via?: "web" | "zalo";
  created_at?: number;
  completed_at?: number | null;
  status: JobStatus;
  is_meeting?: boolean;
  overall_progress: number;
  active_agent: AgentId | null;
  handoff: { from: AgentId; to: AgentId; label: string } | null;
  agents: Record<AgentId, AgentRuntimeState>;
  characters: CharacterProfile[];
  scenes: SceneSpec[];
  bgm_url?: string | null;
  subtitle_url?: string | null;
  video_url?: string | null;
  preview_mobile_url?: string | null;
  final_duration?: number | null;
  video_specs: Record<string, unknown>;
  qa_report: Record<string, unknown>;
  publishing_kit?: {
    titles?: string[];
    seo_description?: string;
    hashtags?: string[];
    thumbnail_url?: string;
  };
  rejection_reason?: string | null;
  error?: string | null;
}

export interface DepartmentMetric {
  id: DepartmentId;
  name: string;
  provider: string;
  load_percent: number;
  quota_remaining: number;
  color: string;
}

export interface HealthInfo {
  status: string;
  ffmpeg_available: boolean;
  llm_configured: boolean;
  llm_provider: string;
  tts_provider: string;
  zalo_connected?: boolean;
}

export interface ActivityItem {
  id: string;
  timestamp: number;
  category: "pipeline" | "approval" | "zalo" | "system";
  message: string;
  job_id?: string | null;
}

export interface OverviewData {
  kpis: {
    total_videos: number;
    running_jobs: number;
    pending_approvals: number;
    avg_duration_sec: number;
    zalo_connected: boolean;
    daily_report_time: string;
    cpu_percent: number;
    ram_percent: number;
    api_quota_remaining: number;
  };
  department_metrics?: DepartmentMetric[];
  activities: ActivityItem[];
  jobs: JobSummary[];
}

export interface StudioSettings {
  zalo_oa_access_token: string;
  zalo_webhook_secret: string;
  zalo_admin_user_id: string;
  hf_token: string;
  gemini_api_key: string;
  openai_api_key: string;
  daily_report_time: string;
  public_studio_url: string;
  auto_notify_zalo: boolean;
}

export interface ZaloMessage {
  id: string;
  sender: "user" | "bot";
  text: string;
  timestamp: number;
  delivered_oa: boolean;
}

export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

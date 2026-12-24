from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field


StyleType = Literal["papercraft_3d", "fairy_tale_3d", "cozy_anime", "flat_cartoon", "mystery_noir", "cyberpunk_2d"]
GenreType = Literal[
    "healing_philosophy",
    "urban_mystery",
    "modern_fable",
    "humanist_scifi",
    "hidden_history",
]
AspectRatioType = Literal["9:16", "16:9", "1:1"]
AgentId = Literal["showrunner", "art_designer", "voice_director", "animator", "render_qa"]
AgentStatus = Literal["idle", "working", "handoff", "done", "error"]
FramingMode = Literal["character_center", "character_corner_with_scenery", "broll_fullscreen"]
BgmMood = Literal["calm", "mystery", "intense", "emotional"]
JobStatus = Literal[
    "queued",
    "running",
    "paused",
    "awaiting_script_approval",
    "awaiting_video_approval",
    "completed",
    "rejected",
    "cancelled",
    "failed",
]


class ProductionRequest(BaseModel):
    topic: str = Field(..., min_length=3, max_length=500)
    style: StyleType = "papercraft_3d"
    genre: GenreType = "healing_philosophy"
    aspect_ratio: AspectRatioType = "9:16"
    target_duration: int = Field(default=120, ge=60, le=180)  # 1 to 3 minutes ("Ít nhưng Chất")
    simulation_mode: bool = True
    fps: int = Field(default=30, ge=24, le=30)
    require_approval: bool = False
    priority: Literal["normal", "high"] = "normal"
    created_via: Literal["web", "zalo"] = "web"
    custom_script: Optional[str] = None
    series_id: Optional[str] = None


class CharacterProfile(BaseModel):
    character_id: str
    name: str
    role: str
    palette: Dict[str, str]
    voice: str
    expressions: Dict[str, str] = Field(default_factory=dict)


class SceneSpec(BaseModel):
    scene_id: int
    chapter: str
    duration: float
    background_theme: str
    background_prompt: str
    character_id: str
    character_name: str
    character_pose: Literal["happy", "sad", "shocked", "talking", "determined", "thinking"]
    dialogue_vi: str
    dialogue_en: str
    camera_motion: Literal["zoom_in", "zoom_out", "pan_left", "pan_right", "static_drift"]
    sfx: Literal["whoosh", "sparkle", "heartbeat", "chime", "rain", "footsteps", "dramatic_hit", "none"]
    voice_emotion: str = "neutral"
    framing_mode: FramingMode = "character_center"
    bgm_mood: BgmMood = "calm"
    background_url: Optional[str] = None
    character_url: Optional[str] = None
    audio_url: Optional[str] = None
    actual_duration: Optional[float] = None
    use_ai_fullframe: bool = False
    clip_rendered: bool = False


class AgentRuntimeState(BaseModel):
    agent_id: AgentId
    name: str
    role: str
    status: AgentStatus = "idle"
    progress: float = 0.0
    thought: str = "Sẵn sàng nhận nhiệm vụ..."
    logs: List[str] = Field(default_factory=list)
    output_summary: Dict[str, Any] = Field(default_factory=dict)


class JobSummary(BaseModel):
    job_id: str
    topic: str
    style: StyleType
    aspect_ratio: AspectRatioType
    target_duration: int
    simulation_mode: bool
    require_approval: bool = False
    priority: Literal["normal", "high"] = "normal"
    created_via: Literal["web", "zalo"] = "web"
    custom_script: Optional[str] = None
    series_id: Optional[str] = None
    created_at: float = 0.0
    completed_at: Optional[float] = None
    status: JobStatus = "queued"
    is_meeting: bool = False
    overall_progress: float = 0.0
    active_agent: Optional[AgentId] = None
    handoff: Optional[Dict[str, str]] = None
    agents: Dict[AgentId, AgentRuntimeState]
    characters: List[CharacterProfile] = Field(default_factory=list)
    scenes: List[SceneSpec] = Field(default_factory=list)
    bgm_url: Optional[str] = None
    subtitle_url: Optional[str] = None
    video_url: Optional[str] = None
    preview_mobile_url: Optional[str] = None
    final_duration: Optional[float] = None
    video_specs: Dict[str, Any] = Field(default_factory=dict)
    qa_report: Dict[str, Any] = Field(default_factory=dict)
    publishing_kit: Dict[str, Any] = Field(default_factory=dict)
    color_bible: Dict[str, str] = Field(default_factory=dict)
    rejection_reason: Optional[str] = None
    error: Optional[str] = None

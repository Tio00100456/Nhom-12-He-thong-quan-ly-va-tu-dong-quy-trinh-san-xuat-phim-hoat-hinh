import { AgentId, DepartmentId } from "@/types/studio";

export type SeasonType = "spring" | "summer" | "autumn" | "winter";
export type WeatherType = "sunny" | "rain" | "snow";
export type TimeOfDayType = "dawn" | "day" | "sunset" | "night";
export type FestiveEventType = "none" | "christmas" | "tet" | "halloween" | "mid_autumn";

export interface CampusEnvironmentState {
  season: SeasonType;
  weather: WeatherType;
  timeOfDay: TimeOfDayType;
  event: FestiveEventType;
  autoRealtime: boolean;
}

export function detectRealtimeEnvironment(): CampusEnvironmentState {
  const now = new Date();
  const month = now.getMonth() + 1;
  const day = now.getDate();
  const hour = now.getHours();

  let season: SeasonType = "summer";
  if (month >= 2 && month <= 4) season = "spring";
  else if (month >= 5 && month <= 7) season = "summer";
  else if (month >= 8 && month <= 10) season = "autumn";
  else season = "winter";

  let timeOfDay: TimeOfDayType = "day";
  if (hour >= 5 && hour < 7) timeOfDay = "dawn";
  else if (hour >= 7 && hour < 17) timeOfDay = "day";
  else if (hour >= 17 && hour < 19) timeOfDay = "sunset";
  else timeOfDay = "night";

  let event: FestiveEventType = "none";
  if (month === 12 && day >= 10) event = "christmas";
  else if (month === 1 || (month === 2 && day <= 15)) event = "tet";
  else if (month === 10 && day >= 20) event = "halloween";
  else if (month === 9 && day >= 10 && day <= 25) event = "mid_autumn";

  const weather: WeatherType =
    season === "winter" && event === "christmas" ? "snow" : "sunny";

  return { season, weather, timeOfDay, event, autoRealtime: true };
}

export type CampusZoneId =
  | DepartmentId
  | "executive_suite"
  | "boardroom"
  | "lounge_zone";

export interface CampusZoneConfig {
  id: CampusZoneId;
  nameVi: string;
  shortVi: string;
  subtitle: string;
  color: string;
  center: [number, number, number];
  rugSize: [number, number];
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
}

// Expanded 1.5x+ Spacious Floorplan (26.4 x 20.8) with wide corridors!
export const CAMPUS_ZONES: CampusZoneConfig[] = [
  {
    id: "executive_suite",
    nameVi: "Ban Điều Hành (GĐ Thân Thành Đạt & PGĐ Đỗ Đặng Thành)",
    shortVi: "Ban Giám Đốc",
    subtitle: "CEO & VP Suite",
    color: "#F59E0B",
    center: [0, 0, -7.8],
    rugSize: [12.0, 3.8],
    cameraPos: [0, 8.8, 1.5],
    cameraTarget: [0, 1.0, -7.8],
  },
  {
    id: "boardroom",
    nameVi: "Phòng Họp Chiến Lược (Boardroom)",
    shortVi: "Phòng Họp",
    subtitle: "Họp định hướng 3 hồi",
    color: "#38BDF8",
    center: [0, 0, -1.6],
    rugSize: [6.4, 4.2],
    cameraPos: [7.0, 7.2, 5.2],
    cameraTarget: [0, 0.9, -1.6],
  },
  {
    id: "content_script",
    nameVi: "Phòng Nội Dung & Kịch Bản (3 NS)",
    shortVi: "Phòng Kịch Bản",
    subtitle: "Scriptwriter • Hook • Song ngữ",
    color: "#F97316",
    center: [-9.2, 0, -2.4],
    rugSize: [6.0, 5.0],
    cameraPos: [-2.5, 7.6, 4.8],
    cameraTarget: [-9.2, 0.9, -2.4],
  },
  {
    id: "art_visual",
    nameVi: "Phòng Mỹ Thuật & Tạo Hình (3 NS)",
    shortVi: "Phòng Mỹ Thuật",
    subtitle: "Art Director • Nhân vật • B-Roll",
    color: "#EC4899",
    center: [-9.2, 0, 4.8],
    rugSize: [6.0, 5.0],
    cameraPos: [-2.5, 7.6, 11.8],
    cameraTarget: [-9.2, 0.9, 4.8],
  },
  {
    id: "audio_voice",
    nameVi: "Phòng Âm Thanh & Lồng Tiếng (2 NS)",
    shortVi: "Phòng Âm Thanh",
    subtitle: "Edge-TTS • BGM & SFX",
    color: "#0EA5E9",
    center: [9.2, 0, -2.4],
    rugSize: [6.0, 5.0],
    cameraPos: [15.5, 7.6, 4.8],
    cameraTarget: [9.2, 0.9, -2.4],
  },
  {
    id: "post_production",
    nameVi: "Phòng Dựng Phim & Hậu Kỳ (3 NS)",
    shortVi: "Phòng Hậu Kỳ",
    subtitle: "Compositor • FFmpeg • QA",
    color: "#A855F7",
    center: [9.2, 0, 4.8],
    rugSize: [6.0, 5.0],
    cameraPos: [15.5, 7.6, 11.8],
    cameraTarget: [9.2, 0.9, 4.8],
  },
  {
    id: "lounge_zone",
    nameVi: "Khu Pantry & Giải Trí (Arcade & Lounge)",
    shortVi: "Pantry & Chill",
    subtitle: "Arcade • Cà phê • Xả stress",
    color: "#10B981",
    center: [0, 0, 6.4],
    rugSize: [6.8, 4.6],
    cameraPos: [6.8, 6.8, 13.4],
    cameraTarget: [0, 0.8, 6.4],
  },
];

export interface StaffMemberConfig {
  id: string;
  name: string;
  roleVi: string;
  skillBadge: string;
  zone: CampusZoneId;
  linkedAgent: AgentId | "executive";
  isLead?: boolean;
  isExecutive?: boolean;
  position: [number, number, number];
  doorWaypoint: [number, number, number]; // Hallway junction outside their room!
  meetingSeat?: [number, number, number];
  meetingLine?: string;
  loungeSpot: [number, number, number];
  loungeLine: string;
  workBanter: string[];
  accent: string;
  shirt: string;
  hair: string;
  hat?: string;
  iconType: "disk" | "palette" | "note" | "reel" | "clapper";
  pointsPerTick: number;
}

export const STAFF_ROSTER: StaffMemberConfig[] = [
  // === EXECUTIVE SUITE (2) ===
  {
    id: "ceo_dat",
    name: "GĐ. Thân Thành Đạt",
    roleVi: "Giám Đốc Điều Hành (CEO)",
    skillBadge: "CEO • Chiến lược",
    zone: "executive_suite",
    linkedAgent: "executive",
    isExecutive: true,
    isLead: true,
    position: [-3.2, 0, -7.8],
    doorWaypoint: [-3.2, 0, -4.9],
    meetingSeat: [-1.8, 0, -1.6],
    meetingLine: "Chốt mạch truyện 3 hồi thống nhất & cuốn hút!",
    loungeSpot: [-2.0, 0, 5.8],
    loungeLine: "Anh em làm tốt lắm, uống cà phê nào!",
    workBanter: ["Đang duyệt chiến lược kênh...", "Kiểm tra KPI toàn công ty!"],
    accent: "#F59E0B",
    shirt: "#1E293B",
    hair: "#0F172A",
    hat: "#FACC15",
    iconType: "clapper",
    pointsPerTick: 25,
  },
  {
    id: "vp_thanh",
    name: "PGĐ. Đỗ Đặng Thành",
    roleVi: "Phó Giám Đốc Điều Phối (VP)",
    skillBadge: "VP • Kiểm duyệt QA",
    zone: "executive_suite",
    linkedAgent: "executive",
    isExecutive: true,
    isLead: true,
    position: [3.2, 0, -7.8],
    doorWaypoint: [3.2, 0, -4.9],
    meetingSeat: [1.8, 0, -1.6],
    meetingLine: "Các phòng ban bám sát tiến độ & QA 1080p nhé!",
    loungeSpot: [2.0, 0, 5.8],
    loungeLine: "Tiến độ hôm nay vượt chỉ tiêu rồi!",
    workBanter: ["Đang điều phối 4 phòng ban...", "Kiểm tra cổng phê duyệt HITL..."],
    accent: "#38BDF8",
    shirt: "#0F172A",
    hair: "#334155",
    iconType: "disk",
    pointsPerTick: 20,
  },

  // === PHÒNG NỘI DUNG & KỊCH BẢN (3) ===
  {
    id: "content_lead",
    name: "TP. Biên Kịch",
    roleVi: "Trưởng phòng Nội Dung",
    skillBadge: "3-Act Storyteller",
    zone: "content_script",
    linkedAgent: "showrunner",
    isLead: true,
    position: [-9.2, 0, -3.9],
    doorWaypoint: [-4.6, 0, -2.4],
    meetingSeat: [-0.9, 0, -2.6],
    meetingLine: "Em viết mạch truyện 3 hồi trọn vẹn từ đầu đến cuối!",
    loungeSpot: [-2.4, 0, 6.8],
    loungeLine: "Nghỉ tay tìm cảm hứng tập mới!",
    workBanter: ["Chốt cấu trúc 3 hồi mạch lạc!", "Đảm bảo kết thúc trọn vẹn!"],
    accent: "#F97316",
    shirt: "#F59E0B",
    hair: "#1E293B",
    iconType: "disk",
    pointsPerTick: 12,
  },
  {
    id: "content_hook",
    name: "CV. Sáng Tạo Hook",
    roleVi: "Chuyên viên Giữ Chân",
    skillBadge: "Viral Hook 3s",
    zone: "content_script",
    linkedAgent: "showrunner",
    position: [-10.7, 0, -1.2],
    doorWaypoint: [-4.6, 0, -2.4],
    loungeSpot: [-1.2, 0, 7.1],
    loungeLine: "Chơi game thùng xả stress nào!",
    workBanter: ["Viết câu mở đầu gây tò mò 3 giây đầu!", "Chuyển góc quay B-Roll cảnh này!"],
    accent: "#FB923C",
    shirt: "#EA580C",
    hair: "#451A03",
    iconType: "disk",
    pointsPerTick: 10,
  },
  {
    id: "content_sub",
    name: "BTV. Song Ngữ",
    roleVi: "Biên tập Thoại Việt–Anh",
    skillBadge: "Bilingual VI-EN",
    zone: "content_script",
    linkedAgent: "showrunner",
    position: [-7.6, 0, -1.2],
    doorWaypoint: [-4.6, 0, -2.4],
    loungeSpot: [0.0, 0, 7.2],
    loungeLine: "Pha tách trà sữa nạp năng lượng!",
    workBanter: ["Đang trau chuốt phụ đề tiếng Anh...", "Khớp độ dài thoại 5 giây/cảnh!"],
    accent: "#FBBF24",
    shirt: "#D97706",
    hair: "#312E81",
    iconType: "disk",
    pointsPerTick: 10,
  },

  // === PHÒNG MỸ THUẬT & TẠO HÌNH (3) ===
  {
    id: "art_lead",
    name: "TP. Art Director",
    roleVi: "Trưởng phòng Mỹ Thuật",
    skillBadge: "HF Prompt Master",
    zone: "art_visual",
    linkedAgent: "art_designer",
    isLead: true,
    position: [-9.2, 0, 3.3],
    doorWaypoint: [-4.6, 0, 4.8],
    meetingSeat: [0.9, 0, -2.6],
    meetingLine: "Phòng Mỹ Thuật đảm bảo 100% nhất quán nhân vật!",
    loungeSpot: [1.1, 0, 7.1],
    loungeLine: "Vẽ xong bối cảnh rồi, nghỉ ngơi thôi!",
    workBanter: ["Đồng bộ bảng màu phong cách 2D!", "Kiểm tra prompt bối cảnh..."],
    accent: "#EC4899",
    shirt: "#DB2777",
    hair: "#581C87",
    hat: "#F472B6",
    iconType: "palette",
    pointsPerTick: 15,
  },
  {
    id: "art_char",
    name: "Họa Sĩ Nhân Vật",
    roleVi: "Biểu cảm & Khẩu hình",
    skillBadge: "2D Character Rig",
    zone: "art_visual",
    linkedAgent: "art_designer",
    position: [-10.7, 0, 6.0],
    doorWaypoint: [-4.6, 0, 4.8],
    loungeSpot: [-2.2, 0, 5.2],
    loungeLine: "Phá đảo kỷ lục máy Arcade!",
    workBanter: ["Vẽ 6 biểu cảm + 4 khẩu hình nhép miệng!", "Thêm ánh mắt lấp lánh cho nhân vật!"],
    accent: "#F472B6",
    shirt: "#BE185D",
    hair: "#1E1B4B",
    iconType: "palette",
    pointsPerTick: 12,
  },
  {
    id: "art_bg",
    name: "CV. Bối Cảnh B-Roll",
    roleVi: "Cảnh rộng & Ánh sáng",
    skillBadge: "Scenery & B-Roll",
    zone: "art_visual",
    linkedAgent: "art_designer",
    position: [-7.6, 0, 6.0],
    doorWaypoint: [-4.6, 0, 4.8],
    loungeSpot: [2.3, 0, 6.9],
    loungeLine: "Nước máy bán tự động mát quá!",
    workBanter: ["Đang dựng bối cảnh overscan Ken Burns!", "Tăng chiều sâu ánh sáng B-Roll!"],
    accent: "#E879F9",
    shirt: "#9D174D",
    hair: "#0F172A",
    iconType: "palette",
    pointsPerTick: 12,
  },

  // === PHÒNG ÂM THANH & LỒNG TIẾNG (2) ===
  {
    id: "audio_voice",
    name: "ĐD. Giọng Đọc",
    roleVi: "Đạo diễn Lồng Tiếng",
    skillBadge: "Edge-TTS Neural",
    zone: "audio_voice",
    linkedAgent: "voice_director",
    isLead: true,
    position: [7.9, 0, -2.4],
    doorWaypoint: [4.6, 0, -2.4],
    meetingSeat: [-0.9, 0, -0.5],
    meetingLine: "Em lo giọng lồng tiếng đa cảm xúc & BGM theo hồi!",
    loungeSpot: [0.6, 0, 5.3],
    loungeLine: "Giữ giọng bằng nước ấm nào!",
    workBanter: ["Thu âm giọng Minh & Linh cực truyền cảm!", "Đo biên độ 10Hz cho lip-sync!"],
    accent: "#38BDF8",
    shirt: "#0284C7",
    hair: "#0F172A",
    hat: "#38BDF8",
    iconType: "note",
    pointsPerTick: 14,
  },
  {
    id: "audio_bgm",
    name: "KS. Phối Khí BGM",
    roleVi: "Nhạc nền & SFX Ducking",
    skillBadge: "Mood BGM • SFX",
    zone: "audio_voice",
    linkedAgent: "voice_director",
    position: [10.5, 0, -2.4],
    doorWaypoint: [4.6, 0, -2.4],
    loungeSpot: [-0.6, 0, 5.3],
    loungeLine: "Nghe nhạc lo-fi thư giãn xíu!",
    workBanter: ["Chuyển nhạc calm -> intense mượt mà!", "Căn chỉnh Auto-Ducking -14dB!"],
    accent: "#22D3EE",
    shirt: "#0369A1",
    hair: "#334155",
    iconType: "note",
    pointsPerTick: 12,
  },

  // === PHÒNG DỰNG PHIM & HẬU KỲ (3) ===
  {
    id: "post_comp",
    name: "CV. Compositor",
    roleVi: "Ghép lớp & Lip-Sync",
    skillBadge: "Pillow • Lip-Sync",
    zone: "post_production",
    linkedAgent: "animator",
    isLead: true,
    position: [9.2, 0, 3.3],
    doorWaypoint: [4.6, 0, 4.8],
    meetingSeat: [0.9, 0, -0.5],
    meetingLine: "Phòng Hậu Kỳ sẵn sàng Chunked Render 1080p & 480p!",
    loungeSpot: [1.6, 0, 5.2],
    loungeLine: "Xong 100% lip-sync, xả hơi thôi!",
    workBanter: ["Luân phiên 3 góc quay giữ nhịp phim!", "Burn phụ đề ASS Việt–Anh siêu nét!"],
    accent: "#A855F7",
    shirt: "#7C3AED",
    hair: "#312E81",
    iconType: "reel",
    pointsPerTick: 15,
  },
  {
    id: "post_render",
    name: "KS. Render FFmpeg",
    roleVi: "Xuất phim 3–10 Phút",
    skillBadge: "FFmpeg Chunked",
    zone: "post_production",
    linkedAgent: "render_qa",
    position: [7.6, 0, 6.0],
    doorWaypoint: [4.6, 0, 4.8],
    loungeSpot: [-1.4, 0, 6.1],
    loungeLine: "CPU hạ nhiệt rồi, làm ván game!",
    workBanter: ["Đang chạy FFmpeg Chunked Rendering!", "Xuất bản nén Mobile 480p cho Zalo!"],
    accent: "#10B981",
    shirt: "#059669",
    hair: "#1E293B",
    hat: "#34D399",
    iconType: "clapper",
    pointsPerTick: 18,
  },
  {
    id: "post_qa",
    name: "CV. QA & Thumbnail",
    roleVi: "Kiểm duyệt & SEO Kit",
    skillBadge: "QA • Publishing Kit",
    zone: "post_production",
    linkedAgent: "render_qa",
    position: [10.7, 0, 6.0],
    doorWaypoint: [4.6, 0, 4.8],
    loungeSpot: [1.4, 0, 6.1],
    loungeLine: "Thumbnail đợt này đẹp xuất sắc!",
    workBanter: ["Thiết kế Thumbnail PNG gắn chữ nổi!", "Xuất 3 tiêu đề & mô tả chuẩn SEO!"],
    accent: "#34D399",
    shirt: "#047857",
    hair: "#475569",
    iconType: "clapper",
    pointsPerTick: 16,
  },
];

// Wide Isometric 45-degree overview of the 1.5x Expanded Urban Corporate HQ
export const DEFAULT_CAMERA_POS: [number, number, number] = [25.5, 21.5, 25.5];
export const DEFAULT_CAMERA_TARGET: [number, number, number] = [0.0, 0.4, 0.0];

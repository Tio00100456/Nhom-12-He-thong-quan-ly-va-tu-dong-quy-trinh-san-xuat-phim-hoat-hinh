import * as THREE from "three";
import { SeasonType } from "./studioLayout";

function makeNearestTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  if (repeatX > 1 || repeatY > 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

/**
 * 1. Vertical Warm Wood Plank Floor Tileset (for the 4 Specialized Departments)
 */
export function createVerticalWoodPlankTexture(repX = 6, repY = 5): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext("2d")!;
  const tones = ["#DDA56A", "#CF9356", "#E4B179", "#C5874B"];
  for (let col = 0; col < 4; col++) {
    const x = col * 8;
    ctx.fillStyle = tones[col % tones.length];
    ctx.fillRect(x, 0, 8, 32);
    // Subtle vertical pixel wood grain
    ctx.fillStyle = "rgba(110, 62, 24, 0.18)";
    ctx.fillRect(x + 2, (col * 9) % 24, 1, 7);
    ctx.fillRect(x + 5, (col * 13 + 5) % 22, 1, 8);
    // Crisp dark plank seam
    ctx.fillStyle = "#8C5628";
    ctx.fillRect(x + 7, 0, 1, 32);
    // Staggered horizontal plank end joint
    const jy = (col * 11 + 6) % 28;
    ctx.fillRect(x, jy, 8, 1);
  }
  return makeNearestTexture(c, repX, repY);
}

/**
 * 2. Luxury Deep Navy Carpet Tileset (for CEO Thân Thành Đạt & VP Đỗ Đặng Thành Suites)
 */
export function createNavyCarpetTexture(repX = 6, repY = 3): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 16;
  c.height = 16;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#172A46";
  ctx.fillRect(0, 0, 16, 16);
  ctx.fillStyle = "#1E3A5F";
  for (let y = 0; y < 16; y += 2) {
    for (let x = (y % 4 === 0 ? 0 : 1); x < 16; x += 2) {
      ctx.fillRect(x, y, 1, 1);
    }
  }
  // Subtle executive diamond motif
  ctx.fillStyle = "#294D7A";
  ctx.fillRect(7, 3, 2, 1);
  ctx.fillRect(6, 4, 4, 1);
  ctx.fillRect(7, 5, 2, 1);
  ctx.fillRect(15, 11, 1, 2);
  ctx.fillRect(0, 11, 1, 2);
  return makeNearestTexture(c, repX, repY);
}

/**
 * 3. Boardroom Royal Blue Carpet Tileset
 */
export function createBlueCarpetTexture(repX = 4, repY = 3): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 16;
  c.height = 16;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#1D4ED8";
  ctx.fillRect(0, 0, 16, 16);
  ctx.fillStyle = "#2563EB";
  for (let y = 0; y < 16; y += 2) {
    for (let x = (y % 4 === 0 ? 0 : 1); x < 16; x += 2) {
      ctx.fillRect(x, y, 1, 1);
    }
  }
  ctx.fillStyle = "#1E40AF";
  ctx.fillRect(0, 15, 16, 1);
  ctx.fillRect(15, 0, 1, 16);
  return makeNearestTexture(c, repX, repY);
}

/**
 * 4. Pantry & Lounge Cream-White Diamond Checkered Ceramic Tile
 */
export function createCreamDiamondTileTexture(repX = 5, repY = 4): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 16;
  c.height = 16;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#FAF6EE";
  ctx.fillRect(0, 0, 16, 16);
  ctx.fillStyle = "#ECE3D2";
  ctx.fillRect(0, 0, 8, 8);
  ctx.fillRect(8, 8, 8, 8);
  // Crisp diamond center dot
  ctx.fillStyle = "#D5C7AE";
  ctx.fillRect(7, 7, 2, 2);
  ctx.fillRect(0, 0, 1, 1);
  ctx.fillRect(15, 0, 1, 1);
  ctx.fillRect(0, 15, 1, 1);
  ctx.fillRect(15, 15, 1, 1);
  // Subtle grout line
  ctx.fillStyle = "#DDD2BE";
  ctx.fillRect(0, 15, 16, 1);
  ctx.fillRect(15, 0, 1, 16);
  return makeNearestTexture(c, repX, repY);
}

export function createWallTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 16;
  c.height = 16;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#F4EEE3";
  ctx.fillRect(0, 0, 16, 16);
  ctx.fillStyle = "#E6DCCB";
  ctx.fillRect(0, 14, 16, 2);
  ctx.fillStyle = "#1E293B";
  ctx.fillRect(0, 0, 16, 1);
  return makeNearestTexture(c, 10, 1);
}

export function createGrassTexture(season: SeasonType): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 16;
  c.height = 16;
  const ctx = c.getContext("2d")!;
  const palettes: Record<SeasonType, [string, string, string]> = {
    spring: ["#4ADE80", "#22C55E", "#FBCFE8"],
    summer: ["#22C55E", "#16A34A", "#86EFAC"],
    autumn: ["#A3A042", "#8B8030", "#F59E0B"],
    winter: ["#E2E8F0", "#F8FAFC", "#CBD5E1"],
  };
  const [base, dot1, dot2] = palettes[season];
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 16, 16);
  ctx.fillStyle = dot1;
  ctx.fillRect(2, 3, 2, 2);
  ctx.fillRect(10, 11, 2, 2);
  ctx.fillStyle = dot2;
  ctx.fillRect(6, 7, 2, 1);
  ctx.fillRect(3, 13, 2, 1);
  return makeNearestTexture(c, 16, 16);
}

/**
 * Pixel-art wooden desk top texture with crisp #1E293B pixel border & wood grain
 */
export function createDeskTopTexture(darkExecutive = false): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 32;
  c.height = 16;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#1E293B";
  ctx.fillRect(0, 0, 32, 16);
  ctx.fillStyle = darkExecutive ? "#5C2D16" : "#C48342";
  ctx.fillRect(1, 1, 30, 14);
  ctx.fillStyle = darkExecutive ? "#4A2210" : "#B07034";
  ctx.fillRect(2, 4, 28, 1);
  ctx.fillRect(2, 10, 28, 1);
  // Highlight edge
  ctx.fillStyle = darkExecutive ? "#783B1E" : "#DCA060";
  ctx.fillRect(1, 1, 30, 1);
  return makeNearestTexture(c);
}


/**
 * Pixel-art Bookshelf front face (packed with colorful RPG books!)
 */
export function createBookshelfFaceTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 24;
  c.height = 32;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#1E293B";
  ctx.fillRect(0, 0, 24, 32);
  ctx.fillStyle = "#6B3E26";
  ctx.fillRect(1, 1, 22, 30);

  const colors = ["#EF4444", "#3B82F6", "#F59E0B", "#10B981", "#A855F7", "#EC4899", "#F8FAFC", "#0EA5E9"];
  const rows = [3, 12, 21];
  rows.forEach((ry, rIdx) => {
    ctx.fillStyle = "#2E1A11";
    ctx.fillRect(2, ry, 20, 7);
    let bx = 3;
    let i = rIdx * 3;
    while (bx < 20) {
      const bw = (i % 2) + 2;
      const bh = 5 + (i % 2);
      ctx.fillStyle = colors[i % colors.length];
      ctx.fillRect(bx, ry + (7 - bh), bw, bh);
      ctx.fillStyle = "rgba(0,0,0,0.22)";
      ctx.fillRect(bx + bw - 1, ry + (7 - bh), 1, bh);
      bx += bw + 1;
      i++;
    }
  });
  return makeNearestTexture(c);
}


/**
 * Framed Pixel Landscape Painting (for Executive Suite & Boardroom walls)
 */
export function createPaintingTexture(variant: "mountain" | "sunset" | "sea"): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 24;
  c.height = 16;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#1E293B";
  ctx.fillRect(0, 0, 24, 16);
  ctx.fillStyle = "#92400E";
  ctx.fillRect(1, 1, 22, 14);

  if (variant === "mountain") {
    ctx.fillStyle = "#7DD3FC";
    ctx.fillRect(2, 2, 20, 7);
    ctx.fillStyle = "#FEF08A";
    ctx.fillRect(17, 3, 3, 3);
    ctx.fillStyle = "#475569";
    ctx.fillRect(4, 6, 8, 5);
    ctx.fillRect(11, 5, 8, 6);
    ctx.fillStyle = "#F8FAFC";
    ctx.fillRect(6, 6, 4, 2);
    ctx.fillRect(13, 5, 4, 2);
    ctx.fillStyle = "#22C55E";
    ctx.fillRect(2, 10, 20, 4);
  } else if (variant === "sunset") {
    ctx.fillStyle = "#F97316";
    ctx.fillRect(2, 2, 20, 5);
    ctx.fillStyle = "#FACC15";
    ctx.fillRect(2, 7, 20, 3);
    ctx.fillStyle = "#FFFBEB";
    ctx.fillRect(10, 6, 4, 4);
    ctx.fillStyle = "#1E3A8A";
    ctx.fillRect(2, 10, 20, 4);
  } else {
    ctx.fillStyle = "#BAE6FD";
    ctx.fillRect(2, 2, 20, 6);
    ctx.fillStyle = "#0284C7";
    ctx.fillRect(2, 8, 20, 6);
    ctx.fillStyle = "#FDE68A";
    ctx.fillRect(2, 12, 20, 2);
  }
  return makeNearestTexture(c);
}


/**
 * Detailed Pixel Vending Machine front (colorful drink cans + lit display)
 */
export function createVendingFrontTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 20;
  c.height = 32;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#1E293B";
  ctx.fillRect(0, 0, 20, 32);
  ctx.fillStyle = "#DC2626";
  ctx.fillRect(1, 1, 18, 30);
  // Glass window
  ctx.fillStyle = "#E0F2FE";
  ctx.fillRect(3, 3, 11, 15);
  // 3 rows of colorful cans
  const rowCols = [
    ["#EF4444", "#F59E0B", "#3B82F6", "#10B981"],
    ["#EC4899", "#22C55E", "#FACC15", "#0EA5E9"],
    ["#A855F7", "#F97316", "#14B8A6", "#EF4444"],
  ];
  rowCols.forEach((cols, r) => {
    const y = 5 + r * 4;
    ctx.fillStyle = "#64748B";
    ctx.fillRect(3, y + 2, 11, 1);
    cols.forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.fillRect(4 + i * 2 + (i > 1 ? 1 : 0), y, 2, 2);
    });
  });
  // Keypad / coin panel
  ctx.fillStyle = "#1E293B";
  ctx.fillRect(15, 7, 3, 8);
  ctx.fillStyle = "#38BDF8";
  ctx.fillRect(16, 8, 1, 2);
  // Pickup bin
  ctx.fillStyle = "#0F172A";
  ctx.fillRect(3, 22, 14, 6);
  ctx.fillStyle = "#334155";
  ctx.fillRect(4, 23, 12, 2);
  return makeNearestTexture(c);
}


/**
 * Pixel Cardboard Storage Box texture
 */
export function createCardboardBoxTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 16;
  c.height = 16;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#1E293B";
  ctx.fillRect(0, 0, 16, 16);
  ctx.fillStyle = "#D4A373";
  ctx.fillRect(1, 1, 14, 14);
  ctx.fillStyle = "#BC8A5F";
  ctx.fillRect(1, 11, 14, 4);
  // Tape strip
  ctx.fillStyle = "#FEF3C7";
  ctx.fillRect(6, 1, 4, 5);
  return makeNearestTexture(c);
}


/**
 * Pixel Round Wall Clock texture
 */
export function createWallClockTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 16;
  c.height = 16;
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, 16, 16);
  ctx.fillStyle = "#1E293B";
  ctx.fillRect(4, 1, 8, 14);
  ctx.fillRect(1, 4, 14, 8);
  ctx.fillRect(2, 2, 12, 12);
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(4, 3, 8, 10);
  ctx.fillRect(3, 4, 10, 8);
  // Clock hands
  ctx.fillStyle = "#1E293B";
  ctx.fillRect(7, 4, 2, 5);
  ctx.fillRect(7, 7, 5, 2);
  ctx.fillStyle = "#EF4444";
  ctx.fillRect(7, 7, 2, 2);
  return makeNearestTexture(c);
}


export type ChibiAnimFrame =
  | "idle"
  | "type"
  | "walk1"
  | "walk2"
  | "celebrate"
  | "receiving_salary";

/**
 * 24x32 HD-2D Top-Down RPG Chibi Pixel Art Sprite:
 * - 1:1 Big-head-to-body chibi ratio
 * - Crisp 1px #1E293B outline
 * - 2-layer RPG eyes with white sparkle highlight
 * - 4 distinct animation states (idle/type, walk1/walk2, celebrate) + Santa Hat mode!
 */
export function createChibi24x32Texture(opts: {
  hair: string;
  shirt: string;
  accent: string;
  pants?: string;
  hat?: string;
  santaHat?: boolean;
  skin?: string;
  frame: ChibiAnimFrame;
}): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 24;
  c.height = 32;
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, 24, 32);

  const px = (x: number, y: number, w: number, h: number, col: string) => {
    ctx.fillStyle = col;
    ctx.fillRect(x, y, w, h);
  };

  const out = "#1E293B";
  const skin = opts.skin || "#FFE2C4";
  const skinShade = "#F5C6A5";
  const blush = "#F9A8D4";
  const pants = opts.pants || "#334155";
  const dy =
    opts.frame === "type" ||
    opts.frame === "celebrate" ||
    opts.frame === "receiving_salary"
      ? -1
      : 0;

  // === BIG CHIBI HEAD (14px wide x 14px tall) ===
  // Outer 1px outline
  px(6, 3 + dy, 12, 1, out);
  px(5, 4 + dy, 14, 1, out);
  px(4, 5 + dy, 16, 11, out);
  px(5, 16 + dy, 14, 1, out);

  // Hair volume
  px(6, 4 + dy, 12, 4, opts.hair);
  px(5, 5 + dy, 14, 4, opts.hair);
  px(5, 9 + dy, 2, 6, opts.hair);
  px(17, 9 + dy, 2, 6, opts.hair);
  // Subtle hair highlight
  px(7, 5 + dy, 4, 1, "rgba(255,255,255,0.22)");

  // Festive Santa Hat or Role Hat
  if (opts.santaHat) {
    px(6, 1 + dy, 10, 3, "#DC2626");
    px(5, 3 + dy, 14, 2, "#FFFFFF");
    px(16, 1 + dy, 3, 3, "#FFFFFF");
    px(6, 0 + dy, 10, 1, out);
  } else if (opts.hat) {
    px(6, 2 + dy, 12, 2, opts.hat);
    px(5, 3 + dy, 14, 1, opts.hat);
    px(6, 1 + dy, 12, 1, out);
  }

  // Face fill + chin shade
  px(7, 8 + dy, 10, 8, skin);
  px(6, 10 + dy, 12, 5, skin);
  px(7, 15 + dy, 10, 1, skinShade);

  // Stylized bangs over forehead
  px(7, 8 + dy, 3, 2, opts.hair);
  px(11, 8 + dy, 2, 1, opts.hair);
  px(14, 8 + dy, 3, 2, opts.hair);

  // Eyes: joyful curved arc eyes (^ ^) during receiving_salary, 2-layer RPG eyes otherwise
  if (opts.frame === "receiving_salary") {
    // Left happy curved eye arc
    px(7, 12 + dy, 1, 1, out);
    px(8, 11 + dy, 2, 1, out);
    px(10, 12 + dy, 1, 1, out);
    // Right happy curved eye arc
    px(13, 12 + dy, 1, 1, out);
    px(14, 11 + dy, 2, 1, out);
    px(16, 12 + dy, 1, 1, out);
  } else {
    // Left eye
    px(7, 11 + dy, 3, 3, out);
    px(8, 12 + dy, 2, 2, "#1D4ED8");
    px(7, 11 + dy, 1, 1, "#FFFFFF");
    // Right eye
    px(14, 11 + dy, 3, 3, out);
    px(14, 12 + dy, 2, 2, "#1D4ED8");
    px(14, 11 + dy, 1, 1, "#FFFFFF");
  }

  // Cute pink blush (extra bright on payday!)
  px(6, 14 + dy, 2, 1, opts.frame === "receiving_salary" ? "#F472B6" : blush);
  px(16, 14 + dy, 2, 1, opts.frame === "receiving_salary" ? "#F472B6" : blush);

  // Mouth
  if (opts.frame === "receiving_salary") {
    px(10, 14 + dy, 4, 2, "#E11D48");
    px(11, 14 + dy, 2, 1, "#FFFFFF");
  } else if (opts.frame === "celebrate" || opts.frame === "type") {
    px(11, 14 + dy, 2, 2, "#E11D48");
  } else {
    px(11, 14 + dy, 2, 1, "#9A3412");
  }

  // === CHIBI TORSO & OUTFIT (1:1 ratio with head) ===
  px(6, 17 + dy, 12, 9, out);
  px(7, 18 + dy, 10, 7, opts.shirt);
  // Collar & tie / scarf accent
  px(10, 18 + dy, 4, 2, "#FFFFFF");
  px(11, 19 + dy, 2, 5, opts.accent);

  // === ARMS (State-driven animation!) ===
  if (opts.frame === "receiving_salary") {
    // Both arms raised straight overhead lifting the pixel cash stack!
    px(4, 9 + dy, 3, 9, out);
    px(5, 11 + dy, 2, 6, opts.shirt);
    px(5, 9 + dy, 2, 2, skin);
    px(17, 9 + dy, 3, 9, out);
    px(17, 11 + dy, 2, 6, opts.shirt);
    px(17, 9 + dy, 2, 2, skin);
  } else if (opts.frame === "celebrate") {
    // Both arms raised high + celebration sparkles!
    px(3, 12 + dy, 3, 6, out);
    px(4, 13 + dy, 2, 4, opts.shirt);
    px(4, 11 + dy, 2, 2, skin);
    px(18, 12 + dy, 3, 6, out);
    px(18, 13 + dy, 2, 4, opts.shirt);
    px(18, 11 + dy, 2, 2, skin);
    // Gold celebration stars
    px(2, 8 + dy, 2, 2, "#FDE047");
    px(20, 8 + dy, 2, 2, "#FDE047");
  } else if (opts.frame === "type") {
    // Fast typing raised forearms
    px(4, 17 + dy, 3, 5, out);
    px(5, 18 + dy, 2, 3, opts.shirt);
    px(4, 20 + dy, 2, 2, skin);
    px(17, 17 + dy, 3, 5, out);
    px(17, 18 + dy, 2, 3, opts.shirt);
    px(18, 20 + dy, 2, 2, skin);
  } else {
    // Relaxed / walking arms
    const lArmY = opts.frame === "walk1" ? 17 : 18;
    const rArmY = opts.frame === "walk2" ? 17 : 18;
    px(4, lArmY + dy, 3, 6, out);
    px(5, lArmY + 1 + dy, 2, 3, opts.shirt);
    px(5, lArmY + 4 + dy, 2, 2, skin);
    px(17, rArmY + dy, 3, 6, out);
    px(17, rArmY + 1 + dy, 2, 3, opts.shirt);
    px(17, rArmY + 4 + dy, 2, 2, skin);
  }

  // === LEGS & SHOES (4-frame walk cycle!) ===
  const leftLegY = opts.frame === "walk1" ? 25 : 26;
  const rightLegY = opts.frame === "walk2" ? 25 : 26;
  // Left leg
  px(7, leftLegY, 4, 5, out);
  px(8, leftLegY, 2, 3, pants);
  px(7, leftLegY + 3, 4, 2, "#0F172A");
  // Right leg
  px(13, rightLegY, 4, 5, out);
  px(14, rightLegY, 2, 3, pants);
  px(13, rightLegY + 3, 4, 2, "#0F172A");

  return makeNearestTexture(c);
}


export function createPixelFireTexture(frame: 0 | 1): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 12;
  c.height = 14;
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, 12, 14);
  const px = (x: number, y: number, w: number, h: number, col: string) => {
    ctx.fillStyle = col;
    ctx.fillRect(x, y, w, h);
  };
  const shift = frame === 0 ? 0 : 1;
  px(3, 6, 6, 7, "#EA580C");
  px(2, 8, 8, 5, "#DC2626");
  px(4 + shift, 3, 3, 4, "#F97316");
  px(5 - shift, 1, 2, 3, "#EF4444");
  px(1 + shift, 5, 2, 4, "#F97316");
  px(9 - shift, 5, 2, 4, "#F97316");
  px(4, 7, 4, 5, "#FACC15");
  px(5, 5, 2, 4, "#FDE047");
  px(5, 9, 2, 3, "#FEF9C3");
  return makeNearestTexture(c);
}


export function createPixelIconTexture(
  type: "disk" | "palette" | "note" | "reel" | "clapper"
): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 12;
  c.height = 12;
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, 12, 12);
  const px = (x: number, y: number, w: number, h: number, col: string) => {
    ctx.fillStyle = col;
    ctx.fillRect(x, y, w, h);
  };
  if (type === "disk") {
    px(1, 1, 10, 10, "#1E293B");
    px(2, 2, 8, 8, "#3B82F6");
    px(3, 2, 6, 3, "#E2E8F0");
    px(6, 2, 2, 2, "#334155");
    px(3, 6, 6, 3, "#FEF3C7");
  } else if (type === "palette") {
    px(2, 2, 8, 8, "#D97706");
    px(1, 4, 10, 4, "#F59E0B");
    px(3, 3, 2, 2, "#EF4444");
    px(6, 3, 2, 2, "#38BDF8");
    px(3, 6, 2, 2, "#10B981");
    px(7, 7, 2, 2, "#1E293B");
  } else if (type === "note") {
    px(4, 2, 6, 2, "#38BDF8");
    px(4, 3, 2, 6, "#38BDF8");
    px(8, 3, 2, 5, "#38BDF8");
    px(2, 7, 4, 3, "#0EA5E9");
    px(6, 6, 4, 3, "#0EA5E9");
    px(3, 8, 1, 1, "#E0F2FE");
    px(7, 7, 1, 1, "#E0F2FE");
  } else if (type === "reel") {
    px(1, 2, 10, 8, "#1E1B4B");
    px(2, 3, 8, 6, "#A855F7");
    px(2, 2, 1, 1, "#F8FAFC");
    px(5, 2, 2, 1, "#F8FAFC");
    px(9, 2, 1, 1, "#F8FAFC");
    px(2, 9, 1, 1, "#F8FAFC");
    px(5, 9, 2, 1, "#F8FAFC");
    px(9, 9, 1, 1, "#F8FAFC");
    px(4, 5, 4, 2, "#FEF08A");
  } else {
    px(1, 4, 10, 7, "#0F172A");
    px(2, 5, 8, 5, "#10B981");
    px(1, 2, 10, 2, "#F8FAFC");
    px(2, 2, 2, 2, "#0F172A");
    px(6, 2, 2, 2, "#0F172A");
    px(4, 6, 4, 2, "#ECFDF5");
  }
  return makeNearestTexture(c);
}


/**
 * Pure WebGL Crisp Retro Signboard / Nameplate / Dialogue Bubble Texture.
 * Eliminates @react-three/drei <Html> nested createRoot() unmount crashes in React 19!
 */
export function createPixelLabelTexture(opts: {
  title: string;
  subtitle?: string;
  bgColor: string;
  textColor?: string;
  borderColor?: string;
  maxWidthPx?: number;
}): { texture: THREE.CanvasTexture; aspect: number } {
  const c = document.createElement("canvas");
  const ctx = c.getContext("2d")!;
  const padX = 16;
  const padY = 8;
  const titleFont = "800 22px 'Segoe UI', system-ui, sans-serif";
  const subFont = "600 16px 'Consolas', monospace";

  ctx.font = titleFont;
  const titleText = opts.title.length > 34 ? opts.title.slice(0, 32) + "…" : opts.title;
  const tw = ctx.measureText(titleText).width;

  let sw = 0;
  const subText = opts.subtitle
    ? opts.subtitle.length > 38
      ? opts.subtitle.slice(0, 36) + "…"
      : opts.subtitle
    : "";
  if (subText) {
    ctx.font = subFont;
    sw = ctx.measureText(subText).width;
  }

  const w = Math.max(96, Math.min(opts.maxWidthPx ?? 460, Math.ceil(Math.max(tw, sw) + padX * 2 + 8)));
  const h = subText ? 64 : 42;
  c.width = w;
  c.height = h;

  // Hard pixel drop shadow
  ctx.fillStyle = opts.borderColor || "#1E293B";
  ctx.fillRect(4, 4, w - 4, h - 4);

  // Main bordered box
  ctx.fillStyle = opts.borderColor || "#1E293B";
  ctx.fillRect(0, 0, w - 4, h - 4);
  ctx.fillStyle = opts.bgColor;
  ctx.fillRect(3, 3, w - 10, h - 10);

  // Text
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = opts.textColor || "#0F172A";
  ctx.font = titleFont;
  ctx.fillText(titleText, (w - 4) / 2, subText ? 21 : (h - 4) / 2, w - padX);

  if (subText) {
    ctx.font = subFont;
    ctx.globalAlpha = 0.88;
    ctx.fillText(subText, (w - 4) / 2, 44, w - padX);
    ctx.globalAlpha = 1.0;
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return { texture: tex, aspect: w / h };
}

/**
 * 24x24 Pixel Art Cash Stack (for Payday Celebration):
 * Green banknotes with crisp 1px #1E293B outline, white center emblem,
 * golden yellow currency band in the middle, and soft drop shadow underneath.
 */
export function createPixelCashStackTexture(): THREE.CanvasTexture {
  const useOffscreen = typeof OffscreenCanvas !== "undefined";
  const c: HTMLCanvasElement | OffscreenCanvas = useOffscreen
    ? new OffscreenCanvas(24, 24)
    : Object.assign(document.createElement("canvas"), { width: 24, height: 24 });
  const ctx = c.getContext("2d") as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
  ctx.clearRect(0, 0, 24, 24);
  const px = (x: number, y: number, w: number, h: number, col: string) => {
    ctx.fillStyle = col;
    ctx.fillRect(x, y, w, h);
  };

  // Soft drop shadow beneath cash stack
  px(4, 20, 16, 2, "rgba(15, 23, 42, 0.32)");
  px(6, 22, 12, 1, "rgba(15, 23, 42, 0.18)");

  // Outer 1px #1E293B outline
  px(3, 5, 18, 14, "#1E293B");
  px(2, 6, 20, 12, "#1E293B");

  // Top banknote face (vibrant emerald green)
  px(4, 6, 16, 6, "#22C55E");
  px(5, 7, 14, 4, "#4ADE80");
  // Inner crisp white border detail & center symbol
  px(5, 7, 2, 1, "#DCFCE7");
  px(17, 7, 2, 1, "#DCFCE7");
  px(5, 10, 2, 1, "#DCFCE7");
  px(17, 10, 2, 1, "#DCFCE7");

  // Stacked banknote side layers (3D thickness!)
  px(4, 12, 16, 6, "#15803D");
  px(4, 13, 16, 1, "#86EFAC");
  px(4, 15, 16, 1, "#86EFAC");
  px(4, 17, 16, 1, "#166534");

  // Golden yellow strap wrapped vertically across the middle
  px(10, 5, 4, 14, "#1E293B");
  px(10, 6, 4, 6, "#FACC15");
  px(11, 7, 2, 4, "#FEF08A");
  px(10, 12, 4, 6, "#CA8A04");
  px(11, 13, 2, 4, "#EAB308");

  // White emblem / "$" spark on top center
  px(11, 8, 2, 2, "#FFFFFF");

  const tex = new THREE.CanvasTexture(c as unknown as HTMLCanvasElement);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** 12x12 Golden Pixel Coin & Star for Payday Particle Burst */
export function createPixelCoinTexture(kind: "coin" | "star"): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 12;
  c.height = 12;
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, 12, 12);
  const px = (x: number, y: number, w: number, h: number, col: string) => {
    ctx.fillStyle = col;
    ctx.fillRect(x, y, w, h);
  };
  if (kind === "coin") {
    px(3, 1, 6, 10, "#1E293B");
    px(2, 2, 8, 8, "#1E293B");
    px(3, 2, 6, 8, "#F59E0B");
    px(4, 3, 4, 6, "#FDE047");
    px(5, 4, 2, 4, "#FEF9C3");
  } else {
    px(5, 1, 2, 10, "#FACC15");
    px(1, 5, 10, 2, "#FACC15");
    px(3, 3, 6, 6, "#FDE047");
    px(5, 5, 2, 2, "#FFFFFF");
  }
  return makeNearestTexture(c);
}

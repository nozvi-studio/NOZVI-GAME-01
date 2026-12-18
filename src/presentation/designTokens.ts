export const COLOR_TOKENS = {
  /** Gradient trời bốn chặng, từ trên xuống dưới */
  sky: {
    stops: ['#1A2470', '#1E2A80', '#24307F', '#1B2563'],
    stopOffsets: [0, 0.45, 0.78, 1],
    nebulaBlue: '#7FB8FF',
    nebulaPink: '#FF9FD2',
    moonCore: '#FFF4D6',
    moonHalo: '#FFE3A3',
    starWhite: '#FFFFFF',
    starBlue: '#CFE6FF',
    starWarm: '#FFE8B8',
    /** Dải Ngân Hà nhiều lớp, từ ngoài vào lõi (ref: docs/ref/image copy.png) */
    cloud: {
      base: '#2A3CB4',
      mid: '#4A56D8',
      violet: '#8B5CE6',
      core: '#E9A4F0',
      hot: '#FFE6F6',
    },
  },
  board: {
    surfaceTop: '#1D3482',
    surfaceBottom: '#14215E',
    innerGlow: '#7DB7FF',
  },
  iceGlass: {
    primaryBorder: '#A9E3FF',
    bevelHighlight: '#CFEFFF',
    bevelShadow: '#3A5E78',
    buttonFillTop: '#3D5FC0',
    buttonFillBottom: '#1B2A72',
  },
  amberGold: {
    solidPrimary: '#FFC857',
    gridCoordinate: '#FFD27A',
    glowHighlight: '#FFE8A6',
  },
  text: {
    primary: '#FFFFFF',
    secondary: '#CFE3FF',
    onAmber: '#3A2300',
  },
  danger: {
    warningText: '#E65A5A',
    confirmBg: '#5A1A1A',
  },
  modal: {
    backdrop: '#050A1A',
  },
} as const;

export const COLOR_NUMBERS = {
  skyTop: 0x1a2470,
  skyBottom: 0x1b2563,
  boardSurfaceTop: 0x1d3482,
  boardSurfaceBottom: 0x14215e,
  navyBackdrop: 0x050a1a,
  icePrimary: 0xa9e3ff,
  iceHighlight: 0xcfefff,
  iceShadow: 0x3a5e78,
  buttonFillTop: 0x3d5fc0,
  buttonFillBottom: 0x1b2a72,
  amberSolid: 0xffc857,
  amberGlow: 0xffe8a6,
  gridFine: 0x9cc8ff,
  gridModule: 0xffd27a,
  gridDiagonal: 0x8fe0ff,
  gridTick: 0xffe3a0,
  jewelFaceNorth: 0xffeaa8,
  jewelFaceEast: 0xffd56e,
  jewelFaceSouth: 0xefa53a,
  jewelFaceWest: 0xf9bf4f,
  jewelOutline: 0xfff4cc,
  textPrimary: 0xffffff,
  textSecondary: 0xcfe3ff,
  dangerText: 0xe65a5a,
} as const;

/**
 * Hệ thống font CJK theo ngôn ngữ. Chữ Hán dùng chung mã Unicode nhưng mỗi ngôn ngữ vẽ
 * một kiểu glyph; trình duyệt lấy font đầu tiên có chữ đó, nên font của ngôn ngữ đang
 * dùng phải đứng trước (nếu không zh-CN sẽ bị vẽ bằng glyph Nhật trên máy có Yu Gothic).
 */
const CJK_FONTS = {
  ja: ["'Hiragino Sans'", "'Noto Sans CJK JP'", "'Yu Gothic'", "'Meiryo'"],
  ko: ["'Apple SD Gothic Neo'", "'Noto Sans CJK KR'", "'Malgun Gothic'"],
  zh: ["'PingFang SC'", "'Noto Sans CJK SC'", "'Microsoft YaHei'"],
} as const;

type CjkFamily = keyof typeof CJK_FONTS;

const CJK_ORDER: Readonly<Record<CjkFamily, readonly CjkFamily[]>> = {
  ja: ['ja', 'ko', 'zh'],
  ko: ['ko', 'ja', 'zh'],
  zh: ['zh', 'ja', 'ko'],
};

let cjkPrimary: CjkFamily = 'ja';

/** Chọn font CJK ưu tiên theo mã ngôn ngữ (gọi từ `i18n.ts` mỗi khi đổi ngôn ngữ). */
export function setFontLocale(locale: string): void {
  cjkPrimary = locale === 'zh-CN' ? 'zh' : locale === 'ko' ? 'ko' : 'ja';
}

const cjkStack = (): string => CJK_ORDER[cjkPrimary].flatMap((f) => CJK_FONTS[f]).join(', ');

export const TYPO_TOKENS = {
  fontFamily: {
    /**
     * Baloo 2 (bo tròn, casual) cho tiêu đề, modal title, hero title và nút chính.
     *
     * KHÔNG dùng Fredoka: Google Fonts chỉ phát hành Fredoka với subset hebrew,
     * latin và latin-ext — không có vietnamese. Dải U+1EA0–1EF1 (ạ ắ ầ ế ọ ụ ữ
     * ặ ừ …) rơi ra ngoài, nên "Bắt đầu" bị vẽ nửa Fredoka nửa font hệ thống.
     * Baloo 2 cùng chất bo tròn và có đủ bộ chữ tiếng Việt.
     * `tests/displayFontCoverage.test.ts` canh không cho lặp lại lỗi này.
     */
    get display(): string {
      return `'Baloo 2', ${cjkStack()}, -apple-system, sans-serif`;
    },
    get serif(): string {
      return `'Baloo 2', ${cjkStack()}, -apple-system, sans-serif`;
    },
    get sans(): string {
      return `'Be Vietnam Pro', ${cjkStack()}, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif`;
    },
    /** Tên level cần bộ glyph tiếng Việt và CJK đầy đủ, kể cả khi webfont chưa tải. */
    get levelTitle(): string {
      return `'Be Vietnam Pro', ${cjkStack()}, 'Segoe UI', Arial, sans-serif`;
    },
  },
  fontSize: {
    heroTitle: '60px',
    headerTitle: '52px',
    sectionHeader: '32px',
    modalTitle: '50px',
    bodyPrimary: '28px',
    buttonLabel: '26px',
    caption: '24px',
  },
} as const;

export const LAYOUT_TOKENS = {
  canvas: { width: 720, height: 1280 },
  header: { y: 0, height: 96 },
  targetBadge: { x: 360, y: 158, size: 188, radius: 94 },
  board: { x: 40, y: 200, width: 640, height: 800, cornerRadius: 30, borderWidth: 6 },
  tray: { x: 40, y: 1016, width: 640, height: 136, cornerRadius: 24 },
  bottomBar: { y: 1164, height: 116 },
  buttonSizes: {
    primaryW: 360,
    primaryH: 72,
    circularAction: 64,
    circularNav: 56,
    circularPrimary: 112,
    circularSecondary: 80,
    minTouchArea: 96,
  },
} as const;

/** Result card rows follow VictoryStars; the card is centred by victoryCardTop. */
export const VICTORY_CARD = {
  x: 52,
  w: 616,
  h: 600,
  bottomFromTray: 258,
  buttonHeight: 92,
  buttons: { selectW: 218, gap: 18, nextW: 306 },
  stars: [
    { dx: -135, dy: 10, outer: 50 },
    { dx: 0, dy: 0, outer: 66 },
    { dx: 135, dy: 10, outer: 50 },
  ],
  offsets: {
    title: 65,
    stars: 183,
    pills: 306,
    verse: 240,
    buttonTop: 382,
    replay: 535,
  },
} as const;

/** Quy tắc hình học từ artboard GridSpec */
export const GRID_TOKENS = {
  logicCellPx: 5,
  displayCellInLogicCells: 8,
  moduleInDisplayCells: 3,
  fine: { color: '#9CC8FF', alpha: 0.13, width: 1 },
  module: { color: '#FFD27A', alpha: 0.3, width: 1 },
  axis: { color: '#FFD27A', alpha: 0.6, width: 1.4 },
  diagonal: { color: '#8FE0FF', alpha: 0.16, width: 1, dash: [3, 4] },
  tick: { color: '#FFE3A0', alpha: 0.75, width: 1.2, shortLen: 5, longLen: 9 },
  corner: { color: '#FFD27A', width: 2, armLen: 18, inset: 8 },
} as const;

/** Khung kính dùng chung cho bàn chơi, khay mảnh và các dialog */
export const GLASS_TOKENS = {
  frameStops: ['#E6F7FF', '#8BD3F5', '#4E9BD0', '#2D5E9A'],
  frameStopOffsets: [0, 0.18, 0.6, 1],
  cornerRadius: 30,
  padding: 6,
  hairline: { color: '#FFFFFF', alpha: 0.25, width: 1 },
  glow: { color: '#78C8FF', alpha: 0.55, blur: 34 },
  dropShadow: { color: '#080A28', alpha: 0.55, offsetY: 18, blur: 40 },
} as const;

/** Mảnh ngọc thoi: bốn mặt vát, sáng ở trên-trái, tối ở dưới-phải */
export const PIECE_TOKENS = {
  faceNorth: '#FFEAA8',
  faceEast: '#FFD56E',
  faceSouth: '#EFA53A',
  faceWest: '#F9BF4F',
  outline: '#FFF4CC',
  outlineWidth: 2,
  /** Bán kính mặt bàn so với bán kính mảnh */
  tableRatio: 0.45,
  tableStops: ['#FFFBEA', '#FFE29A', '#F6B443'],
  glow: { color: '#FFC857', alpha: 0.7, blur: 9 },
  sparkle: { color: '#FFFFFF', alpha: 0.95, offsetRatio: -0.3 },
  ghostAlpha: 0.75,
  targetStroke: { color: '#DDF2FF', alpha: 0.7, width: 1.6, dash: [6, 5] },
  placeholderStroke: { color: '#CFEFFF', alpha: 0.55, width: 1.5, dash: [5, 4] },
  /**
   * Linked rotation (chapter 3): a thin dotted silk thread from a driver's mark to each piece it turns,
   * shown only while one of the pair is selected (owner, 2026-12-17: thin, hidden by default, mysterious).
   * Sizes in design pixels (720 wide). `trim` keeps the dots off the marks (ring 10/8 px). `flickerFloor`
   * is the dimmest point of the uneven glimmer; `rope` is the slack: the middle hangs `sag` × length low.
   */
  linkThread: {
    alpha: 0.85,
    dotRadius: 1.5,
    spacing: 8,
    trimStart: 14,
    trimEnd: 12,
    flickerFloor: 0.35,
    rope: { sag: 0.16, minSag: 8, maxSag: 36 },
    /** Small open chevron near the driven end, to show the direction. */
    chevron: { size: 5, width: 1.5, back: 7 },
    /** The travelling spark: a bright core and a fading tail of `tail` dots behind it. */
    spark: { coreRadius: 2.6, haloRadius: 5, haloAlpha: 0.25, tail: 3, tailStep: 5 },
  },
} as const;

export const ANIM_TOKENS = {
  duration: {
    buttonTapMs: 90,
    /** Release of a pressed button: a quick pop past rest size, then a settle back (bindPress). */
    buttonPopMs: 80,
    buttonSettleMs: 160,
    dragLiftMs: 80,
    snapMs: 120,
    overlapInversionMs: 150,
    sceneFadeMs: 240,
    twinkleCycleMs: 3200,
    linkSweepMs: 6000,
  },
  scale: {
    dragging: 1.06,
    /** Pressed size: small enough to read under a thumb (0.96 was not visible on a phone). */
    buttonTapped: 0.9,
    /** Release pop, then settle back to 1. */
    buttonPop: 1.06,
  },
} as const;

/** Chuyển cảnh giữa Menu, Bản đồ và Play (spec F1 mục 3) */
export const TRANSITION_TOKENS = {
  crossfadeMs: 150,
  moodMs: 1000,
  routes: {
    'menu-to-play': { totalMs: 1500, handoffMs: 200 },
    'map-to-play': { totalMs: 1500, handoffMs: 300 },
    'next-level': { totalMs: 1500, handoffMs: 800 },
    'play-to-map': { totalMs: 1000, handoffMs: 400 },
    'play-to-menu': { totalMs: 1000, handoffMs: 400 },
    'menu-to-map': { totalMs: 1000, handoffMs: 300 },
    'map-to-menu': { totalMs: 1000, handoffMs: 300 },
  },
} as const;

/** Phản hồi từng thao tác trong màn chơi (spec F2 mục 3) */
export const FEEDBACK_TOKENS = {
  liftScale: 1.08,
  liftMs: 80,
  /** Pick up: dip then lift. -0.375 x (liftScale - 1) lands the dip on 0.97. */
  pickupMs: 100,
  pickupDipLift: -0.375,
  pickupDipAt: 0.4,
  dropLiftMs: 120,
  tau: { follow: 35, scale: 45, tilt: 120, settle: 60, idle: 90, hint: 60, targetHover: 40, selectAlpha: 220 },
  tiltPerPxPerSec: 0.02,
  tiltMaxDeg: 4,
  magnetStrength: 0.3,
  /**
   * How far above the fingertip a dragged piece rides on a touch screen, in design units (about 7 mm on a
   * phone), so a big finger does not hide the piece or the spot it is going to. Not used for a mouse.
   */
  fingerLift: 80,
  /** Resting alpha of the target shadow; it rises to 1 on levels that teach the glow. */
  targetIdleAlpha: 0.7,
  magnetRingFarRatio: 1.45,
  magnetRingNearRatio: 1.05,
  magnetRingSpanRatio: 0.9,
  magnetRingAlphaFar: 0.18,
  magnetRingAlphaNear: 0.5,
  /** Eye on: the player's own figure recedes and the target shows over it. */
  eyeResultAlpha: 0.55,
  eyeTargetAlpha: 0.35,
  /** Pale tint under the target outline (amber, like the badge); scales with the outline's reveal and hover. */
  targetFillAlpha: 0.14,
  /**
   * Idle nudge: after `waitMs` without input, ONE piece (tray or board) sways for `beatMs`
   * (±`angleDeg`, ±`px`) while the target outline breathes ±`breathAmp`; then `restMs`
   * of quiet, and the next beat goes to the next piece, in turn.
   */
  idleNudge: {
    waitMs: 8000,
    beatMs: 1200,
    restMs: 1500,
    angleDeg: 8,
    px: 7,
    swaysPerBeat: 3,
    breathAmp: 0.4,
    breathsPerBeat: 1,
  },
  /** Double tap on a piece rotates it: second tap within `windowMs`, each press moving at most `slopPx`. */
  doubleTap: { windowMs: 320, slopPx: 12 },
  /** Second press of a double tap held in place: after `delayMs` the piece turns, then again every `stepMs` (turn, pause, turn). */
  holdRotate: { delayMs: 280, stepMs: 640 },
  hintMs: 120,
  /**
   * Hint button: grey and still from the start of a level (`idle*`), lit with a slow breath once the
   * first star is lost (`pulse*`, calmer than before); `changeMs` fades between the two.
   */
  /**
   * Linked-rotation threads (chapter 3): fade in over `fadeInMs` when a linked piece is selected and out
   * over `fadeOutMs`; the middle is a damped spring (`rope`) that lags behind a drag and sways by
   * `swayPx` every `swayMs`; a spark runs driver → driven for `travel` of each `cycleMs`.
   * Reduced motion: shown and hidden at once, straight and still, no spark.
   */
  linkThread: {
    fadeInMs: 420,
    fadeOutMs: 700,
    rope: { stiffness: 55, damping: 6.5 },
    swayPx: 3,
    swayMs: 2600,
    spark: { cycleMs: 1700, travel: 0.65 },
  },
  hintButton: {
    flyInMs: 420,
    flyOutMs: 180,
    startOffset: 160,
    changeMs: 400,
    pulseMs: 1300,
    pulseScale: 1.05,
    idleAlpha: 0.45,
    idleMarkAlpha: 0.7,
    idleTint: 0x8a93a6,
    shakePx: 5,
    /**
     * Charging while the first star drains (owner, 2026-12-17): every `sparkIntervalMs` a spark leaves the
     * time bar's draining edge and flies into the grey "?" on a randomised arc;
     * each arrival flashes the rim and raises the gold fill to `fillCap` × charge over `fillRiseMs`, and the
     * idle button brightens from `idleAlpha` to `chargedAlpha`. Reduced motion: no sparks, the fill follows.
     */
    charge: {
      sparkIntervalMs: 1100,
      /** Each flight rolls its own duration, lifts and sway (`randomArc`), so no two paths match. */
      sparkFlightMs: [560, 780] as const,
      sparkLift: [24, 70] as const,
      /** Highest a flight's control point may go (design px from the top), so it stays on screen. */
      flightCeilingY: 14,
      sparkSway: 0.18,
      sparkSize: 18,
      fillCap: 0.7,
      fillRiseMs: 320,
      flashMs: 260,
      chargedAlpha: 0.9,
    },
    /**
     * Unlock when the first star falls, kept soft (owner, 2026-12-17: smooth, not rough): the star flies in on
     * a randomised arc (`starFlightMs`, `starLift`); then over `fillMs` the fill rises to the brim while the
     * grey shell, rim and halo fade up; the button swells to `bloomScale` over `bloomInMs` and settles over
     * `bloomOutMs` (no overshoot); `burstCount` soft sparks drift `burstDist` px out, `burstStaggerMs`
     * apart, over `burstMs`; a thin ripple grows to `rippleScale` over `rippleMs`. Reduced motion: lit at once.
     */
    unlock: {
      starFlightMs: [560, 700] as const,
      starLift: [50, 85] as const,
      fillMs: 420,
      bloomScale: 1.1,
      bloomInMs: 300,
      bloomOutMs: 560,
      haloMs: 950,
      burstCount: 8,
      burstDist: [70, 92] as const,
      burstMs: 700,
      burstStaggerMs: 22,
      rippleScale: 1.7,
      rippleMs: 950,
    },
    /** One-time speech bubble the first time "?" turns active (owner, 2026-12-18). */
    readyBubble: {
      fadeInMs: 220,
      holdMs: 4000,
      fadeOutMs: 240,
      slidePx: 8,
      gapBelowButton: 14,
      maxWidth: 232,
      padX: 14,
      padY: 10,
      radius: 16,
      tailSize: 10,
      screenMargin: 16,
    },
    /** Small gold "Free" pill on the "?" button during the first-run 1-2 free hint (owner, 2026-12-18). */
    freeBadge: {
      offsetY: 36,
      padX: 10,
      padY: 4,
      radius: 11,
      fadeMs: 180,
    },
    /** Visual star→button link when tapping the grey "?" (owner, 2026-12-18). */
    lockedDemo: {
      starFlashMs: 360,
      starFlashScale: 1.32,
      starGlowRadius: 28,
      maxInFlight: 2,
    },
  },
  snapMs: 120,
  bounceMs: 180,
  bounceFrom: 1.08,
  bounceDip: 0.98,
  bounceDipAt: 0.4,
  snapRingMs: 240,
  snapRingRadiusRatio: 1.2,
  snapRingAlpha: 0.6,
  counterPopScale: 1.3,
  counterPopMs: 200,
  returnMs: 220,
  rotateMs: 320,
  rotateFromDeg: -90,
  shakeMs: 180,
  shakePx: 6,
  shakeCycles: 3,
  blockedFlashAlpha: 0.8,
  overlapFadeMs: 150,
  overlapGlowMs: 600,
  overlapTraceMs: 320,
  overlapTraceFraction: 0.25,
  reviveFlashMs: 200,
  resetStaggerMs: 40,
  resetMs: 260,
  resetOverlapFadeMs: 120,
  rotateButtonFadeMs: 150,
  shadowRest: { x: 4, y: 6 },
  shadowLifted: { x: 8, y: 12 },
  shadowAlpha: 0.45,
  previewAlpha: 0.5,
  reducedFadeMaxMs: 150,
  /** How far the field behind the enlarged target medallion quiets down. */
  medallionScrimAlpha: 0.35,
} as const;

/** Chuỗi thắng (kéo dài 2800 ms để người chơi kịp chiêm ngưỡng bàn thắng và hiệu ứng hạt tinh tú) */
export const VICTORY_TOKENS = {
  totalMs: 2800,
  skyDimAtMs: 200,
  skyDimMs: 400,
  skyDimExtra: 0.12,
  lightsAtMs: 400,
  lightsEndMs: 1200,
  lightGapMs: 120,
  lightMs: 350,
  lightPeak: 0.7,
  traceAtMs: 900,
  /**
   * Merge: the jewel material is wiped over each piece along the light, over `paintMs` per piece,
   * while the piece itself dissolves underneath. Once the last piece is painted, what is left
   * underneath fades over `mergeMs` and the block "unifies" over `unifyMs` (a swell, a sweep of
   * light, sparkles) before the retract.
   */
  paintMs: 600,
  mergeMs: 300,
  unifyMs: 650,
  // Closes exactly where burstAtMs opens: the ladder allows one tier-3
  // element at a time, and the burst is the louder of the two.
  traceMs: 400,
  burstAtMs: 1300,
  flashMs: 350,
  ringMs: 800,
  ringGapMs: 200,
  particles: 30,
  particleMs: 1100,
  frameAtMs: 1400,
  frameMs: 600,
  trayFadeMs: 400,
  cardAtMs: 2000,
  cardMs: 800,
  cardSlidePx: 60,
  cardItemGapMs: 100,
  reducedMs: 150,
  unwindMs: 300,
} as const;

export const DEPTH_TOKENS = {
  backgroundSky: 0,
  celestialRings: 5,
  steleBoard: 10,
  boardGrid: 15,
  targetSilhouette: 20,
  targetBadge: 25,
  placedPieces: 30,
  trayArea: 40,
  temporaryPieces: 50,
  draggingPiece: 60,
  hudControls: 70,
  modalOverlay: 100,
  modalContent: 110,
} as const;

/** Audio levels and timings (spec G). Cue volumes are multiplied by the bus volume. */
export const AUDIO_TOKENS = {
  musicVolume: 0.45,
  /**
   * Per-track level on top of `musicVolume`. The level track sits well under the effects so the notes a move
   * makes are the loudest thing in play; menu and map keep full level.
   */
  trackLevel: { 'music-sky': 0.45, 'music-stele': 0.316, 'music-ch1': 0.316 } as Readonly<Partial<Record<'music-sky' | 'music-stele' | 'music-ch1', number>>>,
  sfxVolume: 0.8,
  /** Random level variation per play (± dB), so repeated sounds are never identical. */
  gainJitterDb: 1,
  /** Loading waits this long for the effect files; anything later still arrives, synth plays until then. */
  sfxLoadTimeoutMs: 4000,
  /** Ringing piano notes, their echoes and the 8-note victory outro can overlap; the bus limiter keeps them from clipping. */
  maxVoices: 16,
  repeatGapMs: 40,
  toggleOutMs: 300,
  toggleInMs: 1000,
  bootFadeMs: 1000,
  /** Changing scene track: old one fades out, silence, new one fades in (each fade is `sceneSwapFadeMs`). */
  sceneSwapFadeMs: 700,
  sceneSwapGapMs: 600,
  /** Victory: the music steps back about 5 dB (not 10) so the piano outro blends with it. */
  duck: { level: 0.55, holdMs: 5000, downMs: 300, upMs: 2200 },
  overlapDelayMs: 60,
  /** The soft repeat that makes a locked note (and the closing chord) ring on, like a room's answer. */
  echoDelayMs: 380,
  /**
   * Victory outros, rotated level by level: [semitones from C5, start ms, gain]. v2, owner-approved 2026-12-18
   * (docs/design/audio-research/outro2.py; v1 was too slow and sleepy: notes only went down). Notes 330–580 ms
   * apart, the phrase climbs to a held peak, then one delayed resolution gives the pull:
   * 0 "sigh": G C E♭ → A♭ (held) sighs to G; the chord holds F (sus4) and only then gives E♭.
   * 1 "pull": E♭ F G E♭ → D (held) → B (leading tone) → home to C on a C minor chord.
   */
  victoryOutros: [
    { phrase: [[-5, 0, 0.72], [0, 380, 0.8], [3, 760, 0.88], [8, 1140, 1], [7, 1720, 0.8]], chord: [[-12, 2100, 0.42], [-5, 2150, 0.34], [5, 2200, 0.32], [3, 2780, 0.34]] },
    { phrase: [[3, 0, 0.75], [5, 330, 0.8], [7, 660, 0.88], [3, 990, 0.84], [2, 1320, 0.95], [-1, 1780, 0.86], [0, 2300, 0.62]], chord: [[-12, 2330, 0.34], [-5, 2380, 0.28], [3, 2430, 0.24]] },
  ] as ReadonlyArray<{ phrase: ReadonlyArray<readonly [number, number, number]>; chord: ReadonlyArray<readonly [number, number, number]> }>,
  cues: {
    lift: 0.28,
    snap: 0.8,
    place: 0.55,
    /** The octave that rings above a piece locking in, as a share of `snap`. */
    /** The echo, as a share of the note it repeats. */
    echo: 0.3,
    settle: 0.4,
    return: 0.3,
    rotate: 0.4,
    rotateRate: 1.05,
    rotateBlocked: 0.6,
    overlap: 0.6,
    reset: 0.4,
    /** Victory outro: level of its first (loudest) note; every later note is quieter. */
    victory: 0.75,
    uiTap: 0.55,
    uiDialog: 0.55,
    uiNode: 0.65,
    uiLocked: 0.65,
  },
} as const;

export type GlowTier = Readonly<{ blur: number; alpha: number; color: string }>;

/**
 * Glow is a state, not default decoration. Tier 0 means no glow at all, not a
 * faint one — that distinction is what keeps the single tier-3 focus readable.
 */
export const GLOW_TIERS: Readonly<Record<0 | 1 | 2 | 3, GlowTier>> = {
  0: { blur: 0, alpha: 0, color: 'transparent' },
  1: { blur: 8, alpha: 0.25, color: '#A9E3FF' },
  2: { blur: 16, alpha: 0.4, color: '#A9E3FF' },
  3: { blur: 34, alpha: 0.85, color: '#FFC857' },
} as const;

/** The one tier-3 element each screen is allowed. */
export const SCREEN_FOCUS = {
  menu: 'continueButton',
  map: 'currentNode',
  play: 'draggingPiece',
} as const;

export function glowTier(tier: 0 | 1 | 2 | 3): GlowTier {
  return GLOW_TIERS[tier];
}


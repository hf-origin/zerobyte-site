export type EngineState = 'menu' | 'countdown' | 'fighting' | 'paused' | 'finished';
export type GameMode = 'points' | 'elimination';
export type Difficulty = 'easy' | 'normal' | 'hard';
export type ArenaTheme = 'cyan' | 'magenta' | 'amber';
export type TouchAction = 'punch' | 'kick' | 'jump' | 'dash' | 'block' | 'ult';

export interface MatchConfig {
  mode: GameMode;
  /** 选手总数（含玩家），4–9 */
  fighterCount: number;
  difficulty: Difficulty;
  /** 积分赛：先拿到多少击破获胜 */
  killsToWin: number;
  playerName: string;
  playerColor: number;
  arenaTheme: ArenaTheme;
}

export interface GamePreferences {
  volume: number;
  muted: boolean;
  shake: boolean;
  particles: boolean;
  damageNumbers: boolean;
  touchControls: 'auto' | 'always' | 'never';
  quality: 'high' | 'low';
}

export const DEFAULT_PREFERENCES: GamePreferences = {
  volume: 0.8,
  muted: false,
  shake: true,
  particles: true,
  damageNumbers: true,
  touchControls: 'auto',
  quality: 'high',
};

export interface FighterSnapshot {
  id: number;
  name: string;
  colorCss: string;
  isPlayer: boolean;
  hp: number;
  maxHp: number;
  energy: number;
  kills: number;
  deaths: number;
  alive: boolean;
  damageDealt: number;
}

export interface HudSnapshot {
  state: EngineState;
  elapsedSec: number;
  timeLeftSec: number | null;
  mode: GameMode;
  killsToWin: number;
  player: FighterSnapshot;
  fighters: FighterSnapshot[];
  dashReady: boolean;
  blocking: boolean;
  respawnIn: number;
  aliveCount: number;
}

export interface MatchResult {
  winner: FighterSnapshot;
  standings: FighterSnapshot[];
  placement: number;
  playerKills: number;
  playerDeaths: number;
  playerDamage: number;
  maxCombo: number;
  durationSec: number;
  mode: GameMode;
}

export interface EngineEvents {
  onHud(snapshot: HudSnapshot): void;
  onFeed(text: string, kind: 'kill' | 'info' | 'warn', colorCss?: string): void;
  onAnnounce(main: string, sub?: string): void;
  onCombo(hits: number): void;
  onPlayerHurt(): void;
  onPlayerDeath(): void;
  onMatchEnd(result: MatchResult): void;
  onCountdown(label: string): void;
  onStateChange(state: EngineState): void;
}

export interface GameController {
  startMatch(config: MatchConfig): void;
  restartMatch(): void;
  pause(): void;
  resume(): void;
  togglePause(): void;
  backToMenu(): void;
  applyPreferences(prefs: GamePreferences): void;
  setArenaTheme(theme: ArenaTheme): void;
  setPlayerColor(index: number): void;
  setTouchMove(x: number, y: number): void;
  pressTouch(action: TouchAction, down: boolean): void;
  getState(): EngineState;
  dispose(): void;
}

export interface GameRecords {
  played: number;
  wins: number;
  bestCombo: number;
  bestKills: number;
}

export const DEFAULT_RECORDS: GameRecords = { played: 0, wins: 0, bestCombo: 0, bestKills: 0 };

export interface FighterColor {
  name: string;
  css: string;
  hex: number;
}

export const FIGHTER_COLORS: FighterColor[] = [
  { name: '青蓝', css: '#22d3ee', hex: 0x22d3ee },
  { name: '樱粉', css: '#f472b6', hex: 0xf472b6 },
  { name: '荧绿', css: '#a3e635', hex: 0xa3e635 },
  { name: '金黄', css: '#facc15', hex: 0xfacc15 },
  { name: '紫蓝', css: '#818cf8', hex: 0x818cf8 },
  { name: '烈橙', css: '#fb923c', hex: 0xfb923c },
  { name: '幽紫', css: '#e879f9', hex: 0xe879f9 },
  { name: '薄荷', css: '#34d399', hex: 0x34d399 },
  { name: '绯红', css: '#f87171', hex: 0xf87171 },
];

export const AI_NAMES = ['疾风', '铁拳', '影子', '烈焰', '雷电', '旋风', '巨岩', '幻影', '刺客'];

export const ARENA_THEMES: Record<ArenaTheme, { name: string; primary: number; secondary: number }> = {
  cyan: { name: '青蓝', primary: 0x22d3ee, secondary: 0xe879f9 },
  magenta: { name: '紫红', primary: 0xe879f9, secondary: 0x22d3ee },
  amber: { name: '琥珀', primary: 0xf59e0b, secondary: 0xf43f5e },
};

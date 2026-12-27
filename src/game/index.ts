import { StickEngine } from './engine';
import { GameUI } from './ui';
import { DEFAULT_PREFERENCES, DEFAULT_RECORDS } from './types';
import type { EngineEvents, GamePreferences, GameRecords, MatchResult } from './types';

const PREFS_KEY = 'zerobyte.sg.prefs.v1';
const RECORDS_KEY = 'zerobyte.sg.records.v1';

export function stickmanShellHtml(): string {
  return '<div class="sg-root" id="sg-root"></div>';
}

function loadPrefs(): GamePreferences {
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_PREFERENCES };
    return { ...DEFAULT_PREFERENCES, ...(JSON.parse(raw) as Partial<GamePreferences>) };
  } catch {
    return { ...DEFAULT_PREFERENCES };
  }
}

function loadRecords(): GameRecords {
  try {
    const raw = window.localStorage.getItem(RECORDS_KEY);
    if (!raw) return { ...DEFAULT_RECORDS };
    return { ...DEFAULT_RECORDS, ...(JSON.parse(raw) as Partial<GameRecords>) };
  } catch {
    return { ...DEFAULT_RECORDS };
  }
}

function saveJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // localStorage 不可用时静默
  }
}

/** 挂载游戏到 #sg-root，返回 dispose 函数（路由离开时调用）。 */
export function mountStickmanGame(root: HTMLElement): () => void {
  const prefs = loadPrefs();
  const records = loadRecords();
  root.innerHTML = '<div class="sg-stage"></div>';
  const stage = root.querySelector<HTMLElement>('.sg-stage')!;

  let ui: GameUI | null = null;

  const handleMatchEnd = (result: MatchResult): void => {
    const flags = {
      win: result.winner.isPlayer,
      newBestCombo: result.maxCombo > records.bestCombo && result.maxCombo > 0,
      newBestKills: result.playerKills > records.bestKills && result.playerKills > 0,
    };
    records.played += 1;
    if (flags.win) records.wins += 1;
    records.bestCombo = Math.max(records.bestCombo, result.maxCombo);
    records.bestKills = Math.max(records.bestKills, result.playerKills);
    saveJson(RECORDS_KEY, records);
    ui?.setRecordFlags(flags);
    ui?.refreshRecords();
    ui?.onMatchEnd(result);
  };

  const events: EngineEvents = {
    onHud: (s) => ui?.onHud(s),
    onFeed: (text, kind, color) => ui?.onFeed(text, kind, color),
    onAnnounce: (main, sub) => ui?.onAnnounce(main, sub),
    onCombo: (hits) => ui?.onCombo(hits),
    onPlayerHurt: () => ui?.onPlayerHurt(),
    onPlayerDeath: () => ui?.onPlayerDeath(),
    onMatchEnd: handleMatchEnd,
    onCountdown: (label) => ui?.onCountdown(label),
    onStateChange: (state) => ui?.onStateChange(state),
  };

  const engine = new StickEngine(stage, events, prefs);
  ui = new GameUI(root, engine, prefs, records, {
    savePreferences: () => saveJson(PREFS_KEY, prefs),
  });

  return () => {
    ui?.dispose();
    engine.dispose();
  };
}

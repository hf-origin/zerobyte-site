import {
  ARENA_THEMES,
  DEFAULT_PREFERENCES,
  FIGHTER_COLORS,
} from './types';
import type {
  Difficulty,
  EngineState,
  GameController,
  GameMode,
  GamePreferences,
  GameRecords,
  HudSnapshot,
  MatchConfig,
  MatchResult,
  ArenaTheme,
} from './types';

export interface UiHooks {
  savePreferences(): void;
}

export interface RecordFlags {
  win: boolean;
  newBestCombo: boolean;
  newBestKills: boolean;
}

const SETUP_KEY = 'zerobyte.sg.setup.v1';

const DEFAULT_SETUP: MatchConfig = {
  mode: 'points',
  fighterCount: 6,
  difficulty: 'normal',
  killsToWin: 10,
  playerName: '玩家',
  playerColor: 0,
  arenaTheme: 'cyan',
};

const THEME_CSS: Record<ArenaTheme, string> = {
  cyan: 'linear-gradient(135deg,#22d3ee,#e879f9)',
  magenta: 'linear-gradient(135deg,#e879f9,#f43f5e)',
  amber: 'linear-gradient(135deg,#f59e0b,#f43f5e)',
};

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatClock(totalSec: number): string {
  const sec = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function loadSetup(): MatchConfig {
  try {
    const raw = window.localStorage.getItem(SETUP_KEY);
    if (!raw) return { ...DEFAULT_SETUP };
    const parsed = JSON.parse(raw) as Partial<MatchConfig>;
    return { ...DEFAULT_SETUP, ...parsed };
  } catch {
    return { ...DEFAULT_SETUP };
  }
}

type TimeoutId = ReturnType<typeof setTimeout>;

export class GameUI {
  private readonly rootEl: HTMLElement;
  private readonly uiEl: HTMLDivElement;
  private readonly controller: GameController;
  private readonly prefs: GamePreferences;
  private readonly records: GameRecords;
  private readonly hooks: UiHooks;
  private readonly abort = new AbortController();

  private setup: MatchConfig;
  private state: EngineState = 'menu';
  private touchUsed = false;
  private readonly coarsePointer: boolean;

  private lastBoardAt = 0;
  private lastModeLine = '';
  private lastPlayerName = '';
  private recordFlags: RecordFlags = { win: false, newBestCombo: false, newBestKills: false };
  private pendingResult: MatchResult | null = null;

  private announceTimer: TimeoutId | null = null;
  private resultsTimer: TimeoutId | null = null;
  private countTimer: TimeoutId | null = null;
  private flashTimer: TimeoutId | null = null;
  private readonly timers = new Set<TimeoutId>();

  // DOM refs
  private elMenu!: HTMLElement;
  private elTopbar!: HTMLElement;
  private elSetup!: HTMLElement;
  private elHelp!: HTMLElement;
  private elSettings!: HTMLElement;
  private elHud!: HTMLElement;
  private elPause!: HTMLElement;
  private elResults!: HTMLElement;
  private elTouch!: HTMLElement;
  private elCount!: HTMLElement;
  private elAnnounce!: HTMLElement;
  private announceMain!: HTMLElement;
  private announceSub!: HTMLElement;
  private elCombo!: HTMLElement;
  private elComboNum!: HTMLElement;
  private elFeed!: HTMLUListElement;
  private elBoard!: HTMLOListElement;
  private elClock!: HTMLElement;
  private elModeLine!: HTMLElement;
  private elPlayerName!: HTMLElement;
  private elRankLabel!: HTMLElement;
  private hpFill!: HTMLElement;
  private hpGhost!: HTMLElement;
  private hpText!: HTMLElement;
  private energyFill!: HTMLElement;
  private energyWrap!: HTMLElement;
  private ultHint!: HTMLElement;
  private dashChip!: HTMLElement;
  private blockChip!: HTMLElement;
  private elRespawn!: HTMLElement;
  private elFlash!: HTMLElement;
  private elRecords!: HTMLElement;
  private muteLabel!: HTMLElement;
  private joyKnob!: HTMLElement;
  private joyBase!: HTMLElement;

  constructor(
    rootEl: HTMLElement,
    controller: GameController,
    prefs: GamePreferences,
    records: GameRecords,
    hooks: UiHooks,
  ) {
    this.rootEl = rootEl;
    this.controller = controller;
    this.prefs = prefs;
    this.records = records;
    this.hooks = hooks;
    this.setup = loadSetup();
    this.coarsePointer = window.matchMedia?.('(pointer: coarse)').matches ?? false;

    this.uiEl = document.createElement('div');
    this.uiEl.className = 'sg-ui';
    this.uiEl.innerHTML = this.template();
    this.rootEl.appendChild(this.uiEl);
    this.collectRefs();
    this.buildSwatches();
    this.syncSetupUI();
    this.syncSettingsUI();
    this.refreshRecords();
    this.bindEvents();
    this.showState('menu');
  }

  // ---------- 模板 ----------

  private template(): string {
    const colorSwatches = FIGHTER_COLORS.map((c, i) =>
      `<button type="button" class="sg-swatch" data-color="${i}" style="--sw:${c.css}" title="${c.name}" aria-label="${c.name}"></button>`).join('');
    const themeSwatches = (Object.keys(ARENA_THEMES) as ArenaTheme[]).map((key) =>
      `<button type="button" class="sg-theme-sw" data-theme="${key}" style="background:${THEME_CSS[key]}" title="${ARENA_THEMES[key].name}">${ARENA_THEMES[key].name}</button>`).join('');

    return `
    <div class="sg-vignette" data-ref="flash"></div>
    <header class="sg-topbar" data-ref="topbar">
      <span class="sg-topbar-brand">NEON STICK ARENA</span>
      <nav class="sg-topbar-nav">
        <button type="button" class="sg-tool" data-act="open-help">玩法说明</button>
        <button type="button" class="sg-tool" data-act="open-settings">设置</button>
        <button type="button" class="sg-tool" data-act="fullscreen">全屏</button>
        <a class="sg-tool" href="#/home">返回站点</a>
      </nav>
    </header>

    <section class="sg-menu" data-ref="menu">
      <div class="sg-menu-inner">
        <p class="sg-eyebrow">3D 火柴人 · 大乱斗</p>
        <h1 class="sg-title">霓虹<span>火柴人</span>乱斗</h1>
        <p class="sg-sub">多名格斗家同场混战，拳拳到肉、连招终结。用你的连段与必杀活到最后。</p>
        <div class="sg-menu-btns">
          <button type="button" class="sg-btn sg-btn-primary" data-act="open-setup">开始战斗</button>
          <button type="button" class="sg-btn" data-act="open-help">玩法说明</button>
          <button type="button" class="sg-btn" data-act="open-settings">设置</button>
          <a class="sg-btn sg-btn-ghost" href="#/home">返回个人站</a>
        </div>
        <p class="sg-records" data-ref="records"></p>
        <p class="sg-menu-keys">WASD 移动 · J 拳击 · K 重踢 · 空格跳跃 · Shift 冲刺 · L 防御 · E 必杀 · Esc 暂停</p>
      </div>
    </section>

    <div class="sg-modal" data-ref="setup" hidden>
      <div class="sg-card">
        <h2 class="sg-card-title">战斗配置</h2>
        <div class="sg-field">
          <span class="sg-field-label">对局模式</span>
          <div class="sg-seg" data-seg="mode">
            <button type="button" data-seg-value="points">积分赛</button>
            <button type="button" data-seg-value="elimination">淘汰赛</button>
          </div>
          <p class="sg-field-hint" data-ref="modeHint"></p>
        </div>
        <div class="sg-field" data-ref="killsRow">
          <span class="sg-field-label">获胜击破数：<strong data-ref="killsVal">10</strong></span>
          <input type="range" class="sg-range" data-ref="killsRange" min="3" max="20" step="1" value="10" />
        </div>
        <div class="sg-row2">
          <div class="sg-field">
            <span class="sg-field-label">选手总数（含你）</span>
            <div class="sg-seg" data-seg="fighterCount">
              <button type="button" data-seg-value="4">4 人</button>
              <button type="button" data-seg-value="6">6 人</button>
              <button type="button" data-seg-value="8">8 人</button>
              <button type="button" data-seg-value="9">9 人</button>
            </div>
          </div>
          <div class="sg-field">
            <span class="sg-field-label">敌人难度</span>
            <div class="sg-seg" data-seg="difficulty">
              <button type="button" data-seg-value="easy">简单</button>
              <button type="button" data-seg-value="normal">普通</button>
              <button type="button" data-seg-value="hard">地狱</button>
            </div>
          </div>
        </div>
        <div class="sg-row2">
          <div class="sg-field">
            <span class="sg-field-label">你的颜色</span>
            <div class="sg-swatches" data-ref="colorSwatches">${colorSwatches}</div>
          </div>
          <div class="sg-field">
            <span class="sg-field-label">擂台灯光主题</span>
            <div class="sg-theme-swatches" data-ref="themeSwatches">${themeSwatches}</div>
          </div>
        </div>
        <div class="sg-field">
          <span class="sg-field-label">你的代号</span>
          <input type="text" class="sg-text" data-ref="nameInput" maxlength="8" placeholder="输入你的名字" autocomplete="off" />
        </div>
        <div class="sg-card-btns">
          <button type="button" class="sg-btn sg-btn-primary" data-act="start-match">进入擂台</button>
          <button type="button" class="sg-btn" data-act="close-setup">返回</button>
        </div>
      </div>
    </div>

    <div class="sg-modal" data-ref="help" hidden>
      <div class="sg-card">
        <h2 class="sg-card-title">玩法说明</h2>
        <div class="sg-help-grid">
          <div><kbd>W A S D</kbd><span>移动（方向键同样可用）</span></div>
          <div><kbd>J</kbd><span>拳击三连段，越打越重，攻击时会自动朝向最近敌人</span></div>
          <div><kbd>K</kbd><span>重踢：范围更大、击退更强，可打断对手出拳</span></div>
          <div><kbd>空格</kbd><span>跳跃，可闪开贴身攻击</span></div>
          <div><kbd>Shift</kbd><span>冲刺：短暂无敌，穿过攻击间隙（有冷却）</span></div>
          <div><kbd>L</kbd><span>防御：承受伤害降低约 84%，但移动变慢</span></div>
          <div><kbd>E</kbd><span>必杀：能量蓄满后释放旋风冲击，周围全员高伤 + 大击退</span></div>
          <div><kbd>鼠标</kbd><span>左键拳击 · 右键重踢 · 滚轮缩放镜头</span></div>
          <div><kbd>触屏</kbd><span>左侧摇杆移动，右侧按钮攻击 / 防御 / 跳跃 / 冲刺 / 必杀</span></div>
        </div>
        <ul class="sg-help-tips">
          <li>攻击命中会积攒能量条与连击数，受击也会积攒一点能量。</li>
          <li>被多人围攻时先冲刺拉开距离，等必杀好了再反打一波。</li>
          <li>低血量时优先找残血对手收人头，排行榜随时显示所有人的击破与阵亡。</li>
        </ul>
        <div class="sg-card-btns">
          <button type="button" class="sg-btn sg-btn-primary" data-act="close-help">知道了</button>
        </div>
      </div>
    </div>

    <div class="sg-modal sg-modal-top" data-ref="settings" hidden>
      <div class="sg-card">
        <h2 class="sg-card-title">设置</h2>
        <div class="sg-set-row">
          <span>音量</span>
          <input type="range" class="sg-range sg-range-inline" data-pref-range="volume" min="0" max="100" value="80" />
        </div>
        <div class="sg-set-row">
          <span>静音</span>
          <button type="button" class="sg-switch" data-pref="muted" aria-label="静音开关"></button>
        </div>
        <div class="sg-set-row">
          <span>屏幕震动</span>
          <button type="button" class="sg-switch" data-pref="shake" aria-label="屏幕震动开关"></button>
        </div>
        <div class="sg-set-row">
          <span>粒子特效</span>
          <button type="button" class="sg-switch" data-pref="particles" aria-label="粒子特效开关"></button>
        </div>
        <div class="sg-set-row">
          <span>伤害数字</span>
          <button type="button" class="sg-switch" data-pref="damageNumbers" aria-label="伤害数字开关"></button>
        </div>
        <div class="sg-set-row">
          <span>移动端按钮</span>
          <select class="sg-select" data-pref-select="touchControls">
            <option value="auto">自动（触屏设备显示）</option>
            <option value="always">始终显示</option>
            <option value="never">始终隐藏</option>
          </select>
        </div>
        <div class="sg-set-row">
          <span>渲染质量</span>
          <select class="sg-select" data-pref-select="quality">
            <option value="high">高清</option>
            <option value="low">流畅（省性能）</option>
          </select>
        </div>
        <div class="sg-card-btns">
          <button type="button" class="sg-btn sg-btn-primary" data-act="close-settings">完成</button>
        </div>
      </div>
    </div>

    <div class="sg-hud" data-ref="hud" hidden>
      <div class="sg-player-card">
        <div class="sg-player-head">
          <span class="sg-player-name" data-ref="playerName">玩家</span>
          <span class="sg-rank-label" data-ref="rankLabel">第 1 名</span>
        </div>
        <div class="sg-bar sg-hp-bar">
          <div class="sg-bar-ghost" data-ref="hpGhost"></div>
          <div class="sg-bar-fill" data-ref="hpFill"></div>
        </div>
        <div class="sg-bar-row">
          <span class="sg-hp-text" data-ref="hpText">100</span>
          <span class="sg-chip" data-ref="dashChip">冲刺</span>
          <span class="sg-chip sg-chip-block" data-ref="blockChip" hidden>防御中</span>
        </div>
        <div class="sg-bar sg-energy-bar" data-ref="energyWrap">
          <div class="sg-bar-fill sg-energy-fill" data-ref="energyFill"></div>
        </div>
        <p class="sg-ult-hint" data-ref="ultHint" hidden>必杀就绪 — 按 E 或点「杀」</p>
      </div>

      <div class="sg-timer-card">
        <div class="sg-clock" data-ref="clock">03:00</div>
        <div class="sg-mode-line" data-ref="modeLine">积分赛</div>
      </div>

      <div class="sg-board-wrap">
        <div class="sg-hud-tools">
          <button type="button" class="sg-tool" data-act="toggle-mute" data-ref="muteBtn">音效开</button>
          <button type="button" class="sg-tool" data-act="fullscreen">全屏</button>
          <button type="button" class="sg-tool sg-tool-accent" data-act="pause-game">暂停</button>
        </div>
        <p class="sg-board-title">排行榜</p>
        <ol class="sg-board" data-ref="board"></ol>
      </div>

      <ul class="sg-feed" data-ref="feed"></ul>

      <div class="sg-combo" data-ref="combo" hidden>
        <strong data-ref="comboNum">0</strong><span>连击</span>
      </div>

      <div class="sg-respawn" data-ref="respawn" hidden>已倒下</div>
    </div>

    <div class="sg-announce" data-ref="announce" hidden>
      <h2 data-ref="announceMain"></h2>
      <p data-ref="announceSub"></p>
    </div>

    <div class="sg-count" data-ref="count" hidden>3</div>

    <div class="sg-modal" data-ref="pause" hidden>
      <div class="sg-card sg-card-narrow">
        <h2 class="sg-card-title">已暂停</h2>
        <div class="sg-menu-btns sg-menu-btns-col">
          <button type="button" class="sg-btn sg-btn-primary" data-act="resume-game">继续战斗</button>
          <button type="button" class="sg-btn" data-act="restart-game">重新开始</button>
          <button type="button" class="sg-btn" data-act="open-settings">设置</button>
          <button type="button" class="sg-btn" data-act="to-menu">返回大厅</button>
          <a class="sg-btn sg-btn-ghost" href="#/home">离开游戏</a>
        </div>
      </div>
    </div>

    <div class="sg-modal" data-ref="results" hidden>
      <div class="sg-card">
        <p class="sg-eyebrow" data-ref="resultTitle">对局结束</p>
        <h2 class="sg-result-main" data-ref="resultMain">你赢了！</h2>
        <p class="sg-result-sub" data-ref="resultSub"></p>
        <div class="sg-result-badges" data-ref="resultBadges"></div>
        <div class="sg-result-stats" data-ref="resultStats"></div>
        <ol class="sg-result-table" data-ref="resultTable"></ol>
        <div class="sg-card-btns">
          <button type="button" class="sg-btn sg-btn-primary" data-act="again">再来一局</button>
          <button type="button" class="sg-btn" data-act="to-menu">返回大厅</button>
          <a class="sg-btn sg-btn-ghost" href="#/home">返回个人站</a>
        </div>
      </div>
    </div>

    <div class="sg-touch" data-ref="touch" hidden>
      <div class="sg-joy" data-ref="joy"><div class="sg-joy-knob" data-ref="joyKnob"></div></div>
      <div class="sg-touch-btns">
        <button type="button" class="sg-tbtn sg-tbtn-ult" data-touch="ult">杀</button>
        <button type="button" class="sg-tbtn" data-touch="kick">踢</button>
        <button type="button" class="sg-tbtn sg-tbtn-big" data-touch="punch">拳</button>
        <button type="button" class="sg-tbtn" data-touch="block">防</button>
        <button type="button" class="sg-tbtn" data-touch="jump">跳</button>
        <button type="button" class="sg-tbtn" data-touch="dash">闪</button>
      </div>
    </div>`;
  }

  private collectRefs(): void {
    const q = <T extends HTMLElement>(sel: string): T => this.uiEl.querySelector<T>(sel)!;
    this.elMenu = q('[data-ref="menu"]');
    this.elTopbar = q('[data-ref="topbar"]');
    this.elSetup = q('[data-ref="setup"]');
    this.elHelp = q('[data-ref="help"]');
    this.elSettings = q('[data-ref="settings"]');
    this.elHud = q('[data-ref="hud"]');
    this.elPause = q('[data-ref="pause"]');
    this.elResults = q('[data-ref="results"]');
    this.elTouch = q('[data-ref="touch"]');
    this.elCount = q('[data-ref="count"]');
    this.elAnnounce = q('[data-ref="announce"]');
    this.announceMain = q('[data-ref="announceMain"]');
    this.announceSub = q('[data-ref="announceSub"]');
    this.elCombo = q('[data-ref="combo"]');
    this.elComboNum = q('[data-ref="comboNum"]');
    this.elFeed = q('[data-ref="feed"]');
    this.elBoard = q('[data-ref="board"]');
    this.elClock = q('[data-ref="clock"]');
    this.elModeLine = q('[data-ref="modeLine"]');
    this.elPlayerName = q('[data-ref="playerName"]');
    this.elRankLabel = q('[data-ref="rankLabel"]');
    this.hpFill = q('[data-ref="hpFill"]');
    this.hpGhost = q('[data-ref="hpGhost"]');
    this.hpText = q('[data-ref="hpText"]');
    this.energyFill = q('[data-ref="energyFill"]');
    this.energyWrap = q('[data-ref="energyWrap"]');
    this.ultHint = q('[data-ref="ultHint"]');
    this.dashChip = q('[data-ref="dashChip"]');
    this.blockChip = q('[data-ref="blockChip"]');
    this.elRespawn = q('[data-ref="respawn"]');
    this.elFlash = q('[data-ref="flash"]');
    this.elRecords = q('[data-ref="records"]');
    this.muteLabel = q('[data-ref="muteBtn"]');
    this.joyBase = q('[data-ref="joy"]');
    this.joyKnob = q('[data-ref="joyKnob"]');
  }

  private buildSwatches(): void {
    this.syncSetupUI();
  }

  // ---------- 设置 UI 同步 ----------

  private syncSetupUI(): void {
    const setSeg = (name: string, value: string): void => {
      this.uiEl.querySelectorAll<HTMLButtonElement>(`[data-seg="${name}"] [data-seg-value]`).forEach((btn) => {
        btn.classList.toggle('is-active', btn.dataset.segValue === value);
        btn.setAttribute('aria-pressed', String(btn.dataset.segValue === value));
      });
    };
    setSeg('mode', this.setup.mode);
    setSeg('fighterCount', String(this.setup.fighterCount));
    setSeg('difficulty', this.setup.difficulty);
    this.uiEl.querySelectorAll<HTMLButtonElement>('[data-color]').forEach((btn) => {
      btn.classList.toggle('is-active', Number(btn.dataset.color) === this.setup.playerColor);
    });
    this.uiEl.querySelectorAll<HTMLButtonElement>('[data-theme]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.theme === this.setup.arenaTheme);
    });
    const killsRange = this.uiEl.querySelector<HTMLInputElement>('[data-ref="killsRange"]');
    if (killsRange) killsRange.value = String(this.setup.killsToWin);
    const killsVal = this.uiEl.querySelector<HTMLElement>('[data-ref="killsVal"]');
    if (killsVal) killsVal.textContent = String(this.setup.killsToWin);
    const killsRow = this.uiEl.querySelector<HTMLElement>('[data-ref="killsRow"]');
    if (killsRow) killsRow.hidden = this.setup.mode !== 'points';
    const modeHint = this.uiEl.querySelector<HTMLElement>('[data-ref="modeHint"]');
    if (modeHint) {
      modeHint.textContent = this.setup.mode === 'points'
        ? '先累积到目标击破数获胜，阵亡后会在场边重生。'
        : '没有重生，全场活到最后的人获胜；你倒下时对局立即结算。';
    }
    const nameInput = this.uiEl.querySelector<HTMLInputElement>('[data-ref="nameInput"]');
    if (nameInput && document.activeElement !== nameInput) nameInput.value = this.setup.playerName;
  }

  private syncSettingsUI(): void {
    this.uiEl.querySelectorAll<HTMLButtonElement>('[data-pref]').forEach((btn) => {
      const key = btn.dataset.pref as keyof GamePreferences;
      const on = Boolean(this.prefs[key]);
      btn.classList.toggle('is-on', on);
      btn.setAttribute('aria-pressed', String(on));
    });
    const volume = this.uiEl.querySelector<HTMLInputElement>('[data-pref-range="volume"]');
    if (volume) volume.value = String(Math.round(this.prefs.volume * 100));
    const touch = this.uiEl.querySelector<HTMLSelectElement>('[data-pref-select="touchControls"]');
    if (touch) touch.value = this.prefs.touchControls;
    const quality = this.uiEl.querySelector<HTMLSelectElement>('[data-pref-select="quality"]');
    if (quality) quality.value = this.prefs.quality;
    this.muteLabel.textContent = this.prefs.muted ? '已静音' : '音效开';
  }

  private applyPreferenceChange(): void {
    this.hooks.savePreferences();
    this.controller.applyPreferences(this.prefs);
    this.syncSettingsUI();
    this.updateTouchVisibility();
  }

  private saveSetup(): void {
    try {
      window.localStorage.setItem(SETUP_KEY, JSON.stringify(this.setup));
    } catch {
      // ignore
    }
  }

  refreshRecords(): void {
    const r = this.records;
    this.elRecords.textContent = r.played > 0
      ? `生涯战绩 · ${r.played} 场 / 胜 ${r.wins} 场 · 最高连击 ${r.bestCombo} · 单局最高击破 ${r.bestKills}`
      : '尚无战绩 — 来打你的第一场大乱斗。';
  }

  setRecordFlags(flags: RecordFlags): void {
    this.recordFlags = flags;
  }

  // ---------- 事件绑定 ----------

  private bindEvents(): void {
    const signal = this.abort.signal;
    this.uiEl.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      // 只在游戏 UI 内部匹配，避免命中站点 html[data-theme] 等祖先属性
      const within = <T extends HTMLElement>(sel: string): T | null => {
        const el = target.closest<T>(sel);
        return el && this.uiEl.contains(el) ? el : null;
      };
      const segBtn = within('[data-seg-value]');
      if (segBtn) {
        const group = segBtn.closest<HTMLElement>('[data-seg]')?.dataset.seg;
        const value = segBtn.dataset.segValue ?? '';
        if (group === 'mode') this.setup.mode = value as GameMode;
        else if (group === 'fighterCount') this.setup.fighterCount = Number(value);
        else if (group === 'difficulty') this.setup.difficulty = value as Difficulty;
        this.syncSetupUI();
        this.saveSetup();
        return;
      }
      const colorBtn = within('[data-color]');
      if (colorBtn) {
        this.setup.playerColor = Number(colorBtn.dataset.color);
        this.controller.setPlayerColor(this.setup.playerColor);
        this.syncSetupUI();
        this.saveSetup();
        return;
      }
      const themeBtn = within('button[data-theme]');
      if (themeBtn) {
        this.setup.arenaTheme = themeBtn.dataset.theme as ArenaTheme;
        this.controller.setArenaTheme(this.setup.arenaTheme);
        this.syncSetupUI();
        this.saveSetup();
        return;
      }
      const prefBtn = within('[data-pref]');
      if (prefBtn) {
        const key = prefBtn.dataset.pref as 'muted' | 'shake' | 'particles' | 'damageNumbers';
        this.prefs[key] = !this.prefs[key];
        this.applyPreferenceChange();
        return;
      }
      const actBtn = within('[data-act]');
      if (!actBtn) return;
      const act = actBtn.dataset.act;
      switch (act) {
        case 'open-setup':
          this.elSetup.hidden = false;
          break;
        case 'close-setup':
          this.elSetup.hidden = true;
          break;
        case 'start-match': {
          const nameInput = this.uiEl.querySelector<HTMLInputElement>('[data-ref="nameInput"]');
          const rawName = nameInput?.value.trim() ?? '';
          this.setup.playerName = (rawName || '玩家').slice(0, 8);
          this.saveSetup();
          this.elSetup.hidden = true;
          this.controller.startMatch({ ...this.setup });
          this.controller.setPlayerColor(this.setup.playerColor);
          break;
        }
        case 'open-help':
          this.elHelp.hidden = false;
          break;
        case 'close-help':
          this.elHelp.hidden = true;
          break;
        case 'open-settings':
          this.elSettings.hidden = false;
          this.syncSettingsUI();
          break;
        case 'close-settings':
          this.elSettings.hidden = true;
          break;
        case 'pause-game':
          this.controller.pause();
          break;
        case 'resume-game':
          this.controller.resume();
          break;
        case 'restart-game':
          this.elPause.hidden = true;
          this.controller.restartMatch();
          break;
        case 'again':
          this.elResults.hidden = true;
          this.controller.restartMatch();
          break;
        case 'to-menu':
          this.controller.backToMenu();
          break;
        case 'toggle-mute':
          this.prefs.muted = !this.prefs.muted;
          this.applyPreferenceChange();
          break;
        case 'fullscreen':
          this.toggleFullscreen();
          break;
        default:
          break;
      }
    }, { signal });

    const killsRange = this.uiEl.querySelector<HTMLInputElement>('[data-ref="killsRange"]');
    killsRange?.addEventListener('input', () => {
      this.setup.killsToWin = Number(killsRange.value);
      this.syncSetupUI();
      this.saveSetup();
    }, { signal });

    const nameInput = this.uiEl.querySelector<HTMLInputElement>('[data-ref="nameInput"]');
    nameInput?.addEventListener('input', () => {
      this.setup.playerName = nameInput.value.slice(0, 8);
      this.saveSetup();
    }, { signal });

    this.uiEl.querySelectorAll<HTMLInputElement>('[data-pref-range]').forEach((input) => {
      input.addEventListener('input', () => {
        if (input.dataset.prefRange === 'volume') {
          this.prefs.volume = Number(input.value) / 100;
          if (this.prefs.volume > 0) this.prefs.muted = false;
          this.controller.applyPreferences(this.prefs);
          this.syncSettingsUI();
        }
      }, { signal });
      input.addEventListener('change', () => this.applyPreferenceChange(), { signal });
    });
    this.uiEl.querySelectorAll<HTMLSelectElement>('[data-pref-select]').forEach((select) => {
      select.addEventListener('change', () => {
        const key = select.dataset.prefSelect as 'touchControls' | 'quality';
        const value = select.value as GamePreferences['touchControls'];
        this.prefs[key] = value as never;
        this.applyPreferenceChange();
      }, { signal });
    });

    // 触屏摇杆
    this.bindJoystick(signal);
    // 触屏按钮
    this.uiEl.querySelectorAll<HTMLButtonElement>('[data-touch]').forEach((btn) => {
      const action = btn.dataset.touch as 'punch' | 'kick' | 'jump' | 'dash' | 'block' | 'ult';
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.touchUsed = true;
        btn.classList.add('is-on');
        this.controller.pressTouch(action, true);
      }, { signal });
      const release = (): void => {
        btn.classList.remove('is-on');
        if (action === 'block') this.controller.pressTouch('block', false);
      };
      btn.addEventListener('pointerup', release, { signal });
      btn.addEventListener('pointercancel', release, { signal });
      btn.addEventListener('pointerleave', release, { signal });
      btn.addEventListener('contextmenu', (e) => e.preventDefault(), { signal });
    });

    this.uiEl.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') {
        this.touchUsed = true;
        this.updateTouchVisibility();
      }
    }, { signal });
  }

  private bindJoystick(signal: AbortSignal): void {
    const base = this.joyBase;
    let activeId: number | null = null;
    const update = (clientX: number, clientY: number): void => {
      const rect = base.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = (clientX - cx) / (rect.width / 2);
      let dy = (clientY - cy) / (rect.height / 2);
      const len = Math.hypot(dx, dy);
      if (len > 1) {
        dx /= len;
        dy /= len;
      }
      this.joyKnob.style.transform = `translate(calc(-50% + ${dx * 36}px), calc(-50% + ${dy * 36}px))`;
      this.controller.setTouchMove(dx, dy);
    };
    const reset = (): void => {
      activeId = null;
      this.joyKnob.style.transform = 'translate(-50%,-50%)';
      this.controller.setTouchMove(0, 0);
    };
    base.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      activeId = e.pointerId;
      base.setPointerCapture(e.pointerId);
      this.touchUsed = true;
      update(e.clientX, e.clientY);
    }, { signal });
    base.addEventListener('pointermove', (e) => {
      if (activeId === e.pointerId) update(e.clientX, e.clientY);
    }, { signal });
    base.addEventListener('pointerup', (e) => {
      if (activeId === e.pointerId) reset();
    }, { signal });
    base.addEventListener('pointercancel', reset, { signal });
  }

  private toggleFullscreen(): void {
    try {
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
      else void this.rootEl.requestFullscreen?.().catch(() => {});
    } catch {
      // ignore
    }
  }

  private later(fn: () => void, ms: number): TimeoutId {
    const id = setTimeout(() => {
      this.timers.delete(id);
      fn();
    }, ms);
    this.timers.add(id);
    return id;
  }

  private clearLater(id: TimeoutId | null): void {
    if (id === null) return;
    clearTimeout(id);
    this.timers.delete(id);
  }

  // ---------- 引擎回调 ----------

  onStateChange(state: EngineState): void {
    this.showState(state);
  }

  private showState(state: EngineState): void {
    this.state = state;
    const inMatch = state === 'countdown' || state === 'fighting' || state === 'paused' || state === 'finished';
    this.elMenu.hidden = state !== 'menu';
    this.elTopbar.hidden = state !== 'menu';
    this.elHud.hidden = !inMatch;
    if (state !== 'paused') this.elPause.hidden = true;
    else this.elPause.hidden = false;
    if (state !== 'finished') {
      this.elResults.hidden = true;
      this.clearLater(this.resultsTimer);
      this.resultsTimer = null;
      this.pendingResult = null;
    }
    if (state === 'menu') {
      this.elSetup.hidden = true;
      this.elHelp.hidden = true;
      this.elSettings.hidden = true;
      this.elCombo.hidden = true;
      this.elFeed.replaceChildren();
      this.elCount.hidden = true;
      this.clearLater(this.countTimer);
      this.countTimer = null;
    }
    if (state === 'finished') {
      this.elCount.hidden = true;
      this.clearLater(this.countTimer);
      this.countTimer = null;
    }
    if (state === 'countdown' || state === 'fighting') {
      this.elSettings.hidden = true;
      this.elHelp.hidden = true;
    }
    this.updateTouchVisibility();
  }

  onCountdown(label: string): void {
    this.elCount.hidden = false;
    this.elCount.textContent = label;
    this.elCount.classList.toggle('is-fight', label === 'FIGHT');
    this.elCount.classList.remove('is-pop');
    void this.elCount.offsetWidth;
    this.elCount.classList.add('is-pop');
    this.clearLater(this.countTimer);
    if (label === 'FIGHT') {
      this.countTimer = this.later(() => {
        this.elCount.hidden = true;
      }, 650);
    }
  }

  onHud(s: HudSnapshot): void {
    const p = s.player;
    if (p.name !== this.lastPlayerName) {
      this.lastPlayerName = p.name;
      this.elPlayerName.textContent = p.name;
      this.elPlayerName.style.color = p.colorCss;
    }
    const hpPct = `${Math.max(0, Math.min(100, (p.hp / p.maxHp) * 100)).toFixed(1)}%`;
    this.hpFill.style.width = hpPct;
    this.hpGhost.style.width = hpPct;
    this.hpFill.classList.toggle('is-low', p.hp <= 30);
    this.hpText.textContent = String(Math.max(0, p.hp));
    this.energyFill.style.width = `${Math.max(0, Math.min(100, p.energy)).toFixed(1)}%`;
    const ultReady = p.energy >= 100 && p.alive && s.state === 'fighting';
    this.energyWrap.classList.toggle('is-full', ultReady);
    this.ultHint.hidden = !ultReady;
    this.dashChip.classList.toggle('is-ready', s.dashReady);
    this.blockChip.hidden = !s.blocking;

    const sorted = [...s.fighters].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths || b.hp - a.hp);
    const rank = sorted.findIndex((f) => f.isPlayer) + 1;
    this.elRankLabel.textContent = p.alive || s.mode === 'points' ? `第 ${rank} 名` : '已淘汰';

    const clockText = s.timeLeftSec !== null ? formatClock(s.timeLeftSec) : formatClock(s.elapsedSec);
    if (this.elClock.textContent !== clockText) this.elClock.textContent = clockText;
    this.elClock.classList.toggle('is-danger', s.timeLeftSec !== null && s.timeLeftSec <= 30);
    const modeText = s.mode === 'points'
      ? `积分赛 · 先得 ${s.killsToWin} 破 · 存活 ${s.aliveCount}`
      : `淘汰赛 · 存活 ${s.aliveCount}`;
    if (modeText !== this.lastModeLine) {
      this.lastModeLine = modeText;
      this.elModeLine.textContent = modeText;
    }

    if (!p.alive && s.mode === 'points') {
      this.elRespawn.hidden = false;
      this.elRespawn.textContent = `已倒下 · ${Math.ceil(Math.max(0, s.respawnIn))} 秒后重生`;
    } else {
      this.elRespawn.hidden = true;
    }

    const now = performance.now();
    if (now - this.lastBoardAt >= 220) {
      this.lastBoardAt = now;
      this.elBoard.innerHTML = sorted.map((f, i) => {
        const cls = ['sg-brow', f.isPlayer ? 'is-me' : '', f.alive ? '' : 'is-dead'].join(' ').trim();
        return `<li class="${cls}">
          <span class="sg-rank sg-rank-${i + 1}">${i + 1}</span>
          <span class="sg-dot" style="background:${escapeHtml(f.colorCss)}"></span>
          <span class="sg-bname">${escapeHtml(f.name)}</span>
          <span class="sg-bstat">${f.kills} 破 · ${f.deaths} 倒</span>
          ${f.alive ? '' : '<span class="sg-bdead">阵亡</span>'}
        </li>`;
      }).join('');
    }
  }

  onFeed(text: string, kind: 'kill' | 'info' | 'warn', colorCss?: string): void {
    const li = document.createElement('li');
    li.className = `sg-feed-item sg-feed-${kind}`;
    const dot = document.createElement('span');
    dot.className = 'sg-feed-dot';
    dot.style.background = colorCss ?? (kind === 'kill' ? '#ffd166' : kind === 'warn' ? '#ff5d73' : '#67e8f9');
    li.append(dot, document.createTextNode(text));
    this.elFeed.prepend(li);
    while (this.elFeed.children.length > 6) this.elFeed.lastElementChild?.remove();
    this.later(() => li.classList.add('is-leaving'), 3800);
    this.later(() => li.remove(), 4400);
  }

  onAnnounce(main: string, sub?: string): void {
    this.announceMain.textContent = main;
    this.announceSub.textContent = sub ?? '';
    this.announceSub.hidden = !sub;
    this.elAnnounce.hidden = false;
    this.elAnnounce.classList.remove('is-show');
    void this.elAnnounce.offsetWidth;
    this.elAnnounce.classList.add('is-show');
    this.clearLater(this.announceTimer);
    this.announceTimer = this.later(() => {
      this.elAnnounce.hidden = true;
      this.elAnnounce.classList.remove('is-show');
    }, 1650);
  }

  onCombo(hits: number): void {
    if (hits >= 2) {
      this.elCombo.hidden = false;
      this.elComboNum.textContent = String(hits);
      this.elCombo.classList.remove('is-pop');
      void this.elCombo.offsetWidth;
      this.elCombo.classList.add('is-pop');
    } else {
      this.elCombo.hidden = true;
    }
  }

  onPlayerHurt(): void {
    this.elFlash.classList.add('is-on');
    this.clearLater(this.flashTimer);
    this.flashTimer = this.later(() => this.elFlash.classList.remove('is-on'), 150);
  }

  onPlayerDeath(): void {
    this.elFlash.classList.add('is-on', 'is-heavy');
    this.clearLater(this.flashTimer);
    this.flashTimer = this.later(() => this.elFlash.classList.remove('is-on', 'is-heavy'), 420);
  }

  onMatchEnd(result: MatchResult): void {
    this.pendingResult = result;
    this.clearLater(this.resultsTimer);
    this.resultsTimer = this.later(() => {
      if (this.pendingResult) this.showResults(this.pendingResult);
    }, 1300);
  }

  private showResults(r: MatchResult): void {
    const title = this.uiEl.querySelector<HTMLElement>('[data-ref="resultTitle"]')!;
    const main = this.uiEl.querySelector<HTMLElement>('[data-ref="resultMain"]')!;
    const sub = this.uiEl.querySelector<HTMLElement>('[data-ref="resultSub"]')!;
    const badges = this.uiEl.querySelector<HTMLElement>('[data-ref="resultBadges"]')!;
    const stats = this.uiEl.querySelector<HTMLElement>('[data-ref="resultStats"]')!;
    const table = this.uiEl.querySelector<HTMLOListElement>('[data-ref="resultTable"]')!;

    title.textContent = `${r.mode === 'points' ? '积分赛' : '淘汰赛'} · 用时 ${formatClock(r.durationSec)}`;
    if (r.winner.isPlayer) {
      main.textContent = '你赢了！';
      main.style.color = '';
    } else {
      main.textContent = `第 ${r.placement} 名`;
      main.style.color = '';
    }
    sub.textContent = `${r.winner.name} 获得最终胜利`;

    const badgeList: string[] = [];
    if (this.recordFlags.win) badgeList.push('本场获胜');
    if (this.recordFlags.newBestCombo) badgeList.push('新纪录 · 最高连击');
    if (this.recordFlags.newBestKills) badgeList.push('新纪录 · 单局击破');
    badges.innerHTML = badgeList.map((b) => `<span class="sg-badge">${escapeHtml(b)}</span>`).join('');
    badges.hidden = badgeList.length === 0;

    stats.innerHTML = [
      ['击破', r.playerKills],
      ['阵亡', r.playerDeaths],
      ['总伤害', r.playerDamage],
      ['最高连击', r.maxCombo],
    ].map(([label, value]) => `<div class="sg-stat"><strong>${value}</strong><span>${label}</span></div>`).join('');

    table.innerHTML = r.standings.map((f, i) => {
      const cls = ['sg-trow', f.isPlayer ? 'is-me' : '', f.alive ? '' : 'is-dead'].join(' ').trim();
      return `<li class="${cls}">
        <span class="sg-rank sg-rank-${i + 1}">${i + 1}</span>
        <span class="sg-dot" style="background:${escapeHtml(f.colorCss)}"></span>
        <span class="sg-bname">${escapeHtml(f.name)}${f.isPlayer ? '（你）' : ''}</span>
        <span class="sg-bstat">${f.kills} 破 · ${f.deaths} 倒 · ${f.damageDealt} 伤害</span>
      </li>`;
    }).join('');

    this.elResults.hidden = false;
  }

  private updateTouchVisibility(): void {
    const inFight = this.state === 'fighting' || this.state === 'countdown';
    const want = inFight && (
      this.prefs.touchControls === 'always'
      || (this.prefs.touchControls === 'auto' && (this.coarsePointer || this.touchUsed))
    );
    this.elTouch.hidden = !want;
  }

  dispose(): void {
    this.abort.abort();
    for (const id of this.timers) clearTimeout(id);
    this.timers.clear();
    this.uiEl.remove();
  }
}

export { DEFAULT_PREFERENCES };

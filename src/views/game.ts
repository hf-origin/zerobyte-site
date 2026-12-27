import { stickmanShellHtml } from '../game';
import type { ViewResult } from './context';

export function renderGame(): ViewResult {
  return {
    title: '霓虹火柴人乱斗',
    html: stickmanShellHtml(),
  };
}

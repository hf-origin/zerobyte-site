import fullLogoSvg from '../assets/logo-full.svg?raw';
import markSvg from '../assets/logo-mark.svg?raw';

function cleanSvg(svg: string): string {
  return svg.replace(/<\?xml[^>]*\?>\s*/i, '').replace(/<!DOCTYPE[^>]*>\s*/i, '');
}

export const fullLogoHtml = cleanSvg(fullLogoSvg);
export const markLogoHtml = cleanSvg(markSvg);

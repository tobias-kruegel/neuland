/** Eigene Symbole als SVG. */
import type { GoodId } from '../sim/data';
const s = (b: string, v = 24) => `<svg viewBox="0 0 ${v} ${v}" aria-hidden="true" focusable="false">${b}</svg>`;
const L = 'stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"';
export const GOOD_ICON: Record<GoodId, string> = {
  holz: s('<g fill="#a9713f"><rect x="3" y="13" width="18" height="6" rx="3"/><rect x="5" y="6" width="16" height="6" rx="3"/></g><g fill="#e6c08d"><circle cx="6" cy="16" r="2.3"/><circle cx="8" cy="9" r="2.3"/></g><g fill="none" stroke="#a9713f"><circle cx="6" cy="16" r="1"/><circle cx="8" cy="9" r="1"/></g>'),
  ziegel: s('<g fill="#c9623f"><rect x="3" y="14" width="8.5" height="5.5"/><rect x="12.5" y="14" width="8.5" height="5.5"/><rect x="7.5" y="7.5" width="9" height="5.5"/></g><g fill="#e08a66"><rect x="3" y="14" width="8.5" height="1.6"/><rect x="12.5" y="14" width="8.5" height="1.6"/><rect x="7.5" y="7.5" width="9" height="1.6"/></g>'),
  fisch: s('<path fill="#7fb6cf" d="M3 12c3-5 9-6 13-1.5L21 7v10l-5-3.5C12 18 6 17 3 12z"/><path fill="#c8e4ee" d="M4 12.6c3 3 8 3.4 11.4.4-4 1-8 .8-11.400-.4z"/><circle cx="7.500" cy="11" r="1.100" fill="#12394a"/>'),
  getreide: s('<g stroke="#e0b445" stroke-width="1.600" fill="none"><path d="M12 21V6"/></g><g fill="#f0cb62"><ellipse cx="12" cy="4.500" rx="1.700" ry="2.600"/><ellipse cx="8.800" cy="8.500" rx="1.600" ry="2.700" transform="rotate(-35 8.800 8.500)"/><ellipse cx="15.200" cy="8.500" rx="1.600" ry="2.700" transform="rotate(35 15.200 8.500)"/><ellipse cx="8.800" cy="13.300" rx="1.600" ry="2.700" transform="rotate(-35 8.800 13.300)"/><ellipse cx="15.200" cy="13.300" rx="1.600" ry="2.700" transform="rotate(35 15.200 13.300)"/></g>'),
  salz: s('<path fill="#f4f1e8" d="M2.500 19.500 9 8l4 5.500 2.500-3.500 6 9.500z"/><path fill="#c9d3d6" d="M9 8l4 5.500-1.500 6h-9z" opacity=".55"/>'),
  brot: s('<path fill="#d1904a" d="M3 14c0-5 4-8 9-8s9 3 9 8c0 3-2 4.500-4 4.500H7C5 18.500 3 17 3 14z"/><g stroke="#f3cf98" stroke-width="1.700" stroke-linecap="round"><path d="M8.500 9.500l1.800 3.500M12.200 8.600l1.800 3.500M16 9.500l1.500 3"/></g>'),
  salzfisch: s('<rect x="4" y="8" width="16" height="12" rx="2" fill="#a9713f"/><path d="M4 12h16M4 16.500h16" stroke="#6e4624" stroke-width="1.400"/><path fill="#9cc6d8" d="M7 8c.5-4 3-5.500 5-5.500S16.500 4 17 8z"/><circle cx="10.500" cy="5.700" r=".9" fill="#12394a"/>'),
  oel: s('<path fill="#1f2529" stroke="#8aa0a8" stroke-width="1.200" d="M12 3c4 5.500 6.500 8.500 6.500 12A6.500 6.500 0 0 1 5.500 15C5.500 11.500 8 8.500 12 3z"/><path d="M8.500 15.500a3.500 3.500 0 0 0 3 3.300" stroke="#c7d5da" stroke-width="1.500" fill="none" stroke-linecap="round"/>'),
  kerosin: s('<path fill="#f3c35a" d="M12 4c2.500 3 3.500 4.500 3.500 6.500a3.500 3.500 0 0 1-7 0C8.500 8.500 9.500 7 12 4z"/><path fill="none" stroke="#d8dfe0" stroke-width="1.500" d="M8 14.500C5.500 11 6.500 6 9 3h6c2.500 3 3.500 8 1 11.500"/><path fill="#b98a3c" d="M7 15h10l1.500 5.500h-13z"/>'),
  kupfer: s('<path fill="#c9713e" d="M3 17l3-6h12l3 6v2H3z"/><path fill="#eba673" d="M6 11h12l1.300 2.600H4.700z"/><path fill="#c9713e" d="M8 5.500h8l1.800 4H6.200z"/><path fill="#eba673" d="M8 5.500h8l.6 1.400H7.400z"/>'),
  glas: s('<path fill="#9fd4d6" opacity=".85" d="M9.500 3h5v5c3 1.500 4 4 4 7v4a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2v-4c0-3 1-5.500 4-7z"/><path d="M8.500 13v5" stroke="#fff" stroke-width="1.700" stroke-linecap="round"/><rect x="9" y="2.200" width="6" height="2.400" rx=".8" fill="#e9f6f5"/>'),
  radio: s('<path fill="#8c5632" d="M4 20V10a8 7 0 0 1 16 0v10z"/><circle cx="12" cy="10.500" r="4.200" fill="#e2c48d"/><g stroke="#8c5632" stroke-width="1.200"><path d="M9 9h6M8.200 11h7.600M9.500 13h5"/></g><circle cx="8.500" cy="17.300" r="1.300" fill="#f0d9a8"/><circle cx="15.500" cy="17.300" r="1.300" fill="#f0d9a8"/>'),
};
export const ICON = {
  pause: s('<path fill="currentColor" d="M6 5h4v14H6zM14 5h4v14h-4z"/>'),
  play1: s('<path fill="currentColor" d="M8 5l11 7-11 7z"/>'),
  play2: s('<path fill="currentColor" d="M4 5l9 7-9 7zM12 5l9 7-9 7z"/>'),
  play3: s('<path fill="currentColor" d="M2 6l7 6-7 6zM8.500 6l7 6-7 6zM15 6l7 6-7 6z"/>'),
  parzellen: s(`<path ${L} d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14"/>`),
  handel: s(`<path ${L} d="M3 16h18l-2.500 4h-13zM6 16v-5h7v5M9 11V5M9 6l7 5"/>`),
  amt: s(`<path ${L} d="M3 20h18M5 20v-9M10 20v-9M14 20v-9M19 20v-9M3 11l9-7 9 7z"/>`),
  erfindung: s(`<path ${L} d="M9 18h6M10 21h4M8 14a6 6 0 1 1 8 0c-1 1-1 2-1 4H9c0-2 0-3-1-4z"/>`),
  diplomatie: s(`<path ${L} d="M6 3h9l4 4v14H6zM15 3v4h4M9 11h7M9 14h7M9 17h3"/><circle cx="16" cy="18" r="2" fill="currentColor"/>`),
  meldung: s(`<path ${L} d="M4 5h16v12H9l-5 4z"/>`),
  menue: s(`<path ${L} d="M4 7h16M4 12h16M4 17h16"/>`),
  zu: s(`<path ${L} d="M6 6l12 12M18 6L6 18"/>`),
  warn: s('<path fill="#f2b84b" d="M12 3l10 18H2z"/><path stroke="#17323f" stroke-width="2.200" stroke-linecap="round" d="M12 10v5M12 18v.2"/>'),
  Wohnen: s(`<path ${L} d="M3 12l9-8 9 8M6 10v10h12V10M10 20v-6h4v6"/>`),
  Versorgung: s(`<path ${L} d="M4 14c0-5 4-7 8-7s8 2 8 7c0 2-1 4-3 4H7c-2 0-3-2-3-4zM9 10l1 3M13 9.500l1 3"/>`),
  Rohstoffe: s(`<path ${L} d="M4 20L14 10M9 5c4-1 8 1 10 5-3-1-5-1-7 0M9 5c2 1 3 3 3 5"/>`),
  Industrie: s(`<path ${L} d="M3 20V11l5 3v-3l5 3v-3l5 3V4h3v16zM7 17h2M12 17h2"/>`),
  Verkehr: s(`<circle cx="12" cy="5" r="2" ${L}/><path ${L} d="M12 7v13M8 10h8M4 14c0 4 4 6 8 6s8-2 8-6"/>`),
} as const;

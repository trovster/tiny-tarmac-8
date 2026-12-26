import { ArrowDown02Icon, ArrowLeft01Icon, ArrowRight01Icon, ArrowUp02Icon, HandIcon, Megaphone01Icon, PauseIcon, PlayIcon, RefreshIcon, VolumeHighIcon, VolumeMute02Icon } from '@hugeicons/core-free-icons'

type Icon = readonly (readonly [string, { readonly [key: string]: string | number }])[]
/** Hugeicons are `[tag, attributes][]` trees: render one to an inline SVG string that inherits `currentColor` and the font size. */
const svg = (icon: Icon) =>
  `<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" aria-hidden="true" focusable="false">${icon
    .map(([tag, attrs]) => `<${tag} ${Object.entries(attrs).filter(([k]) => k !== 'key').map(([k, v]) => `${k.replace(/[A-Z]/g, c => '-' + c.toLowerCase())}="${v}"`).join(' ')}/>`)
    .join('')}</svg>`

export const icons = {
  pause: svg(PauseIcon), play: svg(PlayIcon), sound: svg(VolumeHighIcon), muted: svg(VolumeMute02Icon), reset: svg(RefreshIcon),
  left: svg(ArrowLeft01Icon), right: svg(ArrowRight01Icon), up: svg(ArrowUp02Icon), down: svg(ArrowDown02Icon), handbrake: svg(HandIcon),
  star: '<svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true"><path fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="m12 2.8 2.9 5.9 6.5.9-4.7 4.6 1.1 6.4L12 17.5l-5.8 3.1 1.1-6.4-4.7-4.6 6.5-.9z"/></svg>',
  lock: '<svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.6" d="M7 11V8a5 5 0 0 1 10 0v3"/><rect x="4" y="10.5" width="16" height="11" rx="2" fill="currentColor"/></svg>',
  horn: svg(Megaphone01Icon),
  // A bale of hay (with a ribbon at Christmas), a hen, coloured by --c, and a tractor.
  bale: '<svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true"><rect x="1" y="5.5" width="22" height="14.5" rx="2.6" fill="var(--c)"/><path fill="none" stroke="#26272d" stroke-opacity=".5" stroke-width="1.5" d="M4 10h3M11 8.6h3M17.4 11h3M10.5 13h4M3.4 16h3.4M12 17.2h3M17.6 16h2.6"/><path fill="none" stroke="var(--string, #8a5a2c)" stroke-width="2" d="M8.7 5.5V20M15.6 5.5V20"/></svg>',
  hen: '<svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true"><path fill="#e2483a" d="M14.6 4.6c0-1.5 1-2.3 1.7-1.5.3-1.5 1.9-1.6 2 0 .9-.6 1.8.2 1.4 1.6l-.6 2h-4z"/><path fill="#f0912e" d="m20.4 6.6 3 1.7-3 1.3zM10 19h1.8v3.4H10zM13.6 19h1.8v3.4h-1.8z"/><path fill="var(--c)" d="M1.4 6.2c2.7.2 4.4 1.7 5.6 3.4 2.600 1.300 5.200 1 7-1.500.300-3 1.600-4.500 3.600-4.500 2.200 0 3.600 1.600 3.600 4.200 0 1.900-.2 3-.2 5 0 4.600-3.500 7.300-8 7.300-5.600 0-9.400-4.100-11.600-13.900z"/><circle cx="18" cy="7" r="1.050" fill="#26272d"/><path fill="none" stroke="#26272d" stroke-opacity=".4" stroke-width="1.600" stroke-linecap="round" d="M9 13.600c1.300 2.200 4.300 2.300 6 .3"/></svg>',
  tractor: '<svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true"><path fill="currentColor" d="M3.500 2.500h9.500v2h-1.300l1.100 4.700h3.400V5h2v4.200H21c.8 0 1.500.7 1.500 1.500v4.200a4.200 4.200 0 0 0-7.300 2.600h-1.500A6.300 6.300 0 0 0 3 11.600l1.900-7.100H3.500zM7 4.500 5.800 9.300h4.900L9.600 4.500z"/><path fill="currentColor" fill-rule="evenodd" d="M7.400 12.600a4.900 4.900 0 1 1 0 9.800 4.900 4.900 0 0 1 0-9.800zm0 3a1.900 1.900 0 1 0 0 3.800 1.900 1.900 0 0 0 0-3.800zM19.200 15.600a3.400 3.400 0 1 1 0 6.800 3.400 3.400 0 0 1 0-6.800zm0 2.300a1.100 1.100 0 1 0 0 2.200 1.100 1.100 0 0 0 0-2.200z"/></svg>',
}

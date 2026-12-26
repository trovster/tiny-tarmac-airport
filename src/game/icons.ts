import { ArrowDown02Icon, ArrowLeft01Icon, ArrowRight01Icon, ArrowUp02Icon, HandIcon, PauseIcon, PlayIcon, RefreshIcon, VolumeHighIcon, VolumeMute02Icon } from '@hugeicons/core-free-icons'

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
  // Coloured by --c: a suitcase, a package or a present for its terminal, and a plane.
  bag: '<svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true"><path fill="none" stroke="#fff6e4" stroke-width="2.4" d="M8.5 6V2.6h7V6"/><rect x="1.5" y="5.5" width="21" height="16" rx="2.5" fill="var(--c)"/><path fill="#26272d" opacity=".45" d="M6 5.5h2.6v16H6zM15.4 5.5H18v16h-2.6z"/></svg>',
  box: '<svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true"><path fill="#b98a57" d="M1.5 3.5h21v18h-21z"/><path fill="#fff" d="M4.5 6h15v13h-15z"/><path fill="var(--c)" d="M5.7 7.2h12.6v10.6H5.7z"/></svg>',
  present: '<svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true"><path fill="var(--c)" d="M1.5 6.5h21v15h-21z"/><path fill="#fff" d="M12 7 4 6.6V.8zM12 7l8-.4V.8z"/></svg>',
  plane: '<svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true"><path fill="currentColor" d="M12 1.5c1.1 0 1.7 1.2 1.7 2.6v4.4l8.8 1.6v3.2l-8.8.9-.5 5 3 1.4v1.9L12 21.8l-4.2.7v-1.9l3-1.4-.5-5-8.8-.9v-3.2l8.8-1.6V4.1c0-1.4.6-2.6 1.7-2.6z"/></svg>',
}

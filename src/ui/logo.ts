/** A suitcase: x, y, width, height and colour. */
const bag = (x: number, y: number, w: number, h: number, c: string) => `<path fill="none" d="M${x + w * 0.34} ${y}v-9h${w * 0.32}v9"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="7" fill="${c}"/><path stroke-width="5" d="M${x + w * 0.26} ${y + 3}v${h - 6}M${x + w * 0.74} ${y + 3}v${h - 6}"/>`
const BAGS = `<g transform="rotate(-7 80 100)">${bag(16, 70, 64, 50, '#1fa39b')}${bag(84, 72, 62, 48, '#8a5cc9')}${bag(26, 20, 58, 42, '#e667a3')}${bag(88, 24, 48, 40, '#74b23c')}${bag(52, -28, 52, 38, '#3b86d8')}</g>`
const FONT = 'font-family="Barlow, sans-serif" font-weight="900" font-style="italic"'
/** The truck seen from the side, about 250 × 175, wheels on y = 175. */
const truck = (load: string) => `
  <g stroke="#1d1e23" stroke-width="7" stroke-linejoin="round">
    ${load}
    <path fill="#df3b30" d="M4 118h148V52q0-12 12-12h38q12 0 18 10l22 40q4 7 4 16v38H4z"/>
    <path fill="#9fd0d8" d="M174 58h24q7 0 10 6l14 26h-48z"/>
    <path fill="#fff" stroke-width="5" d="M234 108h12v16h-12z"/><path fill="none" stroke-width="5" d="M8 131h142"/>
    <circle cx="48" cy="148" r="24" fill="#2f3138"/><circle cx="196" cy="148" r="24" fill="#2f3138"/><circle cx="48" cy="148" r="8" fill="#f3ead6"/><circle cx="196" cy="148" r="8" fill="#f3ead6"/>
  </g>`
const GLYPH = `x="912" y="196" text-anchor="middle" ${FONT} font-size="150" stroke-linejoin="round"`
/** The yellow 3, and the white border that goes behind it. */
const THREE = `<text ${GLYPH} fill="#ffbe3d" stroke="#26272d" stroke-width="16" paint-order="stroke">3</text>`
const BORDER = `<text ${GLYPH} fill="#fff" stroke="#fff" stroke-width="50">3</text>`
/** The app icons: the truck carrying the 3, about 250 × 196, from y = -20: the truck is where Tiny Tarmac's icon has it. */
export const ICON = truck(`<g transform="translate(-722 -75) scale(.88)">${BORDER}${THREE}</g>`)
/** The title lockup: road-sign slabs, the truck, and a yellow 3. All but the 3, the suitcases and the tagline is where Tiny Tarmac's logo has it. */
export const LOGO = `<svg class="logo-art" viewBox="0 -20 1000 540" role="img" aria-label="Tiny Tarmac 3">
  <g transform="rotate(-3 500 250)">
    <g fill="#fff" stroke="#fff" stroke-width="34" stroke-linejoin="round"><path d="M78 66h432l-22 146H56zM52 200h922l-34 224H18z"/><g transform="translate(560 27)"><path d="M2 40 30-12h70l54 50 50-2 46 66v60H4z"/></g>${BORDER}</g>
    <path fill="#26272d" d="M78 66h432l-22 146H56zM52 200h922l-34 224H18z"/>
    <path fill="#34353d" d="M66 372h880l-8 52H18l4-24z"/>
    <g fill="#f3ead6"><path d="M66 392h70l-2 12H64zM186 392h70l-2 12h-70zM306 392h70l-2 12h-70zM426 392h70l-2 12h-70zM546 392h70l-2 12h-70zM666 392h70l-2 12h-70zM786 392h70l-2 12h-70z"/></g>
    <g ${FONT}>
      <text x="92" y="190" font-size="156" fill="#ffbe3d" textLength="372" lengthAdjust="spacingAndGlyphs">TINY</text>
      <text x="58" y="364" font-size="216" fill="#fff" textLength="872" lengthAdjust="spacingAndGlyphs">TARMAC</text>
    </g>
    <g transform="translate(562 26)">${truck(BAGS)}</g>
    ${THREE}
    <text x="500" y="488" text-anchor="middle" ${FONT} font-size="45" fill="#fff" stroke="#26272d" stroke-width="14" stroke-linejoin="round" paint-order="stroke">Chaos at the airport.</text>
  </g></svg>`

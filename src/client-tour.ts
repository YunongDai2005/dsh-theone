/** The same outlined cell, ink and 220 × 110 canvas as the original setup. */
export const ring = (x: number, y: number, r: number, attributes = '') =>
  `<g class="theone-setup-a" ${attributes}><circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="currentColor" stroke-width="${Math.max(1.4, r * 0.16)}"/><circle cx="${x}" cy="${y}" r="${r * 0.34}" fill="currentColor"/></g>`

const picture = (art: string) => `<svg class="theone-tour" viewBox="0 0 220 110" fill="none" aria-hidden="true" stroke-linejoin="round" stroke-linecap="round">${art}</svg>`
const ink = 'stroke="currentColor" stroke-width="1.7"'
const line = (x: number, y: number, w: number, h = 5) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="currentColor" opacity=".28"/>`
const glow = (x: number, y: number, r: number) => `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor" opacity=".10"/>`
const route = (path: string) => `<path d="${path}" stroke="currentColor" stroke-width="1.5" opacity=".36" stroke-dasharray=".3 4.5"/>`
/** A single round bead travels the exact same curve as its dotted track. */
const bead = (path: string) => `${route(path)}<path class="theone-tour-bead" d="${path}" pathLength="100" stroke="currentColor" stroke-width="7" stroke-dasharray=".05 110" opacity="0"/>`
const paper = (x: number, y: number) => `<g transform="translate(${x} ${y})" ${ink}>
  <path d="M6 0h29l15 15v45a6 6 0 0 1-6 6H6a6 6 0 0 1-6-6V6a6 6 0 0 1 6-6Z" opacity=".72"/>
  <path d="M35 0v11a4 4 0 0 0 4 4h11" opacity=".52"/></g>`
const bookList = (x: number, earlier: boolean) => `<g transform="translate(${x} 40)">
  <rect x="0" y="0" width="74" height="61" rx="9" ${ink} opacity=".55"/>
  ${[15, 31, 47].map((y, i) => `<circle cx="13" cy="${y}" r="2.1" fill="currentColor" opacity=".5"/>
    ${line(22, y - 2.5, [39, 29, 43][i])}`).join('')}
  ${earlier ? `<g class="theone-tour-match">
    <rect x="19" y="9" width="45" height="12" rx="6" fill="currentColor" opacity=".14"/>
    <path d="M24 15h35" ${ink}/></g>
    <g class="theone-tour-found">${ring(13, 31, 6)}<path d="M24 31h25" ${ink}/></g>` : ''}
</g>`

export const newsPictures = {
  // The previous paragraph remains above the request. The reply below contracts.
  follow: picture(`${ring(31, 22, 10)}${line(53, 12, 105)}${line(53, 23, 90)}${line(53, 34, 53)}
    ${route('M31 40V72')}
    <g class="theone-tour-prompt">
      <rect x="125" y="46" width="70" height="23" rx="11.5" fill="currentColor" opacity=".12"/>
      <path d="M143 57.5h12m-4-4 4 4-4 4m26-4h-12m4-4-4 4 4 4" ${ink}/>
    </g>
    <g class="theone-tour-reply">${glow(31, 90, 16)}${ring(31, 90, 10)}
      <g class="theone-tour-shorten">${line(53, 82, 105)}${line(53, 93, 72)}</g>
    </g>`),

  // A side trip to the weather, then the ending of the report is revised.
  resume: picture(`${ring(25, 71, 12)}${route('M60 71H136')}
    ${bead('M43 71H60C79 71 80 43 98 43S117 71 136 71H150')}
    <g class="theone-tour-sun">${glow(98, 22, 19)}
      <circle cx="98" cy="22" r="8" ${ink}/>
      <path d="M98 6v4m0 24v4M82 22h4m24 0h4M86.7 10.7l2.8 2.8m17 17 2.8 2.8m0-22.6-2.8 2.8m-17 17-2.8 2.8" ${ink}/>
    </g>
    ${paper(157, 36)}${line(166, 54, 19, 4)}${line(166, 65, 32, 4)}${line(166, 75, 27, 4)}
    <rect class="theone-tour-write" x="166" y="85" width="30" height="4" rx="2" fill="currentColor"/>
  `),

  // One detail locates the earlier of two lists. The answer is on the next line.
  detail: picture(`${bookList(21, true)}${bookList(125, false)}
    ${bead('M111 18H72Q60 18 60 31V48')}
    <g class="theone-tour-prompt"><rect x="111" y="6" width="66" height="24" rx="12" fill="currentColor" opacity=".12"/>
      <path d="M123 18h35" ${ink}/><circle cx="166" cy="18" r="2" fill="currentColor"/></g>`),

  // The highlighted dates are copied into the letter. The coin stays behind.
  borrow: picture(`<g ${ink}>
      <rect x="15" y="14" width="64" height="52" rx="8" opacity=".72"/>
      <path d="M15 29h64M30 9v10m34-10v10" opacity=".65"/>
    </g>
    ${[39, 54].map(y => [27, 40, 53, 66].map(x => `<circle cx="${x}" cy="${y}" r="2.3" fill="currentColor" opacity=".32"/>`).join('')).join('')}
    <rect x="47" y="48" width="25" height="12" rx="6" fill="currentColor" opacity=".7"/>
    <g opacity=".58"><circle cx="26" cy="88" r="10" ${ink}/><path d="m22 83 4 5 4-5m-8 5h8m-8 3h8m-4-3v6" ${ink}/>
      ${line(45, 85, 30, 5)}</g>
    ${route('M87 38Q112 27 137 37')}${paper(146, 18)}
    ${line(156, 34, 17, 4)}${line(156, 63, 30, 4)}${line(156, 73, 21, 4)}
    <g class="theone-tour-dates"><rect class="theone-tour-arc" x="156" y="46" width="25" height="11" rx="5.5" fill="currentColor" opacity=".78"/></g>`),
} as const

// Paused off-screen. Each page starts at the beginning when first reached.
// The unanimated drawings are complete so reduced motion still shows the outcome.
export const tourCss = `
.theone-tour-match,.theone-tour-found{transform-box:fill-box;transform-origin:center}
.theone-tour-shorten,.theone-tour-write{transform-box:fill-box;transform-origin:left center}
.theone-tour-shorten{transform:scaleX(.58)}
.theone-tour-write{transform:scaleX(.68)}
.theone-tour-sun,.theone-tour-dates,.theone-tour-prompt{transform-box:fill-box;transform-origin:center}
@media(prefers-reduced-motion:no-preference){
  .theone-tour [class^=theone-tour-]{animation:var(--tour-motion) 4.8s ease-in-out .25s infinite both}
  .theone-setup-page[inert] .theone-tour [class^=theone-tour-]{animation-play-state:paused}
  .theone-tour-prompt{--tour-motion:theone-tour-prompt}
  .theone-tour-reply{--tour-motion:theone-tour-reply}
  .theone-tour-shorten{--tour-motion:theone-tour-shorten}
  .theone-tour-sun{--tour-motion:theone-tour-sun}
  .theone-tour-bead{--tour-motion:theone-tour-bead}
  .theone-tour-write{--tour-motion:theone-tour-write}
  .theone-tour-match{--tour-motion:theone-tour-match}
  .theone-tour-found{--tour-motion:theone-tour-found}
  .theone-tour-dates{--tour-motion:theone-tour-dates}
  .theone-tour-arc{--tour-motion:theone-tour-arc}
}
@keyframes theone-tour-prompt{0%,100%{opacity:0;transform:translateY(5px)}18%,90%{opacity:1;transform:none}}
@keyframes theone-tour-reply{0%,22%,100%{opacity:0}35%,89%{opacity:1}}
@keyframes theone-tour-shorten{0%,40%,100%{transform:scaleX(1)}62%,96%{transform:scaleX(.58)}}
@keyframes theone-tour-sun{0%,22%,75%,100%{opacity:.5;transform:scale(.9)}41%,55%{opacity:1;transform:scale(1.12)}}
@keyframes theone-tour-bead{0%,11%{opacity:0;stroke-dashoffset:0}20%{opacity:1}68%{opacity:1}75%,100%{opacity:0;stroke-dashoffset:-100}}
@keyframes theone-tour-write{0%,57%,100%{transform:scaleX(1);opacity:.28}69%{transform:scaleX(0);opacity:.28}82%,94%{transform:scaleX(.68);opacity:1}}
@keyframes theone-tour-match{0%,47%,100%{opacity:0}61%,94%{opacity:1}}
@keyframes theone-tour-found{0%,61%,100%{opacity:0;transform:translateY(-5px)}77%,94%{opacity:1;transform:none}}
@keyframes theone-tour-dates{0%,15%{opacity:0;transform:translateX(-109px)}22%{opacity:1;transform:translateX(-109px)}72%,90%{opacity:1;transform:none}100%{opacity:0;transform:none}}
@keyframes theone-tour-arc{0%,22%{transform:translateY(2.5px)}47%{transform:translateY(-19px)}72%,100%{transform:none}}
`

/** The same outlined cell, ink and 220 × 110 canvas as the original setup. */
export const ring = (x: number, y: number, r: number, attributes = '') =>
  `<g class="theone-setup-a" ${attributes}><circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="currentColor" stroke-width="${Math.max(1.4, r * 0.16)}"/><circle cx="${x}" cy="${y}" r="${r * 0.34}" fill="currentColor"/></g>`

// Use the card, topic cells, halo and messages from the 0.5 tour. These are
// illustrations of routing. The user's sidebar may have bubbles turned off.
const card = `<g class="theone-setup-a"><rect x="44" y="2" width="132" height="24" rx="8" fill="none" stroke="currentColor" stroke-width="1.6" opacity=".5"/>${ring(58, 14, 5.5)}<rect x="70" y="10.5" width="44" height="7" rx="3.5" fill="currentColor" opacity=".25"/></g>`
const halo = (x: number, y: number, r: number) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor" opacity=".12"/>`
const scene = (name: string, art: string) =>
  `<svg class="theone-tour theone-tour-${name}" viewBox="0 0 220 110" fill="none" aria-hidden="true" stroke-linejoin="round" stroke-linecap="round">${art}</svg>`
const route = (path: string) =>
  `<path d="${path}" stroke="currentColor" stroke-width="1.4" stroke-dasharray="1.5 4.5" opacity=".35"/>`
const line = (x: number, y: number, w: number, h = 6) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="currentColor"/>`
const paper = `<g stroke="currentColor" stroke-width="var(--theone-paper-weight,2)" fill="var(--s-bg)">
  <path d="M6 0h29l15 15v45a6 6 0 0 1-6 6H6a6 6 0 0 1-6-6V6a6 6 0 0 1 6-6Z"/>
  <path d="M35 0v11a4 4 0 0 0 4 4h11"/></g>
  <g opacity=".42">${line(10, 22, 19, 4)}${line(10, 32, 30, 4)}${line(10, 42, 24, 4)}</g>`

// A message follows its own curve. Use the track's arc length rather than
// interpolating between screen coordinates, even when the drawing scales.
const message = (path: string, when: 'first' | 'second' | 'third') =>
  `<path class="theone-tour-${when}" d="${path}" pathLength="100" stroke="currentColor" stroke-width="7" stroke-dasharray=".01 110" opacity="0"/>`
const first = 'M60 29Q62 53 82 62'
const aside = 'M66 29Q101 31 117 43'
const delivery = 'M50 48C80 18 112 18 137 37'

export const newsPictures = {
  // One main chat. Two destinations. The third message returns to the first.
  resume: scene('resume', `${card}${route(first)}${route(aside)}
    <g class="theone-tour-home">${halo(100, 67, 23)}${ring(100, 67, 17)}</g>
    <g class="theone-tour-aside">${halo(126, 52, 17)}${ring(126, 52, 12)}</g>
    <g opacity=".56">${ring(114, 92, 11)}${ring(76, 80, 10)}</g>
    <g opacity=".38">${ring(137, 73, 8)}${ring(151, 55, 7.5)}</g>
    ${message(first, 'first')}${message(aside, 'second')}${message(first, 'third')}`),

  // A phrase from the question lights up in the earlier of two replies.
  // Its owner lights up too, even though the other reply is more recent.
  detail: scene('detail', `<g class="theone-tour-owner">${halo(36, 24, 18)}${ring(36, 24, 12)}</g>
    <g opacity=".5">${ring(36, 59, 10)}</g>
    <path d="M64 6v98" stroke="currentColor" stroke-width="1.2" opacity=".2"/>
    <g opacity=".23">${line(80, 14, 78)}${line(80, 26, 54)}
      ${line(80, 49, 106)}${line(80, 61, 68)}</g>
    <g class="theone-tour-match">${line(110, 14, 28)}</g>
    <g class="theone-tour-question"><g opacity=".17">${line(124, 81, 80, 23)}</g>
      ${line(139, 90, 28, 5)}<g opacity=".38">${line(172, 90, 17, 5)}</g></g>`),

  // The original send / catch gesture. The parcel is the attachment itself.
  file: scene('file', `<g class="theone-tour-send">${ring(34, 56, 15)}</g>
    ${route(delivery)}
    <g class="theone-tour-catch">${halo(150, 38, 19)}${ring(150, 38, 13)}</g>
    <g opacity=".7">${ring(151, 66, 12)}</g><g opacity=".45">${ring(174, 49, 10)}${ring(128, 59, 8)}</g>
    <g transform="translate(50 48)"><g class="theone-tour-file-flight" style="--theone-paper-weight:2.8">
      <g transform="scale(.48) translate(-25 -33)">${paper}</g>
    </g></g>`),

  // A pending edit stops short of the document. Nothing is rewound.
  hold: scene('hold', `<g opacity=".45">${ring(28, 71, 9)}${ring(48, 82, 10)}</g>
    ${halo(47, 51, 20)}${ring(47, 51, 14)}${route('M65 51H146')}
    <g transform="translate(152 19)">${paper}</g>
    <g class="theone-tour-stop">${halo(112, 51, 19)}
      <g transform="translate(112 51) rotate(90)">${line(-9, -6, 18, 4)}${line(-9, 2, 18, 4)}</g></g>
    <circle class="theone-tour-pending" cx="86" cy="51" r="4.2" fill="currentColor"/>`),
} as const

// All four resting poses tell the story without motion. A slide's clock starts
// only when the slide is visible. The delays leave room for the page transition.
export const tourCss = `
.theone-tour-aside{opacity:.58}
.theone-tour-file-flight{transform:translate(45.4px,-23.9px)}
.theone-tour-match{opacity:.8}
@media(prefers-reduced-motion:no-preference){
  .theone-tour [class^="theone-tour-"]{
    transform-box:fill-box;transform-origin:center;
    animation:var(--theone-tour-motion) var(--theone-tour-duration,4.4s) ease-in-out .38s both infinite
  }
  .theone-setup-page[inert] .theone-tour [class^="theone-tour-"]{animation-play-state:paused}
  .theone-tour-resume{--theone-tour-duration:5.4s}
  .theone-tour-home{--theone-tour-motion:theone-tour-home}
  .theone-tour-aside{--theone-tour-motion:theone-tour-aside}
  .theone-tour-first{--theone-tour-motion:theone-tour-first}
  .theone-tour-second{--theone-tour-motion:theone-tour-second}
  .theone-tour-third{--theone-tour-motion:theone-tour-third}
  .theone-tour-owner{--theone-tour-motion:theone-tour-owner}
  .theone-tour-match{--theone-tour-motion:theone-tour-match}
  .theone-tour-question{--theone-tour-motion:theone-tour-question}
  .theone-tour-file{--theone-tour-duration:3.8s}
  .theone-tour-send{--theone-tour-motion:theone-tour-send}
  .theone-tour-catch{--theone-tour-motion:theone-tour-catch}
  .theone-tour-file-flight{--theone-tour-motion:theone-tour-file-flight}
  .theone-tour-pending{--theone-tour-motion:theone-tour-pending}
  .theone-tour-stop{--theone-tour-motion:theone-tour-stop}
}
@keyframes theone-tour-first{0%{opacity:0;stroke-dashoffset:0}4%,17%{opacity:1}20%,100%{opacity:0;stroke-dashoffset:-100}}
@keyframes theone-tour-second{0%,30%{opacity:0;stroke-dashoffset:0}34%,47%{opacity:1}50%,100%{opacity:0;stroke-dashoffset:-100}}
@keyframes theone-tour-third{0%,60%{opacity:0;stroke-dashoffset:0}64%,77%{opacity:1}80%,100%{opacity:0;stroke-dashoffset:-100}}
@keyframes theone-tour-home{0%,15%,46%,74%,100%{transform:none;opacity:.64}21%,81%{transform:scale(1.1);opacity:1}30%,39%,88%,95%{transform:none;opacity:1}}
@keyframes theone-tour-aside{0%,46%,75%,100%{transform:none;opacity:.55}51%{transform:scale(1.13);opacity:1}60%,70%{transform:none;opacity:1}}
@keyframes theone-tour-question{0%,100%{opacity:0;transform:translateY(5px)}18%,88%{opacity:1;transform:none}}
@keyframes theone-tour-match{0%,22%,100%{opacity:0;transform:scaleX(.35)}40%,86%{opacity:.88;transform:none}}
@keyframes theone-tour-owner{0%,36%,100%{opacity:.5;transform:none}47%{opacity:1;transform:scale(1.12)}60%,86%{opacity:1;transform:none}}
@keyframes theone-tour-send{0%,100%{transform:none}8%{transform:scale(1.09)}18%{transform:none}}
@keyframes theone-tour-catch{0%,70%,100%{transform:none;opacity:.68}80%{transform:scale(1.13);opacity:1}90%,95%{transform:none;opacity:1}}
@keyframes theone-tour-file-flight{
  0%{opacity:0;transform:translate(0,0) scale(.3);animation-timing-function:cubic-bezier(.4,0,.8,.5)}
  14%{opacity:1;transform:translate(13.6px,-11.5px) scale(.86);animation-timing-function:cubic-bezier(.25,.55,.6,1)}
  35%,51%{opacity:1;transform:translate(45.4px,-23.9px);animation-timing-function:cubic-bezier(.4,0,.75,.45)}
  68%{opacity:1;transform:translate(71.2px,-20.2px) scale(.86);animation-timing-function:cubic-bezier(.2,.5,.5,1)}
  79%,100%{opacity:0;transform:translate(92px,-11px) scale(.15)}
}
@keyframes theone-tour-pending{0%,100%{opacity:0;transform:translateX(-32px)}14%{opacity:1}44%,84%{opacity:1;transform:none}90%{opacity:0;transform:none}}
@keyframes theone-tour-stop{0%,26%,100%{opacity:.32;transform:scale(.88)}40%,88%{opacity:1;transform:none}}
`

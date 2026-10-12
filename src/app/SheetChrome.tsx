import s from "./chrome.module.css";

/**
 * Graphite filters for drafting lines. Noise nudges each stroke about a pixel off true,
 * and the same noise wears holes in it, so vector rules read as pencil on paper.
 */
export function PencilFilters() {
  return <svg className={s.filters} aria-hidden="true" focusable="false">
    <defs>
      <filter id="pencil" x="-2%" y="-2%" width="104%" height="104%" colorInterpolationFilters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="2" seed="7" result="tooth" />
        <feDisplacementMap in="SourceGraphic" in2="tooth" scale="1.8" xChannelSelector="R" yChannelSelector="G" result="wobble" />
        <feColorMatrix in="tooth" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1.4 .15" result="wear" />
        <feComposite in="wobble" in2="wear" operator="in" />
      </filter>
      {/* A softer lead pressed harder: coarser grain, more wander, fewer gaps. */}
      <filter id="pencil-heavy" x="-3%" y="-3%" width="106%" height="106%" colorInterpolationFilters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="2" seed="7" result="tooth" />
        <feDisplacementMap in="SourceGraphic" in2="tooth" scale="2.6" xChannelSelector="R" yChannelSelector="G" result="wobble" />
        <feColorMatrix in="tooth" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1.8 .05" result="wear" />
        <feComposite in="wobble" in2="wear" operator="in" />
      </filter>
    </defs>
  </svg>;
}

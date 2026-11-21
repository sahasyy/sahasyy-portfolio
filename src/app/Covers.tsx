import type { CSSProperties } from "react";
import { Icon } from "./Icons";
import c from "./covers.module.css";

/** The pieces that have a drawn cover; anything else shows its photograph. */
export const drawn = new Set(["catchup", "neurovision", "earth2echo", "doculabubu", "acm", "securecheck", "fox", "parkguard", "sola"]);

/** Every cover is drawn here in type and CSS, so the table has no pictures to wait for, and each piece gets a composition of its own. */
export function Cover({ id, playing = false }: { id: string; playing?: boolean }) {
  return <div className={`${c.cover} ${c[id]}`} data-playing={playing} aria-hidden="true">
    {id === "catchup" && <>
      <span className={c.coverTop}>CatchUp <span>Made for students</span></span>
      <div className={c.catchupCards}><span>your next<br /><strong>class.</strong></span><span>your next<br /><strong>lab.</strong></span><span>your next<br /><strong>people.</strong></span></div>
      <span className={c.coverBottom}>A little direction goes a long way.<Icon /></span>
    </>}
    {id === "neurovision" && <>
      <div className={c.coverTop}>NeuroVision <span>EEG / 01</span></div>
      <svg className={c.waveform} viewBox="0 0 500 180" fill="none">
        {Array.from({ length: 5 }, (_, row) => <path key={row} d={Array.from({ length: 140 }, (_, i) => `${i ? "L" : "M"}${(i * 3.6).toFixed(2)},${(26 + row * 31 + Math.sin(i * .6 + row) * 8 + Math.sin(i * .18) * Math.sin(i * 1.1) * 14).toFixed(2)}`).join(" ")} stroke="currentColor" strokeWidth="1.15" />)}
      </svg>
      <div className={c.coverBottom}>Finding meaning in the signal.<span>CNN + GNN</span></div>
    </>}
    {id === "earth2echo" && <>
      <span className={c.coverTop}>Earth2Echo<span>Sound from space</span></span>
      <div className={c.echoOrb}>{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ "--i": i } as CSSProperties} />)}</div>
      <span className={c.coverBottom}>The universe, in a different frequency.<span>♪</span></span>
    </>}
    {id === "doculabubu" && <>
      <span className={c.coverTop}>Doculabubu<span>Telehealth, searchable</span></span>
      <p className={c.docuAsk}>What did my doctor say about the dosage?</p>
      <div className={c.docuClip}><span>03:42</span><i /><span>14 s clip</span></div>
    </>}
    {id === "acm" && <>
      <div className={c.acmDots}>{Array.from({ length: 84 }, (_, i) => <i key={i} />)}</div>
      <span className={c.acmMeta}>Research Director<span>80+ researchers</span></span>
      <span className={c.acmMark}>acm<br /><em>research.</em></span>
    </>}
    {id === "securecheck" && <>
      <span className={c.coverTop}>SecureCheck<span>Trust, verified.</span></span>
      <div className={c.secureCheck}><svg viewBox="0 0 100 110"><path d="M50 6 89 22v31c0 25-20 41-39 51C31 94 11 78 11 53V22Z" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="m31 53 14 14 27-29" fill="none" stroke="currentColor" strokeWidth="5" /></svg><span>A second look.<br />A safer decision.</span></div>
      <span className={c.coverBottom}>Fraud detection / TensorFlow<span>01 / Security</span></span>
    </>}
    {id === "fox" && <>
      <span className={c.coverTop}>WhatDoesDaFoxSay<span>Reading companion</span></span>
      <div className={c.foxPage}><i /><i /><p>{["What", "does", "the", "fox", "say?"].map((word, i) => <span key={word} style={{ "--w": i } as CSSProperties}>{word}</span>)}</p><i /><i /></div>
      <span className={c.coverBottom}>A little help finding your words.<span>Word by word</span></span>
    </>}
    {id === "parkguard" && <>
      <div className={c.parkingGrid}><span /><span /><span /><span /></div>
      <span className={c.parkLabel}>ParkGuard</span><span className={c.detectionBox}>Accessible parking <span>✓</span></span>
      <span className={c.coverBottom}>Access is not optional.<span>YOLOv11</span></span>
    </>}
    {id === "sola" && <>
      <span className={c.solaMark}>sola</span>
      <div className={c.solaSun} />
      <span className={c.coverBottom}>Your next research opportunity.<span>1,000+ labs, clubs and grants</span></span>
    </>}
  </div>;
}

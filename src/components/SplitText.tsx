import { Fragment } from 'react';
import type { CSSProperties } from 'react';

const LIME_RGB: readonly [number, number, number] = [198, 255, 61];
const TEAL_RGB: readonly [number, number, number] = [45, 224, 196];

function mixColor(amount: number): string {
  const channel = (index: number): number =>
    Math.round(LIME_RGB[index] + (TEAL_RGB[index] - LIME_RGB[index]) * amount);
  return `rgb(${channel(0)}, ${channel(1)}, ${channel(2)})`;
}

interface SplitTextProps {
  text: string;
  /** Seconds before the first letter starts. */
  delayS: number;
  /** Seconds between letters. */
  stepS: number;
  /** Colour letters along the lime → teal gradient (phones; the parent keeps its own gradient on desktop). */
  gradient?: boolean;
}

/**
 * Phones: every letter flips in around X with perspective (CSS only, so it plays before hydration).
 * ≥768px the letters render as plain inline text, so desktop looks exactly like a normal string.
 * Words stay unbreakable; the visible spans are `aria-hidden` and the parent carries the label.
 */
export default function SplitText({ text, delayS, stepS, gradient = false }: SplitTextProps) {
  const words = text.split(' ');
  const total = Math.max(text.replace(/ /g, '').length - 1, 1);
  let letterIndex = 0;

  return (
    <span aria-hidden="true" className="hero-split">
      {words.map((word, wordIndex) => (
        // eslint-disable-next-line react/no-array-index-key
        <Fragment key={`${word}-${wordIndex}`}>
        <span className="inline-block whitespace-nowrap">
          {Array.from(word).map((char) => {
            const index = letterIndex;
            letterIndex += 1;
            const style = {
              animationDelay: `${(delayS + index * stepS).toFixed(3)}s`,
              ...(gradient ? { '--c': mixColor(index / total) } : {}),
            } as CSSProperties;
            return (
              // eslint-disable-next-line react/no-array-index-key
              <span key={index} className="hero-char" style={style}>
                {char}
              </span>
            );
          })}
        </span>
        {wordIndex < words.length - 1 ? ' ' : ''}
        </Fragment>
      ))}
    </span>
  );
}

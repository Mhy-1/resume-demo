import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { PointerEvent, KeyboardEvent, RefObject } from 'react';

export interface Slide {
  readonly film: RefObject<HTMLDivElement | null>;
  readonly lit: RefObject<HTMLDivElement | null>;
  readonly paper: RefObject<HTMLDivElement | null>;
  /** Share of the page under the film where it last came to rest, from 0 to 1. */
  readonly coverage: number;
  /** Width of the page in layout pixels, zero until it is measured. */
  readonly pageWidth: number;
  readonly slideTo: (coverage: number, milliseconds?: number) => void;
  readonly handlers: {
    readonly onPointerDown: (event: PointerEvent<HTMLElement>) => void;
    readonly onPointerMove: (event: PointerEvent<HTMLElement>) => void;
    readonly onPointerUp: (event: PointerEvent<HTMLElement>) => void;
    readonly onPointerCancel: (event: PointerEvent<HTMLElement>) => void;
    readonly onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
  };
}

const clamp = (value: number) => Math.max(0, Math.min(1, value));
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Moves the film along one axis. The film gets a transform and its image gets the opposite one, so
 * the image stays on the page while the sheet slides over it. Nothing is redrawn, and nothing runs
 * while the film rests.
 */
export function useSlide(axis: 'x' | 'y', from: 1 | -1, start: number): Slide {
  const film = useRef<HTMLDivElement>(null);
  const lit = useRef<HTMLDivElement>(null);
  const paper = useRef<HTMLDivElement>(null);
  const now = useRef(start);
  const travel = useRef(0);
  const frame = useRef(0);
  const held = useRef<{ at: number; coverage: number; last: number; time: number; speed: number } | null>(null);
  const [coverage, setCoverage] = useState(start);
  const [pageWidth, setPageWidth] = useState(0);

  const place = useCallback(
    (value: number) => {
      now.current = clamp(value);
      const offset = (1 - now.current) * travel.current * from;
      const [x, y] = axis === 'x' ? [offset, 0] : [0, offset];
      if (film.current) film.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      if (lit.current) lit.current.style.transform = `translate3d(${-x}px, ${-y}px, 0)`;
    },
    [axis, from],
  );

  const slideTo = useCallback(
    (target: number, milliseconds = 620) => {
      cancelAnimationFrame(frame.current);
      const begin = now.current;
      const end = clamp(target);
      if (reducedMotion() || milliseconds === 0) {
        place(end);
        setCoverage(end);
        return;
      }
      let first = 0;
      const step = (time: number) => {
        first ||= time;
        const part = Math.min(1, (time - first) / milliseconds);
        place(begin + (end - begin) * (1 - (1 - part) ** 4));
        if (part < 1) frame.current = requestAnimationFrame(step);
        else setCoverage(end);
      };
      frame.current = requestAnimationFrame(step);
    },
    [place],
  );

  useLayoutEffect(() => {
    const measure = () => {
      if (!film.current || !paper.current) return;
      const [sheet, page] =
        axis === 'x'
          ? [film.current.offsetWidth, paper.current.offsetWidth]
          : [film.current.offsetHeight, paper.current.offsetHeight];
      // Off the page, a strip stays on the light so that there is always something to take hold of.
      travel.current = page + (sheet - page) / 2 + 6;
      place(now.current);
    };
    measure();
    const observer = new ResizeObserver(([entry]) => {
      measure();
      setPageWidth(entry.contentRect.width);
    });
    observer.observe(paper.current!);
    return () => observer.disconnect();
  }, [axis, place]);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const position = (event: PointerEvent) => (axis === 'x' ? event.clientX : event.clientY);
  const release = () => {
    if (!held.current) return;
    const { speed } = held.current;
    held.current = null;
    film.current?.removeAttribute('data-held');
    slideTo(now.current + speed * 90, Math.abs(speed) > 0.0002 ? 420 : 0);
  };

  return {
    film,
    lit,
    paper,
    coverage,
    pageWidth,
    slideTo,
    handlers: {
      onPointerDown: (event) => {
        if (event.button !== 0) return;
        cancelAnimationFrame(frame.current);
        event.currentTarget.setPointerCapture(event.pointerId);
        film.current?.setAttribute('data-held', '');
        held.current = {
          at: position(event),
          coverage: now.current,
          last: now.current,
          time: event.timeStamp,
          speed: 0,
        };
      },
      onPointerMove: (event) => {
        const hold = held.current;
        if (!hold) return;
        // The page can be magnified, so distance is measured on the screen and not in layout pixels.
        const box = paper.current!.getBoundingClientRect();
        const zoom =
          (axis === 'x' ? box.width / paper.current!.offsetWidth : box.height / paper.current!.offsetHeight) || 1;
        place(hold.coverage - ((position(event) - hold.at) * from) / (travel.current * zoom));
        const elapsed = event.timeStamp - hold.time;
        if (elapsed > 0) {
          hold.speed = hold.speed * 0.6 + ((now.current - hold.last) / elapsed) * 0.4;
          hold.last = now.current;
          hold.time = event.timeStamp;
        }
      },
      onPointerUp: release,
      onPointerCancel: release,
      onKeyDown: (event) => {
        const step = event.shiftKey ? 0.2 : 0.05;
        // Arrows push the sheet the way they point. Those of the other axis mean less and more.
        const across = axis === 'x' ? from : -1;
        const down = axis === 'y' ? from : 1;
        const move = {
          ArrowLeft: across,
          ArrowRight: -across,
          ArrowUp: down,
          ArrowDown: -down,
          PageUp: 4,
          PageDown: -4,
        }[event.key];
        if (move) slideTo(now.current + move * step, 160);
        else if (event.key === 'Home') slideTo(0);
        else if (event.key === 'End') slideTo(1);
        else return;
        event.preventDefault();
      },
    },
  };
}

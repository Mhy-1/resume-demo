import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';

import type { TermMatch } from '../core/posting';
import { around, middle } from '../core/types';
import type { Box, Word } from '../core/types';
import { develop } from './develop';
import type { Exam } from './exam';
import { Marks } from './Marks';
import type { Text } from './text';
import { useSlide } from './useSlide';

export interface Spot {
  readonly box: Box;
  readonly page: number;
}

interface Props {
  readonly exam: Exam;
  readonly page: number;
  readonly onPage: (page: number) => void;
  /** The place to show. A new object moves the film again, even to the same place. */
  readonly spot: Spot | null;
  readonly onWhole: () => void;
  readonly terms: readonly TermMatch[];
  readonly text: Text;
  readonly wide: boolean;
  readonly rtl: boolean;
}

/** Where the film comes to rest: over the gutter of a page in columns, further over a page without. */
const restOn = (exam: Exam, axis: 'x' | 'y') => (axis === 'y' ? 0.5 : exam.report.columns ? 0.47 : 0.66);

export function LightBox({ exam, page, onPage, spot, onWhole, terms, text, wide, rtl }: Props) {
  const axis = wide ? 'x' : 'y';
  const from = wide && rtl ? -1 : 1;
  const { film, lit, paper, coverage, pageWidth, slideTo, handlers } = useSlide(axis, from, restOn(exam, axis) + 0.24);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [picture, setPicture] = useState<{ key: string; url: string | null } | null>(null);
  const [developed, setDeveloped] = useState('');
  const { report } = exam;
  const sheet = report.source.pages[page];
  const key = `${exam.key}/${page}`;
  // Without a picture there is nothing to lay the film on, and it would hide the words that say so.
  const undrawn = picture?.key === key && picture.url === null;
  const rest = undrawn ? 0 : restOn(exam, axis);

  useEffect(() => {
    const control = new AbortController();
    const { signal } = control;
    const put = async () => {
      const url = await exam.picture(page).catch(() => null);
      if (signal.aborted) return;
      setPicture({ key, url });
      // Without its image the film still has the thread and the fractures on it.
      if (url) await develop(canvas.current!, url, report, page, signal).catch(() => {});
      if (!signal.aborted) setDeveloped(key);
    };
    void put();
    return () => control.abort();
  }, [exam, page, key, report]);

  const cover = useCallback(
    (box: Box, milliseconds: number) => {
      // Room for the clip on the edge of the film, which would cover the place it points at.
      const lead = axis === 'y' ? 40 : 18;
      const start = from === 1 ? box.x - lead : sheet.width - box.x - box.width - lead;
      const edge = axis === 'y' ? (box.y - lead) / sheet.height : start / sheet.width;
      slideTo(Math.max(0.3, 1 - Math.max(0, edge)), milliseconds);
    },
    [axis, from, sheet, slideTo],
  );
  const target = spot?.page === page ? spot.box : null;
  const aimed = useRef(false);

  useEffect(() => {
    aimed.current = target !== null;
    if (target) cover(target, 900);
  }, [target, cover]);

  // The film settles while the thread is laid, once for each page, unless it was sent to a place on it.
  useEffect(() => {
    if (developed && !aimed.current) slideTo(rest, 1900);
  }, [developed, rest, slideTo]);

  // Terms light up on the film, so the film goes where they are.
  useEffect(() => {
    const places = terms.flatMap((term) => term.places.flat()).filter((word) => word.page === page);
    if (places.length && !aimed.current) cover(around(places), 900);
  }, [terms, page, cover]);

  const zoom = target && !wide ? closer(target, sheet, pageWidth) : undefined;
  const isUnder = (word: Word) => {
    if (word.page !== page) return false;
    const at = axis === 'y' ? middle(word) / sheet.height : (word.x + word.width / 2) / sheet.width;
    return from === 1 ? at > 1 - coverage : at < coverage;
  };
  const percent = Math.round(coverage * 100);
  const spoken = text.film.value(
    percent,
    report.received.filter(isUnder).length,
    report.breaks.filter((jump) => isUnder(jump.to)).length,
  );

  return (
    <figure
      className="lightbox"
      data-axis={axis}
      data-from={from}
      style={{ '--ratio': sheet.width / sheet.height } as CSSProperties}
    >
      <div className="housing">
        <div className="panel" data-zoomed={zoom ? '' : undefined}>
          <div className="stage" style={zoom}>
            <div className="paper" ref={paper}>
              {picture?.key === key && picture.url && (
                <img src={picture.url} alt={text.pageAlt(exam.fileName)} draggable={false} />
              )}
              {undrawn && <p>{text.failed.picture}</p>}
            </div>
            <div
              className="film"
              ref={film}
              role="slider"
              tabIndex={0}
              aria-label={text.film.label}
              aria-orientation={axis === 'x' ? 'horizontal' : 'vertical'}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent}
              aria-valuetext={spoken}
              aria-describedby="film-help"
              {...handlers}
            >
              <div className="sheet">
                <div className="lit" ref={lit}>
                  <div className="window" />
                  <div className="image" data-developed={developed === key ? '' : undefined}>
                    <canvas ref={canvas} />
                    <Marks key={key} report={report} page={page} focus={target} terms={terms} />
                  </div>
                </div>
                <div className="lead" aria-hidden="true" dir="ltr">
                  <b>{report.rtl ? 'R' : 'L'}</b>
                  <span>{exam.fileName}</span>
                  <span>
                    {page + 1}/{exam.pages.shown}
                  </span>
                </div>
              </div>
              <div className="clip" aria-hidden="true" />
            </div>
          </div>
        </div>
      </div>
      <p id="film-help" className="hidden">
        {text.film.help}
      </p>
      {zoom && (
        <button type="button" className="whole" onClick={onWhole}>
          {text.wholePage}
        </button>
      )}
      {exam.pages.shown > 1 && (
        <div className="pager">
          <button type="button" onClick={() => onPage(page - 1)} disabled={page === 0} aria-label={text.previousPage}>
            <Arrow />
          </button>
          <span>{text.page(page + 1, exam.pages.shown)}</span>
          <button
            type="button"
            onClick={() => onPage(page + 1)}
            disabled={page + 1 === exam.pages.shown}
            aria-label={text.nextPage}
          >
            <Arrow next />
          </button>
        </div>
      )}
    </figure>
  );
}

/** On a phone the page is too small to read, so the place in question comes closer. */
function closer(box: Box, sheet: { width: number; height: number }, pageWidth: number): CSSProperties | undefined {
  const scale = pageWidth / sheet.width;
  const near = Math.min(2.2, 1.12 / scale, sheet.width / (box.width + 40));
  if (!pageWidth || near < 1.25) return undefined;
  const shift = (center: number, length: number) => {
    const half = length / 2 / near;
    return half - Math.min(Math.max(center * scale, half), length - half);
  };
  const x = shift(box.x + box.width / 2, pageWidth);
  const y = shift(box.y + box.height / 2, sheet.height * scale);
  return { transform: `scale(${near}) translate(${x}px, ${y}px)` };
}

const Arrow = ({ next = false }) => (
  <svg viewBox="0 0 16 16" width="16" height="16" className={next ? 'next' : undefined} aria-hidden="true">
    <path
      d="M10 3 5 8l5 5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

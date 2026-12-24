import { memo } from 'react';
import type { CSSProperties } from 'react';

import type { Report } from '../core/examine';
import type { TermMatch } from '../core/posting';
import { isIcon } from '../core/text';
import { threadThrough } from '../core/thread';
import { around } from '../core/types';
import type { Box } from '../core/types';

interface Props {
  readonly report: Report;
  readonly page: number;
  readonly focus: Box | null;
  readonly terms: readonly TermMatch[];
}

/** What is drawn over the film: the thread, the fractures, and the place in question. In page points. */
export const Marks = memo(function Marks({ report, page, focus, terms }: Props) {
  const { width, height } = report.source.pages[page];
  return (
    <svg className="marks" viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <Thread report={report} page={page} />
      <Fractures report={report} page={page} />
      {terms.flatMap((term) =>
        term.places
          .filter((words) => words[0].page === page)
          .map((words) => {
            const lines = [...new Set(words.map(lineOf))].map((line) => words.filter((word) => lineOf(word) === line));
            return lines.map((line) => {
              const box = around(line);
              return (
                <rect
                  key={`${term.name}-${line[0].id}`}
                  className={`term ${term.state}`}
                  x={box.x - 3}
                  y={box.y - 2}
                  width={box.width + 6}
                  height={box.height + 4.5}
                  rx="3"
                />
              );
            });
          }),
      )}
      {focus && <path className="focus" d={corners(focus)} />}
    </svg>
  );
});

const Thread = memo(function Thread({ report, page }: Pick<Props, 'report' | 'page'>) {
  const stitches = threadThrough(report, page);
  return (
    <g className="thread">
      {stitches.map((stitch, index) => (
        <path
          key={index}
          d={stitch.d}
          pathLength={1}
          className={stitch.broken ? 'broken' : undefined}
          style={{ '--at': index / stitches.length } as CSSProperties}
        />
      ))}
    </g>
  );
});

const Fractures = memo(function Fractures({ report, page }: Pick<Props, 'report' | 'page'>) {
  const here = report.findings.flatMap((finding) =>
    finding.words.filter((word) => word.page === page).map((word) => ({ kind: finding.kind, word })),
  );
  const outlined = report.findings
    .filter((finding) => finding.kind === 'outside' || finding.kind === 'table')
    .map((finding) => finding.words.filter((word) => word.page === page));
  const boxes = [
    ...report.source.pictures.filter(
      (picture) =>
        picture.page === page && picture.width >= 24 && picture.height >= 8 && picture.width * picture.height < 280000,
    ),
    ...outlined
      .filter((words) => words.length)
      .map((words) => around(words))
      .map((box) => ({ x: box.x - 4, y: box.y - 3, width: box.width + 8, height: box.height + 7 })),
  ];
  return (
    <g className="fractures">
      {here.flatMap(({ kind, word }) => {
        if (kind === 'icons' && isIcon(word.stored)) {
          const count = [...word.stored].length;
          const step = word.width / count;
          const side = Math.min(step * 0.76, word.size * 0.62);
          return Array.from({ length: count }, (_, index) => (
            <rect
              key={`${word.id}-${index}`}
              x={word.x + index * step + (step - side) / 2}
              y={word.y + word.size * 0.08}
              width={side}
              height={word.size * 0.78}
            />
          ));
        }
        if (kind === 'letters')
          return [<path key={word.id} d={`M${word.x} ${word.y + word.size + 1.4}h${Math.max(2, word.width)}`} />];
        if (kind === 'lost')
          return [
            <rect
              key={word.id}
              className="dashed"
              x={word.x - 2}
              y={word.y - 1}
              width={word.width + 4}
              height={word.height + 5}
              rx="2"
            />,
          ];
        return [];
      })}
      {boxes.map((box, index) => (
        <rect key={index} className="dashed" x={box.x} y={box.y} width={box.width} height={box.height} />
      ))}
    </g>
  );
});

const lineOf = (box: Box) => Math.round(box.y / 6);

function corners({ x, y, width, height }: Box): string {
  const [left, top, right, bottom] = [x - 10, y - 8, x + width + 10, y + height + 6];
  const arm = Math.min(12, (bottom - top) / 3);
  return [
    `M${left} ${top + arm}V${top}H${left + arm}`,
    `M${right - arm} ${top}H${right}V${top + arm}`,
    `M${right} ${bottom - arm}V${bottom}H${right - arm}`,
    `M${left + arm} ${bottom}H${left}V${bottom - arm}`,
  ].join('');
}

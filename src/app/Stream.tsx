import { useMemo, useState } from 'react';

import type { Report } from '../core/examine';
import { visible } from './Findings';
import type { Text } from './text';

export function Stream({ report, text }: { report: Report; text: Text }) {
  const [copied, setCopied] = useState(false);
  const pieces = useMemo(() => {
    const broken = new Set(report.breaks.map((jump) => jump.to.id));
    const runs: string[][] = [[]];
    for (const word of report.received) {
      if (broken.has(word.id)) runs.push([]);
      runs.at(-1)!.push(visible(word.stored));
    }
    return runs.map((run) => run.join(' '));
  }, [report]);

  if (!report.received.length) return <p className="note">{text.stream.empty}</p>;

  const copy = async () => {
    await navigator.clipboard.writeText(report.received.map((word) => word.stored).join(' '));
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };
  return (
    <div className="stream">
      <p className="note">{text.stream.lead(report.received.length)}</p>
      <div
        className="words"
        role="group"
        aria-label={text.tabs.stream}
        dir={report.rtl ? 'rtl' : 'ltr'}
        lang={report.rtl ? 'ar' : 'en'}
        tabIndex={0}
      >
        {pieces.map((piece, index) => (
          <span key={index}>
            {index > 0 && <i aria-hidden="true"> / </i>}
            {piece}
          </span>
        ))}
      </div>
      <button type="button" className="quiet" onClick={copy}>
        {copied ? text.stream.copied : text.stream.copy}
      </button>
    </div>
  );
}

import type { Finding, Report } from '../core/examine';
import type { FactKind } from '../core/facts';
import type { Text } from './text';

interface Props {
  readonly report: Report;
  readonly selected: number;
  readonly onSelect: (index: number, finding: Finding) => void;
  readonly text: Text;
}

const kinds: readonly FactKind[] = ['section', 'date', 'email', 'phone', 'link'];

export function Findings({ report, selected, onSelect, text }: Props) {
  const { findings, received, recognised, present } = report;
  const none = (finding: Finding) => finding.kind === 'contact' || finding.kind === 'empty';

  return (
    <div className="findings">
      {findings.length === 0 && (
        <div className="healthy">
          <p>{text.healthy.title}</p>
          <p>{text.healthy.detail(received.length)}</p>
        </div>
      )}
      <ol>
        {findings.map((finding, index) => {
          const { title, detail } = text.finding(finding);
          const open = index === selected;
          return (
            <li key={finding.kind} data-open={open ? '' : undefined}>
              <button type="button" aria-expanded={open} onClick={() => onSelect(index, finding)}>
                <span className="count">{none(finding) ? 0 : finding.count}</span>
                <span className="title">{title}</span>
              </button>
              {open && (
                <div className="body">
                  {finding.passage.length > 0 && (
                    <p className="passage" dir={report.rtl ? 'rtl' : 'ltr'} lang={report.rtl ? 'ar' : 'en'}>
                      {finding.passage.map((part, at) => (
                        <span key={at} className={part.foreign ? 'foreign' : undefined}>
                          {visible(part.text)}{' '}
                        </span>
                      ))}
                    </p>
                  )}
                  <p className="detail">{detail}</p>
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {received.length > 0 && (
        <section className="recognised" aria-labelledby="recognised">
          <h2 id="recognised">{text.recognised}</h2>
          <dl>
            {kinds.map((kind) => {
              const count = (facts: Report['present']) =>
                new Set(facts.filter((fact) => fact.kind === kind).map((fact) => fact.words[0].id)).size;
              const [got, all] = [count(recognised), Math.max(count(present), count(recognised))];
              const expected = kind === 'email' || kind === 'phone';
              return (
                <div key={kind} data-short={got < all || (expected && !got) ? '' : undefined}>
                  <dt>{text.facts[kind]}</dt>
                  <dd>{text.ofPresent(got, all)}</dd>
                </div>
              );
            })}
          </dl>
          <p className="note">{text.reader}</p>
        </section>
      )}
    </div>
  );
}

/** Characters with nothing to show get the box that a word processor would draw. */
export const visible = (text: string) => text.replace(/[\p{Co}\p{Cc}\ufffd]/gu, '▯');

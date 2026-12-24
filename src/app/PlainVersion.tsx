import type { Report } from '../core/examine';
import type { PlainCv, PlainSection } from '../core/plain';
import type { Text } from './text';

interface Props {
  readonly cv: PlainCv;
  /** What was found in the file, before any correction. */
  readonly found: PlainCv;
  readonly report: Report;
  readonly changed: boolean;
  readonly onChange: (cv: PlainCv | null) => void;
  readonly onDownload: () => void;
  readonly text: Text;
}

export function PlainVersion({ cv, found, report, changed, onChange, onDownload, text }: Props) {
  const fields = text.plain;
  if (!changed && !cv.name && !cv.headline && !cv.sections.length) return <p className="note">{fields.empty}</p>;

  const lost = /[\p{Co}\p{Cc}\ufffd]/u.test(cv.name);
  /** Why a field is empty: nothing in the file, or only one that may be somebody else's. Not if its owner cleared it. */
  const missing = (kind: 'phone' | 'email') => {
    if (cv[kind] || found[kind]) return undefined;
    const other = report.present.find((fact) => fact.kind === kind)?.words.map((word) => word.seen);
    return other ? fields.elsewhere(other.join(' ').replace(/[,;،]$/, '')) : fields.notInText;
  };
  const set = (part: Partial<PlainCv>) => onChange({ ...cv, ...part });
  const setSection = (index: number, part: Partial<PlainSection>) =>
    set({ sections: cv.sections.map((section, at) => (at === index ? { ...section, ...part } : section)) });
  const field = (id: 'name' | 'headline' | 'phone' | 'email' | 'links', hint?: string) => (
    <div className="field" data-hint={hint ? '' : undefined}>
      <label htmlFor={`cv-${id}`}>{fields[id]}</label>
      <input
        id={`cv-${id}`}
        value={cv[id].replace(/[\p{Co}\p{Cc}\ufffd]/gu, '▯')}
        onChange={(event) => set({ [id]: event.target.value, ...(id === 'phone' ? { unsure: undefined } : {}) })}
        dir={id === 'phone' || id === 'email' ? 'ltr' : 'auto'}
        autoComplete="off"
        aria-describedby={hint && `hint-${id}`}
      />
      {hint && (
        <p id={`hint-${id}`} className="hint">
          {hint}
        </p>
      )}
      {id === 'phone' && cv.unsure && (
        <button type="button" className="quiet" onClick={() => set({ unsure: undefined })}>
          {fields.confirm}
        </button>
      )}
    </div>
  );

  return (
    <form className="plain" onSubmit={(event) => event.preventDefault()}>
      <p className="note">{fields.lead}</p>
      <div className="actions">
        <button type="button" className="main" onClick={onDownload}>
          {fields.docx}
        </button>
        <button type="button" className="second" onClick={() => print()}>
          {fields.print}
        </button>
        {cv.rtl && <p className="note">{fields.printArabic}</p>}
        {cv.unsure && <p className="hint">{fields.unsureFile}</p>}
      </div>
      {field('name', lost ? fields.lostLetters : undefined)}
      {field('headline')}
      <div className="pair">
        {field('phone', cv.unsure ? fields.unsure : missing('phone'))}
        {field('email', missing('email'))}
      </div>
      {field('links')}
      {cv.sections.map((section, index) => (
        <fieldset key={index} className="field">
          <input
            value={section.title}
            onChange={(event) => setSection(index, { title: event.target.value })}
            aria-label={fields.section}
            dir="auto"
          />
          <textarea
            value={section.lines.join('\n')}
            onChange={(event) => setSection(index, { lines: event.target.value.split('\n') })}
            rows={Math.min(12, section.lines.length + 1)}
            aria-label={fields.lines(section.title)}
            dir="auto"
          />
        </fieldset>
      ))}
      <p className="note">{fields.linesHelp}</p>
      {changed && (
        <button type="button" className="quiet" onClick={() => onChange(null)}>
          {fields.reset}
        </button>
      )}
    </form>
  );
}

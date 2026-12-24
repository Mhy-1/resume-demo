import type { TermMatch } from '../core/posting';
import type { Text } from './text';

interface Props {
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly matches: readonly TermMatch[];
  readonly onShow: (match: TermMatch) => void;
  readonly text: Text;
}

export function JobPost({ value, onChange, matches, onShow, text }: Props) {
  const of = (state: TermMatch['state']) => matches.filter((match) => match.state === state);
  const read = of('read');
  const broken = of('broken');
  const missing = of('missing');

  return (
    <div className="post">
      <label htmlFor="posting">{text.post.label}</label>
      <textarea
        id="posting"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={text.post.placeholder}
        rows={4}
        spellCheck={false}
        dir="auto"
      />
      <button type="button" className="quiet" onClick={() => onChange(value.trim() ? '' : text.post.text)}>
        {value.trim() ? text.post.clear : text.post.sample}
      </button>

      {value.trim() && matches.length === 0 && <p className="note">{text.post.none}</p>}
      {matches.length > 0 && (
        <>
          <p className="summary" role="status">
            {text.post.summary(read.length, matches.length)}
          </p>
          {broken.length > 0 && (
            <section className="broken">
              <h2>{text.post.broken}</h2>
              <ul className="terms">
                {broken.map((match) => (
                  <li key={match.name}>
                    <button type="button" onClick={() => onShow(match)}>
                      <bdi>{match.name}</bdi>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {missing.length > 0 && (
            <section>
              <h2>{text.post.missing}</h2>
              <ul className="quotes">
                {missing.map(({ name, asked }) => (
                  <li key={name} dir="auto">
                    {asked.before}
                    <mark>{asked.match}</mark>
                    {asked.after}
                  </li>
                ))}
              </ul>
            </section>
          )}
          {read.length > 0 && (
            <section>
              <h2>{text.post.read}</h2>
              <ul className="terms">
                {read.map((match) => (
                  <li key={match.name}>
                    <button type="button" onClick={() => onShow(match)}>
                      <bdi>{match.name}</bdi>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <p className="note">{text.post.rule}</p>
        </>
      )}
    </div>
  );
}

import { useEffect, useMemo, useRef, useState } from 'react';

import { outline, writeDocx } from '../core/docx-write';
import type { PlainCv } from '../core/plain';
import { matchTerms, termsOf } from '../core/posting';
import type { TermMatch } from '../core/posting';
import { around } from '../core/types';
import { RefusedFile, warmReaders } from '../readers/open';
import type { Refusal } from '../readers/open';
import { Boundary } from './Boundary';
import { firstSample, loadFile, loadPlain, loadSample } from './exam';
import type { Exam, SampleId } from './exam';
import { Findings } from './Findings';
import { useDrop, useMedia, useStored } from './hooks';
import { JobPost } from './JobPost';
import { LightBox } from './LightBox';
import type { Spot } from './LightBox';
import { PlainVersion } from './PlainVersion';
import { Stream } from './Stream';
import { texts } from './text';
import type { Lang } from './text';

const tabs = ['fractures', 'stream', 'post', 'plain'] as const;
type Tab = (typeof tabs)[number];
const samples: readonly SampleId[] = ['designed', 'plain', 'arabic'];
const noTerms: readonly TermMatch[] = [];

export function App({ first, startLang }: { first: Exam; startLang: Lang }) {
  const [lang, setLang] = useState(startLang);
  const [exam, setExam] = useState(first);
  const [page, setPage] = useState(0);
  const [plainPage, setPlainPage] = useState(0);
  const [tab, setTab] = useState<Tab>('fractures');
  const [selected, setSelected] = useState(0);
  const [spot, setSpot] = useState<Spot | null>(null);
  const [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState<Refusal | null>(null);
  const [said, setSaid] = useState('');
  const [open, setOpen] = useState(false);
  const [posting, setPosting] = useStored('cv-xray:posting');
  const [edited, setEdited] = useState<PlainCv | null>(null);
  const [rebuilt, setRebuilt] = useState<Exam | null>(null);
  const wide = useMedia('(min-width: 1000px)');
  const text = texts[lang];
  const picker = useRef<HTMLInputElement>(null);
  const panel = useRef<HTMLElement>(null);
  const turn = useRef(0);

  const { report } = exam;
  const plain = edited ?? exam.plain;
  const terms = useMemo(() => termsOf(posting), [posting]);
  const matches = useMemo(() => matchTerms(terms, report), [terms, report]);
  const showsPlain = tab === 'plain' && rebuilt !== null;
  // The plain version has pages of its own, and a correction can take the last of them away.
  const shown = showsPlain ? rebuilt : exam;
  const shownPage = Math.max(0, Math.min(showsPlain ? plainPage : page, shown.pages.shown - 1));

  const putOn = async (load: () => Promise<Exam>) => {
    const mine = ++turn.current;
    setBusy(true);
    setRefused(null);
    try {
      const next = await load();
      if (mine !== turn.current) return next.discard();
      exam.discard();
      setExam(next);
      setPage(0);
      setPlainPage(0);
      setSelected(0);
      setSpot(null);
      setEdited(null);
      rebuilt?.discard();
      setRebuilt(null);
      if (tab === 'plain') setTab('fractures');
      setSaid(text.announce(next.fileName, next.report.findings.length, next.report.received.length));
    } catch (error) {
      if (mine === turn.current) setRefused(error instanceof RefusedFile ? error.reason : 'broken');
    } finally {
      if (mine === turn.current) setBusy(false);
    }
  };

  const switchLanguage = () => {
    const next: Lang = lang === 'en' ? 'ar' : 'en';
    setLang(next);
    const url = new URL(location.href);
    if (next === 'ar') url.searchParams.set('lang', 'ar');
    else url.searchParams.delete('lang');
    history.replaceState(null, '', url);
    // The sample a language opens with follows it. What the visitor chose, corrected or is opening stays.
    if (exam.key === firstSample[lang] && !edited && !busy) void putOn(() => loadSample(firstSample[next]));
  };

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.title = text.title;
  }, [lang, text]);

  useEffect(() => {
    const { connection } = navigator as { connection?: { saveData?: boolean } };
    if (connection?.saveData) return;
    const timer = setTimeout(
      () =>
        void warmReaders().then(
          () => void (document.documentElement.dataset.readers = 'here'),
          () => {},
        ),
      2500,
    );
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (tab !== 'plain') return;
    let current = true;
    const timer = setTimeout(
      async () => {
        // If it cannot be set, the last page stays on the light box and the text stays in its fields.
        const next = await loadPlain(plain, report.source.pages[0]).catch(() => null);
        if (!next) return;
        if (!current) return next.discard();
        setRebuilt((last) => {
          last?.discard();
          return next;
        });
      },
      edited ? 350 : 0,
    );
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [tab, plain, edited, report]);

  const hovering = useDrop((file) => void putOn(() => loadFile(file)));

  const choose = (next: Tab) => {
    setTab(next);
    setSpot(null);
    setOpen(true);
  };
  const show = (next: Spot | null) => {
    setSpot(next);
    if (!next) return;
    setPage(next.page);
    if (wide) return;
    setOpen(false);
    panel.current?.scrollTo(0, 0);
  };

  const download = () => {
    const file = new Blob([writeDocx(plain, report.source.pages[0]) as BlobPart], {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = `${plain.name.replace(/[^\p{L}\p{N} -]/gu, '').trim() || 'CV'}.docx`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };

  return (
    <>
      <div className="app" data-busy={busy ? '' : undefined}>
        <header>
          <a className="brand" href={lang === 'ar' ? '?lang=ar' : '/'}>
            <Mark />
            <span lang="en">{text.name}</span>
          </a>
          <nav>
            <a href="https://github.com/Mhy-1/resume-demo">{text.source}</a>
            <button type="button" onClick={switchLanguage} lang={lang === 'en' ? 'ar' : 'en'}>
              {text.otherLanguage}
            </button>
          </nav>
        </header>

        <h1>
          {text.headline.map((line) => (
            <span key={line}>{line} </span>
          ))}
        </h1>

        <div className="stand">
          <Boundary of={`${shown.key}/${shownPage}`} message={text.failed.box}>
            <LightBox
              exam={shown}
              page={shownPage}
              onPage={(next) => {
                (showsPlain ? setPlainPage : setPage)(next);
                setSpot(null);
              }}
              spot={showsPlain ? null : spot}
              onWhole={() => setSpot(null)}
              terms={tab === 'post' ? matches : noTerms}
              text={text}
              wide={wide}
              rtl={lang === 'ar'}
            />
          </Boundary>
          {hovering && <p className="landing">{text.drop}</p>}
        </div>

        <div className="desk" data-open={open ? '' : undefined}>
          {!wide && (
            <button
              type="button"
              className="grip"
              aria-expanded={open}
              aria-label={text.tabs[tab]}
              onClick={() => setOpen(!open)}
            >
              <span />
            </button>
          )}
          <p className="intro">{text.lead}</p>

          <section className="sources" aria-label={text.onTheBox}>
            <div className="row">
              <div className="samples" role="group" aria-label={text.onTheBox}>
                {samples.map((id) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={exam.key === id}
                    onClick={() => void putOn(() => loadSample(id))}
                  >
                    {text.samples[id]}
                  </button>
                ))}
              </div>
              <button type="button" className="main" onClick={() => picker.current?.click()}>
                {text.open}
              </button>
              <input
                ref={picker}
                type="file"
                className="hidden"
                tabIndex={-1}
                aria-label={text.open}
                accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void putOn(() => loadFile(file));
                  event.target.value = '';
                }}
              />
            </div>
            {refused ? (
              <p className="refused" role="alert">
                {text.errors[refused]}
              </p>
            ) : (
              <p className="note">{busy ? text.reading : text.privacy}</p>
            )}
          </section>

          <div className="tabs" role="tablist" aria-label={exam.fileName}>
            {tabs.map((id) => (
              <button
                key={id}
                type="button"
                role="tab"
                id={`tab-${id}`}
                aria-selected={tab === id}
                aria-controls="panel"
                tabIndex={tab === id ? 0 : -1}
                onClick={() => choose(id)}
                onKeyDown={(event) => {
                  const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
                  if (!step) return;
                  const next = tabs[(tabs.indexOf(id) + step * (lang === 'ar' ? -1 : 1) + tabs.length) % tabs.length];
                  choose(next);
                  document.getElementById(`tab-${next}`)?.focus();
                }}
              >
                {text.tabs[id]}
              </button>
            ))}
          </div>

          <section id="panel" ref={panel} role="tabpanel" aria-labelledby={`tab-${tab}`}>
            <Boundary of={`${exam.key}/${tab}`} message={text.failed.panel}>
              {tab === 'fractures' && (
                <Findings
                  report={report}
                  selected={selected}
                  text={text}
                  onSelect={(index, finding) => {
                    const same = index === selected && spot !== null;
                    setSelected(same ? -1 : index);
                    show(same ? null : { box: finding.box, page: finding.page });
                  }}
                />
              )}
              {tab === 'stream' && <Stream report={report} text={text} />}
              {tab === 'post' && (
                <JobPost
                  value={posting}
                  onChange={setPosting}
                  matches={matches}
                  onShow={({ places }) => show({ box: around(places[0]), page: places[0][0].page })}
                  text={text}
                />
              )}
              {tab === 'plain' && (
                <PlainVersion
                  cv={plain}
                  found={exam.plain}
                  report={report}
                  changed={edited !== null}
                  onChange={setEdited}
                  onDownload={download}
                  text={text}
                />
              )}
            </Boundary>
            <footer>
              {exam.pages.more && <p>{text.errors.pages(exam.pages.shown)}</p>}
              {exam.setHere && <p>{text.setHere}</p>}
              {samples.includes(exam.key as SampleId) && <p>{text.fictional}</p>}
            </footer>
          </section>
        </div>
        <p className="hidden" role="status">
          {said}
        </p>
      </div>
      <Print cv={plain} doubt={plain.unsure && text.plain.unsureFile} />
    </>
  );
}

/** Printing this site prints the plain CV and nothing else, but for a number that is still a guess. */
function Print({ cv, doubt }: { cv: PlainCv; doubt: string | undefined }) {
  useEffect(() => {
    // Browsers offer the title of the page as the name of the PDF.
    const { title } = document;
    const before = () => void (document.title = cv.name || title);
    const after = () => void (document.title = title);
    addEventListener('beforeprint', before);
    addEventListener('afterprint', after);
    return () => {
      removeEventListener('beforeprint', before);
      removeEventListener('afterprint', after);
    };
  }, [cv.name]);

  const tags = { Title: 'h1', Subtitle: 'p', Heading1: 'h2', Entry: 'h3', ListBullet: 'li', Normal: 'p' } as const;
  return (
    <article className="print" dir={cv.rtl ? 'rtl' : 'ltr'} lang={cv.rtl ? 'ar' : 'en'}>
      {doubt && (
        <p className="doubt" dir="auto">
          {doubt}
        </p>
      )}
      {outline(cv).map(({ role, text, ltr }, index) => {
        const Tag = tags[role];
        return (
          <Tag key={index} dir={ltr && 'ltr'} className={ltr && 'far'}>
            {text}
          </Tag>
        );
      })}
    </article>
  );
}

const Mark = () => (
  <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
    <rect x="1" y="1" width="22" height="22" rx="4" fill="#f4f5f3" />
    <path d="M11 1h8a4 4 0 0 1 4 4v14a4 4 0 0 1-4 4h-8z" fill="#090a0a" />
    <path d="M5 7h3M5 12h3M5 17h3" stroke="#090a0a" strokeWidth="1.8" />
    <path d="M14 7h6M14 12h6M14 17h6" stroke="#f4f5f3" strokeWidth="1.8" />
  </svg>
);

/**
 * The sample CVs, set like real ones. Everyone in them is made up: example.com addresses and
 * telephone numbers that are not given out. Positions are in points from the reading edge, so an
 * Arabic page is written the same way as an English one.
 */
const dash = '\u2013';
const icon = { mail: '\ue218', web: '\ue28e', dot: '\ue18a' };

export interface SamplePage {
  readonly name: string;
  readonly title: string;
  readonly width: number;
  readonly height: number;
  readonly html: string;
}

class Page {
  private readonly parts: { y: number; html: string }[] = [];

  constructor(
    private readonly width: number,
    private readonly rtl = false,
  ) {}

  text(y: number, x: number, style: string, text: string) {
    this.parts.push({
      y,
      html: `<span class="${style}" style="${this.rtl ? 'right' : 'left'}:${x}pt;top:${y}pt">${text}</span>`,
    });
  }

  /** Text that ends at x, such as dates at the far side of a column. */
  end(y: number, x: number, style: string, text: string) {
    this.parts.push({
      y: y + 0.01,
      html: `<span class="${style}" style="${this.rtl ? 'left' : 'right'}:${this.width - x}pt;top:${y}pt">${text}</span>`,
    });
  }

  html(raw: string, y = 0) {
    this.parts.push({ y, html: raw });
  }

  /**
   * Stored from top to bottom across the whole sheet, which is what a layout table or a design tool
   * that sorts by height leaves in the file. This is where the crossed columns come from.
   */
  toString() {
    return this.parts
      .map((part, index) => ({ ...part, index }))
      .sort((a, b) => a.y - b.y || a.index - b.index)
      .map((part) => part.html)
      .join('');
  }
}

function designed(): SamplePage {
  const page = new Page(612);
  const [left, edge, side, end] = [40, 388, 420, 572];
  page.text(30, left - 3, 'name', 'Mara Ellison');
  page.text(114, left, 'role', 'Product designer, payments and public services');
  page.html(`<hr style="left:${left}pt;top:153pt;width:532pt">`, 153);

  const job = (y: number, employer: string, dates: string, role: string, lines: string[]) => {
    page.text(y, left, 'strong', employer);
    page.end(y + 1, edge, 'dates', dates);
    page.text(y + 17, left, 'serif', role);
    lines.forEach((line, index) => page.text(y + 38 + index * 16.5, left, '', line));
  };
  page.text(172, left, 'spaced', 'EXPERIENCE');
  job(194, 'Fairlight Payments', `2021 ${dash} Present`, 'Lead product designer', [
    'Built the design system that forty engineers',
    'ship from. Grew the team from two to nine.',
  ]);
  job(281, 'Halden Bank', `2017 ${dash} 2021`, 'Senior product designer', [
    'Led user research and interaction',
    'design for loans. Approval went from nine',
    'days to one afternoon.',
  ]);
  job(384.5, 'Osk Studio', `2014 ${dash} 2017`, 'Interface designer', [
    'Cut checkout drop-off from 38% to',
    '21% in two quarters.',
    'Ran usability tests with 140 people.',
  ]);
  page.text(498, left, 'spaced', 'EDUCATION');
  page.text(520, left, 'strong', 'Northgate School of Art');
  page.end(521, edge, 'dates', '2014');
  page.text(537, left, 'serif', 'BA Graphic Design');

  page.text(590, left, 'spaced', 'SELECTED WORK');
  [
    ['Counter', '2023', 'A card terminal for shops with no signal.'],
    ['Plain Tax', '2020', 'A tax return that reads like a letter.'],
    ['Fare', '2018', 'A bus ticket you can buy with one hand.'],
  ].forEach(([title, date, line], index) => {
    const y = 612 + index * 45;
    page.text(y, left, 'strong', title);
    page.end(y + 1, edge, 'dates', date);
    page.text(y + 17.5, left, '', line);
  });

  page.text(169.4, side, 'heading', 'Contact');
  page.text(193, side, 'icon', icon.mail);
  page.text(193.2, side + 18, '', 'mara@example.com');
  page.text(211.5, side, 'icon', icon.web);
  page.text(211.7, side + 18, '', 'maraellison.example');
  page.html(
    `<img src="/phone.png" alt="" style="left:${side}pt;top:231.5pt;width:${end - side}pt;height:26pt">`,
    231.5,
  );
  page.text(281, side, 'heading', 'Tools');
  [
    ['Figma', 5],
    ['Prototyping', 5],
    ['SQL', 4],
    ['Swift', 3],
  ].forEach(([tool, level], index) => {
    const y = 303.2 + index * 17.5;
    page.text(y, side, '', String(tool));
    page.end(y + 1.2, end, 'dots', icon.dot.repeat(Number(level)));
  });
  page.text(406, side, 'heading', 'Outside work');
  page.text(431, side, '', 'Pottery, sea swimming');
  page.text(498, side, 'heading', 'Languages');
  page.text(520.6, side, '', 'English, native');
  page.text(537.6, side, '', 'Spanish, fluent');

  return sheet(
    'designed',
    'Mara Ellison',
    612,
    792,
    'ltr',
    String(page),
    `
    body{font:400 11.6pt/1 Instrument}.name{font:400 71pt/1 Young;letter-spacing:-.025em}.role{font:400 18pt/1 Newsreader}
    .spaced{font-weight:600;font-size:9pt;letter-spacing:.3em}.heading{font:600 14.5pt/1 Newsreader}.strong{font-weight:600;font-size:12.6pt}
    .dates{font-weight:500;font-size:11.2pt}.serif{font:400 13.6pt/1 Newsreader}`,
  );
}

function plain(): SamplePage {
  const page = new Page(612);
  const [left, end] = [72, 540];
  let y = 60;
  page.text(y, left, 'name', 'Mara Ellison');
  page.text((y += 32), left, '', 'Product designer, payments and public services');
  page.text((y += 17), left, '', '+1 (503) 555-0132, mara@example.com, maraellison.example');
  const section = (title: string, entries: [string, string, string[]][]) => {
    page.text((y += 31), left, 'heading', title);
    y += 2;
    for (const [entry, date, lines] of entries) {
      if (entry) {
        page.text((y += 19), left, 'strong', entry);
        page.end(y, end, '', date);
      }
      for (const line of lines) page.text((y += entry ? 16.5 : 18), left, '', line);
      y += 5;
    }
  };
  section('Experience', [
    [
      'Lead product designer, Fairlight Payments',
      `2021 ${dash} Present`,
      ['Built the design system that forty engineers ship from. Grew the team from two to nine.'],
    ],
    [
      'Senior product designer, Halden Bank',
      `2017 ${dash} 2021`,
      ['Led user research and interaction design for loans. Approval went from nine days', 'to one afternoon.'],
    ],
    [
      'Interface designer, Osk Studio',
      `2014 ${dash} 2017`,
      ['Cut checkout drop-off from 38% to 21% in two quarters.', 'Ran usability tests with 140 people.'],
    ],
  ]);
  section('Education', [['BA Graphic Design, Northgate School of Art', '2014', []]]);
  section('Selected work', [
    ['Counter', '2023', ['A card terminal for shops with no signal.']],
    ['Plain Tax', '2020', ['A tax return that reads like a letter.']],
    ['Fare', '2018', ['A bus ticket you can buy with one hand.']],
  ]);
  section('Tools', [['', '', ['Figma, prototyping, SQL, Swift']]]);
  section('Languages', [['', '', ['English, native. Spanish, fluent.']]]);
  section('Outside work', [['', '', ['Pottery, sea swimming']]]);
  return sheet(
    'plain',
    'Mara Ellison',
    612,
    792,
    'ltr',
    String(page),
    `
    body{font:400 11.2pt/1 Instrument}.name{font:600 25pt/1 Instrument;letter-spacing:-.02em}.heading{font-weight:600;font-size:13.5pt}.strong{font-weight:600}`,
  );
}

function arabic(): SamplePage {
  const page = new Page(595.28, true);
  const [start, edge, side, end] = [40, 376, 412, 555];
  page.text(34, start, 'name', 'نورة السالم');
  page.text(128, start, 'role', 'مهندسة بيانات، المدفوعات والخدمات العامة');
  page.html(`<hr style="left:${start}pt;top:167pt;width:515.28pt">`, 167);

  const job = (y: number, employer: string, dates: string, role: string, lines: string[]) => {
    page.text(y, start, 'strong', employer);
    page.end(y + 1, edge, 'dates', dates);
    page.text(y + 20, start, 'medium', role);
    lines.forEach((line, index) => page.text(y + 42 + index * 19, start, '', line));
  };
  page.text(190, start, 'heading', 'الخبرة العملية');
  job(216, 'مدفوعات سنا', `٢٠٢١ ${dash} الآن`, 'قائدة هندسة البيانات', [
    'بنت مستودع بيانات يخدم أربعين فريقاً',
    'وخفّضت زمن التقارير من ساعات إلى دقائق.',
  ]);
  job(316, 'بنك الواحة', `٢٠١٧ ${dash} ٢٠٢١`, 'مهندسة بيانات أولى', [
    'نقلت سجلات العملاء إلى منصة واحدة',
    'بدون توقف ليلة واحدة.',
  ]);
  job(416, 'استوديو مدار', `٢٠١٤ ${dash} ٢٠١٧`, 'محللة بيانات', ['رفعت دقة التوقعات من ٦٢٪ إلى', '٨٨٪ خلال سنة.']);
  page.text(530, start, 'heading', 'التعليم');
  page.text(556, start, 'strong', 'جامعة الرواد');
  page.end(557, edge, 'dates', '٢٠١٤');
  page.text(576, start, 'medium', 'بكالوريوس علوم الحاسب');
  page.text(630, start, 'heading', 'مشاريع مختارة');
  page.text(656, start, 'strong', 'مؤشر الزحام');
  page.end(657, edge, 'dates', '٢٠٢٣');
  page.text(676, start, '', 'بيانات مواقف مفتوحة لمدينة واحدة.');
  page.text(708, start, 'strong', 'دفتر المطر');
  page.end(709, edge, 'dates', '٢٠١٩');
  page.text(728, start, '', 'سجل أمطار يكتبه أهل القرى بأنفسهم.');

  page.text(190, side, 'heading', 'التواصل');
  page.text(217, side, 'latin', 'noura@example.com');
  page.text(236, side, '', '٠١١ ٠٠٠ ٠١٣٢');
  page.text(255, side, '', 'الرياض');
  page.text(316, side, 'heading', 'الأدوات');
  [
    ['SQL', 5],
    ['Python', 5],
    ['dbt', 4],
    ['Airflow', 3],
  ].forEach(([tool, level], index) => {
    const y = 342.6 + index * 19;
    page.text(y, side, 'latin', String(tool));
    page.end(y + 0.6, end, 'dots', icon.dot.repeat(Number(level)));
  });
  page.text(440, side, 'heading', 'خارج العمل');
  page.text(467.6, side, '', 'الخط العربي والطبخ');
  page.text(530, side, 'heading', 'اللغات');
  page.text(556.6, side, '', 'العربية، الإنجليزية');

  return sheet(
    'arabic',
    'نورة السالم',
    595.28,
    841.89,
    'rtl',
    String(page),
    `
    body{font:400 12.4pt/1 Tajawal,Instrument}.name{font:900 52pt/1.3 Kufi}.role{font:400 17pt/1 Tajawal}.heading{font-weight:800;font-size:15pt}
    .strong{font-weight:700;font-size:13.6pt}.dates{font-weight:500}.medium{font-weight:500;font-size:12.6pt}.latin{font-family:Instrument;font-size:11.4pt}`,
  );
}

/** The number a designer turned into a picture to keep its shape. */
export const phoneBadge = `<!doctype html><meta charset="utf-8"><style>${fonts()}body{margin:0}div{width:152pt;height:26pt;border-radius:13pt;background:#151515;color:#fff;font:600 11.6pt/26pt Instrument;text-align:center;letter-spacing:.01em}</style><div>+1 (503) 555-0132</div>`;

export const samplePages: readonly SamplePage[] = [designed(), plain(), arabic()];

function sheet(
  name: string,
  title: string,
  width: number,
  height: number,
  dir: string,
  body: string,
  style: string,
): SamplePage {
  const html = `<!doctype html><html lang="${dir === 'rtl' ? 'ar' : 'en'}" dir="${dir}"><meta charset="utf-8"><title>${title}</title><style>${fonts()}
    @page{size:${width}pt ${height}pt;margin:0}html,body{margin:0}body{position:relative;width:${width}pt;height:${height}pt;color:#151515;overflow:hidden}
    span,img{position:absolute;white-space:pre}hr{position:absolute;margin:0;border:0;background:#151515;height:.75pt}
    .icon{font:400 11.5pt/1 Icons}.dots{font:400 9pt/1 Icons;letter-spacing:.06em}${style}</style><body>${body}</body></html>`;
  return { name, title, width, height, html };
}

function fonts(): string {
  const face = (family: string, weight: number, file: string) =>
    `@font-face{font-family:${family};font-weight:${weight};src:url(/node_modules/${file})}`;
  const source = (family: string, name: string, script: string, weights: number[]) =>
    weights
      .map((weight) => face(family, weight, `@fontsource/${name}/files/${name}-${script}-${weight}-normal.woff2`))
      .join('');
  return (
    source('Instrument', 'instrument-sans', 'latin', [400, 500, 600]) +
    source('Newsreader', 'newsreader', 'latin', [400, 600]) +
    source('Young', 'young-serif', 'latin', [400]) +
    source('Tajawal', 'tajawal', 'arabic', [400, 500, 700, 800]) +
    source('Kufi', 'noto-kufi-arabic', 'arabic', [900]) +
    face('Icons', 400, '@phosphor-icons/web/src/fill/Phosphor-Fill.woff2')
  );
}

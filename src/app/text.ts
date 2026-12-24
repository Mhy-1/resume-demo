import type { Finding } from '../core/examine';
import type { FactKind } from '../core/facts';

export type Lang = 'en' | 'ar';

export interface FindingText {
  readonly title: string;
  readonly detail: string;
}

const en = {
  name: 'CV X-ray',
  title: 'CV X-ray: what a machine reads in your CV',
  headline: ['You see a page.', 'A machine', 'reads a line.'],
  lead: 'Many hiring systems take the words of a CV in the order the file stores them. Slide the film across and see what is left.',
  source: 'Source',
  otherLanguage: 'العربية',
  onTheBox: 'On the light box',
  samples: { designed: 'Designed', plain: 'Plain', arabic: 'Arabic' },
  open: 'Open your CV',
  privacy: 'PDF, Word or text. Read in this browser, never uploaded.',
  fictional: 'The people in the samples are made up.',
  drop: 'Drop it on the light box',
  reading: 'Reading the file',
  tabs: { fractures: 'Fractures', stream: 'What comes out', post: 'Job post', plain: 'Plain version' },
  film: {
    label: 'X-ray film',
    help: 'Slide it with the arrow keys. Home takes it off the page, End covers the page.',
    value: (percent: number, words: number, jumps: number) =>
      percent < 3
        ? 'The film is off the page.'
        : `The film covers ${percent}% of the page. Under it, ${words} words come through and the order breaks ${jumps} times.`,
  },
  page: (page: number, pages: number) => `Page ${page} of ${pages}`,
  previousPage: 'Previous page',
  nextPage: 'Next page',
  wholePage: 'Whole page',
  pageAlt: (name: string) => `${name}, the page as a person sees it`,
  announce: (name: string, count: number, words: number) =>
    count
      ? `${name} is on the light box. ${count} kinds of fracture in ${words} words.`
      : `${name} is on the light box. Nothing is broken.`,
  healthy: {
    title: 'Nothing is broken.',
    detail: (words: number) => `${words} words come out in the order you read them.`,
  },
  recognised: 'What it can recognise',
  facts: { section: 'Sections', date: 'Dates', email: 'E-mail', phone: 'Phone', link: 'Links' } satisfies Record<
    FactKind,
    string
  >,
  ofPresent: (got: number, all: number) => (all ? `${got} of ${all}` : 'none'),
  reader:
    'This film shows what a plain text reader gets. Real systems differ: some sort words by position, some run text recognition.',
  stream: {
    lead: (words: number) =>
      `${words} words, in the order they are stored. A slash marks each place where the next word is not the next one on the page.`,
    empty: 'Nothing comes out of this file.',
    copy: 'Copy the text',
    copied: 'Copied',
  },
  post: {
    label: 'Paste the text of a posting',
    placeholder: 'We are looking for a product designer who…',
    sample: 'Use a sample posting',
    clear: 'Clear',
    none: 'No known skill or named tool in this text yet.',
    summary: (read: number, all: number) => `${read} of ${all} terms come through.`,
    read: 'Comes through',
    broken: 'On the page, but broken',
    missing: 'Not on the page',
    rule: 'A match is the same word or phrase. Capitals, accents, punctuation and a plural s are ignored. So are the shapes of Arabic letters and what is attached before an Arabic word, such as و and ال. A word inside another word is not a match.',
    text: `Senior product designer, Checkout

You will own interaction design for checkout and grow our design system with six engineers.
You have run usability testing on payments products, and you know accessibility (WCAG 2.2).
Daily tools: Figma, prototyping, SQL. TypeScript is a plus.
Fluent English. Spanish helps.`,
  },
  plain: {
    lead: 'The same words in one column, in the order you read them. Correct anything here, and the page on the light box follows.',
    name: 'Name',
    headline: 'Role',
    phone: 'Phone',
    email: 'E-mail',
    links: 'Links and place',
    notInText: 'Not in the text of the file. Type it here.',
    elsewhere: (value: string) => `The only one in the file is ${value}, in another section. Type yours here.`,
    unsure: 'This page is stored back to front. Compare the number with the page.',
    confirm: 'The number is right',
    unsureFile: 'Check the phone number against the page before you send this.',
    lostLetters: 'Some letters had no code in the file. Type the name again.',
    section: 'Section title',
    lines: (title: string) => `Lines of ${title || 'the introduction'}`,
    linesHelp: 'One paragraph to a line. Start a line with • for a list.',
    docx: 'Download Word file',
    print: 'Print or save as PDF',
    printArabic:
      'Send the Word file. Chrome, for one, prints Arabic into a PDF back to front, which is the fracture you see here.',
    reset: 'Undo my changes',
    empty: 'There is no text to rebuild. The file holds only pictures.',
  },
  failed: {
    box: 'The light box could not show this page.',
    panel: 'This part stopped working. What you typed is kept.',
    picture: 'The picture of this page could not be drawn.',
  },
  errors: {
    type: 'This file type is not read here. Save the CV as PDF, DOCX or TXT.',
    doc: 'This is the old Word format. Open it in Word and save it as DOCX.',
    size: 'This file is larger than 20 MB. A CV should be far smaller.',
    password: 'This PDF is locked with a password. Save a copy without one.',
    broken: 'This file could not be read. It may be damaged or cut short.',
    pages: (shown: number) => `This file is longer. The first ${shown} pages are on the light box.`,
  },
  setHere: 'Showing a page set by this site, because a Word or text file stores no positions.',
};

/** Each title is read after its number: "26", "jumps between the two columns". */
const enFinding = ({ kind, count, missing }: Finding): FindingText => {
  const one = count === 1;
  switch (kind) {
    case 'empty':
      return { title: 'words in this file.', detail: 'Every page is a picture. A parser gets nothing at all.' };
    case 'columns':
      return {
        title: one ? 'jump between the two columns.' : 'jumps between the two columns.',
        detail: 'The file stores the lines straight across, so one column cuts into the sentences of the other.',
      };
    case 'contact':
      return {
        title: missing === 'phone' ? 'phone numbers in the text.' : 'e-mail addresses in the text.',
        detail: `There is a picture on the page. If the ${missing === 'phone' ? 'number' : 'address'} is in it, a parser never sees it.`,
      };
    case 'letters':
      return {
        title: one ? 'heading comes out as loose letters.' : 'headings come out as loose letters.',
        detail: 'The letters were spaced out for looks. A search for the word finds nothing.',
      };
    case 'icons':
      return {
        title: one ? 'icon comes out as an empty box.' : 'icons come out as empty boxes.',
        detail: 'An icon font uses codes that mean nothing outside it.',
      };
    case 'lost':
      return {
        title: one ? 'letter shape has no code.' : 'letter shapes have no code.',
        detail: 'You see them on the page. In the text there is a hole.',
      };
    case 'backwards':
      return {
        title: one ? 'word is stored back to front.' : 'words are stored back to front.',
        detail: 'Common in Arabic PDFs. Some readers turn the words round again, and some do not.',
      };
    case 'outside':
      return {
        title: one ? 'word sits outside the body.' : 'words sit outside the body.',
        detail: 'Headers, footers and text boxes are stored apart from the document. Many parsers never open them.',
      };
    case 'table':
      return {
        title: one ? 'word sits in a table.' : 'words sit in a table.',
        detail: 'They come out cell by cell, not line by line.',
      };
    case 'picture':
      return {
        title: one ? 'picture stays dark.' : 'pictures stay dark.',
        detail: 'If there are words in a picture, they do not come out.',
      };
    case 'order':
      return {
        title: one ? 'line is stored out of place.' : 'lines are stored out of place.',
        detail: 'They come out earlier or later than you read them.',
      };
  }
};

const ar: typeof en = {
  name: 'CV X-ray',
  title: 'CV X-ray: ماذا تقرأ الآلة من سيرتك',
  headline: ['أنت ترى صفحة.', 'والآلة تقرأ سطراً.'],
  lead: 'كثير من أنظمة التوظيف يأخذ كلمات السيرة بالترتيب المخزّن في الملف. مرّر الفيلم فوق الصفحة وانظر ماذا يبقى منها.',
  source: 'الكود',
  otherLanguage: 'English',
  onTheBox: 'على صندوق الضوء',
  samples: { designed: 'مصمَّمة', plain: 'بسيطة', arabic: 'عربية' },
  open: 'افتح سيرتك',
  privacy: 'PDF أو Word أو نص. تُقرأ داخل متصفحك ولا تُرفع إلى أي مكان.',
  fictional: 'الأشخاص في النماذج غير حقيقيين.',
  drop: 'أفلتها على صندوق الضوء',
  reading: 'جارٍ قراءة الملف',
  tabs: { fractures: 'الكسور', stream: 'ما يخرج', post: 'إعلان الوظيفة', plain: 'النسخة البسيطة' },
  film: {
    label: 'فيلم الأشعة',
    help: 'حرّكه بمفاتيح الأسهم. مفتاح Home يرفعه عن الصفحة، وEnd يغطيها.',
    value: (percent, words, jumps) =>
      percent < 3
        ? 'الفيلم خارج الصفحة.'
        : `الفيلم يغطي ${percent}% من الصفحة. عدد الكلمات تحته ${words}، وعدد مرات انكسار الترتيب ${jumps}.`,
  },
  page: (page, pages) => `الصفحة ${page} من ${pages}`,
  previousPage: 'الصفحة السابقة',
  nextPage: 'الصفحة التالية',
  wholePage: 'الصفحة كاملة',
  pageAlt: (name) => `${name}، الصفحة كما يراها الإنسان`,
  announce: (name, count, words) =>
    count
      ? `${name} على صندوق الضوء. أنواع الكسور فيها ${count}، وعدد كلماتها ${words}.`
      : `${name} على صندوق الضوء. لا كسور فيها.`,
  healthy: { title: 'لا كسور هنا.', detail: (words) => `عدد الكلمات ${words}، وكلها تخرج بالترتيب الذي تقرؤه.` },
  recognised: 'ما تتعرّف عليه الآلة',
  facts: { section: 'الأقسام', date: 'التواريخ', email: 'البريد', phone: 'الهاتف', link: 'الروابط' },
  ofPresent: (got, all) => (all ? `${got} من ${all}` : 'لا يوجد'),
  reader:
    'يعرض الفيلم ما يصل إلى قارئ نصوص عادي. الأنظمة الفعلية تختلف: بعضها يرتّب الكلمات حسب موضعها، وبعضها يتعرّف على النص داخل الصور.',
  stream: {
    lead: (words) =>
      `عدد الكلمات ${words}، بترتيب تخزينها. الشرطة المائلة علامة على كل موضع لا تكون فيه الكلمة التالية هي التالية في الصفحة.`,
    empty: 'لا يخرج شيء من هذا الملف.',
    copy: 'انسخ النص',
    copied: 'نُسخ',
  },
  post: {
    label: 'الصق نص الإعلان',
    placeholder: 'نبحث عن مهندسة بيانات…',
    sample: 'جرّب إعلاناً جاهزاً',
    clear: 'امسح',
    none: 'لا توجد مهارة معروفة أو أداة مسمّاة في هذا النص بعد.',
    summary: (read, all) => `يصل من المطلوب ${read} من ${all}.`,
    read: 'يصل كما هو',
    broken: 'موجود في الصفحة لكنه مكسور',
    missing: 'غير موجود في الصفحة',
    rule: 'المطابقة هي الكلمة أو العبارة نفسها. لا تؤثر أل التعريف ولا حرف ملتصق قبل الكلمة مثل الواو والباء، ولا التشكيل وأشكال الألف والياء والتاء المربوطة، ولا الأحرف الكبيرة في الإنجليزية. الكلمة داخل كلمة أخرى لا تُحسب.',
    text: `مهندس بيانات أول، المدفوعات

تقود هندسة البيانات في فريق المدفوعات، وتبني مستودع بيانات تعتمد عليه بقية الفرق.
لديك خبرة في SQL وPython وAirflow، ومعرفة بأدوات dbt وSnowflake.
خبرتك في نمذجة البيانات وتحليل البيانات واضحة في أعمالك السابقة.
تجيد اللغة الإنجليزية.`,
  },
  plain: {
    lead: 'الكلمات نفسها في عمود واحد، بالترتيب الذي تقرؤه. صحّح ما تشاء هنا، وتتغير الصفحة على صندوق الضوء معك.',
    name: 'الاسم',
    headline: 'المسمى',
    phone: 'الهاتف',
    email: 'البريد',
    links: 'الروابط والمدينة',
    notInText: 'غير موجود في نص الملف. اكتبه هنا.',
    elsewhere: (value) => `الموجود في الملف هو \u2068${value}\u2069 في قسم آخر. اكتب ما يخصك هنا.`,
    unsure: 'هذه الصفحة مخزّنة بالمقلوب. قارن الرقم بما تراه في الصفحة.',
    confirm: 'الرقم صحيح',
    unsureFile: 'تأكد من رقم الهاتف بمقارنته بالصفحة قبل أن ترسل الملف.',
    lostLetters: 'بعض حروف الاسم بلا رمز في الملف. اكتب الاسم من جديد.',
    section: 'عنوان القسم',
    lines: (title) => `أسطر ${title || 'المقدمة'}`,
    linesHelp: 'كل سطر فقرة. ابدأ السطر بعلامة • ليصبح قائمة.',
    docx: 'نزّل ملف Word',
    print: 'اطبع أو احفظ PDF',
    printArabic: 'أرسل ملف Word. متصفح Chrome مثلاً يطبع العربية داخل PDF بالمقلوب، وهو الكسر الذي تراه هنا.',
    reset: 'تراجع عن تعديلاتي',
    empty: 'لا يوجد نص لإعادة بنائه. الملف صور فقط.',
  },
  failed: {
    box: 'تعذّر عرض هذه الصفحة على صندوق الضوء.',
    panel: 'توقف هذا الجزء عن العمل. ما كتبته محفوظ.',
    picture: 'تعذّر رسم صورة هذه الصفحة.',
  },
  errors: {
    type: 'هذا النوع من الملفات لا يُقرأ هنا. احفظ السيرة بصيغة PDF أو DOCX أو TXT.',
    doc: 'هذه صيغة Word القديمة. افتح الملف في Word واحفظه بصيغة DOCX.',
    size: 'حجم الملف أكبر من 20 ميغابايت. السيرة أصغر من ذلك بكثير.',
    password: 'هذا الملف مقفل بكلمة مرور. احفظ نسخة بدونها.',
    broken: 'تعذّرت قراءة الملف. قد يكون تالفاً أو غير مكتمل.',
    pages: (shown) => `الملف أطول من ذلك. على صندوق الضوء أول ${shown} صفحات.`,
  },
  setHere: 'هذه الصفحة من تنسيق الموقع، لأن ملفات Word والنصوص لا تخزّن مواضع الكلمات.',
};

/** The noun after a number: singular from eleven up and after zero, plural from three to ten, dual for two. */
const arabicRules = new Intl.PluralRules('ar');
const noun = (count: number, one: string, two: string, few: string, many = one) =>
  ({ zero: one, one, two, few, many, other: one })[arabicRules.select(count)];

const arFinding = ({ kind, count, missing }: Finding): FindingText => {
  switch (kind) {
    case 'empty':
      return { title: 'كلمة في هذا الملف.', detail: 'كل صفحة فيه صورة. لا يصل إلى الآلة أي شيء.' };
    case 'columns':
      return {
        title: `${noun(count, 'قفزة', 'قفزتان', 'قفزات')} بين العمودين.`,
        detail: 'الملف يخزّن الأسطر بعرض الصفحة، فيقطع كل عمود جُمل العمود الآخر.',
      };
    case 'contact':
      return {
        title: missing === 'phone' ? 'رقم هاتف في النص.' : 'عنوان بريد في النص.',
        detail: `في الصفحة صورة. إن كان ${missing === 'phone' ? 'الرقم' : 'البريد'} داخلها فلن تراه الآلة.`,
      };
    case 'letters':
      return {
        title: noun(
          count,
          'عنوان يخرج حروفاً متفرقة.',
          'عنوانان يخرجان حروفاً متفرقة.',
          'عناوين تخرج حروفاً متفرقة.',
          'عنواناً يخرج حروفاً متفرقة.',
        ),
        detail: 'بوعدت الحروف لأجل الشكل، فلا يجد البحث الكلمة.',
      };
    case 'icons':
      return {
        title: noun(
          count,
          'أيقونة تخرج مربعاً فارغاً.',
          'أيقونتان تخرجان مربعين فارغين.',
          'أيقونات تخرج مربعات فارغة.',
          'أيقونة تخرج مربعات فارغة.',
        ),
        detail: 'خط الأيقونات يستخدم رموزاً لا معنى لها خارجه.',
      };
    case 'lost':
      return {
        title: `${noun(count, 'شكل حرف', 'شكلا حرفين', 'أشكال حروف')} بلا رمز.`,
        detail: 'تراها على الصفحة، ومكانها في النص فراغ.',
      };
    case 'backwards':
      return {
        title: noun(count, 'كلمة مخزّنة بالمقلوب.', 'كلمتان مخزّنتان بالمقلوب.', 'كلمات مخزّنة بالمقلوب.'),
        detail: 'شائع في ملفات PDF العربية. بعض القارئات تعيد الكلمات إلى اتجاهها، وبعضها لا يفعل.',
      };
    case 'outside':
      return {
        title: `${noun(count, 'كلمة', 'كلمتان', 'كلمات')} خارج متن المستند.`,
        detail: 'الترويسة والتذييل ومربعات النص تُخزّن بعيداً عن المتن، وكثير من القارئات لا تفتحها.',
      };
    case 'table':
      return {
        title: `${noun(count, 'كلمة', 'كلمتان', 'كلمات')} داخل جدول.`,
        detail: 'تخرج خلية بعد خلية، لا سطراً بعد سطر.',
      };
    case 'picture':
      return {
        title: noun(count, 'صورة تبقى معتمة.', 'صورتان تبقيان معتمتين.', 'صور تبقى معتمة.'),
        detail: 'إن كان في الصورة كلمات فلن تخرج.',
      };
    case 'order':
      return {
        title: noun(
          count,
          'سطر مخزّن في غير مكانه.',
          'سطران مخزّنان في غير مكانهما.',
          'أسطر مخزّنة في غير مكانها.',
          'سطراً مخزّناً في غير مكانه.',
        ),
        detail: 'يخرج النص قبل موضع قراءته أو بعده.',
      };
  }
};

export type Text = typeof en & { readonly finding: (finding: Finding) => FindingText };

export const texts: Record<Lang, Text> = {
  en: { ...en, finding: enFinding },
  ar: { ...ar, finding: arFinding },
};

import { createRoot } from 'react-dom/client';

import { App } from './app/App';
import { firstSample, loadSample } from './app/exam';
import type { Lang } from './app/text';
import './app/base.css';
import './app/lightbox.css';
import './app/desk.css';
import './app/print.css';

const query = new URLSearchParams(location.search);
const lang: Lang = query.get('lang') === 'ar' ? 'ar' : 'en';
const root = document.documentElement;
root.lang = lang;
root.dir = lang === 'ar' ? 'rtl' : 'ltr';
// "?only=lightbox" leaves the light box alone in the dark, to film it or to show it on a wall.
if (query.get('only') === 'lightbox') root.dataset.only = 'lightbox';

createRoot(document.getElementById('root')!).render(
  <App first={await loadSample(firstSample[lang])} startLang={lang} />,
);

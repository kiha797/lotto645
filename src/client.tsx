import { hydrateRoot } from 'react-dom/client';
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import '@fontsource/jua/index.css';
import './styles.css';
import { App } from './App';

const data = JSON.parse(document.getElementById('page-data')!.textContent!);
const root = document.getElementById('root')!;
hydrateRoot(root, <App path={root.dataset.path!} data={data} />);

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('/sw.js').catch(() => {});

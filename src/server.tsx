import { renderToString } from 'react-dom/server';
import { App } from './App';
import type { PageData } from './data';
import { findRoute } from './routes';

export { routes, notFound } from './routes';
export { numberPopularity, popularityEvidence } from '../lib/popularity';
export * as lotto from '../lib/lotto';
export * as coverage from '../lib/coverage';
export * as presets from '../lib/presets';
export { parseTicketQr } from '../lib/qr';

export const render = (path: string, data: PageData) => ({ html: renderToString(<App path={path} data={data} />), route: findRoute(path) });

import { DataContext, type PageData } from './data';
import { AdProvider } from './components/ads';
import { BottomNav, Footer, Header } from './components/shell';
import { Toaster } from './components/ui';
import { findRoute } from './routes';

export function App({ path, data }: { path: string; data: PageData }) {
  const route = findRoute(path);
  return <DataContext.Provider value={data}>
    <AdProvider>
      <a className="skip" href="#main">본문 바로가기</a>
      <Header path={route.path} />
      <main id="main" className="wrap">{route.page()}</main>
      <Footer />
      <BottomNav path={route.path} />
      <Toaster />
    </AdProvider>
  </DataContext.Provider>;
}

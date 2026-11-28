import type { ReactNode } from 'react';
import { guides } from '../lib/guides';
import { Check } from './pages/Check';
import { GuidePage, Guides } from './pages/Guides';
import { Home } from './pages/Home';
import { About, Privacy, Probability, Terms } from './pages/Info';
import { Methods } from './pages/Methods';
import { History, Stats } from './pages/Records';
import { Saved } from './pages/Saved';

export type Route = { path: string; title: string; description: string; noindex?: boolean; page: () => ReactNode };

export const routes: Route[] = [
  { path: '/', title: '로또노트 — 로또 6/45 번호 추천·당첨 확인·통계', description: '로또 번호 뽑기, QR 당첨 확인, 역대 당첨번호와 통계. 나눔 최소 추천과 겹치지 않는 여러 게임을 근거와 함께 제공합니다.', page: () => <Home /> },
  { path: '/check', title: '로또 당첨 확인 — QR 스캔', description: 'QR 코드나 번호 입력으로 회차별 1~5등 당첨 여부를 확인하세요.', page: () => <Check /> },
  { path: '/history', title: '역대 로또 당첨번호', description: '1회부터 최신 회차까지의 당첨번호·보너스·당첨금을 회차와 번호로 검색하세요.', page: () => <History /> },
  { path: '/stats', title: '로또 번호 통계 분석', description: '번호별 출현 횟수, 미출현, 홀짝, 합계, AC, 번호 몰림 지수 통계.', page: () => <Stats /> },
  { path: '/saved', title: '내 로또 번호 보관함', description: '저장한 번호를 추첨 결과와 자동 비교합니다.', noindex: true, page: () => <Saved /> },
  { path: '/methods', title: '로또 번호 추천 방식 비교', description: 'AI황금비율·나눔 최소·랜덤 등 10가지 추천 방식의 실제 생성 규칙과 한계를 공개합니다.', page: () => <Methods /> },
  { path: '/probability', title: '로또 1등 확률 계산기', description: '45C6 조합 공식으로 확률을 계산하고, 여러 게임을 겹치지 않게 할 때의 차이를 확인하세요.', page: () => <Probability /> },
  { path: '/guides', title: '로또 분석 가이드', description: '1등 확률, 홀짝, 합계, 연속번호, AC값, 미출현, 직전 중복의 계산법과 한계를 설명합니다.', page: () => <Guides /> },
  ...guides.map(g => ({ path: `/guides/${g.slug}`, title: g.title, description: g.summary, page: () => <GuidePage slug={g.slug} /> })),
  { path: '/about', title: '서비스 소개와 데이터·편집 기준', description: '로또노트의 데이터 출처, 통계 정의, 추천 알고리즘 기준을 공개합니다.', page: () => <About /> },
  { path: '/privacy', title: '개인정보처리방침', description: '기기 저장, 선택적 백업, 광고 설정에서 처리하는 정보를 안내합니다.', page: () => <Privacy /> },
  { path: '/terms', title: '이용약관', description: '로또노트의 기능 이용 기준과 데이터·당첨 판정의 한계를 안내합니다.', page: () => <Terms /> },
];

export const notFound: Route = {
  path: '/404', title: '페이지를 찾을 수 없습니다', description: '주소를 확인해주세요.', noindex: true,
  page: () => <div className="card empty"><h1>페이지를 찾을 수 없습니다</h1><p>주소가 바뀌었거나 없는 페이지입니다.</p><a className="btn primary" href="/">번호 뽑으러 가기</a></div>,
};

export function findRoute(path: string) {
  const clean = path.replace(/\.html$/, '').replace(/(.)\/$/, '$1');
  return routes.find(r => r.path === clean) ?? notFound;
}

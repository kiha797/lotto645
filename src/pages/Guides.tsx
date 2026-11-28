import { ac, choose, metrics, oddTheoretical, TOTAL } from '../../lib/analysis';
import { guideBySlug } from '../../lib/guides';
import { useData } from '../data';
import { AdSlot } from '../components/ads';
import { GuideCards } from '../components/content';
import { Balls, PageTitle } from '../components/ui';

export function Guides() {
  return <>
    <PageTitle title="로또 분석 가이드" aside={<a className="btn primary" href="/guides/first-prize-probability">1등 확률부터 읽기</a>}>확률 → 패턴 → 추천 방식 순서로 읽어보세요.</PageTitle>
    <GuideCards />
    <AdSlot />
    <section className="card prose section"><h2>이 가이드의 작성 기준</h2><p>로또노트의 계산식과 구현된 생성 규칙을 바탕으로 작성한 해설입니다. 조합 계산은 공정하고 독립적인 추첨을 전제로 합니다. 미래 당첨번호를 보장하는 공식이나 신뢰도 점수를 제시하지 않습니다.</p><p><a href="/about">데이터 출처와 갱신 기준 확인</a></p></section>
  </>;
}

export function GuidePage({ slug }: { slug: string }) {
  const { draws } = useData();
  const g = guideBySlug(slug)!;
  const m = metrics(g.example, draws[0].numbers);
  const text: Record<string, string> = {
    odd: `홀수 ${m.odd}개 · 짝수 ${6 - m.odd}개`, sum: `합계 ${m.sum} · 기대 합계 138`, pairs: `연속번호 ${m.pairs}쌍`,
    ac: `차이 종류 ${ac(g.example) + 5}개 · AC ${m.ac}`,
    zones: `저수 ${m.low}개 · 고수 ${6 - m.low}개 · 번호대 ${m.zones}구간 · 끝수 ${m.ends}종류 · 소수 ${m.prime}개`,
    repeat: `${draws[0].round}회 본번호와 ${m.repeat}개 중복`,
    gap: '예시 번호는 특정 빈도나 예측 순위를 뜻하지 않습니다.', probability: '이 조합의 1등 확률도 1 / 8,145,060',
    coverage: '서로 다른 조합 5개의 같은 회차 1등 확률: 5 / 8,145,060',
    filters: `합계 ${m.sum} · 홀수 ${m.odd}개 · AC ${m.ac} · ${m.zones}개 번호대`, myths: '기억하기 쉬운 번호의 개인적 의미와 추첨 확률은 다릅니다.',
    methods: `합계 ${m.sum} · 홀수 ${m.odd}개 · AC ${m.ac} · 직전 중복 ${m.repeat}개`,
  };
  return <div className="narrow wider">
    <nav className="crumbs" aria-label="현재 위치"><a href="/guides">분석 가이드</a><span>/</span><span>{g.category}</span></nav>
    <article className="card prose article">
      <header><h1>{g.title}</h1><p className="deck">{g.summary}</p><p className="muted small">로또노트 해설 · 검토 2026.11.28 · 계산 근거 공개</p></header>
      <div className="formula"><span>계산 기준</span><strong>{g.formula}</strong></div>
      {g.sections.map(s => <section key={s.title}><h2>{s.title}</h2>{s.paragraphs.map(p => <p key={p.slice(0, 30)}>{p}</p>)}</section>)}
      <div className="formula"><span>직접 확인하는 예시</span><Balls numbers={g.example} /><p>{text[g.metric]}</p>
        {g.metric === 'ac' && <p>서로 다른 차이: {[...new Set(g.example.flatMap((n, i) => g.example.slice(i + 1).map(x => x - n)))].sort((a, b) => a - b).join(', ')}</p>}
        {g.metric === 'pairs' && <p>연속번호 한 쌍 이상이 있을 이론적 확률은 {((1 - choose(40, 6) / TOTAL) * 100).toFixed(2)}%입니다.</p>}
      </div>
      {g.metric === 'odd' && <div className="table-wrap"><table><thead><tr><th>홀 : 짝</th><th>해당 조합 수</th><th>이론적 비중</th></tr></thead>
        <tbody>{oddTheoretical.map(r => <tr key={r.value}><td>{r.value} : {6 - r.value}</td><td>{r.count.toLocaleString()}</td><td>{((r.count / TOTAL) * 100).toFixed(2)}%</td></tr>)}</tbody></table></div>}
      <p><a href="https://www.dhlottery.co.kr/lt645/intro" target="_blank" rel="noreferrer">동행복권 로또 6/45 소개·당첨 조건</a> · <a href="/about">데이터·편집 기준</a></p>
    </article>
    <div className="actions"><a className="btn primary" href="/">번호 뽑기</a><a className="btn" href="/stats">실제 통계</a><a className="btn" href="/probability">확률 계산</a></div>
    <AdSlot />
    <section className="section"><h2>이어서 읽을 가이드</h2><GuideCards slugs={g.related} /></section>
  </div>;
}

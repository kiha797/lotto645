import { ac, choose, metrics, oddTheoretical, TOTAL } from '../../lib/analysis';
import { guideBySlug } from '../../lib/guides';
import { stats } from '../../lib/lotto';
import { useData, useDraws } from '../data';
import { AdSlot } from '../components/ads';
import { GuideCards } from '../components/content';
import { Ball, Balls, PageTitle } from '../components/ui';

export function Guides() {
  return <>
    <PageTitle title="로또 분석 가이드" aside={<a className="btn primary" href="/guides/first-prize-probability">1등 확률부터 읽기</a>}>확률 → 패턴 → 추천 방식 순서로 읽어보세요.</PageTitle>
    <GuideCards />
    <AdSlot />
    <section className="card prose section"><h2>이 가이드의 작성 기준</h2><p>로또노트의 계산식과 구현된 생성 규칙을 바탕으로 작성한 해설입니다. 조합 계산은 공정하고 독립적인 추첨을 전제로 합니다. 미래 당첨번호를 보장하는 공식이나 신뢰도 점수를 제시하지 않습니다.</p><p><a href="/about">데이터 출처와 갱신 기준 확인</a></p></section>
  </>;
}

/** 최신 회차 기준 미출현 순위. 새 회차가 도착하면 화면에서 저절로 바뀝니다. */
function GapTable() {
  const { draws } = useDraws();
  const rows = stats(draws, 30).sort((a, b) => b.gap - a.gap || a.n - b.n).slice(0, 15);
  return <section><h2>{draws[0].round}회 기준 오래 안 나온 번호 15개</h2>
    <p>본번호만 세며 보너스는 넣지 않습니다. 미출현이 길어도 다음 회차에 나올 확률은 다른 번호와 똑같이 6/45입니다.</p>
    <div className="table-wrap"><table><thead><tr><th>번호</th><th>미출현</th><th>마지막 출현</th><th>최근 30회</th></tr></thead>
      <tbody>{rows.map(x => <tr key={x.n}><td><Ball n={x.n} size="sm" /></td><td>{x.gap}회</td><td>{draws[x.gap] ? `${draws[x.gap].round}회` : '확인 중'}</td><td>{x.count}번</td></tr>)}</tbody></table></div>
    <p><a href="/stats">45개 번호 전체 통계 보기</a></p></section>;
}

/** 서로 다른 조합을 매주 살 때 1등이 한 번 이상 나올 확률 */
function OddsTable() {
  const cases: [string, number, number][] = [['1게임, 한 회차', 1, 1], ['5게임, 한 회차', 5, 1], ['매주 1게임, 1년(52회)', 1, 52], ['매주 5게임, 1년(52회)', 5, 52], ['매주 5게임, 10년(520회)', 5, 520]];
  return <section><h2>게임 수와 기간별 로또 1등 확률</h2>
    <p>한 회차 안에서는 서로 다른 번호를 고른다고 보고 계산했습니다. 10년 동안 매주 5게임을 해도 1등이 한 번도 나오지 않을 가능성이 99.9%가 넘습니다.</p>
    <div className="table-wrap"><table><thead><tr><th>경우</th><th>1등 확률</th><th>약 몇 분의 1</th></tr></thead>
      <tbody>{cases.map(([label, games, rounds]) => { const p = 1 - (1 - games / TOTAL) ** rounds; return <tr key={label}><td>{label}</td><td>{(p * 100).toFixed(6)}%</td><td>{Math.round(1 / p).toLocaleString('ko-KR')}분의 1</td></tr>; })}</tbody></table></div></section>;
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
      <header><h1>{g.title}</h1><p className="deck">{g.summary}</p><p className="muted small">로또노트 해설 · 검토 {g.metric === 'gap' || g.metric === 'probability' ? '2027.01.01' : '2026.11.28'} · 계산 근거 공개</p></header>
      <div className="formula"><span>계산 기준</span><strong>{g.formula}</strong></div>
      {g.metric === 'gap' && <GapTable />}
      {g.metric === 'probability' && <OddsTable />}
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

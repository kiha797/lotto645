import { guides } from '../../lib/guides';
import { popularityTexts } from './evidence';

export function GuideCards({ slugs }: { slugs?: string[] }) {
  const list = slugs ? guides.filter(g => slugs.includes(g.slug)) : guides;
  return <div className="guide-grid">
    {list.map(g => <a href={`/guides/${g.slug}`} key={g.slug} className="card guide-card"><em>{g.category}</em><h3>{g.title}</h3><p>{g.summary}</p></a>)}
  </div>;
}

const texts: Record<string, { title: string; sections: [string, string][]; slugs: string[] }> = {
  home: { title: '추천 번호를 이해하는 세 가지 기준', sections: [
    ['당첨확률은 바꿀 수 없습니다', '공정한 추첨에서 특정 6개 번호의 1등 확률은 항상 1/8,145,060입니다. 같은 회차에 서로 다른 조합을 여러 개 가지면 그 개수만큼만 확률이 늘어납니다. 어떤 통계나 필터도 한 줄의 확률을 높이지 못합니다.'],
    ['바꿀 수 있는 것 두 가지', popularityTexts.home],
    ['기록은 저장하고, 예측은 과장하지 않기', '마음에 드는 조합은 해당 회차와 함께 저장해 실제 당첨 결과와 비교할 수 있습니다. 조합을 저장하거나 생성하는 행위는 복권 구매가 아닙니다. 이 서비스는 1등 보장, 유료 확정 번호, 실제 베팅·구매 기능을 제공하지 않습니다.']],
  slugs: ['methods', 'first-prize-probability', 'filters'] },
  history: { title: '역대 당첨 기록을 읽는 방법', sections: [
    ['본번호와 보너스를 구별하세요', '본번호 여섯 개는 1등의 기준입니다. 보너스 한 개는 본번호 5개가 맞았을 때 2등을 가르는 조건이며 기본 출현 빈도에는 포함하지 않습니다.'],
    ['회차가 다르면 별개의 추첨입니다', '과거 당첨 조합이 다시 나오지 못하는 규칙은 없습니다. 과거 데이터를 확인하는 목적은 기록을 이해하는 것이지 다음 회차에서 제거할 정답을 찾는 것이 아닙니다.'],
    ['지연 상태를 확인하세요', '접속할 때 최신 결과를 조회합니다. 연결이 지연되면 보관 데이터를 보여주고 마지막 확보 회차를 표시합니다. 최종 판정은 동행복권에서 확인하세요.']],
  slugs: ['first-prize-probability', 'repeat-numbers', 'hot-cold'] },
  stats: { title: '통계 기간을 바꾸면 보이는 것도 달라집니다', sections: [
    ['기간은 서로 다른 관찰 창입니다', '최근 10회는 짧은 변화를, 100회나 전체 기록은 긴 흐름을 요약합니다. 어느 기간도 다음 당첨을 보장하지 않습니다.'],
    ['미출현 기간은 따로 계산합니다', '미출현은 최신 확보 회차에서 마지막 출현까지의 연속 간격입니다. 보너스는 계산에 포함하지 않습니다.'],
    ['차트의 분모가 다릅니다', '홀짝·합계·AC 분포는 회차 수를 분모로 합니다. 번호별 빈도는 한 회차에 본번호 6개가 나오므로 모든 번호 출현 횟수의 합이 선택 회차 수의 여섯 배입니다.']],
  slugs: ['odd-even', 'ac-value', 'number-zones'] },
  check: { title: '당첨 확인에서 자주 헷갈리는 조건', sections: [
    ['회차부터 맞추세요', '같은 번호라도 확인하는 회차가 다르면 결과가 달라집니다. QR로 확인하면 용지의 회차를 자동으로 읽습니다.'],
    ['보너스는 5개가 맞았을 때만 영향을 줍니다', '본번호 6개는 1등, 5개와 보너스는 2등, 5개만 맞으면 3등입니다. 4개는 4등(5만원), 3개는 5등(5천원)이며 보너스를 추가로 맞혀도 등수가 오르지 않습니다.'],
    ['온라인 판정과 실제 당첨금 수령', '이 서비스의 결과는 확보된 당첨번호에 대한 참고 비교입니다. 유효한 복권임을 증명하지 않으며, 수령 기준은 동행복권 안내를 따르세요.']],
  slugs: ['first-prize-probability', 'multiple-tickets'] },
};
export function PageReading({ view }: { view: keyof typeof texts }) {
  const t = texts[view];
  return <section className="section">
    <h2>{t.title}</h2>
    <div className="card prose cols">{t.sections.map(([title, text]) => <section key={title}><h3>{title}</h3><p>{text}</p></section>)}</div>
    <GuideCards slugs={t.slugs} />
  </section>;
}

import { AdSlot } from '../components/ads';
import { GuideCards } from '../components/content';
import { EvidenceTable } from '../components/evidence';
import { PageTitle } from '../components/ui';
import { METHODS } from './Home';

const RULES: Record<string, string> = {
  golden: '홀:짝 2:4~4:2 · 합계 111~170 · 연속 0~1쌍 · 저:고 2:4~4:2 · 직전 중복 0~1개 · 번호대 3~4구간 · 끝수 4~6종 · 소수 0~3개',
  smart: '몰림 지수가 낮은 번호에 높은 비중 · 조합 평균 지수 1.00 이하 · 32 이상 2개 이상 · 3연속·같은 간격·같은 끝수 3개·용지 한 줄 모양·과거 1등 번호 제외',
  random: '모든 후보의 비중 1', balanced: '홀수 2~4개 · 합계 100~180', hot: '선택 기간 출현 횟수 + 1', cold: '연속 미출현 회차 수 + 1',
  rare: '기간 최다 빈도 − 해당 번호 빈도 + 1', spread: '5개 번호대 중 4구간 이상', repeat: '직전 본번호와 정확히 1개 중복',
  pattern: '홀수 2~4 · 합계 100~180 · AC≥7 · 끝수≥5종 · 번호대≥3구간',
};

export function Methods() {
  return <>
    <PageTitle title="추천 방식, 안쪽의 규칙까지">무엇을 기준으로 번호를 고르는지 모두 공개합니다.</PageTitle>
    <div className="guide-grid">{METHODS.map(([id, label, text]) => <article className="card method" key={id}>
      <h2>{label}</h2><p>{text}</p><code>{RULES[id]}</code><a className="btn" href={`/?method=${id}`}>이 방식으로 뽑기</a>
    </article>)}</div>
    <section className="card prose section" id="smart">
      <h2>나눔 최소: 근거와 한계</h2>
      <p>로또 1~3등은 당첨금을 당첨자끼리 나눕니다. 사람들의 번호 선택은 고르지 않아서, 어떤 번호가 당첨되면 당첨자가 예상보다 많거나 적었습니다. 몰림 지수는 262회 이후 기록에서 번호별로 “실제 3등 당첨자 ÷ 판매량으로 예상한 당첨자”를 평균한 값입니다.</p>
      <EvidenceTable />
      <p>용지 모양·연속·간격 제외 규칙은 흔한 선택 습관을 피하려는 설계이며 개별 효과를 따로 검증한 것은 아닙니다. 어떤 규칙도 당첨확률을 높이지 않고, 당첨금이나 수익을 보장하지 않습니다.</p>
    </section>
    <section className="card prose">
      <h2>공통으로 적용하는 상세 조건</h2><p>추천 방식을 누르면 그 방식의 조건이 상세 조건에 선택됩니다. 값을 바꾼 뒤 “내 기준으로 저장”하면 이 기기에서는 다음에도 그 조건이 선택됩니다. 어떤 방식이든 포함·제외 번호, 홀짝, 합계, AC 값, 저수 개수, 소수 개수, 직전 중복, 번호대, 끝수 중복 제외, 게임끼리 공유 개수 조건을 추가할 수 있습니다. 같은 항목에서 여러 값을 고르면 OR 조건, 서로 다른 항목은 AND 조건으로 적용합니다. 각 선택지의 과거 비율은 기록의 요약이며 다음 회차의 당첨확률을 뜻하지 않습니다. 조건끼리 충돌하면 조합을 만들 수 없으며, 조건을 몰래 해제하지 않습니다.</p>
      <h2>추천 결과에 확률 점수가 없는 이유</h2><p>여러 지표를 만족하는 조합이라고 그 한 줄의 추첨 확률이 높아지는 것은 아닙니다. 이 페이지의 비중과 조건은 생성 알고리즘의 규칙이고 실제 추첨기의 규칙이 아닙니다.</p>
      <h2>번호가 안 겹치는 여러 게임</h2><p>서로 다른 조합의 수가 같으면 번호의 겹침을 줄여도 1등 확률은 늘지 않습니다. 달라지는 것은 “5등 이상이 하나라도” 나올 확률입니다. <a href="/probability">게임 수별 계산 보기</a></p>
    </section>
    <AdSlot />
    <section className="section"><h2>생성 조건을 더 자세히</h2><GuideCards slugs={['methods', 'filters', 'ac-value']} /></section>
  </>;
}

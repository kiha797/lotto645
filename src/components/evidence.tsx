import { useData } from '../data';

export const popularityTexts = {
  home: '첫째, 여러 게임을 살 때 번호가 겹치지 않으면 “5등 이상이 하나라도” 나올 확률이 조금 올라갑니다(1등 확률과 평균 당첨금은 같음). 둘째, 많은 사람이 고르는 번호를 피하면 당첨됐을 때 당첨금을 나눌 사람이 적었던 기록이 있습니다(당첨확률은 같음).',
};

/** 번호 몰림 지수가 실제 기록에서 맞았는지 보여줍니다. */
export function EvidenceTable() {
  const { evidence } = useData();
  if (!evidence) return null;
  const [low, high] = evidence.groups;
  return <>
    <div className="table-wrap"><table>
      <thead><tr><th>당첨번호 구분</th><th>회차 수</th><th>1등 당첨자</th><th>3등 당첨자</th></tr></thead>
      <tbody>{[low, high].map(g => <tr key={g.label}><td>{g.label}</td><td>{g.draws}회</td><td>예상의 {g.first.toFixed(2)}배</td><td>예상의 {g.third.toFixed(2)}배</td></tr>)}</tbody>
    </table></div>
    <p className="muted small">{evidence.trainRounds[0]}~{evidence.trainRounds[1]}회로 지수를 만든 뒤 {evidence.testRounds[0]}~{evidence.testRounds[1]}회에 적용해, 지수가 낮은 1/4과 높은 1/4을 비교했습니다.
      “예상”은 판매량만큼 모두가 무작위로 골랐을 때의 당첨자 수입니다. 과거 기록의 요약이며 앞으로도 같다는 보장은 없습니다.</p>
  </>;
}

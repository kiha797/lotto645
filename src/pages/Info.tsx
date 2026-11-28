// 해설 문장은 기존 사이트의 글을 옮기고 바뀐 기능에 맞게 고친 것입니다.
import { useEffect, useState } from 'react';
import { choose, TOTAL } from '../../lib/analysis';
import { coverageDisjoint, coverageRandom } from '../../lib/coverage';
import { AD_CHOICE, AdSlot } from '../components/ads';
import { GuideCards } from '../components/content';
import { PageTitle, Switch } from '../components/ui';

export function About() {
  return <div className="narrow wider">
    <PageTitle title="로또노트가 기록을 다루는 방법">데이터와 계산 기준을 공개하는 독립적인 로또 6/45 통계·교육 서비스입니다.</PageTitle>
    <article className="card prose">
      <h2>서비스 목적</h2><p>로또노트는 대한민국 로또 6/45 당첨 기록을 조회하고, 통계의 계산법을 이해하며, 이용자가 선택한 기준으로 조합을 생성·보관하는 웹 서비스입니다. 동행복권의 공식 서비스가 아니며 복권 판매, 베팅, 유료 확정 번호, 당첨 보장 서비스를 제공하지 않습니다.</p>
      <h2>데이터 출처와 우선순위</h2><p>과거 기록은 공개 데이터 저장소 smok95/lotto를 사용하고, 최신 확보 회차는 동행복권 추첨 결과 데이터로 대조·보완합니다. 출처가 충돌하면 유효성 검사를 통과한 공식 최신 회차 데이터를 우선합니다. 출처에 당첨금 정보가 없는 경우 임의의 금액을 만들지 않습니다.</p>
      <div className="source-links"><a href="https://www.dhlottery.co.kr/lt645/result" target="_blank" rel="noreferrer">동행복권 공식 추첨 결과</a><a href="https://github.com/smok95/lotto" target="_blank" rel="noreferrer">smok95/lotto 공개 데이터</a></div>
      <h2>갱신과 연결 지연</h2><p>사이트가 열릴 때 보관 기록을 먼저 보여주고 새 회차가 있는지 조회합니다. 서버는 같은 데이터를 반복 조회하는 부담을 줄이기 위해 조회 결과를 보관합니다. 연결이 지연되면 마지막 보관 데이터를 표시합니다. 화면에 나타난 마지막 확보 회차와 실제 확인하려는 회차를 함께 보세요.</p>
      <h2>통계 정의</h2><p>기본 빈도·홀짝·합계·AC·끝수·번호대 통계는 본번호 여섯 개만 사용합니다. 보너스는 당첨 판정에 별도로 사용합니다. 최근 기간은 최신 확보 회차부터 내려가며 10·30·50·100개 회차 또는 전체를 선택합니다. 미출현은 최신 확보 회차부터 마지막 출현까지의 연속 간격입니다. AC는 서로 다른 양의 차이의 개수에서 5를 뺀 값입니다.</p>
      <h2>추천 알고리즘의 공개</h2><p>후보 번호는 브라우저의 암호학적 난수 기능을 사용해 고릅니다. 모드에 따라 같은 비중·빈도 비중·미출현 비중·번호 몰림 지수를 적용한 뒤, 상세 조건을 검사합니다. 생성된 한 묶음 안에서는 같은 조합을 반복하지 않으며, 조건이 지나치게 좁으면 결과 부족을 알립니다. 이는 조합 선택 규칙으로, 공정한 실제 추첨의 확률을 높이는 알고리즘이 아닙니다.</p>
      <h2>해설 작성과 수정 기준</h2><p>해설은 로또노트의 구현된 계산식과 조합 원리를 설명하기 위해 작성합니다. 각 가이드는 정의·식·예시·한계를 함께 제시하며, 개인 경험이나 미래 적중 성능을 만들어내지 않습니다. 운영팀을 통계 전문가나 동행복권 관계자로 소개하지 않습니다.</p>
      <h2>광고와 콘텐츠의 관계</h2><p>광고가 연결되면 공개 콘텐츠 페이지의 별도 영역에 표시됩니다. 광고는 번호 추천 순서와 계산 결과에 영향을 주지 않습니다. 광고 클릭을 요청하거나 번호 결과를 보기 위해 광고를 클릭하게 하지 않습니다. 보관함과 개인정보·약관 페이지에는 광고 단위를 배치하지 않습니다.</p>
      <h2>오류가 의심될 때</h2><p>먼저 확인할 회차와 본번호·보너스를 동행복권 공식 결과와 비교하세요. 공개 기록에 대한 정정 문의는 해당 데이터 저장소의 이슈 페이지를 참고할 수 있으며, 최종 공식 당첨 결과는 동행복권을 기준으로 합니다.</p>
      <p><a href="/guides">계산법 가이드 읽기</a></p>
    </article>
  </div>;
}

function AdSwitch() {
  const [on, setOn] = useState(true);
  useEffect(() => { setOn(localStorage.getItem(AD_CHOICE) !== 'no'); }, []);
  const change = (next: boolean) => {
    if (next) localStorage.removeItem(AD_CHOICE); else localStorage.setItem(AD_CHOICE, 'no');
    setOn(next); window.dispatchEvent(new Event('lotto-ad-preferences'));
  };
  return <Switch checked={on} onChange={change} hint="끄면 다음 페이지부터 이 기기에서 광고 코드를 불러오지 않습니다.">이 기기에서 외부 광고 사용</Switch>;
}

export function Privacy() {
  return <div className="narrow wider">
    <PageTitle title="개인정보처리방침">시행일: 2026년 11월 28일 · 서비스의 실제 기능을 기준으로 안내합니다.</PageTitle>
    <article className="card prose">
      <h2>익명 적중 현황</h2><p>판매 중인 회차의 번호를 저장하면 회차, 여섯 번호, 접수 시각을 서버에 보내 사이트 전체의 등수별 일치 게임 수를 집계합니다. 이름, 계정, 기기 식별값, 보관 코드는 함께 보내거나 저장하지 않으며, 같은 회차의 같은 번호는 한 번만 기록합니다. 보관함의 “익명 적중 현황에 참여”를 끄면 이후 저장분은 보내지 않습니다. 이미 접수된 번호는 보낸 사람을 구별할 수 없어 개별 삭제가 어렵습니다.</p>
      <h2>처리 목적과 항목</h2><p>당첨 기록 조회, 번호 생성, 당첨 확인에는 이용자의 번호를 서버로 보내지 않습니다. QR 스캔 영상은 브라우저 안에서만 읽으며 저장하거나 전송하지 않습니다. 회원 가입과 로그인은 없습니다.</p>
      <h2>이 기기에 저장하는 정보</h2><p>저장한 번호(회차·번호·생성 방식·저장 시간), 번호 뽑기 설정, 화면 밝기 설정, 광고 사용 선택, 보관 코드는 현재 브라우저의 저장 공간에 보관합니다. 브라우저 데이터를 지우면 함께 삭제됩니다.</p>
      <h2>선택 기능: 보관함 백업</h2><p>이용자가 백업을 누른 경우에만 전체 보관 목록을 서버(Cloudflare D1)에 보관합니다. 계정 대신 무작위 보관 코드를 사용하며, 서버에는 코드 원문이 아닌 변환값(해시)과 번호 목록, 갱신 시간만 저장합니다. 이름·이메일·전화번호는 받지 않습니다. 보관함의 서버 백업 삭제를 누르면 해당 백업을 제거합니다. 코드를 아는 사람은 백업을 조회·변경할 수 있으므로 다른 사람에게 알려주지 마세요. 코드를 잃어버리면 운영자도 찾아드릴 수 없습니다.</p>
      <h2>접속 기록</h2><p>서비스 운영 과정에서 생기는 접속·보안 기록은 호스팅 제공자인 Cloudflare의 정책에 따릅니다.</p>
      <h2>외부 광고 서비스</h2><p>이 사이트는 Google AdSense 광고를 게재합니다. 광고 영역이 있는 페이지에 접속하면 Google 광고 스크립트가 로드되며, Google을 포함한 제3자 광고 사업자는 쿠키 등을 사용해 이 사이트나 다른 사이트의 방문 기록을 바탕으로 광고를 제공·측정할 수 있습니다. 이 과정에서 IP 주소, 기기·브라우저 정보 등이 각 사업자의 정책에 따라 처리됩니다.</p>
      <p>맞춤 광고는 Google 광고 설정에서 끌 수 있고, 브라우저에서 쿠키를 차단하거나 아래 설정으로 이 기기의 광고를 끌 수 있습니다. 광고를 꺼도 모든 기능을 이용할 수 있습니다. 유럽경제지역·영국·스위스에서 접속하면 이 사이트가 직접 배치한 광고를 불러오지 않습니다.</p>
      <div className="source-links"><a href="https://adssettings.google.com/" target="_blank" rel="noreferrer">Google 광고 설정</a><a href="https://policies.google.com/privacy?hl=ko" target="_blank" rel="noreferrer">Google 개인정보처리방침</a><a href="https://policies.google.com/technologies/partner-sites?hl=ko" target="_blank" rel="noreferrer">Google 파트너 사이트의 정보 사용</a></div>
      <AdSwitch />
      <h2>변경 안내</h2><p>광고 공급자, 수집 정보나 공개 범위가 달라지면 이 페이지의 시행일과 내용을 함께 갱신합니다.</p>
    </article>
  </div>;
}

export function Terms() {
  return <div className="narrow wider">
    <PageTitle title="서비스 이용약관">시행일: 2026년 11월 28일</PageTitle>
    <article className="card prose">
      <h2>서비스의 범위</h2><p>로또노트는 공개된 로또 6/45 기록의 통계와 해설, 조건별 조합 생성, 조합 보관과 선택적 백업 및 참고 당첨 비교를 제공합니다. 이 서비스에서 번호를 만들거나 저장하는 행위는 실제 복권의 구매·발행·예약이 아닙니다.</p>
      <h2>추천 결과의 의미</h2><p>추천 모드와 필터는 후보를 고르는 규칙입니다. 공정한 추첨에서 특정 여섯 번호 조합의 당첨 확률을 높이거나 미래 결과를 보장하지 않습니다. 번호 몰림 지수는 과거 당첨자 수의 요약이며 당첨금 규모를 보장하지 않습니다. 구매와 지출은 이용자가 직접 결정합니다.</p>
      <h2>적중 현황의 의미</h2><p>적중 현황은 이 사이트에 판매 마감 전에 저장된 번호를 추첨 결과와 비교한 수입니다. 실제 구매나 당첨금 수령을 뜻하지 않으며, 추천 방식의 성능이나 당첨 가능성을 보증하지 않습니다. 비정상적인 대량 접수를 막기 위해 하루 접수량을 제한합니다.</p>
      <h2>데이터와 당첨 확인</h2><p>데이터는 외부 공개 출처를 조회해 유효성 검사를 거치며, 연결 지연이나 출처 수정에 따라 반영이 늦어질 수 있습니다. 참고 비교 결과는 실제 복권의 유효성이나 수령 권리를 증명하지 않으며, 최종 결과와 수령 기준은 동행복권 공식 안내를 기준으로 합니다.</p>
      <h2>보관함과 백업</h2><p>조합은 이용자의 기기에 저장되며, 이용자가 선택하면 보관 코드로 서버에 백업합니다. 기기 데이터 삭제, 코드 분실, 서비스 변경으로 기록이 사라질 수 있으므로 중요한 번호는 따로 보관하세요. 보관함은 최대 300개로 제한하며 하루 전체 백업 횟수에도 한도가 있습니다.</p>
      <h2>허용되는 이용과 제한</h2><p>서비스의 공개 정보와 도구를 개인적인 학습과 기록에 사용할 수 있습니다. 다른 이용자의 보관 코드를 추측하거나 기록에 접근하려는 행위, 서비스에 과도한 자동 요청을 보내는 행위, 광고 클릭·노출을 인위적으로 발생시키는 행위는 허용하지 않습니다.</p>
      <h2>광고와 외부 링크</h2><p>광고는 구분된 영역에 표시되며 당첨 추천의 근거나 보증이 아닙니다. 외부 링크의 서비스와 개인정보 처리는 해당 제공자의 기준에 따릅니다. 광고 사용 여부는 개인정보처리방침 페이지에서 변경할 수 있습니다.</p>
      <h2>서비스의 변경</h2><p>계산 정의·기능·데이터 출처가 변경되면 관련 안내를 갱신합니다. 오류 수정이나 외부 서비스 장애로 일부 기능이 일시적으로 제한될 수 있습니다.</p>
    </article>
  </div>;
}

function Coverage() {
  return <div className="table-wrap"><table>
    <thead><tr><th>게임 수</th><th>번호 안 겹치게</th><th>무작위(평균)</th><th>1등 확률</th></tr></thead>
    <tbody>{[1, 2, 3, 4, 5, 6, 7].map(n => <tr key={n}><td>{n}게임</td><td>{(coverageDisjoint(n) * 100).toFixed(2)}%</td><td>{(coverageRandom(n) * 100).toFixed(2)}%</td><td>{n} / {TOTAL.toLocaleString()}</td></tr>)}</tbody>
  </table></div>;
}

const RANKS = [
  ['1등', '본번호 6개', 1], ['2등', '본번호 5개 + 보너스', 6], ['3등', '본번호 5개 · 보너스 제외', 6 * 38],
  ['4등', '본번호 4개', choose(6, 4) * choose(39, 2)], ['5등', '본번호 3개', choose(6, 3) * choose(39, 3)],
] as const;
function RankTable() {
  return <div className="table-wrap"><table>
    <thead><tr><th>등수</th><th>조건</th><th>경우의 수</th><th>확률</th></tr></thead>
    <tbody>{RANKS.map(([label, rule, n]) => <tr key={label}><td>{label}</td><td>{rule}</td><td>{n.toLocaleString()}</td><td>약 {Math.round(TOTAL / n).toLocaleString()}분의 1</td></tr>)}</tbody>
  </table></div>;
}

function Calculator() {
  const [games, setGames] = useState('5');
  const [rounds, setRounds] = useState('1');
  const m = Number(games), r = Number(rounds);
  const valid = Number.isInteger(m) && m >= 1 && m <= 1000 && Number.isInteger(r) && r >= 1 && r <= 520;
  const one = m / TOTAL, repeated = -Math.expm1(r * Math.log1p(-one));
  return <section className="card">
    <h2>1등 확률 직접 계산</h2><p className="muted small">같은 회차에서는 서로 다른 조합만 세어주세요.</p>
    <div className="row fields">
      <label>회차당 게임 수<input type="number" inputMode="numeric" min={1} max={1000} value={games} onChange={e => setGames(e.target.value)} /></label>
      <label>추첨 회차 수<input type="number" inputMode="numeric" min={1} max={520} value={rounds} onChange={e => setRounds(e.target.value)} /></label>
    </div>
    {valid ? <div className="odds" aria-live="polite">
      <div><span>한 회차에서 1등</span><b>{(one * 100).toFixed(6)}%</b><small>약 {Math.round(1 / one).toLocaleString()}분의 1</small></div>
      <div><span>{r}회 동안 한 번 이상</span><b>{(repeated * 100).toFixed(6)}%</b><small>1 − (1 − {m}/{TOTAL.toLocaleString()})^{r}</small></div>
    </div> : <p className="notice" role="alert">게임 수는 1~1,000, 회차 수는 1~520의 정수로 입력해주세요.</p>}
    <p className="muted small">공정한 독립 추첨 가정. 구매나 지출을 권유하는 도구가 아닙니다.</p>
  </section>;
}

export function Probability() {
  return <div className="narrow wider">
    <PageTitle title="확률을 숫자로 이해하기">조합의 수, 여러 게임, 여러 회차를 구분해 계산합니다.</PageTitle>
    <Calculator />
    <section className="card prose"><h2>여러 게임: 번호를 안 겹치게 하면</h2>
      <p>“5등 이상이 하나라도” 나올 확률은 게임끼리 번호가 겹치지 않을 때 조금 더 높습니다. 겹치면 당첨되는 게임들이 한 번에 몰리기 때문입니다. 대신 한 번에 여러 게임이 당첨될 가능성은 줄어, 1등 확률과 평균 당첨금은 같습니다.</p>
      <Coverage />
      <p className="muted small">안 겹치는 값은 8,145,060개 추첨 결과 전체를 기준으로 계산했습니다.</p>
    </section>
    <section className="card prose">
      <h2>8,145,060개 중 한 조합</h2><p>45개에서 순서를 구분하지 않고 6개를 고르는 경우의 수는 45C6입니다. 본번호 6개와 정확히 같은 집합 하나가 1등이므로, 한 게임의 확률은 이 경우의 수의 역수입니다. 보너스 번호는 1등 조건에 들어가지 않습니다.</p>
      <div className="formula"><strong>45 × 44 × 43 × 42 × 41 × 40 ÷ (6 × 5 × 4 × 3 × 2 × 1) = 8,145,060</strong></div>
      <h2>1~5등 조건별 이론 확률</h2><p>1등부터 5등까지는 서로 구분되는 조건입니다. 2등은 본번호 5개와 보너스, 3등은 본번호 5개에 보너스를 제외한 나머지 한 개를 고른 경우입니다. 4·5등에서 보너스를 추가로 맞혀도 등수가 올라가지 않습니다.</p>
      <RankTable />
      <h2>평균을 보장 횟수로 읽지 않기</h2><p>확률의 역수가 약 814만이라는 사실은 그 횟수 안에 반드시 1등이 된다는 뜻이 아닙니다. 과거 실패가 다음 시행의 성공 확률을 높이지 않으며, 반복 확률 계산은 독립성 가정 아래의 이론값입니다.</p>
    </section>
    <AdSlot />
    <section className="section"><h2>함께 읽기</h2><GuideCards slugs={['first-prize-probability', 'multiple-tickets', 'prediction-myths']} /></section>
  </div>;
}

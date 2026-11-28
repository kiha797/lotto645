# 로또노트 (lotto645.labelpos.com)

로또 6/45 번호 뽑기 · QR 당첨 확인 · 당첨 기록 · 통계.

## 구조

| 폴더 | 내용 |
|---|---|
| `src/` | 화면 (React). 빌드할 때 모든 페이지를 HTML 로 미리 만듭니다. |
| `worker/` | `/api/*` 만 처리하는 작은 서버 |
| `lib/` | 번호 생성·통계·몰림 지수 계산, 가이드 글 |
| `data/draws.json` | 당첨 기록 (빌드할 때 자동 갱신) |
| `scripts/` | 빌드, 기록 갱신 |

## 명령

```
npx pnpm@11.25.0 install
npm run build        # dist/ 생성
npm test             # 빌드 후 실행
npm run preview      # http://127.0.0.1:8787 (내 PC 전용 저장소)
```

`preview` 를 켠 채 다시 `build` 하면 Windows 에서 파일 잠금 오류가 납니다. 먼저 끄세요.

## 배포 (Cloudflare Workers Builds)

`main` 에 올리면 자동 배포됩니다. 빌드 `npm run build`, 배포 `npx wrangler deploy --config dist/server/wrangler.json`.

저장소는 D1 `lotto645-db` 입니다. 필요한 표(`app_cache`, `boxes`)는 처음 요청 때 만들어집니다.

- `/api/draws?after=회차` : 새 회차 조회 (10분 간격으로 외부 확인)
- `/api/box` : 보관 코드 백업 (하루 전체 500회, 코드당 300게임)
- `/api/picks`, `/api/results` : 익명 적중 현황 (20:00 마감 전 저장분, 하루 5,000게임)
- `/api/ad-config` : 광고 설정

광고 설정은 [ADVERTISING.md](ADVERTISING.md) 참고.

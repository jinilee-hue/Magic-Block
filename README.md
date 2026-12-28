# Magic Block (Phonics Jenga)

친구와 둘이 하는 파닉스 젠가 (FPR K · 5세, 레슨 1–10). 탑에서 **이 레슨 소리의 단어**(레슨 1은 m으로 시작하는 단어) 블럭을 골라 빼고, 그 단어를 **소리 내어 읽어야** 그 블럭이 내 것이 됩니다. 그다음 친구 차례. 여우 튜터가 말로 이끌어 줍니다.

- 공개 주소: https://jinilee-hue.github.io/Magic-Block/ (repo `jinilee-hue/Magic-Block`, 공개 — main에 push하면 GitHub Actions가 빌드해 Pages에 배포)
- 로컬 실행: `npm install` 후 `npm run dev` → http://localhost:5195/

## 게임 규칙
- 레슨 1 단어(2026-11-22 사용자: 레슨팩으로 구성, 다른 단어엔 m을 섞지 않음): m단어 = lesson pack FP.K.U1L1의 18개(mail man map mask mat match meat mice milk mirror mitt monkey moon mop mouse mouth mug mushroom), 다른 단어 = **m이 어디에도 없는** 단어 26개 — 레슨팩의 m 없는 단어 9개(lid egg doll heart gate fox gift kite ten, 음성도 레슨팩) + m단어와 운이 같은 Unit 1 단어 15개(pan/man, cap/map, cat/mat …) + sun, dog(`tools/build_words.py` → `src/data/words.json`).
- 레슨 1-10(2026-12-08, 사용자: "lesson10까지는 이어서 할수 있게 … 이미지 및 음가는 콘스텔라에서"): 레슨 2-10은 Constella 레슨팩
  (`공통자료/<tb_id>-lesson-pack`, phonics-kit `tools/lessons.py`)에서 — 그 레슨 소리의 단어(그림+공식 녹음 있는 것)가 빼야 할 블럭
  (코드의 `m` = '이 레슨 소리'), 다른 단어 26개 = 레슨팩의 다른 단어 + 10개 레슨팩의 그림·녹음 있는 단어(운 맞는 짝 먼저, 그다음 앞 레슨
  단어). 레슨 1처럼 다른 단어엔 그 레슨 글자가 어디에도 없음(c 레슨은 k도). 단어 음성 = 레슨팩 공식 녹음, 낱소리 = 각 레슨팩
  phonemes/<글자>.mp3. 레벨이 원하는 m블럭 수보다 레슨 단어가 적으면(레슨 1의 18개 말고는 6–14개) 이 탑의 단어를 한 번 더
  써서 채움 — 한 탑에 한 단어 최대 두 번, m블럭 수 = min(레벨의 수, 단어 수×2). 그래서 5 p(7개)·6 n(6개)·9 f(8개)는
  레벨에 따라 아래 표보다 m블럭이 적음(최대 14·12·16개).
  단모음 레슨(2 a, 7 i)은 첫소리가 아니라 '이 소리가 들어 있는' 블럭: 여우 대사가 "Find a block with this sound!" + /a/,
  틀린 블럭엔 "It doesn't have this sound." + /a/, 블럭 끝면·틀린 블럭 팝업은 첫 글자 대신 모음을 보여 줌.
- 한 판의 탑 = 레벨의 층수 × 3블럭(10–12층, 아래 표): 이 레슨 소리의 단어(m블럭) 11–17개 + 나머지는 그 레슨의 다른 단어(레벨 4–6은 m단어와 운이 같은 단어를 먼저 골라 m블럭 옆에). m단어는 레슨마다 기기에 섞어 둔 순서(`pj.mdeck.v1`, 레슨 2–10은 `pj.mdeck.v1.L<n>`)에서 판마다 다음 것을 쓰고, 다 쓰면 새로 섞습니다 → 레슨 1이면 연달아 두 판에 18개가 다 나옵니다(`src/game/game.ts` `pickWords`).
- m블럭을 고르면: 블럭이 빠지며 끝에서 금빛 별이 반짝임(첫 화면 반짝임과 같은 것) → 크게 떠오름 → 블럭이 돌면서 그림 카드로 바뀌고, 그 뒤로 Word Mashup 정답 카드처럼 사탕색 줄기·도는 별·반짝이가 터짐(`src/game/cheer.ts`) → 여우가 "Now say the word." 하고 단어를 읽어 줌 → 아이가 따라 읽음(마이크) → 맞으면 카드가 다시 블럭으로 돌아 내 플레이어 카드로 날아가 쌓임 → 친구 차례. 그림 카드를 누르면 다시 들려줍니다.
- 블럭은 맞게 읽었다고 판정된 때만 내 것이 됩니다. 그 밖(JUMP, 틀린 시도 2번, 침묵, 판정 불가)은 아무도 못 갖고, 카드가 블럭으로 돌아간 뒤 그 자리에서 작아지며 사라지고 친구 차례(아래 '설명 SKIP · 말하기 차례').
- m이 아닌 블럭을 고르면: 안 빠지고 흔들림 → 여우가 "Uh-oh!" + 그 단어 + 첫소리 두 번("It starts with /p/ /p/", 낱소리는 공식 녹음; 단모음 레슨은 "It doesn't have this sound." + 레슨 소리) → 실수 1번(플레이어 카드에 ✕) + 모은 블럭이 있으면 가장 최근 것 하나를 잃음(−1) → 친구 차례. **한 사람이 3번(레벨 6은 2번) 틀리면 탑이 무너지고, 무너뜨린 사람이 집니다.**
- m블럭을 다 빼면 탑이 와르르 무너지고, 더 많이 모은 사람이 이깁니다.
- 탑은 드래그로 360° 돌리고 조금 기울일 수 있고, 두 손가락(또는 휠)로 가까이 볼 수 있습니다(방 그림도 같이 커짐).
  - 버튼은 아래 가운데 **원위치** 하나뿐(좌우 돌리기 버튼 없음).
  - 한동안 아무도 탑을 안 만지면: 테이블 위 탑 둘레에 흰 화살표 고리가 돌고, 할리갈리 손가락이 고리 앞을 따라 끌어 보여 줌(`src/game/spinhint.ts`). 첫 판 안내 때도 나옴.
  - 한동안 아무도 블럭을 안 고르면: 여우가 가리키며 화면 가운데에 가까운 m블럭 하나에 노란 고리가 깜박임. 고리는 블럭에서 **보이는 부분** 둘레를 다른 블럭들 위에 그려서, 블럭 사이에 낀 블럭도 잘 보임(`src/game/hintring.ts`).
- 레벨(2026-11-22, phonics-kit '공통 규칙: 레벨', `src/game/levels.ts`): 고르지 않음. START는 이 기기에 저장된 레슨·레벨(`pj.level.v1` {lesson, level, poor}, 두 사람 공용; 레슨 없는 예전 저장 = 레슨 1의 그 레벨)부터.
  탑이 안 무너지고 뽑은 m블럭의 70% 이상을 맞게 읽으면 다음 판 +1(결과에 LEVEL UP!), 레벨 6 다음은 다음 레슨의 레벨 1(결과에 LESSON n),
  레슨 10 레벨 6에서는 그대로. 무너지거나 40% 미만인 판이 두 번 이어지면 −1(레벨 1 아래로·앞 레슨으로는 안 내려감), 그 밖에는 같은 레벨.

  | 레벨 | 층(×3) | m / 다른 단어 | 블럭 끝면 | 운 맞는 함정 | 실수 |
  |---|---|---|---|---|---|
  | 1 | 10 | 11 / 19 | 큰 첫 글자 | 없음 | 3 |
  | 2 | 10 | 14 / 16 | 큰 첫 글자 | 없음 | 3 |
  | 3 | 10 | 14 / 16 | 단어 전체, 첫 글자만 진하게 | 없음 | 3 |
  | 4 | 11 | 15 / 18 | 3과 같음 | m블럭 옆에(man/pan…) | 3 |
  | 5 | 12 | 17 / 19 | 단어 전체, 표시 없음 | 있음 | 3 |
  | 6 | 12 | 17 / 19 | 5와 같음 | 있음 | 2 |

  탑은 원래 10층(30블럭) 밑으로 줄지 않는다(2026-11-23, 사용자: 블럭이 적으면 허전함). 1단계는 m블럭만 적고 나머지는 다른 단어 —
  레슨 1이면 Unit 1의 다른 레슨(a · s · t · p …) 단어와 레슨팩의 m 없는 단어라 다음 레슨 예습이 된다.
  로고 아래 'LEVEL n Aa'(레벨과 레슨 글자, 보기만 — 2026-12-28 'LESSON n'을 뺐다. Croco Phonics의 'Level 1 Mm'과 같은 방식).
- 레슨 링크(2026-12-10, `src/main.ts`): `?lesson=N`은 그 레슨 자체의 링크(Constella 레슨별 콘텐츠용) — 이 기기에 저장된 레슨이 N이면 거기까지 간 레벨에서 이어 하고, 다른 레슨이면 N의 레벨 1부터. `&step=K`(또는 예전처럼 `?level=K`)는 레벨을 정함(테스트·시연). 다음 START가 그 레슨·레벨로 하고, 판이 끝나면 평소처럼 다음 레슨·레벨이 저장됨.
- 판이 끝나면(결과 화면) 파닉스 공통 진도 `phonics.progress`에 기록(`src/vendor/phonics-progress.js` = phonics-kit 사본, 레벨이 바뀌면 `setLevel`): `PhonicsProgress.played('magic-block', { words, lost, unread, misses, p1, p2, stars1, stars2, winner, toppled, level, lesson, time })`. 중간에 나간 판은 기록하지 않음.

## 설명 SKIP · 말하기 차례 (phonics-kit 공통 규칙, 2026-11-22)
- 설명 SKIP: 판 시작 때 여우가 게임을 설명하는 동안 아래 가운데에 SKIP. 누르면 여우 말이 바로 끊기고 첫 차례가 시작됨.
- JUMP: 말하기 차례마다 읽기 칸에 '점프하는 아이' 버튼. 누르면 그 단어를 건너뜀 — 블럭 없음. 예전 👍(판정 없이 블럭을 주던 버튼)을 대신함. 판마다 첫 침묵 때 한 번 손가락이 버튼을 두 번 톡 치며 "Want to skip? Tap the jump button!".
- 틀린 시도 2번: "Good try!"(한국어는 "괜찮아, 다음엔 잘할 수 있어!" — 칭찬이 아니라 위로, 2026-12-02) — 블럭 없음.
- 침묵: 여우가 "I can't hear you. Say it loud!" 하고 한 번 더 읽어 주고 다시 기다림. 또 조용하면(대략 20초) 블럭 없이 넘어감.
- 판정할 수 없을 때(phonics-api 키 없음·서버 실패 + 기기 안 인식기 없음, 또는 마이크 없음·거부): 여우가 단어를 읽어 주고 블럭 없이 넘어감. 소리만 났다고 통과시키지 않음.

## 화면
- 배경: `jenga_bg`(사용자 그림, 분홍 테이블)를 필터 없이 `src/assets/bg.webp`로 씀. 탑은 그림 속 둥근 테이블 위에 서도록 카메라를 맞춤(`stage.ts`의 `BG` 좌표 — 그림을 바꾸면 테이블 중심·반지름을 다시 재야 함).
  - 그림 속 햇살의 금빛 먼지 불빛 82개가 각자 박자로 계속 반짝임(`src/ui/twinkle.ts`; 위치는 `tools/find_sparkles.py` → `src/data/sparkles.json`, 그림을 바꾸면 다시 돌림).
  - 탑 그림자는 탑 가까이에만 짧고 부드럽게(멀어질수록 옅어져 테이블 끝에서 잘리지 않음). 탑 발밑 그림자는 바닥 모양(정사각형)을 따라 네 변에 고르게 깔리고, 드리운 그림자도 탑 옆면에서부터의 거리로 옅어짐(둥근 그림자는 모서리 쪽에서 끊겨 보였음). 테이블에 지는 그림자만 가장자리를 넓게 흐리게 그림(32점, 약 0.45칸) — 기본 그림자는 탑 모서리에서 날카로운 사선으로 시작해 끝면 아래에서 끊겨 보였음. 블럭끼리의 그림자는 그대로.
- 게임 화면은 탑에 집중되게(`stage.ts` `setGameView`): 첫 화면보다 조금 가까이 봐서 탑이 큼(넓은 화면 약 14%, 그 사이 비율은 절반, 세로 화면은 그대로 — 더 멀리 보면 그림이 끝남). 위·앞에서 탑을 비추는 조명, 테이블 위 빛 웅덩이, 위에서 내려오는 은은한 빛줄기. 빛은 밝게 더하기만 함(방을 어둡게 하면 칙칙해 보여서 뺌).
- 첫 화면(인트로): 탑(11층 — 화면 위로 넘치면 조금 줄임) 위 가운데에 로고(`jenga_logo` → `src/assets/logo.webp`)와 START(`jenga_btn_start` → `src/assets/btn_start.webp`).
  - 탑은 다음 판 레슨의 단어, 앞면 긴 블럭마다 m단어. 몇 초마다 m블럭 하나가 반짝이며 반쯤 빠졌다 들어감. 테이블 위에 블럭 4개가 떨어져 있음. 여우는 오른쪽에서 손을 흔듦.
- 오른쪽 위 버튼(첫 화면·게임·결과 화면 공통, `src/ui/corner.ts`): 소리 버튼(누르면 버튼과 같은 노란색 세로 볼륨 막대, 위 = 크게, 맨 아래 = 소리 끔 → 버튼에 빨간 X) · 나가기 버튼. 첫 화면에서만 그 앞에 EN|한 토글, 왼쪽 위에 phonics-api 열쇠 버튼. 홈·설정 버튼은 없음.
  - 나가기: 첫 화면에서는 게임을 닫음(게임을 연 이전 페이지로). 게임·결과 화면에서는 한 번 누르면 바로 첫 화면으로.
  - 버튼 그림은 사용자 그림(`jenga_btn_sound`, `jenga_btn_out` → 투명 여백을 잘라 280px `src/assets/btn_sound.webp`, `btn_out.webp`).
- 게임 화면 왼쪽 위: 로고(첫 화면과 같은 그림, 14.67u × 10.35u — 사용자 요청으로 처음 크기의 90%), 그 옆에 플레이어 1·2 카드(동물, 모은 블럭 수, 실수 ✕, 모은 블럭 칩).
- 결과 화면(펼친 책): 플레이어마다 모은 단어를 게임 속 젠가 블럭 그대로 보여 줌 — 탑의 블럭과 같은 모양·색·글자(넓은 면 단어, 끝면 첫 글자)·조명으로 그린 그림(`src/ui/blockshot.ts`), 한 줄에 3개(13–14개면 4개씩 작게). 블럭을 누르면 단어를 다시 들려줌.
- 캐릭터 고르기: START → 플레이어 1이 동물 8종 중 하나(토끼·고양이·강아지·판다는 처음부터, 코알라·펭귄·햄스터·사자는 상점에서 산 뒤 — 안 산 동물은 자물쇠와 값을 달고 흐리게, 누르면 상점이 열림) → 플레이어 2(먼저 고른 동물은 P1 표시, 못 고름) → 게임. 사용자 참고 이미지대로: 반투명 흰 판, 왼쪽 위 보라 `<`(첫 화면으로), 파란 'Player 1' 띠, 큰 동물 원 8개(이름은 동물마다 다른 색), 아래 'Player 1 VS Player 2'. 여우가 "Player one, pick your animal!" 등으로 안내하고 고른 동물 이름을 말해 줌(`src/ui/picker.ts`). 두 명이 다 고르면 바로 넘어가지 않고 'Ready?'(준비됐니?)와 **다시 고르기**·**시작** 버튼이 나옴.
  - 동물 상점(`src/ui/shop.ts`, 첫 화면 왼쪽 위 열쇠 버튼 옆 `#btnAnimals`): 맞게 읽어 얻은 블럭이 이 기기 지갑(`pj.wallet.v1`)에 쌓이고(나중에 잃은 블럭도 지갑엔 남음), 그 블럭으로 동물을 삼(코알라 5 · 펭귄 10 · 햄스터 15 · 사자 20, `src/ui/animals.ts` `PRICE`).
  - 동물 그림은 사용자 배지 8장(`~/Downloads/jenga_<동물>.png`). `tools/make_animals.py`가 원 밖을 투명하게 잘라 512px webp(`src/assets/ani_*.webp`)로 만들고, `src/ui/animals.ts`가 주소를 모아 둔다. 동물별 에셋은 사용자가 따로 만들어 줄 예정.
- EN|한 토글(`src/core/lang.ts`, 2026-11-22 공통 규칙): 첫 화면에만 있음. 처음 들어오면 한국어, 고른 언어는 기기에 저장(`pj.lang.v1`). 바뀌는 것은 여우 목소리뿐 — 버튼·이름·결과 같은 화면 글은 두 언어 모두 영어, 단어·첫소리도 영어. 한글 글꼴은 Jua 서브셋(`tools/make_ko_font.py` → `public/fonts/Jua-ko.woff2`, `lang.ts`와 한국어 대사에 나오는 글자만 — 한국어 대사를 바꾸면 다시 돌림).
- 인트로 영상: 아직 없음. `public/intro.mp4`를 넣으면 첫 화면 앞에서 자동 재생(건너뛰기 버튼 포함), 없으면 바로 첫 화면.
- 블럭: 테이블처럼 부드러운 무광 파스텔(나뭇결·젤리 광택은 사용자가 뺌). 옆면은 위쪽이 살짝 밝고 아래쪽이 살짝 진하고, 윗면·아랫면은 만나는 옆면 가장자리 색 그대로 평평하게(윗면 어두운 띠·아랫면 흰 막이 생기지 않게). 넓은 면에는 단어 전체, 좁은 끝면에는 첫 글자만 크게. 실제 젠가(0.6)보다 두꺼운 0.75에 10층(레벨 4는 11층, 5–6은 12층) — 블럭과 글자가 크게 보이도록(사용자 선택). `?bh=`(두께), `?layers=`(층수)로 바꿔 볼 수 있음.
- 여우 말풍선은 없음(2026-12-02 뺌, `ui/foxsay.ts` 삭제): 여우 안내는 목소리로만. 차례는 플레이어 카드로 보여 줌 — 차례인 카드가 조금 커지며 플레이어 색 테두리로 빛나고 동물이 들썩이며, 다른 카드는 흐려짐. 여우는 "Player one, your turn!"이라고 말함.

## 여우 튜터
- 그림: 사용자 시트 `jenga_tutor.png`에서 4포즈(가르치기 teach · 읽기 read(안경) · 기쁨 jump · 환호 great)를 잘라 배경을 지우고 4배로 키운 정지 그림(`public/fox/`).
- 움직임(`src/ui/fox.ts`, WebGL 메시 + 부드러운 뼈대): 숨쉬기, 발 기준 살짝 흔들림, 머리 갸웃·끄덕임(말할 때 더), 귀 전체가 뿌리에서 기울고 가끔 쫑긋, 꼬리는 끝이 한 박자 늦게 따라오는 채찍처럼, 팔 흔들기, 포즈 사이 0.18초 크로스페이드. 위아래로 뛰지 않음(사용자).
  - 팔·꼬리·귀는 그림에서 잘라 낸 부위 가중치(`<포즈>_w.webp`, `<포즈>_e.webp`)로만 움직여 볼·가방·다리는 따라가지 않음. 들어 올린 팔 아래 꼬리가 붙어 있는 포즈(jump, great)는 꼬리가 팔에 닿은 곳 바깥만 움직임(`fox.json`의 `rig.tailFree`). 그림판(canvas)은 여우 칸보다 조금 크게 둬서 흔들리는 꼬리가 잘리지 않음.
  - 깜빡임: 눈 위에 털색 눈꺼풀을 그려 덮음(teach, jump. 그림을 누르면 홍채가 번지고 안경이 휨).
- 입 모양(립싱크): Rhubarb로 음성 클립마다 입모양(A–H, X) 시간표를 만들어(`src/data/mouth.json`) 오디오 시계에 맞춰 코 아래(입을 지운 muzzle 위)에 그림. 입 자리는 주변 털색으로 매끄럽게 메우고(`tools/build_tutor_muzzle.py`), 입은 그림체에 맞게 외곽선·이빨 없이(닫힌 입 = 작은 아몬드, 연 입 = 적갈색 안 + 분홍 혀).

## 소리
- 배경음악: `tools/make_bgm.py`로 직접 만든 신나는 루프(C장조 128 BPM, 30초: 마림바 멜로디 · 통통 튀는 베이스 · 우쿨렐레 반주 · 킥/박수/하이햇). 첫 화면부터 게임 끝까지 이어지고, 아이가 읽는 동안은 꺼짐.
- 브라우저는 화면을 한 번 누르기 전에는 소리를 못 냄 → 첫 화면에서 처음 누르면 음악과 여우 인사("Hi, friends! Welcome to Magic Block!" · "Press start to play!")가 시작. 처음 누른 곳이 START면 바로 게임 안내로.
- 첫 판 시작 때 게임 안내: "Let's play Magic Block!" → "Take turns with your friend." → 레슨 규칙("Find a block that starts with m!" — 레슨마다 그 글자, 단모음 레슨은 "Find a block with this sound!") + 레슨 소리 두 번 → "Pull it out and read the word. Then the block is yours!" → "Get the most blocks to win!" → "But pick a wrong block three times, and the tower falls!"(실수 3번인 레벨만) → 탑 돌리기 안내. 다음 판부터는 짧게("Let's play Magic Block!" → 레슨 규칙). 안내 중에는 SKIP으로 바로 첫 차례로.
- 마이크: 차례마다 한 번 열고, 듣기 시작할 때 부드러운 '딩' 한 번(처음 0.3초는 판정 안 함). 듣기는 시계 기준 상한도 있어서, 마이크 소리가 중간에 끊겨도 기다림 + 3초(말이 시작됐으면 최대 길이 + 3초) 뒤 끝나고 블럭 없이 넘어감(`src/core/mic.ts`). 반향 제거(echoCancellation)는 끔 — 여우가 말하는 동안은 듣지 않고, 켜 두면 마이크가 열리는 순간 크롬이 소리 출력을 반향 제거 쪽으로 돌려 여우 목소리에 딸꾹질 같은 소리가 낄 수 있음. 잡음 제거·자동 음량은 켬.
- 말이 중간에 끊길 때는 40ms 동안 줄여 끔(딸깍 소리 없음). 블럭을 뺄 때 "Perfect! Pull it out!"이 나오면(아래 칭찬) 끝까지 말한 뒤 읽기 안내로.
- 칭찬은 중요한 순간에만(2026-12-02, 사용자: 게임 중간 독려가 너무 많으면 학습에 방해, `src/game/praise.ts`): "Perfect! Pull it out!"·"Awesome! You got the block!" 같은 칭찬 대사는 플레이어마다 그 판의 첫 성공과, 그 뒤 연속 3번째 성공마다(맞는 블럭 고르기·맞게 읽기가 각각 성공 1번 → 1·3·6·9…번째). 틀린 블럭·틀린 시도·JUMP·침묵으로 넘어가면 다시 셈. 칭찬이 없는 성공도 효과음·단어 소리·반짝임은 그대로이고, 판 끝 대사(모두 뺌·이김·비김)도 그대로.

## 만든 방법
- three.js(WebGL) 탑, 마지막 붕괴는 cannon-es 물리.
- 읽기 판정(파닉스 공통 규칙, 2026-11-19 — `../phonics-kit`): 판정 순서는 phonics-api → 기기 안 whisper. 첫 화면 왼쪽 위 열쇠 버튼에 phonics-api 키를 넣은 기기에서는
  회사 서버(`/v1/speech/analyze`, 사내 Wav2Vec2 — 녹음은 저장하지 않음)가 들은 소리열을 단어와 그 비슷한 단어(첫소리만 다른 단어 —
  단모음 레슨 2·7은 모음만 다른 단어; b로 시작하는 것은 m·p 단어에서만 뺌)와 비교해 판정합니다(`src/core/apiCheck.ts`). 점: 초록 = 서버, 회색 = 기기 안.
  아이 발음에 너그럽게(2026-12-09, 사용자: 판정을 너무 까다롭게 하지 말 것): 아이들의 f~s, f~p, f~th, v~b, v/b~dh, s~th, z~s도 가까운 소리로
  보고, 서버가 내는 'o' 하나는 ow로 읽음(comb, toe — `src/vendor/phonics-api.js`).
  키가 없거나 오프라인·혼잡·6초 초과면 기기 안 whisper-tiny.en(transformers.js)이 판정 — 이때 목소리는 기기 밖으로 나가지 않습니다.
  둘 다 판정할 수 없으면 블럭 없이 넘어갑니다. 키는 코드·저장소에 넣지 않습니다(공개 repo).
- 목소리: 튜터 대사(영어·한국어 각 65줄 = 기본 40줄 + 레슨 대사 25줄: 자음 레슨 s t p n c f d마다 rule·look·allout 3줄, 단모음 레슨용 4줄) = phonics-api TTS.
  영어는 `en-US-AvaMultilingualNeural`을 예전 `aiden`의 높이·빠르기로 맞춘 목소리(파닉스 게임 공통 튜터 목소리), 한국어는 2026-12-02부터
  `ko-KR-SunHi:DragonHDLatestNeural` +5 %(SSML; 사용자가 다섯 목소리 중 고름 — Ava의 한국어는 영어 억양이었음). 둘 다 phonics-kit `tools/tts_voice.py`,
  `src/data/voice.json`의 `voice`에는 영어 목소리 이름만 적힘. 한국어 대사는 2026-12-02에 부드럽게 다듬음(블럭 → 블록), 레슨 1의 rule·allout
  두 줄도 2026-12-11에 "블록"으로 다시 녹음.
  단어 = 10개 레슨팩의 공식 녹음(`tools/pack_voice.py`, 레슨 순서라 레슨 1 단어는 FP.K.U1L1 것), 레슨팩에 없는 rug만 Constella 승인 녹음
  (`design/constella/rug.mp3`, 2026-12-09) — TTS로 읽는 단어는 없음. 낱소리 = 각 레슨팩 음가(m a s t p n i c f d), 그 밖의 첫소리 = FPR K 공식 녹음.
  튜터 목소리는 만들 때 whisper로 다시 들어 보고, 다르게 들리면 표현을 바꿔 다시 만듭니다(`tools/build_voice.py` → phonics-kit `tutor_takes.py`). `--engine qwen`은 예전 사내 TTS `aiden`.
- 그림 카드: 레슨팩 그림(= 대표이미지; 레슨 1 m단어 18개는 FP.K.U1L1 — moon은 원본의 남색 사각 하늘 그대로) → `public/cards/`. `tools/fit_cards.py`가 그림마다 테두리 여백을 걷어 카드의 그림 칸 모양(512×539)에 맞춰 넣음 — 칸이 허락하는 만큼 크게, 단 둥글고 꽉 찬 그림이 가는 그림보다 너무 커 보이지 않게 같은 '보이는 크기'(√(가로×세로) ≤ 카드 폭의 0.76)로 맞춤(납작한 map·mat, 가는 man·mop은 칸 끝까지). 카드 안쪽 여백은 카드 자기 폭의 7%(예전 % 여백은 화면 폭 기준이라 넓은 화면에서 그림 칸이 카드 폭의 56%로 줄었음). 레슨 1–10의 빼야 할 단어 98개 모두 그림이 있습니다(`src/data/cards.json`).
- 여우: `tools/build_tutor.py`(포즈 자르기 · 배경 지우기 · 4배 확대) → `tools/build_tutor_assemble.py`(포즈 프레임, 입을 지운 muzzle, 뼈대 점) → `tools/build_tutor_rig.py`(부위 가중치, 눈꺼풀) → `public/fox/`.

## 도구
| 파일 | 하는 일 |
|---|---|
| `tools/build_words.py` | 단어 목록 만들기 (레슨 1: lesson pack m단어 18 + m 없는 단어 26 · 레슨 2–10: Constella 레슨팩, phonics-kit `tools/lessons.py`) |
| `tools/build_voice.py` | 튜터 음성(phonics-api TTS — 영어 Ava Multilingual, 한국어 SunHi HD), 공식 첫소리 복사 → `public/voice/`, `src/data/voice.json`; 끝에 `pack_voice.py` |
| `tools/pack_voice.py` | 10개 레슨팩의 단어 음성·낱소리(+ `design/constella/`의 Constella 녹음 = rug)로 덮어쓰기(TTS 없이 단독 실행 가능) → 이어서 `build_mouth_cues.py` |
| `tools/build_phonemes.py` | phonics-api 판정용 기대 소리열(10개 레슨의 단어 + 비슷한 단어, 서버 G2P) → `src/data/phonemes.json` |
| `tools/make_key_btn.py` | 열쇠 버튼 그림(나가기 버튼 바탕을 분홍으로 + 흰 열쇠) → `src/assets/btn_key.webp` |
| `tools/build_mouth_cues.py` | 음성 클립마다 입 모양 시간표(Rhubarb) → `src/data/mouth.json` |
| `tools/build_tutor.py`, `tools/build_tutor_assemble.py` | 여우 포즈 그림 만들기 → `public/fox/` |
| `tools/build_tutor_rig.py`, `tools/tutor_eyes.py` | 여우 부위 가중치·눈꺼풀 → `public/fox/*_w.webp`, `*_e.webp`, `fox.json` |
| `tools/build_tutor_muzzle.py` | 여우 입 자리 메우기(라플라스 보간) → `public/fox/muzzle.webp`, `fox.json` |
| `tools/make_animals.py` | 동물 배지 → `src/assets/ani_*.webp` |
| `tools/make_ko_font.py` | 한글 글꼴 서브셋 → `public/fonts/Jua-ko.woff2` |
| `tools/import_cards.py` | 그림 카드 가져오기 → `public/cards/`, `src/data/cards.json` |
| `tools/make_bgm.py` | 배경음악 → `public/bgm.mp3` |
| `tools/find_sparkles.py` | 배경 그림의 반짝이 불빛 위치 → `src/data/sparkles.json` |
| `tools/word_sources.py` | 단어별 교재 출처 표(m 여부·뜻·레슨·쪽·그림카드 여부, 교재 문장 없음) → `docs/word_sources.xlsx`. `--pdf <FPR K 학생책 PDF>`를 주면 '증빙 화면' 시트에 단어가 나온 쪽마다 교재 화면(글로 나온 곳은 이 Mac의 OCR로 찾아 빨간 상자 + 확대, 그림으로 나온 곳은 쪽 전체). 교재 화면이 들어가므로 내부 증빙용 — git에 넣지 않음(.gitignore) |
| `tools/fit_cards.py` | 그림 카드를 카드 그림 칸에 같은 기준으로 맞추기(`import_cards.py`가 함께 돌림) |
| `tools/qa/*.py` | 헤드리스 화면·흐름 검사 (`?fake=1`, `?seed=`, `?nointro`, `?nopick` = 캐릭터 고르기 건너뛰기, `?m=map,mug` = 그 m단어를 탑에 넣기), `ko_check.py` = 한국어 글 넘침 |
| `tools/qa/voice_check.ts` | 음성 파일을 whisper로 다시 들어 단어가 맞는지 확인 |

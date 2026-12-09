// Campaign registry: 16 missions in 4 acts. `status` reflects real build state:
//   'playable'  - fully implemented and playable start to finish
//   'planned'   - designed (see docs/CAMPAIGN.md); level not built yet
export const ACTS = [
  { id: 1, title: 'ACT 1 — THE FIRST NIGHT', ko: '첫 번째 밤' },
  { id: 2, title: 'ACT 2 — GHOSTS ABROAD', ko: '해외의 유령들' },
  { id: 3, title: 'ACT 3 — COLLISION', ko: '충돌' },
  { id: 4, title: 'ACT 4 — IRON ECHO', ko: '아이언 에코' },
];

export const MISSIONS = [
  { id: 'm01', act: 1, num: '01', title: 'ROUTINE PATROL', ko: '일상 순찰', pov: 'minjae', location: '대한민국 강원도 중부전선 GOP 3소초 · OP 백두-3', locEn: 'Central Front GOP, Gangwon-do, ROK',
    date: '2029-03-14', time: '04:52 KST', weather: '약한 눈 · 영하 9°C', unit: '대한민국 육군 제7보병사단 3대대 GOP 분대',
    summary: '새벽 정기 순찰. 철책 감지 센서 점검이라는 평범한 임무는 정전, 끊긴 무전, 북쪽 지평선의 섬광과 함께 무너진다. 침투한 적을 막고 관측소의 무전을 복구한 뒤, 민통선 마을을 통과해 철수하라.',
    objectives: ['철책 감지 센서 3개소 점검', 'OP 백두-3 상황 확인', '관측소 무전 복구 및 방어', '민통선 마을을 통해 철수', '장갑차 탑승'],
    cast: ['minjae', 'yoon', 'doyun', 'jung', 'seoyeon'], status: 'playable', load: () => import('./m01_routine_patrol.js') },
  { id: 'm02', act: 1, num: '02', title: 'BLACKOUT', ko: '블랙아웃', pov: 'minjae', location: '경기 북부 가상 도시 연서시 · 연서역', locEn: 'Yeonseo City (fictional), Gyeonggi-do',
    date: '2029-03-14', time: '09:30 KST', weather: '흐림 · 화재 연기', unit: '제7보병사단 3대대 잔여 병력',
    summary: '전력과 통신이 끊긴 민재의 고향 도시. 버려진 차량으로 막힌 대로, 하늘을 메운 자폭 드론, 불 꺼진 지하철 역사에 갇힌 시민들. 역사를 노리는 적 공작조를 막고, 시민을 태운 대피 버스를 남쪽 검문소까지 호송하라.',
    objectives: ['막힌 도로 개척', '공격 드론 격추', '관측 드론 제거 · 대로 돌파', '어두운 역사 진입 · 폭약 해체', '생존자 인솔', '대피 버스 호송'],
    cast: ['minjae', 'yoon', 'jung', 'seoyeon', 'police'], status: 'playable', load: () => import('./m02_blackout.js') },
  { id: 'm03', act: 1, num: '03', title: 'FALLING FRONT', ko: '무너지는 전선', pov: 'minjae', location: '전방 방어선 · 한탄강 교량', locEn: 'Forward defense line, Hantan River',
    date: '2029-03-15', time: '02:10 KST', weather: '야간 · 강한 비 · 강안개', unit: '제7보병사단 3대대 3분대',
    summary: '"적 기갑 대대가 서쪽 여울로 도하 중." 출처를 알 수 없는 사단장 명령이 예비대를 빼 간다. 열상 장비에 찍힌 전차들은 한순간에 사라지고, 진짜 공격은 한탄대교 정면으로 온다. 도하를 막고, 다리를 끊고, 부상당한 박도윤을 후송 지점까지 데려가라.',
    objectives: ['열상 장비로 서쪽 여울 확인', '고무보트 도하 저지', '교량 중앙 경간 폭파', '박도윤 후송 엄호'], cast: ['minjae', 'yoon', 'doyun', 'jung', 'seoyeon'], status: 'playable', load: () => import('./m03_falling_front.js') },
  { id: 'm04', act: 1, num: '04', title: 'THE CROSSING', ko: '도하', pov: 'minjae', location: '서해안 상륙 거점', locEn: 'West coast landing zone',
    date: '2029-03-18', time: '05:40 KST', weather: '짙은 해무 → 일출', unit: '한미 연합 기동부대 · 미 해병 중대',
    summary: '개전 후 첫 대규모 반격. 짙은 해무 속, 민재의 분대는 미 해병 중대와 함께 헬기로 서해 3부두에 강습한다. 해안 포대 세 곳을 침묵시키고, 항만 크레인을 확보하고, 증원 헬기를 위한 착륙지대를 지켜라.',
    objectives: ['헬기 도어건으로 착륙지대 엄호', '해안 포대 3곳 무력화', '장갑차 포탑으로 항만 진입', '크레인 관제실 확보', '착륙지대 연막 표시 · 사수'], cast: ['minjae', 'yoon', 'jung', 'reyes', 'harris', 'seoyeon'], status: 'playable', load: () => import('./m04_the_crossing.js') },
  { id: 'm05', act: 2, num: '05', title: 'OFF THE GRID', ko: '오프 더 그리드', pov: 'daniel', location: '프랑스 파리', locEn: 'Paris, France',
    date: '2029-03-16', time: '22:15 CET', weather: '가랑비', unit: '無소속 (前 TU-LANTERN)', summary: '한반도 개전 이틀째 밤. 다니엘 보스는 옛 조직의 추적을 피해 비 내리는 파리를 가로지르며, 자신을 지워버린 5년 전 작전의 원본 기록을 찾는다. 이번 작전부터는 당신의 선택이 진행 방식과 다음 선택지를 바꾼다.',
    objectives: ['쇼윈도 반사로 미행자 확인', '미행 따돌리기 — 메트로 또는 통로', '보관소 진입 방법 선택', '기록 드라이브 회수', '탈출'], cast: ['daniel', 'maya'], status: 'playable', load: () => import('./m05_off_the_grid.js') },
  { id: 'm06', act: 2, num: '06', title: 'NIGHT MARKET', ko: '야시장', pov: 'daniel', location: '인도 뭄바이', locEn: 'Mumbai, India',
    date: '2029-03-19', time: '23:40 IST', weather: '습함 · 열기', unit: '—', summary: '항구 옆 야시장 뒤 창고에서 ECHO 시연 기록이 경매에 붙는다. 다니엘은 옥상에서 경매를 지켜보고, 가방을 든 운반책을 따라가다 같은 것을 쫓던 나디아 라만과 마주친다. 파리에서의 선택이 이어진다.',
    objectives: ['부두가 보이는 옥상 확보', '경매 감시 — 낙찰자 확인', '가방을 든 운반책 추적', '창고 교전', '나디아 라만'], cast: ['daniel', 'maya', 'nadia'], status: 'playable', load: () => import('./m06_night_market.js') },
  { id: 'm07', act: 2, num: '07', title: 'CLOSE QUARTERS', ko: '근접전', pov: 'daniel', location: '미국 뉴욕 · 미드타운', locEn: 'Midtown, New York, USA',
    date: '2029-03-21', time: '18:05 EST', weather: '진눈깨비 · 해 질 녘', unit: '—', summary: '마야가 접선 장소에서 납치된다. 그녀의 휴대폰은 애셔 타워 32층, 할바르드의 위장 회사에서 응답한다. 다니엘과 나디아는 로비에서 32층까지 밀고 올라가고, 화물 엘리베이터 샤프트를 타고 내려가, 지하철 선로 위에서 납치범들의 작업차를 쫓는다.',
    objectives: ['애셔 타워 로비 돌파', '32층 제압 · 서버실', '헬기 격퇴', '샤프트 하강', '선로 추격', '마야 구출'], cast: ['daniel', 'nadia', 'maya'], status: 'playable', load: () => import('./m07_close_quarters.js') },
  { id: 'm08', act: 2, num: '08', title: 'THE MISSING FILE', ko: '사라진 파일', pov: 'daniel', location: '북대서양 연안 · 코린 헤드 데이터 센터', locEn: 'Corrin Head, North Atlantic coast',
    date: '2029-03-23', time: '03:00 GMT', weather: '강풍 · 폭우 · 높은 파도', unit: '—', summary: '한반도 전쟁을 연 "선제 타격 임박" 패키지의 원본이 북대서양 절벽 위 데이터 센터에 남아 있다. 폭풍 치는 밤, 다니엘과 나디아는 절벽을 오르고 냉각수 터널을 지나 B 홀의 랙 H-17에 닿는다. 그 파일 안에서 두 이야기가 처음으로 맞닿는다.',
    objectives: ['절벽 등반 · 펌프실', '냉각수 터널', 'B 홀 잠입 · 랙 H-17', '전송 사수', '소화 가스 방출 전 탈출', '헬기장 사수', '해안 도로 추격 저지'], cast: ['daniel', 'nadia', 'maya'], status: 'playable', load: () => import('./m08_missing_file.js') },
  { id: 'm09', act: 3, num: '09', title: 'BROKEN SIGNAL', ko: '끊어진 신호', pov: 'minjae', location: '강원 산악 지대 · 가령산 무선중계소', locEn: 'Garyeong relay, Gangwon mountains',
    date: '2029-03-24', time: '16:20 KST', weather: '눈보라 → 맑은 밤', unit: '제7보병사단 3대대 잔존 병력', summary: '국도 31호선 고개에 트럭이 묻힌 분대에 "가령산 중계소를 파괴하라"는 작전명령이 들어온다. 그 길 위에는 정경수의 가족이 피난 중이다. 명령서에는 15시 52분에 중계소를 경유했다고 적혀 있다. 분대는 화이트아웃 속 능선을 올라 중계소를 되찾고, 그 시각의 기록을 확인한다.',
    objectives: ['트럭 구출 · 작전명령 수신', '화이트아웃 능선 이동', '중계소 탈환', '발전기 · 운용 기록 확인', '안테나탑 · 대대 링크 복구', '정문 사수', '눈사태 · 폐광 탈출'], cast: ['minjae', 'yoon', 'jung', 'seoyeon'], status: 'playable', load: () => import('./m09_broken_signal.js') },
  { id: 'm10', act: 3, num: '10', title: 'HOMECOMING', ko: '귀향', pov: 'minjae', location: '점령된 연서시', locEn: 'Occupied Yeonseo City',
    date: '2029-03-27', time: '06:10 KST', weather: '맑음 · 연무', unit: '제7보병사단 수색대', summary: '민재의 고향. 점령지에서 포로가 된 박도윤을 찾아낸다.',
    objectives: ['수용소 위치 확인', '포로 구출', '시청 탈환'], cast: ['minjae', 'yoon', 'doyun', 'seoyeon'], status: 'planned' },
  { id: 'm11', act: 3, num: '11', title: 'FALSE FLAG', ko: '위장 작전', pov: 'daniel', location: '프랑스 파리', locEn: 'Paris, France',
    date: '2029-03-28', time: '20:30 CET', weather: '안개', unit: '—', summary: '다니엘은 ECHO가 위기를 증폭시키기 위해 쓰였음을 알게 되고, 옛 동료 콜 브레넌과 맞선다.',
    objectives: ['회의장 잠입', '브레넌 추적', '증거 확보'], cast: ['daniel', 'maya', 'nadia'], status: 'planned' },
  { id: 'm12', act: 3, num: '12', title: 'THE DIVIDED LINE', ko: '갈라진 선', pov: 'minjae', location: '중부전선 무인지대', locEn: 'Central front no-man\'s land',
    date: '2029-03-30', time: '01:45 KST', weather: '안개비', unit: '특수임무조', summary: '"적 포병 지휘소" 타격 임무. 그러나 목표 정보가 조작되었다는 사실이 드러난다.',
    objectives: ['목표 지점 침투', '표적 확인', '결정'], cast: ['minjae', 'yoon', 'doyun', 'seoyeon'], status: 'planned' },
  { id: 'm13', act: 4, num: '13', title: 'NO TURNING BACK', ko: '돌아갈 수 없는 길', pov: 'daniel', location: '미국 뉴욕', locEn: 'New York, USA',
    date: '2029-04-01', time: '07:20 EST', weather: '비', unit: '—', summary: '다니엘의 과거가 드러나는 결정적 사건. 그는 자신을 지킬 증거와 진실 사이에서 선택해야 한다.',
    objectives: ['청문회장 보호', '모로 확보'], cast: ['daniel', 'maya', 'nadia', 'morrow'], status: 'planned' },
  { id: 'm14', act: 4, num: '14', title: 'FINAL TRANSMISSION', ko: '마지막 송신', pov: 'daniel', location: '인도 뭄바이 항만', locEn: 'Mumbai port, India',
    date: '2029-04-03', time: '02:00 IST', weather: '몬순 전 폭풍', unit: '—', summary: 'ECHO 중계 노드 장악. 마야가 한국의 이서연과 직접 교신한다.',
    objectives: ['중계 노드 장악', '키 데이터 송신'], cast: ['daniel', 'maya', 'nadia', 'seoyeon'], status: 'planned' },
  { id: 'm15', act: 4, num: '15', title: 'RECLAIM', ko: '탈환', pov: 'minjae', location: '연서시 중심가', locEn: 'Yeonseo City center',
    date: '2029-04-04', time: '05:00 KST', weather: '새벽 · 연기', unit: '제7보병사단', summary: '거짓 신호가 사라진 전장. 연합군의 대반격과 마지막 시가전.',
    objectives: ['교량 확보', '방송국 탈환', '분대 엄호'], cast: ['minjae', 'yoon', 'doyun', 'jung', 'seoyeon'], status: 'planned' },
  { id: 'm16', act: 4, num: '16', title: 'IRON ECHO', ko: '아이언 에코', pov: 'both', location: '부산 신항 컨테이너 터미널', locEn: 'Busan New Port',
    date: '2029-04-06', time: '19:30 KST', weather: '폭우', unit: '합동 작전', summary: '마지막 ECHO 송신기가 실린 화물선. 두 전선의 결과가 하나로 모인다.',
    objectives: ['터미널 돌파', '화물선 진입', '송신 차단'], cast: ['minjae', 'daniel', 'yoon', 'maya', 'nadia', 'seoyeon', 'morrow'], status: 'planned' },
];

// dev-only levels (not listed in the campaign / menu)
export const DEV_MISSIONS = [
  { id: 'dev_city', act: 0, num: 'FREE', title: 'SEOUL FREE ROAM', ko: '서울 대도시 자유 탐험', pov: 'minjae', location: '서울 — 옛 도심 · 신도심 · 하늘길 지구', locEn: 'Seoul', date: '2029-03-27', time: '06:10 KST', weather: '맑음', unit: '—',
    summary: '전투 없이 서울 대도시를 둘러봅니다. 걸어서 거리와 가게 안을 다니거나, 공중에서 날아다니며 도시 전체를 볼 수 있습니다. T: 도보 ↔ 공중 비행 전환 · N: 다음 장소.', objectives: ['T — 도보 / 공중 비행 전환', 'N — 다음 장소로 이동', '공중: Space 상승 · C 하강 · Shift 빠르게'], cast: [], status: 'playable', load: () => import('./dev_city.js') },
];
// The main-menu FREE ROAM entry exists only until a campaign mission uses the Seoul big city (user's request):
// mark such a mission with city: 'seoul'; once it is playable the menu entry disappears by itself.
export const FREE_ROAM_MENU = !MISSIONS.some((m) => m.city === 'seoul' && m.status === 'playable');
export const missionById = (id) => MISSIONS.find((m) => m.id === id) || DEV_MISSIONS.find((m) => m.id === id);
export const nextMission = (id) => { const i = MISSIONS.findIndex((m) => m.id === id); return MISSIONS[i + 1] || null; };

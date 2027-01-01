# 에코러시 2 3D 학교 시험판 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 1편 규칙으로 학교 한 판을 3D로 플레이하고, 에코가 다음 판으로 이어지며, 그래픽 효과를 켜고 끌 수 있는 시험판.

**Architecture:** `echo2/`는 1편 `src/sim.js`를 읽기만 한다. 매 화면마다 `view.sync(sim)`이 규칙 상태를 묶음 그리기(InstancedMesh)에 옮긴다. esbuild로 파일 하나짜리 `echo2/dist/index.html`을 만든다.

**Tech Stack:** three 0.188.0, esbuild, node:test, Playwright(확인용, 설치하지 않음)

**Spec:** `docs/superpowers/specs/2027-01-01-echo-rush-2-3d-school-design.md`

## Global Constraints
- 1편 파일(`src/`, `index.html`, `test/`, `tools/`, `package.json`, `.github/`)은 고치지 않는다. 1편 검사 171개 통과.
- three.js `0.188.0` 고정. 외부 그림·모델·글꼴·네트워크 요청 없음.
- 저장 이름은 `echo2-`로 시작한다. 1편 소리 설정 이름도 빌드할 때 2편 이름으로 바꾼다.
- 적 탄과 위험 예고는 조명·안개·가림의 영향을 받지 않는다.
- 사람은 적으로 그리지 않는다.

## Review Focus
1. 저장 내용이 깨져 있음 → 에코 0명으로 정상 시작 (Task 1)
2. 에코 10명에서 한 명 더 → 1편과 같이 가장 짧은 에코가 나감 (Task 1)
3. 가로 화면·긴 화면·작은 화면 → 경기장 네 모서리가 모두 보임 (Task 1)
4. 카드 위에서 손가락을 끌면 → 카드 선택이 아니라 이동 (Task 4)
5. 3D를 못 쓰는 기기, 화면 전환 중 3D 끊김 → 빈 화면 대신 안내 (Task 4)

### Task 1: 좌표·카메라·저장·해상도 조절 (그리기 없음)
**Files:** Create `echo2/package.json`, `echo2/src/{coords,store,scaler}.js`; Test `echo2/test/core.test.js`
**Interfaces (Produces):**
- `S=1/20`, `toWorld(x,y,h=0) -> {x,y,z}` : 경기장 중심이 원점, y는 z축
- `fitCamera(camera, aspect, topFrac, bottomFrac)` : 네 모서리가 여백 안에 들어오는 가장 가까운 거리
- `loadEchoes(storage) -> {echoes, runs}`, `saveEchoes(storage, {echoes, runs})`, `pack(e)`, `unpack(o)`; 이름 `echo2-proto-v1`
- `class Scaler { constructor(max); frame(ms) -> ratio|null; ratio }` : 2초 평균이 초당 48장 미만이면 0.15씩, 최저 0.6까지
- [ ] 검사 작성: 좌표 중심·모서리, 화면비 0.42/0.46/0.56/0.75/1/1.8에서 모서리가 안쪽, 저장 왕복 오차 0.05 이하, 깨진 저장, 저장 거부, 느릴 때만 배율이 내려감
- [ ] 실패 확인 → 구현 → `npm test --prefix echo2` 통과 → 커밋

### Task 2: 3D 모양
**Files:** Create `echo2/src/models.js`; Test `echo2/test/models.test.js`
**Interfaces:** `ENEMY[type]`, `PERSON[kind]`(teacher, child, elder, friend, kid), `ITEM[kind]`(gem, milk, litter, pot, toy, pencil, orb, anger, heart, bang, arrow, gift, cube) → `() => BufferGeometry` (position, normal, color). 1단위 = 반지름 1 (적), 키 2.6 (사람). `BURST[type]` 처치 색
- [ ] 검사: 학교의 모든 적 + boss, `kinds` 목록(규칙 파일에서 읽음)에 모양이 있음, 삼각형 1,600개 이하, 색이 있음, 바닥 아래로 내려가지 않음
- [ ] 실패 확인 → 구현 → 통과 → 커밋

### Task 3: 장면과 규칙 옮기기
**Files:** Create `echo2/src/{pool,decals,classroom,view,graphics}.js`; Test `echo2/test/view.test.js`
**Interfaces:**
- `class View { constructor(scene); sync(sim, now, dt); event(ev) }`
- `graphics = createGraphics(renderer, scene, camera)` → `{ flags, set(name,on), resize(w,h,ratio), render() }`; 이름 shadow, tone, material, fog, ao, bloom
- `FX_KINDS`, `EVENT_KINDS` : 처리하는 이펙트·사건 목록
- [ ] 검사(GL 없이): 규칙 파일의 모든 `fx` 종류와 사건이 목록에 있음, 봇으로 한 판 전체를 sync해도 오류·NaN 없음, 적 수만큼 그려짐
- [ ] 실패 확인 → 구현 → 통과 → 커밋

### Task 4: 조작·화면 글자·게임 진행·묶기
**Files:** Create `echo2/src/{input,hud,main}.js`, `echo2/index.html`, `echo2/build.js`, `echo2/README.md`; Test `echo2/test/browser.js` (Playwright)
**Interfaces:** `window.__echo2 = { sim, state, echoes, view, gfx }`
- [ ] 브라우저 검사: 시작 → 이동 → 카드 끌기/누르기 → 보스 → 결과 → 다음 판 에코 1명 → 새로고침 뒤 유지, 숨기면 일시정지, 3D 불가 안내, 콘솔 오류 0
- [ ] 구현 → 통과 → 시작·전투·보스·결과 화면을 찍어 눈으로 확인하고 다듬기 → 커밋
- [ ] 1편 검사 171개, 1편 파일 변경 없음 확인 → 비공개 링크

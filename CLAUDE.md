# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

모델 로켓 비행 시뮬레이터 - 사용자가 로켓 파라미터를 입력하면 2D 비행 궤적을 시각적으로 보여주는 웹 애플리케이션.

**Tech Stack:** React + TypeScript, Vite, Tailwind CSS, Recharts

## Development Commands

```bash
npm install          # 의존성 설치
npm run dev          # 개발 서버 실행 (http://localhost:5173)
npm run build        # 프로덕션 빌드
npm run preview      # 빌드된 결과물 미리보기
npm run lint         # ESLint 실행
```

## Architecture

```
src/
├── components/
│   ├── InputPanel.tsx       # 파라미터 입력 폼 (엔진 프리셋 포함)
│   ├── SimulationChart.tsx  # 고도/속도 그래프 (Recharts)
│   ├── ResultsSummary.tsx   # 결과 수치 카드
│   ├── LaunchAnimation.tsx  # 2D 발사 애니메이션 (Canvas API)
│   └── AnimationControls.tsx # 재생/일시정지/속도 조절
├── hooks/
│   └── useSimulation.ts     # 물리 엔진 (핵심 시뮬레이션 로직)
├── types/
│   └── rocket.ts            # 타입 정의 및 상수
├── App.tsx                  # 메인 레이아웃
└── main.tsx
```

## Physics Engine (useSimulation.ts)

오일러 방법(Euler method)으로 수치 적분. 시간 간격 dt = 0.01초.

**적용되는 힘:**
- 추력: `F_thrust` (연소 중에만)
- 중력: `F = m × g` (g = 9.81 m/s²)
- 항력: `F_drag = 0.5 × ρ × v² × Cd × A` (ρ = 1.225 kg/m³)

**비행 단계:** THRUST → COAST → DESCENT → LANDED

## Animation System (LaunchAnimation.tsx)

Canvas API + requestAnimationFrame으로 60fps 애니메이션 구현.

**시각 요소:**
- 하늘 그라데이션 (고도에 따라 색상 변화)
- 구름 (패럴랙스 효과)
- 로켓 SVG 스타일 렌더링
- 불꽃/연기 파티클 시스템
- 낙하산 (하강 시)
- 실시간 정보 오버레이

**컨트롤:** 발사/일시정지, 리셋, 속도 조절 (0.5x~4x), 진행 바 탐색

## Key Patterns

- 타입 임포트는 `import type` 문법 사용 (verbatimModuleSyntax 호환)
- enum 대신 `as const` 객체 패턴 사용 (erasableSyntaxOnly 호환)
- 한글 주석으로 물리 공식 설명 포함
- 콘솔에 디버그 로그 출력 (시뮬레이션 과정 확인용)

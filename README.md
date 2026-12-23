# 성채 지뢰찾기 (Citadel Sweeper)

중세 판타지 테마의 **100% 오프라인 무권한 Android APK** 지뢰찾기 게임입니다.

## 주요 특징
- **4개 성채 난이도**: 마을 초소(8×10), 기사단 성채(9×13), 용의 지하성(10×15), 마왕의 심연(10×16)
- **첫 터치 안전 보장**: 첫 번째 칸과 주변 3×3 영역은 항상 지뢰 없는 안전 구역으로 개방
- **성기사 모드 / 클래식 모드**: 수호의 방패(1회 보호) 지원
- **모바일 최적화**:
  - 길게 누르기 깃발 설치 + 햅틱 진동 + 열린 숫자 코드(주변 일괄 개방)
  - `ResizeObserver` 기반 자동 타일 크기 최적화 (세로 뷰포트 100% 피팅)
  - Safe Area 여백, 줌/스크롤 차단, Android 하드웨어 뒤로가기 연동
- **100% 오프라인 & 보안 하드닝**:
  - `INTERNET` 권한 삭제, `android:allowBackup="false"`
  - 엄격한 CSP(`connect-src 'none'`)
  - 외부 음원/폰트/이미지 없는 Web Audio 합성음 및 인라인 SVG 그래픽
- **APK 서명 & 업데이트 호환성**:
  - `minSdkVersion = 23` + `apksigner` v1/v2 서명 및 검증
  - 영구 고정 키스토어(GitHub Actions Secret `ANDROID_KEYSTORE_BASE64`) 사용으로 업데이트 시 서명 불일치 방지

## 로컬 개발 & 테스트
```bash
npm install
npx vitest run
npm run build
```

## 배포
`main` 브랜치 또는 `v*` 태그 푸시 시 GitHub Actions에서 자동 빌드, `apksigner` v1+v2 서명 검증, GitHub Release APK 첨부가 수행됩니다.

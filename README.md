# AI 차량 손상 분석 앱

번호판 자동인식, AI 손상 분석, 견적 자동 산출 기능을 제공하는 자동차 정비소용 모바일 앱입니다.

## 주요 기능

### 1. AI 번호판 자동인식
- 📸 사진 찍으면 번호판 자동 읽기
- Claude AI가 번호판 숫자 인식
- 실패하면 Tesseract OCR로 재시도
- 인식된 번호로 자동 차량 등록

### 2. 차량 관리
- ✅ 자동 차량 등록
  - 신규 차량: 번호판 인식 → 차종 입력 → 등록
  - 재방문 차량: 자동 감지 → 기존 세션 연결
- 📂 스마트 폴더 관리
  - 폴더명: [번호판]_[차종] (예: 16머9676_승용차 BMW GT)
  - 번호판 사진 자동 저장 (번호판.jpg)
  - 작업중 차량 / 출고 차량 자동 분류

### 3. 작업 사진 촬영
- 📸 단일 모드로 통합
- "수리과정 촬영" 하나로 모든 사진 관리
- 사진마다 자동 번호 부여 (중복 방지)
- 로컬 저장 + 드롭박스 자동 백업

### 4. AI 손상 분석 + 견적
- 🔍 갤러리에서 사진 선택 → AI 분석
- 분석 내용:
  - ✅ 차량 제조사/모델 자동 식별
  - ✅ 파손 부위 목록
  - ✅ 손상 정도 (경미/보통/심각)
  - ✅ 판금 vs 교환 판단
  - ✅ 부품별 가격 (국산차/외제차 구분)
  - ✅ 예상 총액 (부품비 + 인건비 45%)
  - ✅ 작업 순서
  - ✅ 예상 작업기간

### 5. 리포트 자동 생성
- 분석 완료 시 자동 저장
- 리포트 파일명: 손상분석_[날짜시간].txt
- 내용: 차량 정보 + 선견적 + 상세 분석 + 작업 순서
- 자동 저장 위치: 차량 폴더 + 드롭박스

### 6. 드롭박스 클라우드 백업
- ☁️ 모든 사진/리포트 자동 백업
- 사진 촬영 즉시 업로드
- 리포트 생성 즉시 업로드
- 폴더 구조 자동 생성
- 출고 시 폴더 자동 이동

### 7. 공장별 완전 격리 (멀티테넌트)
- ✅ 각 공장은 독립된 공간
- 이메일 @ 앞부분 = 공장명
- 다른 공장 데이터 절대 안 보임
- 드롭박스도 공장별 폴더 분리

### 8. 신규 공장 시연 기능
- 📥 샘플 데이터 불러오기
- 데모용 차량 데이터 즉시 가져오기
- 앱 기능 시연 및 설명
- 시연 후 데이터 초기화

## 기술 스택

- **Frontend**: React Native + Expo (TypeScript)
- **Backend**: Firebase
  - Authentication (공장별 계정 관리)
  - Firestore (멀티테넌트 데이터 격리)
  - Cloud Storage
- **AI Services**:
  - Claude Vision API (번호판 인식 + 손상 분석)
  - Tesseract OCR (백업)
- **Cloud Storage**: Dropbox API
- **Navigation**: React Navigation

## 설치 방법

### 1. 필수 요구사항
- Node.js 16 이상
- npm 또는 yarn
- Expo CLI
- Android Studio (안드로이드 개발) 또는 Xcode (iOS 개발)

### 2. 프로젝트 설정

```bash
# 프로젝트 클론
git clone <repository-url>
cd VehicleDamageAnalysis

# 의존성 설치
npm install

# 환경 변수 설정
cp .env.example .env
# .env 파일을 열어서 API 키들을 입력하세요
```

### 3. 환경 변수 설정

`.env` 파일에 다음 값들을 설정해야 합니다:

```env
# Firebase Configuration
FIREBASE_API_KEY=your_firebase_api_key
FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
FIREBASE_PROJECT_ID=your_project_id
FIREBASE_STORAGE_BUCKET=your_project.appspot.com
FIREBASE_MESSAGING_SENDER_ID=your_messaging_sender_id
FIREBASE_APP_ID=your_app_id

# Claude AI API
CLAUDE_API_KEY=your_claude_api_key

# Dropbox API
DROPBOX_ACCESS_TOKEN=your_dropbox_access_token
```

### 4. 실행

```bash
# 개발 서버 시작
npm start

# Android 에뮬레이터에서 실행
npm run android

# iOS 시뮬레이터에서 실행 (Mac만 가능)
npm run ios

# 웹 브라우저에서 실행
npm run web
```

## Firebase 설정

1. [Firebase Console](https://console.firebase.google.com/)에서 새 프로젝트 생성
2. Authentication 활성화 (Email/Password 로그인)
3. Firestore Database 생성
4. Firestore 보안 규칙 설정:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // 공장별 데이터 격리
    match /factories/{factoryId}/{document=**} {
      allow read, write: if request.auth != null &&
        request.auth.token.email.split('@')[0] == factoryId;
    }
  }
}
```

## Claude AI API 설정

1. [Anthropic Console](https://console.anthropic.com/)에서 API 키 발급
2. `.env` 파일에 `CLAUDE_API_KEY` 설정
3. Vision API 접근 권한 확인

## Dropbox API 설정

1. [Dropbox App Console](https://www.dropbox.com/developers/apps)에서 앱 생성
2. OAuth 2 사용
3. Full Dropbox 접근 권한 설정
4. Access Token 생성 후 `.env`에 설정

## 프로젝트 구조

```
VehicleDamageAnalysis/
├── src/
│   ├── screens/           # 화면 컴포넌트
│   │   ├── LoginScreen.tsx
│   │   ├── HomeScreen.tsx
│   │   ├── LicensePlateCameraScreen.tsx
│   │   ├── VehicleDetailsScreen.tsx
│   │   ├── PhotoCaptureScreen.tsx
│   │   ├── AIAnalysisScreen.tsx
│   │   └── VehicleHistoryScreen.tsx
│   ├── components/        # 재사용 가능한 컴포넌트
│   ├── services/          # 비즈니스 로직
│   │   ├── firebase.ts    # Firebase 통합
│   │   ├── claudeAI.ts    # Claude AI 통합
│   │   ├── ocr.ts         # Tesseract OCR
│   │   ├── dropbox.ts     # Dropbox 백업
│   │   └── vehicleManager.ts
│   ├── types/             # TypeScript 타입 정의
│   ├── utils/             # 유틸리티 함수
│   │   └── reportGenerator.ts
│   └── navigation/        # 네비게이션 설정
│       └── AppNavigator.tsx
├── App.tsx
├── package.json
└── .env.example
```

## 사용 방법

### 1. 회원가입 및 로그인
- 이메일 형식: `공장명@example.com`
- 예: `admin@factory.com` → "admin" 공장

### 2. 차량 등록
1. 홈 화면에서 + 버튼 클릭
2. 번호판 촬영
3. AI가 자동으로 번호 인식
4. 차종 입력 (선택사항)
5. 자동 등록 완료

### 3. 작업 사진 촬영
1. 차량 상세 화면에서 "수리과정 촬영" 클릭
2. 사진 촬영
3. 자동 번호 부여 및 저장
4. 로컬 + Dropbox 자동 백업

### 4. AI 손상 분석
1. 차량 상세 화면에서 "AI 손상 분석" 클릭
2. 갤러리에서 손상 사진 선택 (1장 이상)
3. "AI 분석 시작" 클릭
4. 약 10-20초 대기
5. 분석 결과 및 견적 확인
6. 리포트 자동 저장

### 5. 차량 출고
1. 차량 상세 화면에서 "출고 처리" 클릭
2. 폴더 자동 이동 (작업중 → 출고)
3. Dropbox도 자동 동기화

## 핵심 가치

| 기능 | 기존 방식 | AI 카메라 앱 |
|------|-----------|--------------|
| 번호판 입력 | ⌨️ 손으로 타이핑 | 📸 사진만 찍으면 끝 |
| 사진 정리 | 🗂️ 수동으로 폴더 생성 | 🤖 자동 분류/저장 |
| 손상 분석 | 📝 정비사가 직접 작성 | 🤖 AI가 5초만에 분석 |
| 견적 산출 | 🧮 계산기로 계산 | 💰 자동 계산 (부품+인건비) |
| 백업 | 💾 USB/PC 수동 복사 | ☁️ Dropbox 자동 백업 |

→ **시간 절약 + 정확성 향상 + 편의성 극대화!** 🚀

## 라이선스

MIT License

## 개발자

SUNMEDIA Project Team

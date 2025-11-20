// TypeScript 타입 정의

export interface Vehicle {
  id: string;
  licensePlate: string;
  vehicleType: string; // 예: "승용차 BMW GT"
  manufacturer?: string; // 제조사
  model?: string; // 모델
  createdAt: Date;
  startDate: Date;
  completedDate?: Date;
  deliveryDate?: Date;
  status: 'working' | 'completed'; // 작업중 / 출고
  factoryId: string; // 공장 ID (멀티테넌트)
  photoCount: number;
  folderPath: string; // 로컬 폴더 경로
  dropboxPath: string; // Dropbox 경로
}

export interface Photo {
  id: string;
  vehicleId: string;
  fileName: string;
  localPath: string;
  dropboxPath?: string;
  type: 'license_plate' | 'damage' | 'repair_process';
  capturedAt: Date;
  sequenceNumber: number; // 사진 번호 (중복 방지)
}

export interface DamageAnalysis {
  id: string;
  vehicleId: string;
  photoId: string;
  manufacturer?: string; // AI가 인식한 제조사
  model?: string; // AI가 인식한 모델
  damagedParts: DamagedPart[];
  estimatedCost: CostEstimate;
  workPlan: WorkStep[];
  estimatedDuration: string; // 예: "약 35시간 (4-5일 소요)"
  createdAt: Date;
  reportPath?: string; // 리포트 파일 경로
}

export interface DamagedPart {
  partName: string; // 예: "앞범퍼", "헤드라이트"
  severity: 'minor' | 'moderate' | 'severe'; // 경미, 보통, 심각
  action: 'repair' | 'replace'; // 판금 vs 교환
  partCost: number; // 부품비
  laborCost: number; // 인건비
  notes?: string;
}

export interface CostEstimate {
  partsCost: number; // 총 부품비
  laborCost: number; // 총 인건비 (부품비의 45%)
  totalCost: number; // 총액
  isImported: boolean; // 국산차 vs 외제차
}

export interface WorkStep {
  stepNumber: number;
  description: string;
  estimatedHours: number;
}

export interface Factory {
  id: string;
  name: string;
  email: string;
  createdAt: Date;
}

export interface User {
  id: string;
  email: string;
  factoryId: string;
  factoryName: string;
}

export interface DemoData {
  vehicles: Vehicle[];
  photos: Photo[];
  analyses: DamageAnalysis[];
}

// OCR 결과
export interface OCRResult {
  success: boolean;
  licensePlate?: string;
  confidence: number;
  method: 'claude' | 'tesseract';
}

// Claude AI 응답
export interface ClaudeVisionResponse {
  licensePlate?: string;
  manufacturer?: string;
  model?: string;
  damagedParts: DamagedPart[];
  estimatedDuration: string;
}

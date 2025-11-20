// 리포트 자동 생성 시스템

import * as FileSystem from 'expo-file-system';
import { DamageAnalysis, Vehicle, CostEstimate } from '../types';
import { uploadReport } from '../services/dropbox';

// 리포트 파일명 생성 (날짜시간 포함)
export const generateReportFileName = (): string => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const seconds = String(now.getSeconds()).padStart(2, '0');

  return `손상분석_${year}${month}${day}_${hours}${minutes}${seconds}.txt`;
};

// 금액 포맷팅 (예: 1400만원)
const formatCurrency = (amount: number): string => {
  if (amount >= 10000000) {
    const man = Math.floor(amount / 10000);
    const remainder = amount % 10000;
    if (remainder === 0) {
      return `${man}만원`;
    }
    return `${man.toLocaleString()}만${remainder.toLocaleString()}원`;
  } else if (amount >= 10000) {
    const man = Math.floor(amount / 10000);
    const cheon = Math.floor((amount % 10000) / 1000);
    if (cheon === 0) {
      return `${man}만원`;
    }
    return `${man}만${cheon}천원`;
  }
  return `${amount.toLocaleString()}원`;
};

// 리포트 내용 생성
export const generateReportContent = (
  vehicle: Vehicle,
  analysis: DamageAnalysis
): string => {
  const { damagedParts, estimatedCost, workPlan, estimatedDuration } = analysis;

  let report = '';

  // 헤더
  report += '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n';
  report += '          차량 손상 분석 리포트\n';
  report += '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n';

  // 차량 정보
  report += '【 차량 정보 】\n';
  report += `번호판: ${vehicle.licensePlate}\n`;
  report += `차종: ${vehicle.vehicleType}\n`;
  if (analysis.manufacturer) {
    report += `제조사: ${analysis.manufacturer}\n`;
  }
  if (analysis.model) {
    report += `모델: ${analysis.model}\n`;
  }
  report += `분석일시: ${new Date(analysis.createdAt).toLocaleString('ko-KR')}\n`;
  report += '\n';

  // 선견적 (개략)
  report += '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n';
  report += '        💰 선견적 (개략)\n';
  report += '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n';
  report += `📦 부품비: ${formatCurrency(estimatedCost.partsCost)}\n`;
  report += `🔧 인건비: ${formatCurrency(estimatedCost.laborCost)} (부품비의 45%)\n`;
  report += '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n';
  report += `💵 예상 총액: ${formatCurrency(estimatedCost.totalCost)}\n`;
  report += `⏱️ ${estimatedDuration}\n`;
  report += '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n';
  report += '\n';

  // 상세 분석
  report += '【 상세 손상 분석 】\n\n';

  damagedParts.forEach((part, index) => {
    report += `${index + 1}. ${part.partName}\n`;
    report += `   손상 정도: ${getSeverityText(part.severity)}\n`;
    report += `   조치 방법: ${part.action === 'repair' ? '판금 수리' : '부품 교환'}\n`;
    report += `   부품비: ${formatCurrency(part.partCost)}\n`;
    report += `   인건비: ${formatCurrency(part.laborCost)}\n`;
    if (part.notes) {
      report += `   비고: ${part.notes}\n`;
    }
    report += '\n';
  });

  // 작업 순서
  if (workPlan && workPlan.length > 0) {
    report += '【 작업 순서 】\n\n';

    workPlan.forEach((step) => {
      report += `${step.stepNumber}. ${step.description}\n`;
      report += `   예상 시간: ${step.estimatedHours}시간\n\n`;
    });
  }

  // 주의사항
  report += '【 주의사항 】\n';
  report += '• 본 견적은 사진 분석을 통한 예상 견적입니다.\n';
  report += '• 실제 차량 확인 후 금액이 변동될 수 있습니다.\n';
  if (estimatedCost.isImported) {
    report += '• 외제차 부품은 수급 상황에 따라 가격이 변동될 수 있습니다.\n';
  }
  report += '• 추가 손상 발견 시 별도 견적이 필요할 수 있습니다.\n';
  report += '\n';

  // 푸터
  report += '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n';
  report += `생성일시: ${new Date().toLocaleString('ko-KR')}\n`;
  report += '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n';

  return report;
};

// 손상 정도 텍스트 변환
const getSeverityText = (severity: 'minor' | 'moderate' | 'severe'): string => {
  switch (severity) {
    case 'minor':
      return '경미 ⚪';
    case 'moderate':
      return '보통 🟡';
    case 'severe':
      return '심각 🔴';
    default:
      return severity;
  }
};

// 리포트 저장 (로컬 + Dropbox)
export const saveReport = async (
  factoryId: string,
  vehicle: Vehicle,
  analysis: DamageAnalysis
): Promise<string> => {
  const fileName = generateReportFileName();
  const reportContent = generateReportContent(vehicle, analysis);

  // 로컬 저장
  const localPath = `${vehicle.folderPath}${fileName}`;
  await FileSystem.writeAsStringAsync(localPath, reportContent, {
    encoding: FileSystem.EncodingType.UTF8,
  });

  console.log('리포트 로컬 저장:', localPath);

  // Dropbox 업로드
  await uploadReport(
    factoryId,
    vehicle.licensePlate,
    vehicle.vehicleType,
    vehicle.status,
    fileName,
    reportContent
  );

  console.log('리포트 Dropbox 업로드 완료');

  return localPath;
};

// 리포트 미리보기 텍스트 생성 (UI 표시용)
export const generatePreviewText = (
  estimatedCost: CostEstimate,
  estimatedDuration: string
): string => {
  return `━━━━━━━━━━━━━━━━━━━━━━
💰 선견적 (개략)
━━━━━━━━━━━━━━━━━━━━━━
📦 부품비: ${formatCurrency(estimatedCost.partsCost)}
🔧 인건비: ${formatCurrency(estimatedCost.laborCost)}
━━━━━━━━━━━━━━━━━━━━━━
💵 예상 총액: ${formatCurrency(estimatedCost.totalCost)}
⏱️ ${estimatedDuration}
━━━━━━━━━━━━━━━━━━━━━━`;
};

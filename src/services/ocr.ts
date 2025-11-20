// Tesseract OCR 백업 서비스 (Claude 실패 시)

import { OCRResult } from '../types';

// 주의: React Native에서 Tesseract를 사용하려면 tesseract.js 웹 버전이나
// react-native-tesseract-ocr 같은 네이티브 모듈이 필요합니다.
// 여기서는 인터페이스만 정의하고, 실제 구현은 나중에 추가합니다.

export const recognizeLicensePlateWithTesseract = async (
  imageUri: string
): Promise<OCRResult> => {
  try {
    // TODO: Tesseract OCR 구현
    // 웹 환경이라면 tesseract.js 사용
    // 네이티브라면 react-native-tesseract-ocr 사용

    // 임시 구현 (실제로는 Tesseract 엔진 사용)
    console.log('Tesseract OCR 호출:', imageUri);

    // 실제 구현 예시:
    // const result = await TesseractOcr.recognize(imageUri, 'kor', {
    //   whitelist: '0123456789가나다라마바사아자차카타파하거너더러머버서어저처커터퍼허',
    // });
    //
    // const licensePlate = extractLicensePlate(result.text);
    //
    // return {
    //   success: !!licensePlate,
    //   licensePlate,
    //   confidence: 0.7,
    //   method: 'tesseract',
    // };

    return {
      success: false,
      confidence: 0,
      method: 'tesseract',
    };
  } catch (error) {
    console.error('Tesseract OCR 실패:', error);
    return {
      success: false,
      confidence: 0,
      method: 'tesseract',
    };
  }
};

// 번호판 패턴 추출 (한국 번호판 형식)
const extractLicensePlate = (text: string): string | undefined => {
  // 한국 번호판 패턴: 12가3456, 서울12가3456 등
  const patterns = [
    /\d{2,3}[가-힣]\d{4}/,  // 12가3456
    /[가-힣]{2}\d{2}[가-힣]\d{4}/, // 서울12가3456
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) {
      return match[0];
    }
  }

  return undefined;
};

// 듀얼 OCR: Claude 먼저, 실패하면 Tesseract
export const dualOCR = async (
  imageUri: string,
  claudeRecognizer: (uri: string) => Promise<OCRResult>
): Promise<OCRResult> => {
  // 1. Claude AI 시도
  console.log('Claude AI로 번호판 인식 시도...');
  const claudeResult = await claudeRecognizer(imageUri);

  if (claudeResult.success) {
    console.log('Claude AI 인식 성공:', claudeResult.licensePlate);
    return claudeResult;
  }

  // 2. 실패하면 Tesseract OCR 시도
  console.log('Claude 실패, Tesseract OCR로 재시도...');
  const tesseractResult = await recognizeLicensePlateWithTesseract(imageUri);

  if (tesseractResult.success) {
    console.log('Tesseract 인식 성공:', tesseractResult.licensePlate);
    return tesseractResult;
  }

  // 3. 둘 다 실패
  console.log('번호판 인식 실패');
  return {
    success: false,
    confidence: 0,
    method: 'tesseract',
  };
};

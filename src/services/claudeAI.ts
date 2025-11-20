// Claude AI Vision API 통합

import axios from 'axios';
import * as FileSystem from 'expo-file-system';
import { OCRResult, ClaudeVisionResponse, DamagedPart } from '../types';

const CLAUDE_API_KEY = 'YOUR_CLAUDE_API_KEY'; // 환경 변수로 관리 필요
const CLAUDE_API_URL = 'https://api.anthropic.com/v1/messages';

// 이미지를 Base64로 변환
const imageToBase64 = async (imageUri: string): Promise<string> => {
  const base64 = await FileSystem.readAsStringAsync(imageUri, {
    encoding: FileSystem.EncodingType.Base64,
  });
  return base64;
};

// 번호판 인식 (Claude Vision API)
export const recognizeLicensePlate = async (imageUri: string): Promise<OCRResult> => {
  try {
    const base64Image = await imageToBase64(imageUri);

    const response = await axios.post(
      CLAUDE_API_URL,
      {
        model: 'claude-3-5-sonnet-20241022',
        max_tokens: 1024,
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'image',
                source: {
                  type: 'base64',
                  media_type: 'image/jpeg',
                  data: base64Image,
                },
              },
              {
                type: 'text',
                text: `이 이미지에서 한국 자동차 번호판을 인식해주세요.

요구사항:
1. 번호판 숫자만 정확히 추출 (예: "12가3456", "16머9676")
2. 한글과 숫자를 정확히 인식
3. 번호판이 여러 개면 가장 명확한 것 선택
4. 번호판이 없으면 "NONE" 반환

응답 형식 (JSON):
{
  "licensePlate": "12가3456",
  "confidence": 0.95
}`,
              },
            ],
          },
        ],
      },
      {
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': CLAUDE_API_KEY,
          'anthropic-version': '2023-06-01',
        },
      }
    );

    const content = response.data.content[0].text;
    const jsonMatch = content.match(/\{[\s\S]*\}/);

    if (jsonMatch) {
      const result = JSON.parse(jsonMatch[0]);

      if (result.licensePlate && result.licensePlate !== 'NONE') {
        return {
          success: true,
          licensePlate: result.licensePlate,
          confidence: result.confidence || 0.9,
          method: 'claude',
        };
      }
    }

    return {
      success: false,
      confidence: 0,
      method: 'claude',
    };
  } catch (error) {
    console.error('Claude 번호판 인식 실패:', error);
    return {
      success: false,
      confidence: 0,
      method: 'claude',
    };
  }
};

// AI 손상 분석 + 견적 자동 산출
export const analyzeDamage = async (
  imageUri: string,
  vehicleType?: string
): Promise<ClaudeVisionResponse | null> => {
  try {
    const base64Image = await imageToBase64(imageUri);

    const response = await axios.post(
      CLAUDE_API_URL,
      {
        model: 'claude-3-5-sonnet-20241022',
        max_tokens: 4096,
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'image',
                source: {
                  type: 'base64',
                  media_type: 'image/jpeg',
                  data: base64Image,
                },
              },
              {
                type: 'text',
                text: `당신은 자동차 정비 전문가입니다. 이 차량 손상 사진을 분석하고 상세한 견적을 제공해주세요.

${vehicleType ? `차량 정보: ${vehicleType}` : ''}

분석 항목:
1. 차량 제조사/모델 (가능한 경우)
2. 파손 부위 목록 (정확한 부품명)
3. 각 부위의 손상 정도 (경미/보통/심각)
4. 판금 vs 교환 판단
5. 부품별 예상 가격 (국산차/외제차 구분)
6. 인건비 (부품비의 45% 기준)
7. 작업 순서 (현장 바로 적용 가능하도록)
8. 예상 작업기간 (시간 및 일수)

응답 형식 (JSON):
{
  "manufacturer": "벤츠",
  "model": "E클래스",
  "damagedParts": [
    {
      "partName": "앞범퍼",
      "severity": "moderate",
      "action": "replace",
      "partCost": 800000,
      "laborCost": 360000,
      "notes": "완전 교환 필요"
    }
  ],
  "estimatedDuration": "약 35시간 (4-5일 소요)"
}

주의사항:
- 가격은 2025년 한국 시장 기준
- 외제차는 국산차 대비 1.5~2배
- 실제 견적은 현장 확인 후 조정 가능함을 명시`,
              },
            ],
          },
        ],
      },
      {
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': CLAUDE_API_KEY,
          'anthropic-version': '2023-06-01',
        },
      }
    );

    const content = response.data.content[0].text;
    const jsonMatch = content.match(/\{[\s\S]*\}/);

    if (jsonMatch) {
      const result = JSON.parse(jsonMatch[0]);
      return result as ClaudeVisionResponse;
    }

    return null;
  } catch (error) {
    console.error('Claude 손상 분석 실패:', error);
    return null;
  }
};

// 종합 손상 분석 (여러 사진 분석)
export const analyzeMultipleDamages = async (
  imageUris: string[],
  vehicleType?: string
): Promise<ClaudeVisionResponse | null> => {
  try {
    // 여러 이미지를 Base64로 변환
    const base64Images = await Promise.all(
      imageUris.map(uri => imageToBase64(uri))
    );

    const imageContent = base64Images.map(base64 => ({
      type: 'image' as const,
      source: {
        type: 'base64' as const,
        media_type: 'image/jpeg' as const,
        data: base64,
      },
    }));

    const response = await axios.post(
      CLAUDE_API_URL,
      {
        model: 'claude-3-5-sonnet-20241022',
        max_tokens: 8192,
        messages: [
          {
            role: 'user',
            content: [
              ...imageContent,
              {
                type: 'text',
                text: `당신은 자동차 정비 전문가입니다. 이 ${imageUris.length}장의 차량 손상 사진들을 종합 분석하고 상세한 견적을 제공해주세요.

${vehicleType ? `차량 정보: ${vehicleType}` : ''}

분석 항목:
1. 차량 제조사/모델 (가능한 경우)
2. 모든 사진에서 발견된 파손 부위 종합
3. 각 부위의 손상 정도 (경미/보통/심각)
4. 판금 vs 교환 판단
5. 부품별 예상 가격 (국산차/외제차 구분)
6. 총 인건비 (총 부품비의 45% 기준)
7. 작업 순서 (우선순위 포함)
8. 예상 작업기간 (시간 및 일수)

응답 형식 (JSON):
{
  "manufacturer": "벤츠",
  "model": "E클래스",
  "damagedParts": [
    {
      "partName": "앞범퍼",
      "severity": "severe",
      "action": "replace",
      "partCost": 1200000,
      "laborCost": 540000,
      "notes": "완전 교환 필요, 센서 포함"
    },
    {
      "partName": "헤드라이트 (우측)",
      "severity": "moderate",
      "action": "replace",
      "partCost": 800000,
      "laborCost": 360000,
      "notes": "렌즈 파손"
    }
  ],
  "estimatedDuration": "약 45시간 (5-6일 소요)"
}`,
              },
            ],
          },
        ],
      },
      {
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': CLAUDE_API_KEY,
          'anthropic-version': '2023-06-01',
        },
      }
    );

    const content = response.data.content[0].text;
    const jsonMatch = content.match(/\{[\s\S]*\}/);

    if (jsonMatch) {
      const result = JSON.parse(jsonMatch[0]);
      return result as ClaudeVisionResponse;
    }

    return null;
  } catch (error) {
    console.error('Claude 종합 손상 분석 실패:', error);
    return null;
  }
};

// 견적 계산 헬퍼
export const calculateEstimate = (damagedParts: DamagedPart[], isImported: boolean = false) => {
  let totalPartsCost = 0;

  damagedParts.forEach(part => {
    totalPartsCost += part.partCost;
  });

  // 외제차는 부품비 1.5배
  if (isImported) {
    totalPartsCost *= 1.5;
  }

  // 인건비는 부품비의 45%
  const laborCost = Math.round(totalPartsCost * 0.45);
  const totalCost = totalPartsCost + laborCost;

  return {
    partsCost: totalPartsCost,
    laborCost,
    totalCost,
    isImported,
  };
};

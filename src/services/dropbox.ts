// Dropbox 클라우드 백업 서비스

import { Dropbox } from 'dropbox';
import * as FileSystem from 'expo-file-system';

const DROPBOX_ACCESS_TOKEN = 'YOUR_DROPBOX_ACCESS_TOKEN'; // 환경 변수로 관리 필요

// Dropbox 클라이언트 초기화
const dbx = new Dropbox({ accessToken: DROPBOX_ACCESS_TOKEN });

export interface DropboxUploadResult {
  success: boolean;
  path?: string;
  error?: string;
}

// 파일 업로드
export const uploadFile = async (
  localUri: string,
  dropboxPath: string
): Promise<DropboxUploadResult> => {
  try {
    // 파일을 Base64로 읽기
    const fileContent = await FileSystem.readAsStringAsync(localUri, {
      encoding: FileSystem.EncodingType.Base64,
    });

    // Base64를 Blob으로 변환
    const blob = base64ToBlob(fileContent, 'image/jpeg');

    // Dropbox에 업로드
    const response = await dbx.filesUpload({
      path: dropboxPath,
      contents: blob,
      mode: { '.tag': 'overwrite' },
      autorename: false,
    });

    console.log('Dropbox 업로드 성공:', response.result.path_display);

    return {
      success: true,
      path: response.result.path_display,
    };
  } catch (error) {
    console.error('Dropbox 업로드 실패:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
};

// 폴더 생성
export const createFolder = async (
  dropboxPath: string
): Promise<DropboxUploadResult> => {
  try {
    const response = await dbx.filesCreateFolderV2({
      path: dropboxPath,
      autorename: false,
    });

    console.log('Dropbox 폴더 생성:', response.result.metadata.path_display);

    return {
      success: true,
      path: response.result.metadata.path_display,
    };
  } catch (error: any) {
    // 폴더가 이미 존재하는 경우는 성공으로 처리
    if (error?.error?.error_summary?.includes('path/conflict/folder')) {
      return {
        success: true,
        path: dropboxPath,
      };
    }

    console.error('Dropbox 폴더 생성 실패:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
};

// 폴더 이동 (작업중 → 출고)
export const moveFolder = async (
  fromPath: string,
  toPath: string
): Promise<DropboxUploadResult> => {
  try {
    const response = await dbx.filesMoveV2({
      from_path: fromPath,
      to_path: toPath,
      autorename: false,
    });

    console.log('Dropbox 폴더 이동:', response.result.metadata.path_display);

    return {
      success: true,
      path: response.result.metadata.path_display,
    };
  } catch (error) {
    console.error('Dropbox 폴더 이동 실패:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
};

// 차량 폴더 구조 생성
export const createVehicleFolder = async (
  factoryId: string,
  licensePlate: string,
  vehicleType: string,
  status: 'working' | 'completed'
): Promise<DropboxUploadResult> => {
  const folderName = `${licensePlate}_${vehicleType}`;
  const statusFolder = status === 'working' ? '작업중차량' : '출고차량';
  const fullPath = `/${factoryId}/${statusFolder}/${folderName}`;

  // 공장 루트 폴더 생성
  await createFolder(`/${factoryId}`);

  // 상태 폴더 생성 (작업중차량 or 출고차량)
  await createFolder(`/${factoryId}/${statusFolder}`);

  // 차량 폴더 생성
  return await createFolder(fullPath);
};

// 사진 업로드 (번호판 또는 작업 사진)
export const uploadVehiclePhoto = async (
  factoryId: string,
  licensePlate: string,
  vehicleType: string,
  status: 'working' | 'completed',
  photoFileName: string,
  localUri: string
): Promise<DropboxUploadResult> => {
  const folderName = `${licensePlate}_${vehicleType}`;
  const statusFolder = status === 'working' ? '작업중차량' : '출고차량';
  const dropboxPath = `/${factoryId}/${statusFolder}/${folderName}/${photoFileName}`;

  return await uploadFile(localUri, dropboxPath);
};

// 리포트 업로드
export const uploadReport = async (
  factoryId: string,
  licensePlate: string,
  vehicleType: string,
  status: 'working' | 'completed',
  reportFileName: string,
  reportContent: string
): Promise<DropboxUploadResult> => {
  try {
    const folderName = `${licensePlate}_${vehicleType}`;
    const statusFolder = status === 'working' ? '작업중차량' : '출고차량';
    const dropboxPath = `/${factoryId}/${statusFolder}/${folderName}/${reportFileName}`;

    const response = await dbx.filesUpload({
      path: dropboxPath,
      contents: reportContent,
      mode: { '.tag': 'overwrite' },
      autorename: false,
    });

    console.log('Dropbox 리포트 업로드 성공:', response.result.path_display);

    return {
      success: true,
      path: response.result.path_display,
    };
  } catch (error) {
    console.error('Dropbox 리포트 업로드 실패:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
};

// 차량 출고 시 폴더 이동
export const moveVehicleToCompleted = async (
  factoryId: string,
  licensePlate: string,
  vehicleType: string
): Promise<DropboxUploadResult> => {
  const folderName = `${licensePlate}_${vehicleType}`;
  const fromPath = `/${factoryId}/작업중차량/${folderName}`;
  const toPath = `/${factoryId}/출고차량/${folderName}`;

  // 출고차량 폴더가 없으면 생성
  await createFolder(`/${factoryId}/출고차량`);

  return await moveFolder(fromPath, toPath);
};

// Base64를 Blob으로 변환하는 헬퍼 함수
const base64ToBlob = (base64: string, contentType: string): Blob => {
  const byteCharacters = atob(base64);
  const byteNumbers = new Array(byteCharacters.length);

  for (let i = 0; i < byteCharacters.length; i++) {
    byteNumbers[i] = byteCharacters.charCodeAt(i);
  }

  const byteArray = new Uint8Array(byteNumbers);
  return new Blob([byteArray], { type: contentType });
};

// 파일 목록 조회
export const listFiles = async (
  dropboxPath: string
): Promise<string[]> => {
  try {
    const response = await dbx.filesListFolder({
      path: dropboxPath,
    });

    return response.result.entries.map(entry => entry.name);
  } catch (error) {
    console.error('Dropbox 파일 목록 조회 실패:', error);
    return [];
  }
};

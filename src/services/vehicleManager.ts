// 차량 관리 시스템 (자동 등록, 스마트 폴더)

import * as FileSystem from 'expo-file-system';
import { Vehicle, Photo } from '../types';
import { vehicleService, photoService } from './firebase';
import { createVehicleFolder, uploadVehiclePhoto } from './dropbox';

// 로컬 저장소 기본 경로
const BASE_STORAGE_PATH = `${FileSystem.documentDirectory}vehicles/`;

// 차량 폴더 경로 생성
export const getVehicleFolderPath = (
  factoryId: string,
  licensePlate: string,
  vehicleType: string,
  status: 'working' | 'completed'
): string => {
  const folderName = `${licensePlate}_${vehicleType}`;
  const statusFolder = status === 'working' ? '작업중차량' : '출고차량';
  return `${BASE_STORAGE_PATH}${factoryId}/${statusFolder}/${folderName}/`;
};

// 로컬 폴더 생성
export const createLocalVehicleFolder = async (
  folderPath: string
): Promise<void> => {
  try {
    const folderInfo = await FileSystem.getInfoAsync(folderPath);

    if (!folderInfo.exists) {
      await FileSystem.makeDirectoryAsync(folderPath, { intermediates: true });
      console.log('로컬 폴더 생성:', folderPath);
    }
  } catch (error) {
    console.error('로컬 폴더 생성 실패:', error);
    throw error;
  }
};

// 차량 자동 등록 또는 기존 차량 반환
export const registerOrGetVehicle = async (
  factoryId: string,
  licensePlate: string,
  vehicleType?: string
): Promise<Vehicle> => {
  // 1. 기존 차량 확인
  const existingVehicle = await vehicleService.getVehicleByLicensePlate(
    factoryId,
    licensePlate
  );

  if (existingVehicle) {
    console.log('기존 차량 발견:', existingVehicle.id);
    return existingVehicle;
  }

  // 2. 신규 차량 등록
  console.log('신규 차량 등록:', licensePlate);

  const defaultVehicleType = vehicleType || '승용차';
  const now = new Date();

  // 로컬 폴더 경로
  const localFolderPath = getVehicleFolderPath(
    factoryId,
    licensePlate,
    defaultVehicleType,
    'working'
  );

  // Dropbox 경로
  const dropboxPath = `/${factoryId}/작업중차량/${licensePlate}_${defaultVehicleType}`;

  // 로컬 폴더 생성
  await createLocalVehicleFolder(localFolderPath);

  // Dropbox 폴더 생성
  await createVehicleFolder(factoryId, licensePlate, defaultVehicleType, 'working');

  // Firebase에 차량 등록
  const vehicleId = await vehicleService.addVehicle(factoryId, {
    licensePlate,
    vehicleType: defaultVehicleType,
    createdAt: now,
    startDate: now,
    status: 'working',
    factoryId,
    photoCount: 0,
    folderPath: localFolderPath,
    dropboxPath,
  } as Vehicle);

  const newVehicle = await vehicleService.getVehicle(factoryId, vehicleId);
  if (!newVehicle) {
    throw new Error('차량 등록 실패');
  }

  return newVehicle;
};

// 번호판 사진 저장
export const saveLicensePlatePhoto = async (
  factoryId: string,
  vehicle: Vehicle,
  photoUri: string
): Promise<Photo> => {
  const fileName = '번호판.jpg';
  const localPath = `${vehicle.folderPath}${fileName}`;
  const dropboxPath = `${vehicle.dropboxPath}/${fileName}`;

  // 로컬 저장
  await FileSystem.copyAsync({
    from: photoUri,
    to: localPath,
  });

  // Dropbox 업로드
  await uploadVehiclePhoto(
    factoryId,
    vehicle.licensePlate,
    vehicle.vehicleType,
    vehicle.status,
    fileName,
    localPath
  );

  // Firebase에 사진 정보 저장
  const photoId = await photoService.addPhoto(factoryId, {
    vehicleId: vehicle.id,
    fileName,
    localPath,
    dropboxPath,
    type: 'license_plate',
    capturedAt: new Date(),
    sequenceNumber: 0, // 번호판 사진은 0번
  } as Photo);

  const photo = (await photoService.getVehiclePhotos(factoryId, vehicle.id)).find(
    p => p.id === photoId
  );

  if (!photo) {
    throw new Error('사진 저장 실패');
  }

  return photo;
};

// 작업 사진 저장 (자동 번호 부여)
export const saveWorkPhoto = async (
  factoryId: string,
  vehicle: Vehicle,
  photoUri: string
): Promise<Photo> => {
  // 다음 순서 번호 가져오기
  const sequenceNumber = await photoService.getNextSequenceNumber(
    factoryId,
    vehicle.id
  );

  const fileName = `${sequenceNumber}.jpg`;
  const localPath = `${vehicle.folderPath}${fileName}`;
  const dropboxPath = `${vehicle.dropboxPath}/${fileName}`;

  // 로컬 저장
  await FileSystem.copyAsync({
    from: photoUri,
    to: localPath,
  });

  // Dropbox 업로드
  await uploadVehiclePhoto(
    factoryId,
    vehicle.licensePlate,
    vehicle.vehicleType,
    vehicle.status,
    fileName,
    localPath
  );

  // Firebase에 사진 정보 저장
  const photoId = await photoService.addPhoto(factoryId, {
    vehicleId: vehicle.id,
    fileName,
    localPath,
    dropboxPath,
    type: 'repair_process',
    capturedAt: new Date(),
    sequenceNumber,
  } as Photo);

  // 차량의 사진 개수 업데이트
  await vehicleService.updateVehicle(factoryId, vehicle.id, {
    photoCount: sequenceNumber,
  });

  const photo = (await photoService.getVehiclePhotos(factoryId, vehicle.id)).find(
    p => p.id === photoId
  );

  if (!photo) {
    throw new Error('사진 저장 실패');
  }

  return photo;
};

// 차량 출고 처리
export const completeVehicle = async (
  factoryId: string,
  vehicleId: string
): Promise<void> => {
  const vehicle = await vehicleService.getVehicle(factoryId, vehicleId);
  if (!vehicle) {
    throw new Error('차량을 찾을 수 없습니다');
  }

  // 로컬 폴더 이동
  const newFolderPath = getVehicleFolderPath(
    factoryId,
    vehicle.licensePlate,
    vehicle.vehicleType,
    'completed'
  );

  await createLocalVehicleFolder(newFolderPath);

  // 모든 파일 이동
  const files = await FileSystem.readDirectoryAsync(vehicle.folderPath);
  for (const file of files) {
    const fromPath = `${vehicle.folderPath}${file}`;
    const toPath = `${newFolderPath}${file}`;
    await FileSystem.moveAsync({ from: fromPath, to: toPath });
  }

  // 원래 폴더 삭제
  await FileSystem.deleteAsync(vehicle.folderPath, { idempotent: true });

  // Dropbox 폴더 이동은 dropbox.ts의 moveVehicleToCompleted 사용

  // Firebase 상태 업데이트
  await vehicleService.updateVehicleStatus(factoryId, vehicleId, 'completed');
  await vehicleService.updateVehicle(factoryId, vehicleId, {
    folderPath: newFolderPath,
    dropboxPath: `/${factoryId}/출고차량/${vehicle.licensePlate}_${vehicle.vehicleType}`,
  });

  console.log('차량 출고 완료:', vehicle.licensePlate);
};

// 차량 정보 업데이트 (차종 변경 등)
export const updateVehicleInfo = async (
  factoryId: string,
  vehicleId: string,
  updates: {
    vehicleType?: string;
    manufacturer?: string;
    model?: string;
  }
): Promise<void> => {
  await vehicleService.updateVehicle(factoryId, vehicleId, updates);
  console.log('차량 정보 업데이트:', vehicleId);
};

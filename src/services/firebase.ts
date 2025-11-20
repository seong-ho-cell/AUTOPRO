// Firebase 설정 및 멀티테넌트 구조

import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut } from 'firebase/auth';
import { getFirestore, collection, doc, setDoc, getDoc, getDocs, query, where, updateDoc, deleteDoc, orderBy } from 'firebase/firestore';
import { getStorage, ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { Vehicle, Photo, DamageAnalysis, Factory, User } from '../types';

// Firebase 설정 (실제 프로젝트에서는 환경 변수로 관리)
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_AUTH_DOMAIN",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_STORAGE_BUCKET",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId: "YOUR_APP_ID"
};

// Firebase 초기화
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

// 공장 ID 추출 (이메일에서)
export const getFactoryIdFromEmail = (email: string): string => {
  return email.split('@')[0]; // 예: admin@factory.com → "admin"
};

// 인증 서비스
export const authService = {
  // 로그인
  login: async (email: string, password: string): Promise<User> => {
    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    const factoryId = getFactoryIdFromEmail(email);

    return {
      id: userCredential.user.uid,
      email: email,
      factoryId: factoryId,
      factoryName: factoryId
    };
  },

  // 회원가입
  register: async (email: string, password: string): Promise<User> => {
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    const factoryId = getFactoryIdFromEmail(email);

    // Factory 문서 생성
    await setDoc(doc(db, 'factories', factoryId), {
      id: factoryId,
      name: factoryId,
      email: email,
      createdAt: new Date()
    });

    return {
      id: userCredential.user.uid,
      email: email,
      factoryId: factoryId,
      factoryName: factoryId
    };
  },

  // 로그아웃
  logout: async (): Promise<void> => {
    await signOut(auth);
  }
};

// 차량 관리 서비스
export const vehicleService = {
  // 차량 추가 (멀티테넌트 격리)
  addVehicle: async (factoryId: string, vehicle: Omit<Vehicle, 'id'>): Promise<string> => {
    const vehicleRef = doc(collection(db, `factories/${factoryId}/vehicles`));
    await setDoc(vehicleRef, {
      ...vehicle,
      id: vehicleRef.id,
      factoryId,
      createdAt: new Date()
    });
    return vehicleRef.id;
  },

  // 차량 조회 (단일)
  getVehicle: async (factoryId: string, vehicleId: string): Promise<Vehicle | null> => {
    const vehicleDoc = await getDoc(doc(db, `factories/${factoryId}/vehicles`, vehicleId));
    if (vehicleDoc.exists()) {
      return vehicleDoc.data() as Vehicle;
    }
    return null;
  },

  // 차량 조회 (번호판으로)
  getVehicleByLicensePlate: async (factoryId: string, licensePlate: string): Promise<Vehicle | null> => {
    const q = query(
      collection(db, `factories/${factoryId}/vehicles`),
      where('licensePlate', '==', licensePlate)
    );
    const snapshot = await getDocs(q);

    if (!snapshot.empty) {
      return snapshot.docs[0].data() as Vehicle;
    }
    return null;
  },

  // 작업중 차량 목록
  getWorkingVehicles: async (factoryId: string): Promise<Vehicle[]> => {
    const q = query(
      collection(db, `factories/${factoryId}/vehicles`),
      where('status', '==', 'working'),
      orderBy('createdAt', 'desc')
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => doc.data() as Vehicle);
  },

  // 출고 차량 목록
  getCompletedVehicles: async (factoryId: string): Promise<Vehicle[]> => {
    const q = query(
      collection(db, `factories/${factoryId}/vehicles`),
      where('status', '==', 'completed'),
      orderBy('deliveryDate', 'desc')
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => doc.data() as Vehicle);
  },

  // 차량 상태 업데이트
  updateVehicleStatus: async (factoryId: string, vehicleId: string, status: 'working' | 'completed'): Promise<void> => {
    const vehicleRef = doc(db, `factories/${factoryId}/vehicles`, vehicleId);
    const updateData: any = { status };

    if (status === 'completed') {
      updateData.deliveryDate = new Date();
      updateData.completedDate = new Date();
    }

    await updateDoc(vehicleRef, updateData);
  },

  // 차량 정보 업데이트
  updateVehicle: async (factoryId: string, vehicleId: string, updates: Partial<Vehicle>): Promise<void> => {
    const vehicleRef = doc(db, `factories/${factoryId}/vehicles`, vehicleId);
    await updateDoc(vehicleRef, updates);
  },

  // 차량 삭제
  deleteVehicle: async (factoryId: string, vehicleId: string): Promise<void> => {
    await deleteDoc(doc(db, `factories/${factoryId}/vehicles`, vehicleId));
  }
};

// 사진 관리 서비스
export const photoService = {
  // 사진 추가
  addPhoto: async (factoryId: string, photo: Omit<Photo, 'id'>): Promise<string> => {
    const photoRef = doc(collection(db, `factories/${factoryId}/photos`));
    await setDoc(photoRef, {
      ...photo,
      id: photoRef.id,
      capturedAt: new Date()
    });
    return photoRef.id;
  },

  // 차량의 모든 사진 조회
  getVehiclePhotos: async (factoryId: string, vehicleId: string): Promise<Photo[]> => {
    const q = query(
      collection(db, `factories/${factoryId}/photos`),
      where('vehicleId', '==', vehicleId),
      orderBy('sequenceNumber', 'asc')
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => doc.data() as Photo);
  },

  // 다음 사진 번호 가져오기 (중복 방지)
  getNextSequenceNumber: async (factoryId: string, vehicleId: string): Promise<number> => {
    const photos = await photoService.getVehiclePhotos(factoryId, vehicleId);
    if (photos.length === 0) return 1;
    return Math.max(...photos.map(p => p.sequenceNumber)) + 1;
  }
};

// 분석 관리 서비스
export const analysisService = {
  // 분석 결과 저장
  addAnalysis: async (factoryId: string, analysis: Omit<DamageAnalysis, 'id'>): Promise<string> => {
    const analysisRef = doc(collection(db, `factories/${factoryId}/analyses`));
    await setDoc(analysisRef, {
      ...analysis,
      id: analysisRef.id,
      createdAt: new Date()
    });
    return analysisRef.id;
  },

  // 차량의 모든 분석 결과 조회
  getVehicleAnalyses: async (factoryId: string, vehicleId: string): Promise<DamageAnalysis[]> => {
    const q = query(
      collection(db, `factories/${factoryId}/analyses`),
      where('vehicleId', '==', vehicleId),
      orderBy('createdAt', 'desc')
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => doc.data() as DamageAnalysis);
  }
};

// 샘플 데이터 로드 (시연용)
export const demoService = {
  loadSampleData: async (factoryId: string): Promise<void> => {
    // 샘플 차량 1
    const vehicle1Id = await vehicleService.addVehicle(factoryId, {
      licensePlate: '12가3456',
      vehicleType: '승용차 소나타',
      manufacturer: '현대',
      model: '소나타',
      createdAt: new Date('2025-11-10'),
      startDate: new Date('2025-11-10'),
      completedDate: new Date('2025-11-13'),
      deliveryDate: new Date('2025-11-13'),
      status: 'completed',
      factoryId,
      photoCount: 8,
      folderPath: `/storage/${factoryId}/출고차량/12가3456_승용차 소나타`,
      dropboxPath: `/${factoryId}/출고차량/12가3456_승용차 소나타`
    } as Vehicle);

    // 샘플 차량 2
    const vehicle2Id = await vehicleService.addVehicle(factoryId, {
      licensePlate: '16머9676',
      vehicleType: '승용차 BMW GT',
      manufacturer: 'BMW',
      model: 'GT',
      createdAt: new Date('2025-11-12'),
      startDate: new Date('2025-11-12'),
      status: 'working',
      factoryId,
      photoCount: 15,
      folderPath: `/storage/${factoryId}/작업중차량/16머9676_승용차 BMW GT`,
      dropboxPath: `/${factoryId}/작업중차량/16머9676_승용차 BMW GT`
    } as Vehicle);

    console.log('샘플 데이터 로드 완료');
  },

  // 데이터 초기화 (공장명 확인 필요)
  clearAllData: async (factoryId: string, confirmFactoryName: string): Promise<boolean> => {
    if (factoryId !== confirmFactoryName) {
      throw new Error('공장명이 일치하지 않습니다');
    }

    // 모든 차량 삭제
    const vehicles = await vehicleService.getWorkingVehicles(factoryId);
    const completedVehicles = await vehicleService.getCompletedVehicles(factoryId);

    for (const vehicle of [...vehicles, ...completedVehicles]) {
      await vehicleService.deleteVehicle(factoryId, vehicle.id);
    }

    return true;
  }
};

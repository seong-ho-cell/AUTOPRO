// 번호판 촬영 화면

import React, { useState, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';
import { recognizeLicensePlate } from '../services/claudeAI';
import { dualOCR } from '../services/ocr';
import { registerOrGetVehicle, saveLicensePlatePhoto } from '../services/vehicleManager';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { User } from '../types';

type LicensePlateCameraScreenNavigationProp = NativeStackNavigationProp<
  RootStackParamList,
  'LicensePlateCamera'
>;

interface Props {
  navigation: LicensePlateCameraScreenNavigationProp;
}

const LicensePlateCameraScreen: React.FC<Props> = ({ navigation }) => {
  const [permission, requestPermission] = useCameraPermissions();
  const [processing, setProcessing] = useState(false);
  const cameraRef = useRef<CameraView>(null);

  if (!permission) {
    return <View />;
  }

  if (!permission.granted) {
    return (
      <View style={styles.container}>
        <Text style={styles.message}>카메라 권한이 필요합니다</Text>
        <TouchableOpacity style={styles.button} onPress={requestPermission}>
          <Text style={styles.buttonText}>권한 허용</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const handleTakePhoto = async () => {
    if (!cameraRef.current || processing) return;

    setProcessing(true);

    try {
      const photo = await cameraRef.current.takePictureAsync();
      if (!photo) {
        Alert.alert('오류', '사진 촬영에 실패했습니다.');
        return;
      }

      Alert.alert('번호판 인식 중', 'Claude AI가 번호판을 인식하고 있습니다...');

      // 듀얼 OCR (Claude → Tesseract)
      const result = await dualOCR(photo.uri, recognizeLicensePlate);

      if (!result.success || !result.licensePlate) {
        Alert.alert(
          '번호판 인식 실패',
          '번호판을 인식할 수 없습니다.\n다시 촬영하거나 수동으로 입력해주세요.'
        );
        return;
      }

      Alert.alert(
        '번호판 인식 성공',
        `인식된 번호판: ${result.licensePlate}\n(${result.method === 'claude' ? 'Claude AI' : 'Tesseract OCR'})`
      );

      // 사용자 정보 가져오기
      const userJson = await AsyncStorage.getItem('user');
      if (!userJson) {
        Alert.alert('오류', '사용자 정보를 찾을 수 없습니다.');
        navigation.goBack();
        return;
      }

      const user: User = JSON.parse(userJson);

      // 차량 자동 등록 또는 기존 차량 가져오기
      const vehicle = await registerOrGetVehicle(user.factoryId, result.licensePlate);

      if (vehicle.status === 'completed') {
        Alert.alert(
          '재방문 차량',
          `${vehicle.licensePlate} 차량이 이미 출고되었습니다.\n새로운 작업을 시작하시겠습니까?`,
          [
            { text: '취소', style: 'cancel', onPress: () => navigation.goBack() },
            {
              text: '새 작업 시작',
              onPress: async () => {
                // 새로운 차량으로 등록
                const newVehicle = await registerOrGetVehicle(
                  user.factoryId,
                  result.licensePlate + '_NEW'
                );
                await saveLicensePlatePhoto(user.factoryId, newVehicle, photo.uri);
                navigation.replace('VehicleDetails', { vehicleId: newVehicle.id });
              },
            },
          ]
        );
        return;
      }

      // 번호판 사진 저장
      await saveLicensePlatePhoto(user.factoryId, vehicle, photo.uri);

      const isNewVehicle = vehicle.photoCount === 0;
      Alert.alert(
        isNewVehicle ? '신규 차량 등록' : '재방문 차량',
        isNewVehicle
          ? `${vehicle.licensePlate} 차량이 등록되었습니다.`
          : `${vehicle.licensePlate} 차량의 기존 세션에 연결되었습니다.`,
        [
          {
            text: '확인',
            onPress: () => {
              navigation.replace('VehicleDetails', { vehicleId: vehicle.id });
            },
          },
        ]
      );
    } catch (error: any) {
      console.error('번호판 처리 실패:', error);
      Alert.alert('오류', error.message || '번호판 처리 중 오류가 발생했습니다.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <View style={styles.container}>
      <CameraView style={styles.camera} ref={cameraRef}>
        <View style={styles.overlay}>
          <View style={styles.frame} />
          <Text style={styles.hint}>번호판을 프레임 안에 맞춰주세요</Text>
        </View>
      </CameraView>

      {processing ? (
        <View style={styles.processing}>
          <ActivityIndicator size="large" color="#fff" />
          <Text style={styles.processingText}>번호판 인식 중...</Text>
        </View>
      ) : (
        <TouchableOpacity style={styles.captureButton} onPress={handleTakePhoto}>
          <View style={styles.captureButtonInner} />
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  camera: {
    flex: 1,
  },
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  frame: {
    width: 300,
    height: 100,
    borderWidth: 3,
    borderColor: '#2196F3',
    borderRadius: 8,
  },
  hint: {
    color: '#fff',
    fontSize: 16,
    marginTop: 20,
    textAlign: 'center',
  },
  captureButton: {
    position: 'absolute',
    bottom: 40,
    alignSelf: 'center',
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  captureButtonInner: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#2196F3',
  },
  processing: {
    position: 'absolute',
    bottom: 40,
    alignSelf: 'center',
    alignItems: 'center',
  },
  processingText: {
    color: '#fff',
    fontSize: 16,
    marginTop: 10,
  },
  message: {
    textAlign: 'center',
    paddingBottom: 10,
    color: '#fff',
  },
  button: {
    backgroundColor: '#2196F3',
    padding: 16,
    borderRadius: 8,
    margin: 20,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    textAlign: 'center',
    fontWeight: 'bold',
  },
});

export default LicensePlateCameraScreen;

// 사진 촬영 화면 (수리과정)

import React, { useState, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RouteProp } from '@react-navigation/native';
import { RootStackParamList } from '../navigation/AppNavigator';
import { saveWorkPhoto } from '../services/vehicleManager';
import { vehicleService } from '../services/firebase';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { User } from '../types';

type PhotoCaptureScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, 'PhotoCapture'>;
type PhotoCaptureScreenRouteProp = RouteProp<RootStackParamList, 'PhotoCapture'>;

interface Props {
  navigation: PhotoCaptureScreenNavigationProp;
  route: PhotoCaptureScreenRouteProp;
}

const PhotoCaptureScreen: React.FC<Props> = ({ navigation, route }) => {
  const { vehicleId } = route.params;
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

      const userJson = await AsyncStorage.getItem('user');
      if (!userJson) {
        Alert.alert('오류', '사용자 정보를 찾을 수 없습니다.');
        return;
      }

      const user: User = JSON.parse(userJson);
      const vehicle = await vehicleService.getVehicle(user.factoryId, vehicleId);

      if (!vehicle) {
        Alert.alert('오류', '차량 정보를 찾을 수 없습니다.');
        return;
      }

      const savedPhoto = await saveWorkPhoto(user.factoryId, vehicle, photo.uri);

      Alert.alert(
        '저장 완료',
        `사진 ${savedPhoto.sequenceNumber}번이 저장되었습니다.\n로컬 + Dropbox 백업 완료`,
        [
          { text: '계속 촬영', style: 'cancel' },
          { text: '완료', onPress: () => navigation.goBack() },
        ]
      );
    } catch (error: any) {
      console.error('사진 저장 실패:', error);
      Alert.alert('오류', error.message || '사진 저장 중 오류가 발생했습니다.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <View style={styles.container}>
      <CameraView style={styles.camera} ref={cameraRef}>
        <View style={styles.overlay}>
          <Text style={styles.hint}>수리 과정을 촬영하세요</Text>
        </View>
      </CameraView>

      {processing ? (
        <View style={styles.processing}>
          <ActivityIndicator size="large" color="#fff" />
          <Text style={styles.processingText}>저장 중...</Text>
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
    justifyContent: 'flex-start',
    alignItems: 'center',
    paddingTop: 40,
  },
  hint: {
    color: '#fff',
    fontSize: 18,
    textAlign: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
    padding: 12,
    borderRadius: 8,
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

export default PhotoCaptureScreen;

// 차량 상세 화면

import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RouteProp } from '@react-navigation/native';
import { RootStackParamList } from '../navigation/AppNavigator';
import { Vehicle, User } from '../types';
import { vehicleService } from '../services/firebase';
import { completeVehicle } from '../services/vehicleManager';
import AsyncStorage from '@react-native-async-storage/async-storage';

type VehicleDetailsScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, 'VehicleDetails'>;
type VehicleDetailsScreenRouteProp = RouteProp<RootStackParamList, 'VehicleDetails'>;

interface Props {
  navigation: VehicleDetailsScreenNavigationProp;
  route: VehicleDetailsScreenRouteProp;
}

const VehicleDetailsScreen: React.FC<Props> = ({ navigation, route }) => {
  const { vehicleId } = route.params;
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    const userJson = await AsyncStorage.getItem('user');
    if (userJson) {
      const u: User = JSON.parse(userJson);
      setUser(u);

      const v = await vehicleService.getVehicle(u.factoryId, vehicleId);
      setVehicle(v);
    }
  };

  const handleCompleteVehicle = () => {
    if (!user || !vehicle) return;

    Alert.alert(
      '차량 출고',
      `${vehicle.licensePlate} 차량을 출고 처리하시겠습니까?\n폴더가 "출고차량"으로 이동됩니다.`,
      [
        { text: '취소', style: 'cancel' },
        {
          text: '출고',
          onPress: async () => {
            try {
              await completeVehicle(user.factoryId, vehicleId);
              Alert.alert('완료', '차량이 출고 처리되었습니다.');
              navigation.goBack();
            } catch (error: any) {
              Alert.alert('오류', error.message);
            }
          },
        },
      ]
    );
  };

  if (!vehicle) {
    return (
      <View style={styles.container}>
        <Text>로딩 중...</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.licensePlate}>{vehicle.licensePlate}</Text>
        <Text style={styles.vehicleType}>{vehicle.vehicleType}</Text>

        {vehicle.manufacturer && (
          <Text style={styles.info}>
            {vehicle.manufacturer} {vehicle.model}
          </Text>
        )}

        <View style={styles.infoRow}>
          <Text style={styles.label}>사진:</Text>
          <Text style={styles.value}>{vehicle.photoCount}장</Text>
        </View>

        <View style={styles.infoRow}>
          <Text style={styles.label}>상태:</Text>
          <Text style={[styles.value, vehicle.status === 'working' ? styles.working : styles.completed]}>
            {vehicle.status === 'working' ? '작업중' : '출고'}
          </Text>
        </View>

        <View style={styles.infoRow}>
          <Text style={styles.label}>시작일:</Text>
          <Text style={styles.value}>{new Date(vehicle.startDate).toLocaleDateString('ko-KR')}</Text>
        </View>

        {vehicle.deliveryDate && (
          <View style={styles.infoRow}>
            <Text style={styles.label}>출고일:</Text>
            <Text style={styles.value}>{new Date(vehicle.deliveryDate).toLocaleDateString('ko-KR')}</Text>
          </View>
        )}
      </View>

      <View style={styles.buttons}>
        <TouchableOpacity
          style={styles.button}
          onPress={() => navigation.navigate('PhotoCapture', { vehicleId })}
        >
          <Text style={styles.buttonText}>수리과정 촬영</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.button}
          onPress={() => navigation.navigate('AIAnalysis', { vehicleId })}
        >
          <Text style={styles.buttonText}>AI 손상 분석</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.button}
          onPress={() => navigation.navigate('VehicleHistory', { vehicleId })}
        >
          <Text style={styles.buttonText}>차량 히스토리</Text>
        </TouchableOpacity>

        {vehicle.status === 'working' && (
          <TouchableOpacity
            style={[styles.button, styles.completeButton]}
            onPress={handleCompleteVehicle}
          >
            <Text style={styles.buttonText}>출고 처리</Text>
          </TouchableOpacity>
        )}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  card: {
    backgroundColor: '#fff',
    margin: 16,
    padding: 20,
    borderRadius: 8,
    elevation: 2,
  },
  licensePlate: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
  },
  vehicleType: {
    fontSize: 18,
    color: '#666',
    marginBottom: 16,
  },
  info: {
    fontSize: 16,
    color: '#999',
    marginBottom: 16,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  label: {
    fontSize: 16,
    color: '#666',
  },
  value: {
    fontSize: 16,
    color: '#333',
    fontWeight: '500',
  },
  working: {
    color: '#4CAF50',
  },
  completed: {
    color: '#999',
  },
  buttons: {
    padding: 16,
    gap: 12,
  },
  button: {
    backgroundColor: '#2196F3',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  completeButton: {
    backgroundColor: '#4CAF50',
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});

export default VehicleDetailsScreen;

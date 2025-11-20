// 차량 히스토리 화면

import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, StyleSheet, FlatList, Image } from 'react-native';
import { RouteProp } from '@react-navigation/native';
import { RootStackParamList } from '../navigation/AppNavigator';
import { Vehicle, Photo, DamageAnalysis, User } from '../types';
import { vehicleService, photoService, analysisService } from '../services/firebase';
import AsyncStorage from '@react-native-async-storage/async-storage';

type VehicleHistoryScreenRouteProp = RouteProp<RootStackParamList, 'VehicleHistory'>;

interface Props {
  route: VehicleHistoryScreenRouteProp;
}

const VehicleHistoryScreen: React.FC<Props> = ({ route }) => {
  const { vehicleId } = route.params;
  const [user, setUser] = useState<User | null>(null);
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [analyses, setAnalyses] = useState<DamageAnalysis[]>([]);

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

      const p = await photoService.getVehiclePhotos(u.factoryId, vehicleId);
      setPhotos(p);

      const a = await analysisService.getVehicleAnalyses(u.factoryId, vehicleId);
      setAnalyses(a);
    }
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
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>차량 정보</Text>
        <View style={styles.infoCard}>
          <Text style={styles.infoRow}>
            번호판: <Text style={styles.infoValue}>{vehicle.licensePlate}</Text>
          </Text>
          <Text style={styles.infoRow}>
            차종: <Text style={styles.infoValue}>{vehicle.vehicleType}</Text>
          </Text>
          <Text style={styles.infoRow}>
            전체 사진: <Text style={styles.infoValue}>{vehicle.photoCount}장</Text>
          </Text>
          <Text style={styles.infoRow}>
            작업 시작일:{' '}
            <Text style={styles.infoValue}>
              {new Date(vehicle.startDate).toLocaleDateString('ko-KR')}
            </Text>
          </Text>
          {vehicle.completedDate && (
            <Text style={styles.infoRow}>
              작업 완료일:{' '}
              <Text style={styles.infoValue}>
                {new Date(vehicle.completedDate).toLocaleDateString('ko-KR')}
              </Text>
            </Text>
          )}
          {vehicle.deliveryDate && (
            <Text style={styles.infoRow}>
              출고일:{' '}
              <Text style={styles.infoValue}>
                {new Date(vehicle.deliveryDate).toLocaleDateString('ko-KR')}
              </Text>
            </Text>
          )}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>촬영 사진 ({photos.length}장)</Text>
        <FlatList
          data={photos}
          horizontal
          renderItem={({ item }) => (
            <View style={styles.photoItem}>
              <Image source={{ uri: item.localPath }} style={styles.photo} />
              <Text style={styles.photoLabel}>
                {item.type === 'license_plate' ? '번호판' : `${item.sequenceNumber}번`}
              </Text>
            </View>
          )}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.photoList}
          showsHorizontalScrollIndicator={false}
        />
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>분석 리포트 ({analyses.length}건)</Text>
        {analyses.map((analysis, index) => (
          <View key={analysis.id} style={styles.analysisCard}>
            <Text style={styles.analysisDate}>
              {new Date(analysis.createdAt).toLocaleString('ko-KR')}
            </Text>
            {analysis.manufacturer && (
              <Text style={styles.analysisInfo}>
                {analysis.manufacturer} {analysis.model}
              </Text>
            )}
            <Text style={styles.analysisEstimate}>
              예상 총액: {analysis.estimatedCost.totalCost.toLocaleString()}원
            </Text>
            <Text style={styles.analysisDuration}>{analysis.estimatedDuration}</Text>
            <Text style={styles.analysisParts}>
              파손 부위: {analysis.damagedParts.length}곳
            </Text>
          </View>
        ))}

        {analyses.length === 0 && (
          <Text style={styles.emptyText}>아직 분석 리포트가 없습니다</Text>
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
  section: {
    backgroundColor: '#fff',
    margin: 16,
    padding: 16,
    borderRadius: 8,
    elevation: 2,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 12,
  },
  infoCard: {
    gap: 8,
  },
  infoRow: {
    fontSize: 16,
    color: '#666',
  },
  infoValue: {
    fontWeight: 'bold',
    color: '#333',
  },
  photoList: {
    paddingVertical: 8,
  },
  photoItem: {
    marginRight: 12,
    alignItems: 'center',
  },
  photo: {
    width: 120,
    height: 120,
    borderRadius: 8,
  },
  photoLabel: {
    marginTop: 4,
    fontSize: 12,
    color: '#666',
  },
  analysisCard: {
    backgroundColor: '#f9f9f9',
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
    borderLeftWidth: 3,
    borderLeftColor: '#2196F3',
  },
  analysisDate: {
    fontSize: 14,
    color: '#999',
    marginBottom: 4,
  },
  analysisInfo: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  analysisEstimate: {
    fontSize: 16,
    color: '#2196F3',
    fontWeight: 'bold',
    marginBottom: 2,
  },
  analysisDuration: {
    fontSize: 14,
    color: '#666',
    marginBottom: 2,
  },
  analysisParts: {
    fontSize: 14,
    color: '#666',
  },
  emptyText: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
    paddingVertical: 20,
  },
});

export default VehicleHistoryScreen;

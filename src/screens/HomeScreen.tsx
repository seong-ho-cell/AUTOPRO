// 홈 화면 (차량 목록)

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Alert,
  RefreshControl,
} from 'react-native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { RootStackParamList } from '../navigation/AppNavigator';
import { Vehicle, User } from '../types';
import { vehicleService, authService, demoService } from '../services/firebase';
import AsyncStorage from '@react-native-async-storage/async-storage';

type HomeScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, 'Home'>;

interface Props {
  navigation: HomeScreenNavigationProp;
}

const HomeScreen: React.FC<Props> = ({ navigation }) => {
  const [user, setUser] = useState<User | null>(null);
  const [workingVehicles, setWorkingVehicles] = useState<Vehicle[]>([]);
  const [completedVehicles, setCompletedVehicles] = useState<Vehicle[]>([]);
  const [activeTab, setActiveTab] = useState<'working' | 'completed'>('working');
  const [refreshing, setRefreshing] = useState(false);

  // 사용자 정보 로드
  useEffect(() => {
    loadUser();
  }, []);

  // 화면 포커스 시 차량 목록 새로고침
  useFocusEffect(
    useCallback(() => {
      if (user) {
        loadVehicles();
      }
    }, [user])
  );

  const loadUser = async () => {
    const userJson = await AsyncStorage.getItem('user');
    if (userJson) {
      setUser(JSON.parse(userJson));
    }
  };

  const loadVehicles = async () => {
    if (!user) return;

    setRefreshing(true);

    try {
      const working = await vehicleService.getWorkingVehicles(user.factoryId);
      const completed = await vehicleService.getCompletedVehicles(user.factoryId);

      setWorkingVehicles(working);
      setCompletedVehicles(completed);
    } catch (error) {
      console.error('차량 목록 로드 실패:', error);
      Alert.alert('오류', '차량 목록을 불러오는 중 오류가 발생했습니다.');
    } finally {
      setRefreshing(false);
    }
  };

  const handleLogout = async () => {
    Alert.alert(
      '로그아웃',
      '로그아웃하시겠습니까?',
      [
        { text: '취소', style: 'cancel' },
        {
          text: '로그아웃',
          onPress: async () => {
            await authService.logout();
            await AsyncStorage.removeItem('user');
            navigation.replace('Login');
          },
        },
      ]
    );
  };

  const handleLoadSampleData = async () => {
    if (!user) return;

    Alert.alert(
      '샘플 데이터 로드',
      '시연용 샘플 데이터를 불러오시겠습니까?',
      [
        { text: '취소', style: 'cancel' },
        {
          text: '불러오기',
          onPress: async () => {
            try {
              await demoService.loadSampleData(user.factoryId);
              Alert.alert('성공', '샘플 데이터를 불러왔습니다.');
              loadVehicles();
            } catch (error) {
              Alert.alert('오류', '샘플 데이터 로드 중 오류가 발생했습니다.');
            }
          },
        },
      ]
    );
  };

  const handleClearData = () => {
    if (!user) return;

    Alert.prompt(
      '데이터 초기화',
      `모든 데이터를 삭제하려면 공장명 "${user.factoryName}"을 입력하세요:`,
      [
        { text: '취소', style: 'cancel' },
        {
          text: '삭제',
          style: 'destructive',
          onPress: async (confirmName) => {
            try {
              await demoService.clearAllData(user.factoryId, confirmName || '');
              Alert.alert('성공', '모든 데이터가 삭제되었습니다.');
              loadVehicles();
            } catch (error: any) {
              Alert.alert('오류', error.message || '데이터 삭제 중 오류가 발생했습니다.');
            }
          },
        },
      ],
      'plain-text'
    );
  };

  const renderVehicleItem = ({ item }: { item: Vehicle }) => (
    <TouchableOpacity
      style={styles.vehicleCard}
      onPress={() => navigation.navigate('VehicleDetails', { vehicleId: item.id })}
    >
      <View style={styles.vehicleHeader}>
        <Text style={styles.licensePlate}>{item.licensePlate}</Text>
        <Text style={styles.photoCount}>{item.photoCount}장</Text>
      </View>

      <Text style={styles.vehicleType}>{item.vehicleType}</Text>

      {item.manufacturer && (
        <Text style={styles.vehicleInfo}>
          {item.manufacturer} {item.model}
        </Text>
      )}

      <View style={styles.vehicleFooter}>
        <Text style={styles.date}>
          시작: {new Date(item.startDate).toLocaleDateString('ko-KR')}
        </Text>
        {item.deliveryDate && (
          <Text style={styles.date}>
            출고: {new Date(item.deliveryDate).toLocaleDateString('ko-KR')}
          </Text>
        )}
      </View>
    </TouchableOpacity>
  );

  const vehicles = activeTab === 'working' ? workingVehicles : completedVehicles;

  return (
    <View style={styles.container}>
      {/* 헤더 */}
      <View style={styles.header}>
        <Text style={styles.title}>{user?.factoryName} 공장</Text>
        <TouchableOpacity onPress={handleLogout} style={styles.logoutButton}>
          <Text style={styles.logoutText}>로그아웃</Text>
        </TouchableOpacity>
      </View>

      {/* 탭 */}
      <View style={styles.tabs}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'working' && styles.activeTab]}
          onPress={() => setActiveTab('working')}
        >
          <Text style={[styles.tabText, activeTab === 'working' && styles.activeTabText]}>
            작업중 ({workingVehicles.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tab, activeTab === 'completed' && styles.activeTab]}
          onPress={() => setActiveTab('completed')}
        >
          <Text style={[styles.tabText, activeTab === 'completed' && styles.activeTabText]}>
            출고 ({completedVehicles.length})
          </Text>
        </TouchableOpacity>
      </View>

      {/* 차량 목록 */}
      <FlatList
        data={vehicles}
        renderItem={renderVehicleItem}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={loadVehicles} />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>
              {activeTab === 'working'
                ? '작업중인 차량이 없습니다'
                : '출고된 차량이 없습니다'}
            </Text>
          </View>
        }
      />

      {/* 하단 버튼들 */}
      <View style={styles.bottomButtons}>
        <TouchableOpacity
          style={styles.demoButton}
          onPress={handleLoadSampleData}
        >
          <Text style={styles.demoButtonText}>샘플 데이터</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.clearButton}
          onPress={handleClearData}
        >
          <Text style={styles.clearButtonText}>초기화</Text>
        </TouchableOpacity>
      </View>

      {/* 번호판 촬영 버튼 */}
      <TouchableOpacity
        style={styles.fab}
        onPress={() => navigation.navigate('LicensePlateCamera')}
      >
        <Text style={styles.fabText}>+</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    backgroundColor: '#2196F3',
    padding: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
  },
  logoutButton: {
    padding: 8,
  },
  logoutText: {
    color: '#fff',
    fontSize: 14,
  },
  tabs: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#ddd',
  },
  tab: {
    flex: 1,
    padding: 16,
    alignItems: 'center',
  },
  activeTab: {
    borderBottomWidth: 3,
    borderBottomColor: '#2196F3',
  },
  tabText: {
    fontSize: 16,
    color: '#666',
  },
  activeTabText: {
    color: '#2196F3',
    fontWeight: 'bold',
  },
  list: {
    padding: 16,
  },
  vehicleCard: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 16,
    marginBottom: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  vehicleHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  licensePlate: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  photoCount: {
    fontSize: 14,
    color: '#2196F3',
    fontWeight: 'bold',
  },
  vehicleType: {
    fontSize: 16,
    color: '#666',
    marginBottom: 4,
  },
  vehicleInfo: {
    fontSize: 14,
    color: '#999',
    marginBottom: 8,
  },
  vehicleFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  date: {
    fontSize: 12,
    color: '#999',
  },
  emptyContainer: {
    padding: 40,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 16,
    color: '#999',
  },
  bottomButtons: {
    flexDirection: 'row',
    padding: 16,
    gap: 12,
  },
  demoButton: {
    flex: 1,
    backgroundColor: '#4CAF50',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  demoButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  clearButton: {
    flex: 1,
    backgroundColor: '#F44336',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  clearButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 100,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#2196F3',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
  },
  fabText: {
    fontSize: 32,
    color: '#fff',
    fontWeight: 'bold',
  },
});

export default HomeScreen;

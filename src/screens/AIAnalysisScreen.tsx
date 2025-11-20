// AI 손상 분석 화면

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  FlatList,
  Image,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RouteProp } from '@react-navigation/native';
import { RootStackParamList } from '../navigation/AppNavigator';
import { analyzeDamage, analyzeMultipleDamages, calculateEstimate } from '../services/claudeAI';
import { vehicleService, photoService, analysisService } from '../services/firebase';
import { saveReport, generatePreviewText } from '../utils/reportGenerator';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { User, Vehicle, DamageAnalysis } from '../types';

type AIAnalysisScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, 'AIAnalysis'>;
type AIAnalysisScreenRouteProp = RouteProp<RootStackParamList, 'AIAnalysis'>;

interface Props {
  navigation: AIAnalysisScreenNavigationProp;
  route: AIAnalysisScreenRouteProp;
}

const AIAnalysisScreen: React.FC<Props> = ({ navigation, route }) => {
  const { vehicleId } = route.params;
  const [user, setUser] = useState<User | null>(null);
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [selectedImages, setSelectedImages] = useState<string[]>([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<DamageAnalysis | null>(null);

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

  const handlePickImages = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsMultipleSelection: true,
      quality: 1,
    });

    if (!result.canceled && result.assets) {
      setSelectedImages(result.assets.map((asset) => asset.uri));
    }
  };

  const handleAnalyze = async () => {
    if (!user || !vehicle || selectedImages.length === 0) {
      Alert.alert('오류', '분석할 사진을 선택해주세요.');
      return;
    }

    setAnalyzing(true);
    setAnalysis(null);

    try {
      Alert.alert('분석 중', 'Claude AI가 손상을 분석하고 있습니다...\n약 10-20초 소요됩니다.');

      const result =
        selectedImages.length === 1
          ? await analyzeDamage(selectedImages[0], vehicle.vehicleType)
          : await analyzeMultipleDamages(selectedImages, vehicle.vehicleType);

      if (!result) {
        Alert.alert('분석 실패', 'AI 분석에 실패했습니다. 다시 시도해주세요.');
        return;
      }

      // 외제차 여부 판단
      const isImported = ['BMW', 'BENZ', 'AUDI', 'LEXUS', 'INFINITI'].some((brand) =>
        (result.manufacturer || vehicle.manufacturer || '').toUpperCase().includes(brand)
      );

      // 견적 계산
      const estimate = calculateEstimate(result.damagedParts, isImported);

      const analysisData: DamageAnalysis = {
        id: '',
        vehicleId,
        photoId: '', // 여러 사진일 수 있으므로 비워둠
        manufacturer: result.manufacturer,
        model: result.model,
        damagedParts: result.damagedParts,
        estimatedCost: estimate,
        workPlan: [],
        estimatedDuration: result.estimatedDuration,
        createdAt: new Date(),
      };

      setAnalysis(analysisData);

      // Firebase에 분석 결과 저장
      const analysisId = await analysisService.addAnalysis(user.factoryId, analysisData);
      analysisData.id = analysisId;

      // 리포트 자동 생성 및 저장
      const reportPath = await saveReport(user.factoryId, vehicle, analysisData);

      Alert.alert(
        '분석 완료',
        `AI 분석이 완료되었습니다.\n리포트가 자동 저장되었습니다.\n\n${generatePreviewText(
          estimate,
          result.estimatedDuration
        )}`
      );
    } catch (error: any) {
      console.error('AI 분석 실패:', error);
      Alert.alert('오류', error.message || 'AI 분석 중 오류가 발생했습니다.');
    } finally {
      setAnalyzing(false);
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
        <Text style={styles.sectionTitle}>1. 갤러리에서 사진 선택</Text>
        <TouchableOpacity style={styles.button} onPress={handlePickImages}>
          <Text style={styles.buttonText}>
            사진 선택 ({selectedImages.length}장)
          </Text>
        </TouchableOpacity>

        {selectedImages.length > 0 && (
          <FlatList
            data={selectedImages}
            horizontal
            renderItem={({ item }) => (
              <Image source={{ uri: item }} style={styles.thumbnail} />
            )}
            keyExtractor={(item, index) => index.toString()}
            contentContainerStyle={styles.thumbnails}
          />
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>2. AI 손상 분석</Text>
        <TouchableOpacity
          style={[styles.button, styles.analyzeButton]}
          onPress={handleAnalyze}
          disabled={analyzing || selectedImages.length === 0}
        >
          {analyzing ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.buttonText}>AI 분석 시작</Text>
          )}
        </TouchableOpacity>
      </View>

      {analysis && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>3. 분석 결과</Text>

          <View style={styles.resultCard}>
            <Text style={styles.resultTitle}>차량 정보</Text>
            {analysis.manufacturer && (
              <Text style={styles.resultText}>
                제조사/모델: {analysis.manufacturer} {analysis.model}
              </Text>
            )}
          </View>

          <View style={styles.resultCard}>
            <Text style={styles.resultTitle}>선견적 (개략)</Text>
            <Text style={styles.estimateText}>
              {generatePreviewText(analysis.estimatedCost, analysis.estimatedDuration)}
            </Text>
          </View>

          <View style={styles.resultCard}>
            <Text style={styles.resultTitle}>파손 부위 상세</Text>
            {analysis.damagedParts.map((part, index) => (
              <View key={index} style={styles.partItem}>
                <Text style={styles.partName}>
                  {index + 1}. {part.partName}
                </Text>
                <Text style={styles.partDetail}>
                  손상: {part.severity === 'minor' ? '경미' : part.severity === 'moderate' ? '보통' : '심각'} • {' '}
                  조치: {part.action === 'repair' ? '판금' : '교환'}
                </Text>
                <Text style={styles.partPrice}>
                  부품비: {part.partCost.toLocaleString()}원 • 인건비:{' '}
                  {part.laborCost.toLocaleString()}원
                </Text>
                {part.notes && <Text style={styles.partNotes}>{part.notes}</Text>}
              </View>
            ))}
          </View>
        </View>
      )}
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
  button: {
    backgroundColor: '#2196F3',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  analyzeButton: {
    backgroundColor: '#4CAF50',
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  thumbnails: {
    marginTop: 12,
  },
  thumbnail: {
    width: 100,
    height: 100,
    borderRadius: 8,
    marginRight: 8,
  },
  resultCard: {
    backgroundColor: '#f9f9f9',
    padding: 16,
    borderRadius: 8,
    marginBottom: 12,
  },
  resultTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
  },
  resultText: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
  },
  estimateText: {
    fontSize: 14,
    color: '#333',
    fontFamily: 'monospace',
    lineHeight: 22,
  },
  partItem: {
    borderLeftWidth: 3,
    borderLeftColor: '#2196F3',
    paddingLeft: 12,
    marginBottom: 16,
  },
  partName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  partDetail: {
    fontSize: 14,
    color: '#666',
    marginBottom: 2,
  },
  partPrice: {
    fontSize: 14,
    color: '#2196F3',
    marginBottom: 4,
  },
  partNotes: {
    fontSize: 13,
    color: '#999',
    fontStyle: 'italic',
  },
});

export default AIAnalysisScreen;

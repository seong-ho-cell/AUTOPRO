// 앱 네비게이션 설정

import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

// 화면 import (나중에 구현)
import LoginScreen from '../screens/LoginScreen';
import HomeScreen from '../screens/HomeScreen';
import LicensePlateCameraScreen from '../screens/LicensePlateCameraScreen';
import VehicleDetailsScreen from '../screens/VehicleDetailsScreen';
import PhotoCaptureScreen from '../screens/PhotoCaptureScreen';
import AIAnalysisScreen from '../screens/AIAnalysisScreen';
import VehicleHistoryScreen from '../screens/VehicleHistoryScreen';

export type RootStackParamList = {
  Login: undefined;
  Home: undefined;
  LicensePlateCamera: undefined;
  VehicleDetails: { vehicleId: string };
  PhotoCapture: { vehicleId: string };
  AIAnalysis: { vehicleId: string; photoIds?: string[] };
  VehicleHistory: { vehicleId: string };
};

const Stack = createNativeStackNavigator<RootStackParamList>();

const AppNavigator: React.FC = () => {
  return (
    <NavigationContainer>
      <Stack.Navigator
        initialRouteName="Login"
        screenOptions={{
          headerStyle: {
            backgroundColor: '#2196F3',
          },
          headerTintColor: '#fff',
          headerTitleStyle: {
            fontWeight: 'bold',
          },
        }}
      >
        <Stack.Screen
          name="Login"
          component={LoginScreen}
          options={{ title: '로그인', headerShown: false }}
        />
        <Stack.Screen
          name="Home"
          component={HomeScreen}
          options={{ title: 'AI 차량 손상 분석' }}
        />
        <Stack.Screen
          name="LicensePlateCamera"
          component={LicensePlateCameraScreen}
          options={{ title: '번호판 촬영' }}
        />
        <Stack.Screen
          name="VehicleDetails"
          component={VehicleDetailsScreen}
          options={{ title: '차량 상세' }}
        />
        <Stack.Screen
          name="PhotoCapture"
          component={PhotoCaptureScreen}
          options={{ title: '수리과정 촬영' }}
        />
        <Stack.Screen
          name="AIAnalysis"
          component={AIAnalysisScreen}
          options={{ title: 'AI 손상 분석' }}
        />
        <Stack.Screen
          name="VehicleHistory"
          component={VehicleHistoryScreen}
          options={{ title: '차량 히스토리' }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
};

export default AppNavigator;

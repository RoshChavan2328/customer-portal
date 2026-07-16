import React, { useState, useEffect } from 'react';
import { View, StyleSheet, ActivityIndicator } from 'react-native';
import LoginScreen from './src/screens/LoginScreen';
import SignupScreen from './src/screens/SignupScreen';
import ForgotPasswordScreen from './src/screens/ForgotPasswordScreen';
import OrderListScreen from './src/screens/OrderListScreen';
import OrderDetailScreen from './src/screens/OrderDetailScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import SupportCaseScreen from './src/screens/SupportCaseScreen';
import { getUser, clearSession } from './src/services/storage';
import { setupResponseInterceptor } from './src/services/api';

type Screen =
  | 'Loading'
  | 'Login'
  | 'Signup'
  | 'ForgotPassword'
  | 'Orders'
  | 'OrderDetail'
  | 'Settings'
  | 'SupportCase';

export default function App() {
  const [currentScreen, setCurrentScreen] = useState<Screen>('Loading');
  const [user, setUser] = useState<any>(null);

  // Parameter states
  const [selectedOrderId, setSelectedOrderId] = useState<string>('');
  const [forgotToken, setForgotToken] = useState<string>('');
  const [forgotSetupMode, setForgotSetupMode] = useState<boolean>(false);

  useEffect(() => {
    // 1. Setup interceptor to clear auth on 401 response
    setupResponseInterceptor(() => {
      setUser(null);
      setCurrentScreen('Login');
    });

    // 2. Rehydrate user session on startup
    const checkSession = async () => {
      const activeUser = await getUser();
      if (activeUser) {
        setUser(activeUser);
        setCurrentScreen('Orders');
      } else {
        setCurrentScreen('Login');
      }
    };

    checkSession();
  }, []);

  const handleLoginSuccess = (loggedInUser: any) => {
    setUser(loggedInUser);
    setCurrentScreen('Orders');
  };

  const handleSignupSuccess = (newUser: any) => {
    setUser(newUser);
    setCurrentScreen('Orders');
  };

  const handleLogout = () => {
    setUser(null);
    setCurrentScreen('Login');
  };

  const navigateToForgotPassword = (setupToken = '', setupMode = false) => {
    setForgotToken(setupToken);
    setForgotSetupMode(setupMode);
    setCurrentScreen('ForgotPassword');
  };

  // Stack routing controllers
  let screenComponent = null;

  switch (currentScreen) {
    case 'Loading':
      screenComponent = (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#8b5cf6" />
        </View>
      );
      break;
    case 'Login':
      screenComponent = (
        <LoginScreen
          onLoginSuccess={handleLoginSuccess}
          onNavigateToSignup={() => setCurrentScreen('Signup')}
          onNavigateToForgotPassword={navigateToForgotPassword}
          onNavigateToSupport={() => setCurrentScreen('SupportCase')}
        />
      );
      break;
    case 'Signup':
      screenComponent = (
        <SignupScreen
          onSignupSuccess={handleSignupSuccess}
          onNavigateToLogin={() => setCurrentScreen('Login')}
          onNavigateToForgotPassword={() => navigateToForgotPassword()}
          onNavigateToSupport={() => setCurrentScreen('SupportCase')}
        />
      );
      break;
    case 'ForgotPassword':
      screenComponent = (
        <ForgotPasswordScreen
          initialToken={forgotToken}
          initialSetupMode={forgotSetupMode}
          onNavigateToLogin={() => setCurrentScreen('Login')}
          onNavigateToSupport={() => setCurrentScreen('SupportCase')}
        />
      );
      break;
    case 'Orders':
      screenComponent = (
        <OrderListScreen
          onSelectOrder={(id) => {
            setSelectedOrderId(id);
            setCurrentScreen('OrderDetail');
          }}
          onNavigateToSettings={() => setCurrentScreen('Settings')}
          onLogout={handleLogout}
        />
      );
      break;
    case 'OrderDetail':
      screenComponent = (
        <OrderDetailScreen
          orderId={selectedOrderId}
          onBack={() => setCurrentScreen('Orders')}
        />
      );
      break;
    case 'Settings':
      screenComponent = (
        <SettingsScreen onBack={() => setCurrentScreen('Orders')} />
      );
      break;
    case 'SupportCase':
      screenComponent = (
        <SupportCaseScreen onBack={() => setCurrentScreen('Login')} />
      );
      break;
  }

  return <View style={styles.container}>{screenComponent}</View>;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0a0f',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#0a0a0f',
  },
});

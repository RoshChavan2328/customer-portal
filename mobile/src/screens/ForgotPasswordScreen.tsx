import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { ArrowLeft, Mail, Lock } from 'lucide-react-native';
import ScreenWrapper from '../components/ScreenWrapper';
import OTPInput from '../components/OTPInput';
import PasswordStrength from './PasswordStrength';
import { authApi } from '../services/api';
import { RecoveryOption } from '../types';

interface ForgotPasswordScreenProps {
  initialToken?: string;
  initialSetupMode?: boolean;
  onNavigateToLogin: () => void;
  onNavigateToSupport: () => void;
}

export default function ForgotPasswordScreen({
  initialToken = '',
  initialSetupMode = false,
  onNavigateToLogin,
  onNavigateToSupport,
}: ForgotPasswordScreenProps) {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [identifier, setIdentifier] = useState('');
  const [recoveryToken, setRecoveryToken] = useState(initialToken);
  const [options, setOptions] = useState<RecoveryOption[]>([]);
  const [selectedOption, setSelectedOption] = useState<'primary' | 'alternate' | null>(null);

  // OTP & New Password Form
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Countdown timer for OTP resend
  const [countdown, setCountdown] = useState(0);

  useEffect(() => {
    if (initialSetupMode && initialToken) {
      setRecoveryToken(initialToken);
      // Auto-route setup mode directly to OTP entry on the primary email
      setSelectedOption('primary');
      setStep(3);
      sendOtpCode(initialToken, 'primary');
    }
  }, [initialToken, initialSetupMode]);

  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [countdown]);

  const handleLookup = async () => {
    if (!identifier) {
      setError('Please enter your email or phone.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const data = await authApi.forgotPassword(identifier);
      if (data.path === 'case_required' || data.options.length === 0) {
        setStep(2);
        setOptions([]); // triggers support routing option in screen UI
      } else {
        setRecoveryToken(data.recoveryToken);
        setOptions(data.options);
        setStep(2);
      }
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to start password recovery.');
    } finally {
      setLoading(false);
    }
  };

  const sendOtpCode = async (token: string, optionType: 'primary' | 'alternate') => {
    setLoading(true);
    setError('');
    try {
      await authApi.sendOTP(token, optionType);
      setCountdown(60); // 60s cooldown
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to send OTP code.');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectOption = (option: 'primary' | 'alternate') => {
    setSelectedOption(option);
    sendOtpCode(recoveryToken, option);
    setStep(3);
  };

  const handleResetPassword = async () => {
    if (!otp || otp.length < 6) {
      setError('Please enter the 6-digit verification code.');
      return;
    }
    if (!newPassword || !confirmPassword) {
      setError('Please complete all password fields.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    // Password strength check
    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (!/[A-Z]/.test(newPassword)) {
      setError('Password must contain at least one uppercase letter.');
      return;
    }
    if (!/[0-9]/.test(newPassword)) {
      setError('Password must contain at least one digit.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      if (initialSetupMode) {
        await authApi.setupPassword({
          setupToken: recoveryToken,
          otp,
          newPassword,
        });
      } else {
        await authApi.resetPassword({
          recoveryToken,
          otp,
          newPassword,
        });
      }
      setStep(4);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Verification failed or code is incorrect.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenWrapper>
      {/* Header */}
      <View style={styles.header}>
        {step > 1 && step < 4 && !initialSetupMode && (
          <TouchableOpacity style={styles.backBtn} onPress={() => setStep(step - 1)}>
            <ArrowLeft color="#f8fafc" size={20} />
          </TouchableOpacity>
        )}
        <Text style={styles.title}>
          {initialSetupMode ? 'Password Setup' : 'Password Recovery'}
        </Text>
        <Text style={styles.subtitle}>
          {step === 1 && 'Enter your account email or phone number'}
          {step === 2 && 'Choose where to receive verification code'}
          {step === 3 && 'Enter verification code and new password'}
          {step === 4 && 'Recovery completed successfully'}
        </Text>
      </View>

      {error ? (
        <View style={styles.errorCard}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {/* STEP 1: ACCOUNT LOOKUP */}
      {step === 1 && (
        <View style={styles.card}>
          <View style={styles.formGroup}>
            <Text style={styles.label}>Email Address or Phone Number</Text>
            <View style={styles.inputWrapper}>
              <Mail color="#94a3b8" size={20} style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                placeholder="e.g. customer@company.com"
                placeholderTextColor="#475569"
                value={identifier}
                onChangeText={setIdentifier}
                autoCapitalize="none"
              />
            </View>
          </View>
          <TouchableOpacity style={styles.submitBtn} onPress={handleLookup} disabled={loading}>
            {loading ? <ActivityIndicator color="#ffffff" /> : <Text style={styles.submitBtnText}>Find Account</Text>}
          </TouchableOpacity>
        </View>
      )}

      {/* STEP 2: OPTION PICKER */}
      {step === 2 && (
        <View style={styles.card}>
          {options.length === 0 ? (
            <View style={styles.supportContainer}>
              <Text style={styles.promptText}>
                No alternate email is configured for recovery, or you lack access. We need to escalate to a support agent.
              </Text>
              <TouchableOpacity style={styles.submitBtn} onPress={onNavigateToSupport}>
                <Text style={styles.submitBtnText}>Open Support Case</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.optionsList}>
              <Text style={styles.promptText}>Select verification channel:</Text>
              {options.map((opt, idx) => (
                <TouchableOpacity
                  key={idx}
                  style={styles.optionCard}
                  onPress={() => handleSelectOption(opt.type)}
                  disabled={loading}
                >
                  <Text style={styles.optionType}>
                    {opt.type === 'primary' ? 'Primary Email' : 'Alternate Email'}
                  </Text>
                  <Text style={styles.optionValue}>{opt.masked}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>
      )}

      {/* STEP 3: OTP VERIFICATION + RESET FORM */}
      {step === 3 && (
        <View style={styles.card}>
          {/* OTP component */}
          <Text style={styles.label}>6-Digit Verification Code</Text>
          <OTPInput onChange={setOtp} />

          {/* New password */}
          <View style={styles.formGroup}>
            <Text style={styles.label}>New Password</Text>
            <View style={styles.inputWrapper}>
              <Lock color="#94a3b8" size={20} style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                placeholder="Choose password"
                placeholderTextColor="#475569"
                value={newPassword}
                onChangeText={setNewPassword}
                secureTextEntry
                autoCapitalize="none"
              />
            </View>
            <PasswordStrength password={newPassword} />
          </View>

          {/* Confirm new password */}
          <View style={styles.formGroup}>
            <Text style={styles.label}>Confirm New Password</Text>
            <View style={styles.inputWrapper}>
              <Lock color="#94a3b8" size={20} style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                placeholder="Confirm password"
                placeholderTextColor="#475569"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry
                autoCapitalize="none"
              />
            </View>
          </View>

          <TouchableOpacity style={styles.submitBtn} onPress={handleResetPassword} disabled={loading}>
            {loading ? <ActivityIndicator color="#ffffff" /> : <Text style={styles.submitBtnText}>Verify & Save</Text>}
          </TouchableOpacity>

          {/* Resend code */}
          <View style={styles.resendRow}>
            {countdown > 0 ? (
              <Text style={styles.resendText}>Resend code in {countdown}s</Text>
            ) : (
              <TouchableOpacity
                onPress={() => selectedOption && sendOtpCode(recoveryToken, selectedOption)}
                disabled={loading}
              >
                <Text style={styles.resendLink}>Resend Verification Code</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}

      {/* STEP 4: SUCCESS */}
      {step === 4 && (
        <View style={styles.card}>
          <Text style={styles.successHeading}>Password Set!</Text>
          <Text style={styles.successText}>
            Your security credentials have been updated. You can now use your new password to sign in.
          </Text>
          <TouchableOpacity style={styles.submitBtn} onPress={onNavigateToLogin}>
            <Text style={styles.submitBtnText}>Return to Sign In</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Footer */}
      {step < 4 && (
        <View style={styles.footer}>
          <TouchableOpacity onPress={onNavigateToLogin}>
            <Text style={styles.linkText}>Back to Sign In</Text>
          </TouchableOpacity>
        </View>
      )}
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  header: {
    alignItems: 'center',
    marginBottom: 30,
    position: 'relative',
    width: '100%',
  },
  backBtn: {
    position: 'absolute',
    left: 0,
    top: 5,
    padding: 8,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: '#f8fafc',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 15,
    color: '#94a3b8',
    textAlign: 'center',
    paddingHorizontal: 20,
  },
  card: {
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 16,
    padding: 24,
    width: '100%',
  },
  formGroup: {
    marginBottom: 20,
  },
  label: {
    color: '#94a3b8',
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 8,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 12,
    paddingHorizontal: 12,
  },
  inputIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    color: '#f8fafc',
    fontSize: 15,
    paddingVertical: 14,
  },
  submitBtn: {
    backgroundColor: '#7c3aed',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 10,
    width: '100%',
  },
  submitBtnText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  promptText: {
    color: '#cbd5e1',
    fontSize: 15,
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 22,
  },
  supportContainer: {
    alignItems: 'center',
  },
  optionsList: {
    width: '100%',
  },
  optionCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 12,
    padding: 18,
    marginBottom: 12,
  },
  optionType: {
    color: '#a78bfa',
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 4,
  },
  optionValue: {
    color: '#f8fafc',
    fontSize: 15,
    fontWeight: '500',
  },
  resendRow: {
    alignItems: 'center',
    marginTop: 20,
  },
  resendText: {
    color: '#64748b',
    fontSize: 14,
  },
  resendLink: {
    color: '#8b5cf6',
    fontSize: 14,
    fontWeight: '600',
  },
  successHeading: {
    color: '#22c55e',
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 12,
  },
  successText: {
    color: '#cbd5e1',
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 24,
  },
  errorCard: {
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.2)',
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
    width: '100%',
  },
  errorText: {
    color: '#ef4444',
    fontSize: 14,
    textAlign: 'center',
  },
  footer: {
    alignItems: 'center',
    marginTop: 30,
  },
  linkText: {
    color: '#8b5cf6',
    fontSize: 15,
    fontWeight: '600',
  },
});

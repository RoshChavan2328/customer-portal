import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { ArrowLeft, User, Phone, Mail, Building, Lock } from 'lucide-react-native';
import ScreenWrapper from '../components/ScreenWrapper';
import PasswordStrength from './PasswordStrength'; // We can write a simple component or inline it
import { authApi } from '../services/api';
import { saveToken, saveUser } from '../services/storage';


interface SignupScreenProps {
  onSignupSuccess: (user: any) => void;
  onNavigateToLogin: () => void;
  onNavigateToForgotPassword: () => void;
  onNavigateToSupport: () => void;
}

export default function SignupScreen({
  onSignupSuccess,
  onNavigateToLogin,
  onNavigateToForgotPassword,
  onNavigateToSupport,
}: SignupScreenProps) {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Form Fields
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Custom UI path feedback from check
  const [checkStatus, setCheckStatus] = useState<'none' | 'already_exists' | 'conflict'>('none');

  const handleStep1 = async () => {
    if (!email) {
      setError('Email address is required.');
      return;
    }
    if (!email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }

    setLoading(true);
    setError('');
    setCheckStatus('none');

    try {
      const data = await authApi.signupCheck(email, phone || undefined);

      if (data.path === 'new') {
        setStep(2);
      } else if (data.path === 'already_exists') {
        setCheckStatus('already_exists');
      } else if (data.path === 'conflict') {
        setCheckStatus('conflict');
      }
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to check account availability.');
    } finally {
      setLoading(false);
    }
  };

  const handleSignup = async () => {
    if (!firstName || !lastName || !companyName || !password || !confirmPassword) {
      setError('Please fill in all fields.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    // Password strength check
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (!/[A-Z]/.test(password)) {
      setError('Password must contain at least one uppercase letter.');
      return;
    }
    if (!/[0-9]/.test(password)) {
      setError('Password must contain at least one digit.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const res = await authApi.signup({
        firstName,
        lastName,
        companyName,
        email,
        phone: phone || undefined,
        password,
      });

      if (res.token && res.user) {
        await saveToken(res.token);
        await saveUser(res.user);
        onSignupSuccess(res.user);
      }
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to create your account.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenWrapper>
      {/* Header */}
      <View style={styles.header}>
        {step === 2 && (
          <TouchableOpacity style={styles.backBtn} onPress={() => setStep(1)}>
            <ArrowLeft color="#f8fafc" size={20} />
          </TouchableOpacity>
        )}
        <Text style={styles.title}>Register Account</Text>
        <Text style={styles.subtitle}>
          {step === 1 ? 'Step 1: Check identity eligibility' : 'Step 2: Profile configuration'}
        </Text>
      </View>

      {error ? (
        <View style={styles.errorCard}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {/* STEP 1: IDENTITY CHECK */}
      {step === 1 && (
        <View style={styles.card}>
          {checkStatus === 'already_exists' && (
            <View style={styles.existsCard}>
              <Text style={styles.existsText}>
                An account with this email/phone already exists. Please sign in or reset your password if you forgot it.
              </Text>
              <View style={styles.existsActions}>
                <TouchableOpacity style={[styles.inlineBtn, { backgroundColor: '#7c3aed' }]} onPress={onNavigateToLogin}>
                  <Text style={styles.inlineBtnText}>Sign In</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.inlineBtn, { backgroundColor: 'rgba(255,255,255,0.06)' }]} onPress={onNavigateToForgotPassword}>
                  <Text style={[styles.inlineBtnText, { color: '#f8fafc' }]}>Forgot Password</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {checkStatus === 'conflict' && (
            <View style={styles.existsCard}>
              <Text style={styles.existsText}>
                Genuine identity conflict detected (email and phone match different records). Please contact support to resolve.
              </Text>
              <TouchableOpacity style={[styles.submitBtn, { marginTop: 15 }]} onPress={onNavigateToSupport}>
                <Text style={styles.submitBtnText}>Contact Support</Text>
              </TouchableOpacity>
            </View>
          )}

          {checkStatus === 'none' && (
            <View>
              {/* Email */}
              <View style={styles.formGroup}>
                <Text style={styles.label}>Email Address *</Text>
                <View style={styles.inputWrapper}>
                  <Mail color="#94a3b8" size={20} style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    placeholder="you@company.com"
                    placeholderTextColor="#475569"
                    value={email}
                    onChangeText={setEmail}
                    autoCapitalize="none"
                    keyboardType="email-address"
                  />
                </View>
              </View>

              {/* Phone */}
              <View style={styles.formGroup}>
                <Text style={styles.label}>Phone Number (Optional)</Text>
                <View style={styles.inputWrapper}>
                  <Phone color="#94a3b8" size={20} style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    placeholder="+1 (555) 000-0000"
                    placeholderTextColor="#475569"
                    value={phone}
                    onChangeText={setPhone}
                    keyboardType="phone-pad"
                  />
                </View>
              </View>

              <TouchableOpacity style={styles.submitBtn} onPress={handleStep1} disabled={loading}>
                {loading ? <ActivityIndicator color="#ffffff" /> : <Text style={styles.submitBtnText}>Continue</Text>}
              </TouchableOpacity>
            </View>
          )}
        </View>
      )}

      {/* STEP 2: PROFILE DETAILS */}
      {step === 2 && (
        <View style={styles.card}>
          {/* Names */}
          <View style={styles.row}>
            <View style={[styles.formGroup, { flex: 1, marginRight: 10 }]}>
              <Text style={styles.label}>First Name *</Text>
              <View style={styles.inputWrapper}>
                <TextInput
                  style={styles.input}
                  placeholder="First"
                  placeholderTextColor="#475569"
                  value={firstName}
                  onChangeText={setFirstName}
                />
              </View>
            </View>
            <View style={[styles.formGroup, { flex: 1 }]}>
              <Text style={styles.label}>Last Name *</Text>
              <View style={styles.inputWrapper}>
                <TextInput
                  style={styles.input}
                  placeholder="Last"
                  placeholderTextColor="#475569"
                  value={lastName}
                  onChangeText={setLastName}
                />
              </View>
            </View>
          </View>

          {/* Company */}
          <View style={styles.formGroup}>
            <Text style={styles.label}>Company Name *</Text>
            <View style={styles.inputWrapper}>
              <Building color="#94a3b8" size={20} style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                placeholder="Company Name LLC"
                placeholderTextColor="#475569"
                value={companyName}
                onChangeText={setCompanyName}
              />
            </View>
          </View>

          {/* Password */}
          <View style={styles.formGroup}>
            <Text style={styles.label}>Password *</Text>
            <View style={styles.inputWrapper}>
              <Lock color="#94a3b8" size={20} style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                placeholder="Choose password"
                placeholderTextColor="#475569"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoCapitalize="none"
              />
            </View>
            <PasswordStrength password={password} />
          </View>

          {/* Confirm Password */}
          <View style={styles.formGroup}>
            <Text style={styles.label}>Confirm Password *</Text>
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

          <TouchableOpacity style={styles.submitBtn} onPress={handleSignup} disabled={loading}>
            {loading ? <ActivityIndicator color="#ffffff" /> : <Text style={styles.submitBtnText}>Create Account</Text>}
          </TouchableOpacity>
        </View>
      )}

      {/* Footer */}
      <View style={styles.footer}>
        <View style={styles.footerRow}>
          <Text style={styles.footerText}>Already have an account? </Text>
          <TouchableOpacity onPress={onNavigateToLogin}>
            <Text style={styles.linkText}>Sign In</Text>
          </TouchableOpacity>
        </View>
      </View>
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
  row: {
    flexDirection: 'row',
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
  },
  submitBtnText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  existsCard: {
    alignItems: 'center',
  },
  existsText: {
    color: '#cbd5e1',
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 20,
  },
  existsActions: {
    flexDirection: 'row',
    gap: 12,
  },
  inlineBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  inlineBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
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
  footerRow: {
    flexDirection: 'row',
  },
  footerText: {
    color: '#94a3b8',
    fontSize: 14,
  },
  linkText: {
    color: '#8b5cf6',
    fontSize: 14,
    fontWeight: '600',
  },
});

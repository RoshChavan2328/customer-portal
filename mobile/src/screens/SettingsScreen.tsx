import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { ArrowLeft, User, Mail, ShieldAlert } from 'lucide-react-native';
import ScreenWrapper from '../components/ScreenWrapper';
import { accountApi } from '../services/api';
import { ContactProfile } from '../types';

interface SettingsScreenProps {
  onBack: () => void;
}

export default function SettingsScreen({ onBack }: SettingsScreenProps) {
  const [profile, setProfile] = useState<ContactProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Form states
  const [alternateEmail, setAlternateEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [submittingEmail, setSubmittingEmail] = useState(false);
  const [submittingOtp, setSubmittingOtp] = useState(false);

  const fetchProfile = async () => {
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      const data = await accountApi.getMe();
      setProfile(data.contact);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to retrieve profile details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, []);

  const handleAddAlternateEmail = async () => {
    if (!alternateEmail) {
      setError('Please enter a valid email address.');
      return;
    }
    if (alternateEmail === profile?.email) {
      setError('Alternate email cannot be the same as your primary email.');
      return;
    }

    setSubmittingEmail(true);
    setError('');
    setSuccess('');

    try {
      await accountApi.addAlternateEmail(alternateEmail);
      setSuccess('Verification OTP sent to new alternate email.');
      await fetchProfile(); // Reload to show pending email state
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to request alternate email.');
    } finally {
      setSubmittingEmail(false);
    }
  };

  const handleConfirmOTP = async () => {
    if (!otp || otp.length < 6) {
      setError('Please enter the 6-digit confirmation code.');
      return;
    }

    setSubmittingOtp(true);
    setError('');
    setSuccess('');

    try {
      await accountApi.confirmAlternateEmail(otp);
      setSuccess('Alternate email successfully confirmed!');
      setOtp('');
      await fetchProfile(); // Reload verified profile details
    } catch (err: any) {
      setError(err.response?.data?.error || 'Verification failed. Incorrect OTP.');
    } finally {
      setSubmittingOtp(false);
    }
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack}>
          <ArrowLeft color="#f8fafc" size={20} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Account Settings</Text>
        <View style={{ width: 40 }} />
      </View>

      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#8b5cf6" />
        </View>
      ) : (
        <ScreenWrapper scrollable={true}>
          {error ? (
            <View style={styles.errorCard}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          {success ? (
            <View style={styles.successCard}>
              <Text style={styles.successText}>{success}</Text>
            </View>
          ) : null}

          {/* Profile overview */}
          <View style={styles.card}>
            <View style={styles.sectionHeader}>
              <User color="#8b5cf6" size={20} />
              <Text style={styles.sectionTitle}>Profile Details</Text>
            </View>
            <View style={styles.profileRow}>
              <Text style={styles.label}>Full Name</Text>
              <Text style={styles.value}>{profile?.name}</Text>
            </View>
            <View style={styles.profileRow}>
              <Text style={styles.label}>Primary Email</Text>
              <Text style={styles.value}>{profile?.email}</Text>
            </View>
          </View>

          {/* Recovery Email Section */}
          <View style={styles.card}>
            <View style={styles.sectionHeader}>
              <Mail color="#8b5cf6" size={20} />
              <Text style={styles.sectionTitle}>Account Recovery Email</Text>
            </View>

            {/* Current Active Alternate Email */}
            {profile?.alternateEmail ? (
              <View style={styles.alternateEmailRow}>
                <Text style={styles.recoveryLabel}>Recovery Address (Masked):</Text>
                <Text style={styles.recoveryValue}>{profile.alternateEmail}</Text>
              </View>
            ) : (
              <Text style={styles.infoText}>
                No recovery email configured. Setting one is highly recommended to recover your password.
              </Text>
            )}

            {/* Pending Alternate Email verification */}
            {profile?.pendingAlternateEmail ? (
              <View style={styles.pendingContainer}>
                <View style={styles.pendingHeader}>
                  <ShieldAlert color="#eab308" size={16} />
                  <Text style={styles.pendingTitle}>Pending Confirmation</Text>
                </View>
                <Text style={styles.pendingInfo}>
                  Enter the 6-digit verification code sent to: {profile.pendingAlternateEmail}
                </Text>
                <TextInput
                  style={styles.otpInput}
                  placeholder="------"
                  placeholderTextColor="#475569"
                  maxLength={6}
                  keyboardType="numeric"
                  value={otp}
                  onChangeText={setOtp}
                  textAlign="center"
                />
                <TouchableOpacity
                  style={styles.otpBtn}
                  onPress={handleConfirmOTP}
                  disabled={submittingOtp}
                >
                  {submittingOtp ? (
                    <ActivityIndicator color="#ffffff" />
                  ) : (
                    <Text style={styles.otpBtnText}>Confirm Code</Text>
                  )}
                </TouchableOpacity>
              </View>
            ) : (
              /* Add new Alternate Email Form */
              <View style={styles.emailForm}>
                <Text style={styles.label}>Add / Change Recovery Email</Text>
                <View style={styles.inputWrapper}>
                  <Mail color="#94a3b8" size={20} style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    placeholder="alternate@domain.com"
                    placeholderTextColor="#475569"
                    value={alternateEmail}
                    onChangeText={setAlternateEmail}
                    autoCapitalize="none"
                    keyboardType="email-address"
                  />
                </View>
                <TouchableOpacity
                  style={styles.submitBtn}
                  onPress={handleAddAlternateEmail}
                  disabled={submittingEmail}
                >
                  {submittingEmail ? (
                    <ActivityIndicator color="#ffffff" />
                  ) : (
                    <Text style={styles.submitBtnText}>Request Verification</Text>
                  )}
                </TouchableOpacity>
              </View>
            )}
          </View>
        </ScreenWrapper>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0a0f',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 60,
    paddingBottom: 15,
    borderBottomWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    backgroundColor: 'rgba(10, 10, 15, 0.95)',
  },
  backBtn: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#f8fafc',
  },
  card: {
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
    width: '100%',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 10,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#f8fafc',
  },
  profileRow: {
    marginBottom: 14,
  },
  label: {
    fontSize: 12,
    color: '#64748b',
    marginBottom: 4,
  },
  value: {
    fontSize: 15,
    color: '#cbd5e1',
    fontWeight: '500',
  },
  infoText: {
    color: '#64748b',
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 16,
  },
  alternateEmailRow: {
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 10,
    padding: 12,
    marginBottom: 16,
  },
  recoveryLabel: {
    fontSize: 12,
    color: '#64748b',
    marginBottom: 2,
  },
  recoveryValue: {
    fontSize: 14,
    color: '#cbd5e1',
    fontWeight: '600',
  },
  emailForm: {
    marginTop: 10,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 12,
    paddingHorizontal: 12,
    marginBottom: 12,
  },
  inputIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    color: '#f8fafc',
    fontSize: 14,
    paddingVertical: 12,
  },
  submitBtn: {
    backgroundColor: '#7c3aed',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    width: '100%',
  },
  submitBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '600',
  },
  pendingContainer: {
    backgroundColor: 'rgba(234, 179, 8, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(234, 179, 8, 0.15)',
    borderRadius: 12,
    padding: 16,
    marginTop: 10,
  },
  pendingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  pendingTitle: {
    color: '#eab308',
    fontSize: 14,
    fontWeight: '700',
  },
  pendingInfo: {
    color: '#cbd5e1',
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 12,
  },
  otpInput: {
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 10,
    color: '#f8fafc',
    fontSize: 18,
    fontWeight: '700',
    paddingVertical: 10,
    marginBottom: 12,
    letterSpacing: 4,
  },
  otpBtn: {
    backgroundColor: '#eab308',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  otpBtnText: {
    color: '#0f172a',
    fontSize: 14,
    fontWeight: '700',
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
  successCard: {
    backgroundColor: 'rgba(34, 197, 94, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.2)',
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
    width: '100%',
  },
  successText: {
    color: '#22c55e',
    fontSize: 14,
    textAlign: 'center',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 30,
  },
});

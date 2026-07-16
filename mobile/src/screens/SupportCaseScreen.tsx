import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { ArrowLeft, MessageSquare, ShieldAlert } from 'lucide-react-native';
import ScreenWrapper from '../components/ScreenWrapper';
import { supportApi } from '../services/api';

interface SupportCaseScreenProps {
  onBack: () => void;
}

export default function SupportCaseScreen({ onBack }: SupportCaseScreenProps) {
  const [identifier, setIdentifier] = useState('');
  const [description, setDescription] = useState('');
  const [subcategory, setSubcategory] = useState<'No Email Access' | 'Suspected Account Takeover' | 'Duplicate Account'>('No Email Access');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Success state
  const [caseNumber, setCaseNumber] = useState('');

  const handleSubmit = async () => {
    if (!identifier || !description) {
      setError('Please fill in all required fields.');
      return;
    }
    if (description.length < 10) {
      setError('Please provide a detailed description (minimum 10 characters).');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const data = await supportApi.createCase({
        identifier,
        description,
        subcategory,
      });
      setCaseNumber(data.caseNumber);
    } catch (err: any) {
      setError(
        err.response?.data?.error || 'Failed to submit support case. Try again later.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack}>
          <ArrowLeft color="#f8fafc" size={20} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Contact Support</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScreenWrapper scrollable={true}>
        {caseNumber ? (
          /* SUCCESS STATE */
          <View style={styles.successCard}>
            <ShieldAlert color="#22c55e" size={40} style={styles.successIcon} />
            <Text style={styles.successTitle}>Support Case Submitted</Text>
            <Text style={styles.caseNumberText}>Case #{caseNumber}</Text>
            <Text style={styles.successSubtitle}>
              An agent has been assigned to your recovery request. You will be contacted shortly via your provided contact details.
            </Text>
            <TouchableOpacity style={styles.submitBtn} onPress={onBack}>
              <Text style={styles.submitBtnText}>Return to Sign In</Text>
            </TouchableOpacity>
          </View>
        ) : (
          /* FORM STATE */
          <View>
            <Text style={styles.introText}>
              Unable to sign in or recover your account? Fill out the recovery form below and our agents will manually verify your identity.
            </Text>

            {error ? (
              <View style={styles.errorCard}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            <View style={styles.formCard}>
              {/* Identifier */}
              <View style={styles.formGroup}>
                <Text style={styles.label}>Email Address or Phone *</Text>
                <View style={styles.inputWrapper}>
                  <TextInput
                    style={styles.input}
                    placeholder="Enter associated email/phone"
                    placeholderTextColor="#475569"
                    value={identifier}
                    onChangeText={setIdentifier}
                    autoCapitalize="none"
                  />
                </View>
              </View>

              {/* Custom subcategory selector */}
              <View style={styles.formGroup}>
                <Text style={styles.label}>Support Category *</Text>
                <View style={styles.pickerContainer}>
                  {(
                    ['No Email Access', 'Suspected Account Takeover', 'Duplicate Account'] as const
                  ).map((val) => (
                    <TouchableOpacity
                      key={val}
                      style={[
                        styles.pickerOption,
                        subcategory === val ? styles.pickerOptionActive : null,
                      ]}
                      onPress={() => setSubcategory(val)}
                    >
                      <Text
                        style={[
                          styles.pickerOptionText,
                          subcategory === val ? styles.pickerOptionTextActive : null,
                        ]}
                      >
                        {val}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Description */}
              <View style={styles.formGroup}>
                <Text style={styles.label}>Detailed Description *</Text>
                <View style={[styles.inputWrapper, { alignItems: 'flex-start' }]}>
                  <TextInput
                    style={[styles.input, styles.textArea]}
                    placeholder="Provide details for manual verification (e.g. your full name, company name, recent order numbers, billing addresses)."
                    placeholderTextColor="#475569"
                    multiline
                    numberOfLines={6}
                    value={description}
                    onChangeText={setDescription}
                    textAlignVertical="top"
                  />
                </View>
              </View>

              {/* Submit */}
              <TouchableOpacity
                style={styles.submitBtn}
                onPress={handleSubmit}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <View style={styles.submitRow}>
                    <MessageSquare color="#ffffff" size={18} style={{ marginRight: 8 }} />
                    <Text style={styles.submitBtnText}>Submit Recovery Case</Text>
                  </View>
                )}
              </TouchableOpacity>
            </View>
          </View>
        )}
      </ScreenWrapper>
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
  introText: {
    color: '#94a3b8',
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 20,
    textAlign: 'center',
    paddingHorizontal: 10,
  },
  formCard: {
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
  input: {
    flex: 1,
    color: '#f8fafc',
    fontSize: 14,
    paddingVertical: 12,
  },
  textArea: {
    height: 120,
    paddingTop: 12,
  },
  pickerContainer: {
    flexDirection: 'column',
    gap: 8,
  },
  pickerOption: {
    padding: 14,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  pickerOptionActive: {
    borderColor: '#8b5cf6',
    backgroundColor: 'rgba(139, 92, 246, 0.1)',
  },
  pickerOptionText: {
    color: '#cbd5e1',
    fontSize: 14,
  },
  pickerOptionTextActive: {
    color: '#c084fc',
    fontWeight: '600',
  },
  submitBtn: {
    backgroundColor: '#7c3aed',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    width: '100%',
  },
  submitRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  submitBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '600',
  },
  successCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 16,
    padding: 30,
    alignItems: 'center',
    marginTop: 20,
  },
  successIcon: {
    marginBottom: 16,
  },
  successTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#22c55e',
    marginBottom: 8,
  },
  caseNumberText: {
    fontSize: 24,
    fontWeight: '800',
    color: '#f8fafc',
    marginBottom: 16,
  },
  successSubtitle: {
    fontSize: 14,
    color: '#cbd5e1',
    textAlign: 'center',
    lineHeight: 20,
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
});

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

interface PasswordStrengthProps {
  password?: string;
}

export default function PasswordStrength({ password = '' }: PasswordStrengthProps) {
  if (!password) return null;

  let score = 0;
  if (password.length >= 8) score++;
  if (/[A-Z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++; // Special char bonus

  let label = 'Weak';
  let color = '#ef4444'; // Red
  let filledBars = 1;

  if (score === 2) {
    label = 'Fair';
    color = '#f97316'; // Orange
    filledBars = 2;
  } else if (score === 3) {
    label = 'Strong';
    color = '#eab308'; // Yellow
    filledBars = 3;
  } else if (score >= 4) {
    label = 'Very Strong';
    color = '#22c55e'; // Green
    filledBars = 4;
  }

  return (
    <View style={styles.container}>
      <View style={styles.barRow}>
        {Array.from({ length: 4 }).map((_, i) => (
          <View
            key={i}
            style={[
              styles.bar,
              {
                backgroundColor: i < filledBars ? color : 'rgba(255,255,255,0.1)',
              },
            ]}
          />
        ))}
      </View>
      <Text style={[styles.labelText, { color }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: 8,
    width: '100%',
  },
  barRow: {
    flexDirection: 'row',
    gap: 4,
    height: 4,
    width: '100%',
    marginBottom: 6,
  },
  bar: {
    flex: 1,
    borderRadius: 2,
  },
  labelText: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'right',
  },
});

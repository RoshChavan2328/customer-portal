import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

interface StatusBadgeProps {
  status: string;
}

export default function StatusBadge({ status }: StatusBadgeProps) {
  let color = '#94a3b8'; // default slate-400
  let bg = 'rgba(148, 163, 184, 0.1)';

  const normalized = status.toLowerCase();

  if (normalized === 'activated' || normalized === 'active' || normalized === 'delivered') {
    color = '#22c55e'; // green-500
    bg = 'rgba(34, 197, 94, 0.1)';
  } else if (normalized === 'draft' || normalized === 'pending') {
    color = '#3b82f6'; // blue-500
    bg = 'rgba(59, 130, 246, 0.1)';
  } else if (normalized === 'suspended' || normalized === 'warning') {
    color = '#f59e0b'; // amber-500
    bg = 'rgba(245, 158, 11, 0.1)';
  } else if (normalized === 'cancelled' || normalized === 'rejected') {
    color = '#ef4444'; // red-500
    bg = 'rgba(239, 68, 68, 0.1)';
  }

  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={[styles.text, { color }]}>{status}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    alignSelf: 'flex-start',
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  text: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
});

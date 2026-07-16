import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { ArrowLeft, Calendar, DollarSign, Tag } from 'lucide-react-native';
import StatusBadge from '../components/StatusBadge';
import { ordersApi } from '../services/api';
import { OrderDetail, OrderItem } from '../types';

interface OrderDetailScreenProps {
  orderId: string;
  onBack: () => void;
}

export default function OrderDetailScreen({
  orderId,
  onBack,
}: OrderDetailScreenProps) {
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchOrderDetail = async () => {
      setLoading(true);
      setError('');
      try {
        const data = await ordersApi.getById(orderId);
        setOrder(data.order);
      } catch (err: any) {
        setError(
          err.response?.data?.error || 'Failed to retrieve order details.'
        );
      } finally {
        setLoading(false);
      }
    };

    fetchOrderDetail();
  }, [orderId]);

  const formatDate = (dateStr: string) => {
    if (!dateStr) return '';
    try {
      const date = new Date(dateStr);
      return date.toLocaleDateString(undefined, {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return dateStr;
    }
  };

  const renderItem = ({ item }: { item: any }) => {
    const qty = item.quantity ?? 1;
    const price = item.unitPrice ?? 0;
    const lineTotal = qty * price;

    return (
      <View style={styles.itemRow}>
        <View style={styles.itemMeta}>
          <Text style={styles.itemName}>{item.productName || 'Line Item'}</Text>
          <Text style={styles.itemSubText}>
            Qty {qty} × ${price.toLocaleString(undefined, { minimumFractionDigits: 2 })}
          </Text>
        </View>
        <Text style={styles.itemTotal}>
          ${lineTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}
        </Text>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack}>
          <ArrowLeft color="#f8fafc" size={20} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Order Details</Text>
        <View style={{ width: 40 }} /> {/* balance spacing */}
      </View>

      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#8b5cf6" />
        </View>
      ) : error || !order ? (
        <View style={styles.centerContainer}>
          <Text style={styles.errorText}>{error || 'Order detail not found.'}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={onBack}>
            <Text style={styles.retryText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={order.lineItems}
          keyExtractor={(item, index) => item.id || String(index)}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={
            <View style={styles.summaryCard}>
              <View style={styles.summaryHeader}>
                <Text style={styles.orderNumber}>Order #{order.orderNumber}</Text>
                <StatusBadge status={order.status} />
              </View>

              <View style={styles.divider} />

              <View style={styles.detailRow}>
                <Calendar color="#64748b" size={16} style={styles.detailIcon} />
                <View>
                  <Text style={styles.detailLabel}>Date Placed</Text>
                  <Text style={styles.detailValue}>{formatDate(order.createdDate)}</Text>
                </View>
              </View>

              <View style={styles.detailRow}>
                <DollarSign color="#64748b" size={16} style={styles.detailIcon} />
                <View>
                  <Text style={styles.detailLabel}>Total Amount</Text>
                  <Text style={styles.detailValue}>
                    ${order.totalAmount?.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </Text>
                </View>
              </View>

              <View style={styles.detailRow}>
                <Tag color="#64748b" size={16} style={styles.detailIcon} />
                <View>
                  <Text style={styles.detailLabel}>Account Reference ID</Text>
                  <Text style={styles.detailValue}>{order.accountId}</Text>
                </View>
              </View>
            </View>
          }
          ListFooterComponent={
            <View style={styles.footerContainer}>
              <View style={styles.divider} />
              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>Total</Text>
                <Text style={styles.totalVal}>
                  ${order.totalAmount?.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </Text>
              </View>
            </View>
          }
        />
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
  listContent: {
    padding: 20,
  },
  summaryCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
  },
  summaryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  orderNumber: {
    fontSize: 18,
    fontWeight: '800',
    color: '#f8fafc',
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    marginVertical: 16,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  detailIcon: {
    marginRight: 12,
  },
  detailLabel: {
    fontSize: 12,
    color: '#64748b',
    marginBottom: 2,
  },
  detailValue: {
    fontSize: 14,
    color: '#cbd5e1',
    fontWeight: '500',
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.01)',
    borderBottomWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.04)',
    paddingVertical: 14,
    paddingHorizontal: 8,
  },
  itemMeta: {
    flex: 1,
    marginRight: 16,
  },
  itemName: {
    color: '#f8fafc',
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 4,
  },
  itemSubText: {
    color: '#64748b',
    fontSize: 13,
  },
  itemTotal: {
    color: '#f8fafc',
    fontSize: 15,
    fontWeight: '700',
  },
  footerContainer: {
    marginTop: 10,
    marginBottom: 40,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  totalLabel: {
    fontSize: 16,
    color: '#94a3b8',
    fontWeight: '600',
  },
  totalVal: {
    fontSize: 20,
    color: '#f8fafc',
    fontWeight: '800',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 30,
  },
  errorText: {
    color: '#ef4444',
    fontSize: 15,
    textAlign: 'center',
    marginBottom: 20,
  },
  retryBtn: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 8,
    backgroundColor: '#7c3aed',
  },
  retryText: {
    color: '#ffffff',
    fontWeight: '600',
  },
});

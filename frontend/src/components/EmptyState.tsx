import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COULEURS } from '../constants/colors';
import { Traduction } from '../constants/translations';

interface EmptyStateProps {
  t: Traduction;
  onSelectExample: (text: string) => void;
}

export default function EmptyState({ t, onSelectExample }: EmptyStateProps) {
  const examples = [t.example1, t.example2, t.example3, t.example4];

  return (
    <View style={styles.emptyState}>
      <View style={styles.emptyIcon}>
        <Ionicons name="sparkles" size={48} color={COULEURS.violet} />
      </View>
      <Text style={styles.emptyTitle}>{t.aiTitle}</Text>
      <Text style={styles.emptySubtitle}>{t.aiSubtitle}</Text>

      <View style={styles.examplesCard}>
        <Text style={styles.examplesTitle}>{t.trySaying}</Text>
        {examples.map((ex, i) => (
          <TouchableOpacity
            key={i}
            style={[styles.exampleRow, i === examples.length - 1 && styles.exampleRowLast]}
            onPress={() => onSelectExample(ex.replace(/"/g, ''))}
          >
            <Ionicons name="chatbubble-outline" size={14} color={COULEURS.violet} />
            <Text style={styles.exampleText}>{ex}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  emptyState: {
    alignItems: 'center',
    paddingVertical: 40,
    paddingHorizontal: 24,
  },
  emptyIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: COULEURS.fondSecondaire,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: COULEURS.textePrincipal,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    color: COULEURS.texteSecondaire,
    marginBottom: 24,
  },
  examplesCard: {
    width: '100%',
    backgroundColor: COULEURS.fondSecondaire,
    borderRadius: 16,
    padding: 16,
  },
  examplesTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: COULEURS.violet,
    marginBottom: 12,
  },
  exampleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COULEURS.bordure,
  },
  exampleRowLast: {
    borderBottomWidth: 0,
  },
  exampleText: {
    fontSize: 14,
    color: COULEURS.textePrincipal,
    flex: 1,
  },
});

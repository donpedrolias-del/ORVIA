import React from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COULEURS } from '../constants/colors';
import { Langue } from '../constants/translations';

export type ActiveSection = 'none' | 'conduite' | 'parking' | 'sortir' | 'journee';

interface QuickActionsProps {
  langue: Langue;
  activeSection: ActiveSection;
  onSelect: (section: ActiveSection) => void;
}

export default function QuickActions({ langue, activeSection, onSelect }: QuickActionsProps) {
  const actions = [
    {
      id: 'conduite' as ActiveSection,
      icon: 'car-sport',
      label: langue === 'fr' ? 'Conduite' : 'Driving',
      color: COULEURS.rouge,
    },
    {
      id: 'parking' as ActiveSection,
      icon: 'car',
      label: langue === 'fr' ? 'Parking' : 'Parking',
      color: COULEURS.bleu,
    },
    {
      id: 'sortir' as ActiveSection,
      icon: 'compass',
      label: langue === 'fr' ? 'Explorer' : 'Explore',
      color: COULEURS.violet,
    },
    {
      id: 'journee' as ActiveSection,
      icon: 'navigate-circle',
      label: langue === 'fr' ? 'Itinéraire' : 'Route',
      color: COULEURS.vert,
    },
  ];

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.scrollContent}
      style={styles.container}
    >
      {actions.map((action) => {
        const isActive = activeSection === action.id;
        return (
          <TouchableOpacity
            key={action.id}
            style={[
              styles.chip,
              isActive && { backgroundColor: action.color, borderColor: action.color },
            ]}
            onPress={() => onSelect(isActive ? 'none' : action.id)}
            activeOpacity={0.7}
          >
            <Ionicons
              name={action.icon as any}
              size={16}
              color={isActive ? '#fff' : action.color}
            />
            <Text style={[styles.chipLabel, isActive && { color: '#fff' }]}>
              {action.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    maxHeight: 44,
  },
  scrollContent: {
    paddingHorizontal: 12,
    gap: 8,
    alignItems: 'center',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: COULEURS.fondPrincipal + 'DD',
    borderRadius: 20,
    gap: 6,
    borderWidth: 1.5,
    borderColor: COULEURS.bordure,
  },
  chipLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: COULEURS.textePrincipal,
  },
});

import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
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
      desc: langue === 'fr' ? 'Assistant route' : 'Road assistant',
      color: COULEURS.rouge,
    },
    {
      id: 'parking' as ActiveSection,
      icon: 'car',
      label: langue === 'fr' ? 'Parking' : 'Parking',
      desc: langue === 'fr' ? 'Trouver une place' : 'Find a spot',
      color: COULEURS.bleu,
    },
    {
      id: 'sortir' as ActiveSection,
      icon: 'compass',
      label: langue === 'fr' ? 'Explorer' : 'Explore',
      desc: langue === 'fr' ? 'Lieux & sorties' : 'Places & outings',
      color: COULEURS.violet,
    },
    {
      id: 'journee' as ActiveSection,
      icon: 'map',
      label: langue === 'fr' ? 'Itinéraire' : 'Route',
      desc: langue === 'fr' ? 'Planifier un trajet' : 'Plan a trip',
      color: COULEURS.vert,
    },
  ];

  return (
    <View style={styles.container}>
      <View style={styles.grid}>
        {actions.map((action) => {
          const isActive = activeSection === action.id;
          return (
            <TouchableOpacity
              key={action.id}
              style={[
                styles.actionCard,
                isActive && { borderColor: action.color, borderWidth: 2 },
              ]}
              onPress={() => onSelect(isActive ? 'none' : action.id)}
              activeOpacity={0.7}
            >
              <View style={[styles.iconCircle, { backgroundColor: action.color + '20' }]}>  
                <Ionicons name={action.icon as any} size={22} color={action.color} />
              </View>
              <Text style={styles.actionLabel}>{action.label}</Text>
              <Text style={styles.actionDesc}>{action.desc}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 8,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  actionCard: {
    width: '48%',
    flexGrow: 1,
    flexBasis: '45%',
    backgroundColor: COULEURS.fondSecondaire,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: COULEURS.bordure,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  actionLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: COULEURS.textePrincipal,
    marginBottom: 2,
  },
  actionDesc: {
    fontSize: 11,
    color: COULEURS.texteSecondaire,
  },
});

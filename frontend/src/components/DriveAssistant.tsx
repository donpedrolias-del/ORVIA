import React from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COULEURS } from '../constants/colors';
import { Langue } from '../constants/translations';

interface DriveAssistantProps {
  langue: Langue;
  onSelectMode: (query: string) => void;
}

export default function DriveAssistant({ langue, onSelectMode }: DriveAssistantProps) {
  const modesConduite = [
    { id: 'trafic', icon: 'analytics', label: langue === 'fr' ? 'Trafic' : 'Traffic', query: langue === 'fr' ? 'Y a des embouteillages dans mon secteur?' : 'Any traffic jams in my area?' },
    { id: 'essence', icon: 'flame', label: langue === 'fr' ? 'Essence €' : 'Cheap Fuel', query: langue === 'fr' ? 'Trouve une station essence pas chère près de moi' : 'Find a cheap gas station near me' },
    { id: 'voyage', icon: 'map', label: langue === 'fr' ? 'Voyage' : 'Trip', query: langue === 'fr' ? 'Je fais un long trajet, donne-moi tes conseils' : 'I have a long trip, give me your advice' },
    { id: 'eco', icon: 'leaf', label: langue === 'fr' ? 'Éco' : 'Eco', query: langue === 'fr' ? 'Comment économiser du carburant?' : 'How to save fuel?' },
    { id: 'nuit', icon: 'moon', label: langue === 'fr' ? 'Nuit' : 'Night', query: langue === 'fr' ? 'Je conduis de nuit, tes conseils?' : 'I\'m driving at night, your advice?' },
    { id: 'code', icon: 'book', label: langue === 'fr' ? 'Code' : 'Rules', query: langue === 'fr' ? 'Quiz code de la route' : 'Driving rules quiz' },
    { id: 'pays', icon: 'globe', label: langue === 'fr' ? 'Pays' : 'Country', query: langue === 'fr' ? 'Quelles sont les règles de conduite dans ce pays?' : 'What are the driving rules in this country?' },
    { id: 'covoit', icon: 'people', label: langue === 'fr' ? 'Covoit' : 'Carpool', query: langue === 'fr' ? 'Je veux faire du covoiturage' : 'I want to carpool' },
    { id: 'parking', icon: 'car', label: langue === 'fr' ? 'Parking' : 'Parking', query: langue === 'fr' ? 'Trouve-moi un parking à proximité' : 'Find me parking nearby' },
  ];

  return (
    <View style={styles.conduiteSection}>
      <Text style={styles.conduiteSectionTitle}>
        {langue === 'fr' ? '🚗 Assistant Conduite' : '🚗 Driving Assistant'}
      </Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {modesConduite.map((mode) => (
          <TouchableOpacity
            key={mode.id}
            style={styles.conduiteChip}
            onPress={() => onSelectMode(mode.query)}
          >
            <Ionicons name={mode.icon as any} size={14} color={COULEURS.rouge} />
            <Text style={styles.conduiteChipText}>{mode.label}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  conduiteSection: {
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  conduiteSectionTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: COULEURS.rouge,
    marginBottom: 8,
  },
  scrollContent: {
    gap: 8,
  },
  conduiteChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: COULEURS.fondSecondaire,
    borderRadius: 16,
    gap: 4,
    borderWidth: 1,
    borderColor: COULEURS.rouge,
  },
  conduiteChipText: {
    color: COULEURS.textePrincipal,
    fontSize: 11,
    fontWeight: '500',
  },
});

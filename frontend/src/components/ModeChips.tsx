import React from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COULEURS } from '../constants/colors';
import { Langue } from '../constants/translations';

interface ModeItem {
  id: string;
  icon: string;
  label: string;
  query: string;
  color: string;
}

interface ModeChipsProps {
  langue: Langue;
  onSelectMode: (query: string) => void;
}

export default function ModeChips({ langue, onSelectMode }: ModeChipsProps) {
  const modesVie: ModeItem[] = [
    {
      id: 'conduite',
      icon: 'car-sport',
      label: langue === 'fr' ? 'Conduite' : 'Driving',
      query: langue === 'fr' ? 'Aide-moi à conduire' : 'Help me drive',
      color: COULEURS.rouge,
    },
    {
      id: 'sortir',
      icon: 'moon',
      label: langue === 'fr' ? 'Sortir' : 'Go out',
      query: langue === 'fr' ? 'Je veux sortir ce soir, propose-moi des bars et restaurants populaires' : 'I want to go out tonight, suggest popular bars and restaurants',
      color: COULEURS.violet,
    },
    {
      id: 'plan',
      icon: 'calendar',
      label: langue === 'fr' ? 'Ma journée' : 'My day',
      query: langue === 'fr' ? 'Plan ma journée idéale avec café, restaurant et activités' : 'Plan my ideal day with coffee, restaurant and activities',
      color: COULEURS.bleu,
    },
    {
      id: 'creator',
      icon: 'camera',
      label: langue === 'fr' ? 'Créateur' : 'Creator',
      query: langue === 'fr' ? 'Je veux faire un shooting photo, trouve-moi les meilleurs spots' : 'I want to do a photoshoot, find me the best spots',
      color: COULEURS.rose,
    },
    {
      id: 'detente',
      icon: 'leaf',
      label: langue === 'fr' ? 'Détente' : 'Relax',
      query: langue === 'fr' ? 'Je veux me détendre, trouve un parc ou endroit calme' : 'I want to relax, find a park or quiet place',
      color: COULEURS.vert,
    },
    {
      id: 'urgence',
      icon: 'warning',
      label: langue === 'fr' ? 'Urgence' : 'Emergency',
      query: langue === 'fr' ? 'Urgence, aide-moi !' : 'Emergency, help me!',
      color: COULEURS.orange,
    },
  ];

  return (
    <View style={styles.modesContainer}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {modesVie.map((mode) => (
          <TouchableOpacity
            key={mode.id}
            style={[styles.modeChip, { borderColor: mode.color }]}
            onPress={() => onSelectMode(mode.query)}
          >
            <Ionicons name={mode.icon as any} size={16} color={mode.color} />
            <Text style={[styles.modeText, { color: mode.color }]}>{mode.label}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  modesContainer: {
    paddingBottom: 8,
  },
  scrollContent: {
    paddingHorizontal: 16,
    gap: 8,
  },
  modeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: COULEURS.fondSecondaire,
    borderRadius: 20,
    gap: 6,
    borderWidth: 1,
  },
  modeText: {
    fontSize: 13,
    fontWeight: '600',
  },
});

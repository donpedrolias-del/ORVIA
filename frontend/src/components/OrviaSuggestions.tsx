import React, { useMemo } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COULEURS } from '../constants/colors';
import { Langue } from '../constants/translations';

interface OrviaSuggestionsProps {
  langue: Langue;
  onSelectSuggestion: (query: string) => void;
}

interface Suggestion {
  id: string;
  emoji: string;
  title: string;
  query: string;
  color: string;
}

export default function OrviaSuggestions({ langue, onSelectSuggestion }: OrviaSuggestionsProps) {
  const suggestions = useMemo(() => {
    const hour = new Date().getHours();
    const all: Suggestion[] = [];

    if (langue === 'fr') {
      if (hour >= 6 && hour < 11) {
        all.push(
          { id: 'cafe', emoji: '☕', title: 'Café', query: 'Trouve un café sympa près de moi', color: COULEURS.orange },
          { id: 'boul', emoji: '🥐', title: 'Boulangerie', query: 'Trouve une boulangerie ouverte', color: COULEURS.rose },
        );
      } else if (hour >= 11 && hour < 14) {
        all.push(
          { id: 'dej', emoji: '🍽️', title: 'Déjeuner', query: 'Trouve un bon restaurant pour déjeuner', color: COULEURS.orange },
          { id: 'rap', emoji: '🥡', title: 'Rapide', query: 'Trouve un endroit pour manger rapidement', color: COULEURS.rouge },
        );
      } else if (hour >= 14 && hour < 18) {
        all.push(
          { id: 'parc', emoji: '🌳', title: 'Parc', query: 'Trouve un parc ou jardin à proximité', color: COULEURS.vert },
          { id: 'photo', emoji: '📸', title: 'Spot photo', query: 'Trouve un beau spot photo', color: COULEURS.rose },
        );
      } else if (hour >= 18 && hour < 22) {
        all.push(
          { id: 'diner', emoji: '🍷', title: 'Dîner', query: 'Trouve un restaurant pour dîner ce soir', color: COULEURS.violet },
          { id: 'bar', emoji: '🍹', title: 'Sortir', query: 'Trouve un bar sympa pour ce soir', color: COULEURS.rose },
        );
      } else {
        all.push(
          { id: 'nuit', emoji: '🌙', title: 'Nuit', query: 'Quels endroits sont ouverts tard le soir ?', color: COULEURS.violet },
          { id: 'taxi', emoji: '🚕', title: 'Rentrer', query: 'Comment rentrer chez moi en sécurité ?', color: COULEURS.orange },
        );
      }
      all.push(
        { id: 'parking', emoji: '🅿️', title: 'Parking', query: 'Trouve-moi un parking à proximité', color: COULEURS.bleu },
        { id: 'essence', emoji: '⛽', title: 'Essence', query: 'Trouve une station essence pas chère', color: COULEURS.rouge },
      );
    } else {
      if (hour >= 6 && hour < 11) {
        all.push(
          { id: 'cafe', emoji: '☕', title: 'Coffee', query: 'Find a nice café near me', color: COULEURS.orange },
          { id: 'bakery', emoji: '🥐', title: 'Bakery', query: 'Find an open bakery', color: COULEURS.rose },
        );
      } else if (hour >= 11 && hour < 14) {
        all.push(
          { id: 'lunch', emoji: '🍽️', title: 'Lunch', query: 'Find a good restaurant for lunch', color: COULEURS.orange },
          { id: 'quick', emoji: '🥡', title: 'Quick', query: 'Find a quick bite to eat', color: COULEURS.rouge },
        );
      } else if (hour >= 14 && hour < 18) {
        all.push(
          { id: 'park', emoji: '🌳', title: 'Park', query: 'Find a park or garden nearby', color: COULEURS.vert },
          { id: 'photo', emoji: '📸', title: 'Photo', query: 'Find a beautiful photo spot', color: COULEURS.rose },
        );
      } else if (hour >= 18 && hour < 22) {
        all.push(
          { id: 'dinner', emoji: '🍷', title: 'Dinner', query: 'Find a restaurant for dinner', color: COULEURS.violet },
          { id: 'bar', emoji: '🍹', title: 'Go out', query: 'Find a nice bar for tonight', color: COULEURS.rose },
        );
      } else {
        all.push(
          { id: 'night', emoji: '🌙', title: 'Night', query: 'Places open late at night?', color: COULEURS.violet },
          { id: 'taxi', emoji: '🚕', title: 'Home', query: 'How to get home safely?', color: COULEURS.orange },
        );
      }
      all.push(
        { id: 'parking', emoji: '🅿️', title: 'Parking', query: 'Find parking near me', color: COULEURS.bleu },
        { id: 'fuel', emoji: '⛽', title: 'Fuel', query: 'Find a cheap gas station', color: COULEURS.rouge },
      );
    }
    return all;
  }, [langue]);

  return (
    <View style={styles.container}>
      <View style={styles.titleRow}>
        <Ionicons name="sparkles" size={14} color={COULEURS.violet} />
        <Text style={styles.title}>
          {langue === 'fr' ? 'ORVIA te propose' : 'ORVIA suggests'}
        </Text>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.cardsRow}
      >
        {suggestions.map((s) => (
          <TouchableOpacity
            key={s.id}
            style={styles.card}
            onPress={() => onSelectSuggestion(s.query)}
            activeOpacity={0.7}
          >
            <Text style={styles.emoji}>{s.emoji}</Text>
            <Text style={styles.cardTitle}>{s.title}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingTop: 8,
    paddingBottom: 4,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
    paddingHorizontal: 16,
  },
  title: {
    fontSize: 13,
    fontWeight: '600',
    color: COULEURS.violet,
  },
  cardsRow: {
    paddingHorizontal: 12,
    gap: 8,
  },
  card: {
    alignItems: 'center',
    backgroundColor: COULEURS.fondSecondaire + 'E6',
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 16,
    gap: 4,
    minWidth: 72,
  },
  emoji: {
    fontSize: 24,
  },
  cardTitle: {
    fontSize: 11,
    fontWeight: '600',
    color: COULEURS.textePrincipal,
  },
});

import React, { useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COULEURS } from '../constants/colors';
import { Langue } from '../constants/translations';

interface OrviaSuggestionsProps {
  langue: Langue;
  onSelectSuggestion: (query: string) => void;
}

interface Suggestion {
  id: string;
  icon: string;
  emoji: string;
  title: string;
  subtitle: string;
  query: string;
  color: string;
}

export default function OrviaSuggestions({ langue, onSelectSuggestion }: OrviaSuggestionsProps) {
  const suggestions = useMemo(() => {
    const hour = new Date().getHours();
    const allSuggestions: Suggestion[] = [];

    if (langue === 'fr') {
      // Suggestions selon l'heure
      if (hour >= 6 && hour < 11) {
        allSuggestions.push(
          { id: 'cafe', icon: 'cafe', emoji: '☕', title: 'Café du matin', subtitle: 'Trouve un bon café près de toi', query: 'Trouve un café sympa près de moi', color: COULEURS.orange },
          { id: 'boulangerie', icon: 'restaurant', emoji: '🥐', title: 'Boulangerie', subtitle: 'Croissants frais à proximité', query: 'Trouve une boulangerie ouverte', color: COULEURS.rose },
        );
      } else if (hour >= 11 && hour < 14) {
        allSuggestions.push(
          { id: 'dejeuner', icon: 'restaurant', emoji: '🍽️', title: 'Déjeuner', subtitle: 'Restaurants autour de toi', query: 'Trouve un bon restaurant pour déjeuner', color: COULEURS.orange },
          { id: 'rapide', icon: 'fast-food', emoji: '🥡', title: 'Repas rapide', subtitle: 'Fast-food & sandwichs', query: 'Trouve un endroit pour manger rapidement', color: COULEURS.rouge },
        );
      } else if (hour >= 14 && hour < 18) {
        allSuggestions.push(
          { id: 'parc', icon: 'leaf', emoji: '🌳', title: 'Espace vert', subtitle: 'Parcs et jardins proches', query: 'Trouve un parc ou jardin à proximité', color: COULEURS.vert },
          { id: 'photo', icon: 'camera', emoji: '📸', title: 'Spot photo', subtitle: 'Meilleurs endroits pour des photos', query: 'Trouve un beau spot photo', color: COULEURS.rose },
        );
      } else if (hour >= 18 && hour < 22) {
        allSuggestions.push(
          { id: 'diner', icon: 'restaurant', emoji: '🍷', title: 'Dîner', subtitle: 'Restaurants pour ce soir', query: 'Trouve un restaurant pour dîner ce soir', color: COULEURS.violet },
          { id: 'bar', icon: 'wine', emoji: '🍹', title: 'Sortir', subtitle: 'Bars & ambiance', query: 'Trouve un bar sympa pour ce soir', color: COULEURS.rose },
        );
      } else {
        allSuggestions.push(
          { id: 'nuit', icon: 'moon', emoji: '🌙', title: 'Nuit', subtitle: 'Endroits ouverts tard', query: 'Quels endroits sont ouverts tard le soir ?', color: COULEURS.violet },
          { id: 'taxi', icon: 'car', emoji: '🚕', title: 'Rentrer', subtitle: 'Aide pour rentrer chez toi', query: 'Comment rentrer chez moi en sécurité ?', color: COULEURS.orange },
        );
      }

      // Suggestions permanentes liées aux maps
      allSuggestions.push(
        { id: 'parking', icon: 'car', emoji: '🅿️', title: 'Parking', subtitle: 'Places libres à proximité', query: 'Trouve-moi un parking à proximité', color: COULEURS.bleu },
        { id: 'essence', icon: 'flame', emoji: '⛽', title: 'Essence', subtitle: 'Station la moins chère', query: 'Trouve une station essence pas chère', color: COULEURS.rouge },
      );
    } else {
      // English suggestions
      if (hour >= 6 && hour < 11) {
        allSuggestions.push(
          { id: 'cafe', icon: 'cafe', emoji: '☕', title: 'Morning Coffee', subtitle: 'Find a café near you', query: 'Find a nice café near me', color: COULEURS.orange },
          { id: 'bakery', icon: 'restaurant', emoji: '🥐', title: 'Bakery', subtitle: 'Fresh pastries nearby', query: 'Find an open bakery', color: COULEURS.rose },
        );
      } else if (hour >= 11 && hour < 14) {
        allSuggestions.push(
          { id: 'lunch', icon: 'restaurant', emoji: '🍽️', title: 'Lunch', subtitle: 'Restaurants around you', query: 'Find a good restaurant for lunch', color: COULEURS.orange },
          { id: 'quick', icon: 'fast-food', emoji: '🥡', title: 'Quick bite', subtitle: 'Fast-food & sandwiches', query: 'Find a quick bite to eat', color: COULEURS.rouge },
        );
      } else if (hour >= 14 && hour < 18) {
        allSuggestions.push(
          { id: 'park', icon: 'leaf', emoji: '🌳', title: 'Green space', subtitle: 'Parks & gardens nearby', query: 'Find a park or garden nearby', color: COULEURS.vert },
          { id: 'photo', icon: 'camera', emoji: '📸', title: 'Photo spot', subtitle: 'Best places for photos', query: 'Find a beautiful photo spot', color: COULEURS.rose },
        );
      } else if (hour >= 18 && hour < 22) {
        allSuggestions.push(
          { id: 'dinner', icon: 'restaurant', emoji: '🍷', title: 'Dinner', subtitle: 'Restaurants for tonight', query: 'Find a restaurant for dinner tonight', color: COULEURS.violet },
          { id: 'bar', icon: 'wine', emoji: '🍹', title: 'Go out', subtitle: 'Bars & vibes', query: 'Find a nice bar for tonight', color: COULEURS.rose },
        );
      } else {
        allSuggestions.push(
          { id: 'night', icon: 'moon', emoji: '🌙', title: 'Late night', subtitle: 'Places open late', query: 'What places are open late at night?', color: COULEURS.violet },
          { id: 'taxi', icon: 'car', emoji: '🚕', title: 'Get home', subtitle: 'Help getting home safely', query: 'How to get home safely?', color: COULEURS.orange },
        );
      }

      allSuggestions.push(
        { id: 'parking', icon: 'car', emoji: '🅿️', title: 'Parking', subtitle: 'Available spots nearby', query: 'Find parking near me', color: COULEURS.bleu },
        { id: 'fuel', icon: 'flame', emoji: '⛽', title: 'Fuel', subtitle: 'Cheapest gas station', query: 'Find a cheap gas station', color: COULEURS.rouge },
      );
    }

    return allSuggestions;
  }, [langue]);

  return (
    <View style={styles.container}>
      <View style={styles.titleRow}>
        <Ionicons name="sparkles" size={16} color={COULEURS.violet} />
        <Text style={styles.title}>
          {langue === 'fr' ? 'ORVIA te propose' : 'ORVIA suggests'}
        </Text>
      </View>
      <View style={styles.grid}>
        {suggestions.map((s) => (
          <TouchableOpacity
            key={s.id}
            style={styles.card}
            onPress={() => onSelectSuggestion(s.query)}
            activeOpacity={0.7}
          >
            <Text style={styles.emoji}>{s.emoji}</Text>
            <View style={styles.cardTextContainer}>
              <Text style={styles.cardTitle}>{s.title}</Text>
              <Text style={styles.cardSubtitle} numberOfLines={1}>{s.subtitle}</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={COULEURS.texteSecondaire} />
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 12,
  },
  title: {
    fontSize: 14,
    fontWeight: '600',
    color: COULEURS.violet,
  },
  grid: {
    gap: 8,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COULEURS.fondSecondaire,
    borderRadius: 14,
    padding: 14,
    gap: 12,
  },
  emoji: {
    fontSize: 24,
  },
  cardTextContainer: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: COULEURS.textePrincipal,
  },
  cardSubtitle: {
    fontSize: 12,
    color: COULEURS.texteSecondaire,
    marginTop: 1,
  },
});

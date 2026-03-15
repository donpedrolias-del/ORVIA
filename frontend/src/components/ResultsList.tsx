import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COULEURS } from '../constants/colors';
import { Lieu } from '../types';

interface ResultsListProps {
  lieux: Lieu[];
  lieuSelectionne: Lieu | null;
  sectionTitle: string;
  onSelectLieu: (lieu: Lieu) => void;
  onAjouterFavori: (lieu: Lieu) => void;
}

const formaterDistance = (metres: number): string => {
  if (metres < 1000) return `${Math.round(metres)} m`;
  return `${(metres / 1000).toFixed(1)} km`;
};

export default function ResultsList({ lieux, lieuSelectionne, sectionTitle, onSelectLieu, onAjouterFavori }: ResultsListProps) {
  if (lieux.length === 0) return null;

  return (
    <View style={styles.resultsSection}>
      <Text style={styles.sectionTitle}>{sectionTitle}</Text>
      {lieux.map((lieu) => (
        <TouchableOpacity
          key={lieu.id}
          style={[
            styles.placeCard,
            lieuSelectionne?.id === lieu.id && styles.placeCardSelected,
          ]}
          onPress={() => onSelectLieu(lieu)}
        >
          <View style={styles.placeIcon}>
            <Ionicons name="location" size={20} color={COULEURS.violet} />
          </View>
          <View style={styles.placeInfo}>
            <Text style={styles.placeName}>{lieu.name}</Text>
            <Text style={styles.placeAddress} numberOfLines={1}>
              {lieu.display_name}
            </Text>
            {lieu.distance != null && (
              <Text style={styles.placeDistance}>
                {formaterDistance(lieu.distance)}
              </Text>
            )}
          </View>
          <View style={styles.placeActions}>
            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => onAjouterFavori(lieu)}
            >
              <Ionicons name="heart-outline" size={18} color={COULEURS.rouge} />
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionBtn, styles.goBtn]}
              onPress={() => onSelectLieu(lieu)}
            >
              <Ionicons name="navigate" size={18} color="#fff" />
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  resultsSection: {
    margin: 16,
    marginTop: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COULEURS.textePrincipal,
    marginBottom: 12,
  },
  placeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COULEURS.fondSecondaire,
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COULEURS.bordure,
  },
  placeCardSelected: {
    borderColor: COULEURS.violet,
    borderWidth: 2,
  },
  placeIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: COULEURS.fondCarte,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  placeInfo: {
    flex: 1,
  },
  placeName: {
    fontSize: 15,
    fontWeight: '600',
    color: COULEURS.textePrincipal,
    marginBottom: 2,
  },
  placeAddress: {
    fontSize: 12,
    color: COULEURS.texteSecondaire,
  },
  placeDistance: {
    fontSize: 13,
    color: COULEURS.violet,
    fontWeight: '500',
    marginTop: 4,
  },
  placeActions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COULEURS.fondCarte,
    justifyContent: 'center',
    alignItems: 'center',
  },
  goBtn: {
    backgroundColor: COULEURS.violet,
  },
});

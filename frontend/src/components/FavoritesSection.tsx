import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COULEURS } from '../constants/colors';
import { Lieu } from '../types';

interface FavoritesSectionProps {
  favoris: Lieu[];
  title: string;
  onNavigate: (lieu: Lieu) => void;
  onDelete: (id: string) => void;
}

export default function FavoritesSection({ favoris, title, onNavigate, onDelete }: FavoritesSectionProps) {
  if (favoris.length === 0) return null;

  return (
    <View style={styles.favoritesSection}>
      <View style={styles.titleRow}>
        <Ionicons name="heart" size={18} color={COULEURS.rouge} />
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      {favoris.map((fav) => (
        <TouchableOpacity
          key={fav.id}
          style={styles.favoriteCard}
          onPress={() => onNavigate(fav)}
        >
          <View style={styles.favIcon}>
            <Ionicons name="bookmark" size={16} color={COULEURS.violet} />
          </View>
          <Text style={styles.favoriteName} numberOfLines={1}>{fav.name}</Text>
          <TouchableOpacity onPress={() => onDelete(fav.id)} style={styles.deleteBtn}>
            <Ionicons name="close-circle" size={20} color={COULEURS.texteSecondaire} />
          </TouchableOpacity>
        </TouchableOpacity>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  favoritesSection: {
    margin: 16,
    marginTop: 8,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COULEURS.textePrincipal,
  },
  favoriteCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COULEURS.fondSecondaire,
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    gap: 10,
  },
  favIcon: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: COULEURS.fondCarte,
    justifyContent: 'center',
    alignItems: 'center',
  },
  favoriteName: {
    flex: 1,
    fontSize: 14,
    color: COULEURS.textePrincipal,
    fontWeight: '500',
  },
  deleteBtn: {
    padding: 4,
  },
});

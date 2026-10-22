import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  TextInput,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import axios from 'axios';
import { COULEURS } from '../constants/colors';
import { Langue } from '../constants/translations';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

interface QuickFavorite {
  id: string;
  type: 'home' | 'work';
  name: string;
  display_name: string;
  lat: number;
  lon: number;
}

interface QuickFavoritesProps {
  langue: Langue;
  userLocation: { latitude: number; longitude: number } | null;
  onNavigate: (destination: { id: string; name: string; display_name: string; lat: number; lon: number }) => void;
}

export default function QuickFavorites({ langue, userLocation, onNavigate }: QuickFavoritesProps) {
  const [favorites, setFavorites] = useState<{ home?: QuickFavorite; work?: QuickFavorite }>({});
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingType, setEditingType] = useState<'home' | 'work' | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    loadFavorites();
  }, []);

  const loadFavorites = async () => {
    try {
      const response = await axios.get(`${API_URL}/api/quick-favorites`);
      const favsMap: { home?: QuickFavorite; work?: QuickFavorite } = {};
      response.data.forEach((fav: QuickFavorite) => {
        favsMap[fav.type] = fav;
      });
      setFavorites(favsMap);
    } catch (e) {
      // Ignore errors
    } finally {
      setLoading(false);
    }
  };

  const searchPlace = async (query: string) => {
    if (!query.trim()) {
      setSearchResults([]);
      return;
    }
    setSearching(true);
    try {
      const response = await axios.post(`${API_URL}/api/places/search`, {
        query,
        lat: userLocation?.latitude,
        lon: userLocation?.longitude,
        limit: 5,
      });
      setSearchResults(response.data);
    } catch (e) {
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  };

  const saveFavorite = async (place: any, type: 'home' | 'work') => {
    try {
      await axios.post(`${API_URL}/api/quick-favorites`, {
        type,
        name: place.name,
        display_name: place.display_name,
        lat: place.lat,
        lon: place.lon,
      });
      loadFavorites();
      setModalVisible(false);
      setSearchQuery('');
      setSearchResults([]);
      Alert.alert(
        langue === 'fr' ? 'Succès' : 'Success',
        langue === 'fr'
          ? `${type === 'home' ? 'Maison' : 'Travail'} enregistré !`
          : `${type === 'home' ? 'Home' : 'Work'} saved!`
      );
    } catch (e) {
      Alert.alert(
        langue === 'fr' ? 'Erreur' : 'Error',
        langue === 'fr' ? 'Impossible de sauvegarder' : 'Could not save'
      );
    }
  };

  const handleFavoritePress = (type: 'home' | 'work') => {
    const fav = favorites[type];
    if (fav) {
      // Navigate to this favorite
      onNavigate({
        id: fav.id,
        name: fav.name,
        display_name: fav.display_name,
        lat: fav.lat,
        lon: fav.lon,
      });
    } else {
      // Open modal to set the favorite
      setEditingType(type);
      setModalVisible(true);
    }
  };

  const handleLongPress = (type: 'home' | 'work') => {
    // Allow editing
    setEditingType(type);
    setModalVisible(true);
  };

  if (loading) return null;

  return (
    <View style={styles.container}>
      {/* Home Button */}
      <TouchableOpacity
        style={[styles.favoriteBtn, favorites.home && styles.favoriteBtnActive]}
        onPress={() => handleFavoritePress('home')}
        onLongPress={() => handleLongPress('home')}
        activeOpacity={0.7}
      >
        <Ionicons
          name="home"
          size={18}
          color={favorites.home ? COULEURS.vert : COULEURS.texteSecondaire}
        />
        <Text style={[styles.favoriteLabel, favorites.home && styles.favoriteLabelActive]}>
          {langue === 'fr' ? 'Maison' : 'Home'}
        </Text>
        {!favorites.home && (
          <Ionicons name="add" size={14} color={COULEURS.texteSecondaire} />
        )}
      </TouchableOpacity>

      {/* Work Button */}
      <TouchableOpacity
        style={[styles.favoriteBtn, favorites.work && styles.favoriteBtnActive]}
        onPress={() => handleFavoritePress('work')}
        onLongPress={() => handleLongPress('work')}
        activeOpacity={0.7}
      >
        <Ionicons
          name="briefcase"
          size={18}
          color={favorites.work ? COULEURS.bleu : COULEURS.texteSecondaire}
        />
        <Text style={[styles.favoriteLabel, favorites.work && styles.favoriteLabelActive]}>
          {langue === 'fr' ? 'Travail' : 'Work'}
        </Text>
        {!favorites.work && (
          <Ionicons name="add" size={14} color={COULEURS.texteSecondaire} />
        )}
      </TouchableOpacity>

      {/* Modal for setting favorite */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {langue === 'fr'
                  ? `Définir ${editingType === 'home' ? 'Maison' : 'Travail'}`
                  : `Set ${editingType === 'home' ? 'Home' : 'Work'}`}
              </Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={24} color={COULEURS.textePrincipal} />
              </TouchableOpacity>
            </View>

            <View style={styles.searchBox}>
              <Ionicons name="search" size={18} color={COULEURS.texteSecondaire} />
              <TextInput
                style={styles.searchInput}
                placeholder={langue === 'fr' ? 'Rechercher une adresse...' : 'Search for an address...'}
                placeholderTextColor={COULEURS.texteSecondaire}
                value={searchQuery}
                onChangeText={(text) => {
                  setSearchQuery(text);
                  searchPlace(text);
                }}
                autoFocus
              />
              {searching && <ActivityIndicator size="small" color={COULEURS.violet} />}
            </View>

            {searchResults.length > 0 && (
              <View style={styles.resultsList}>
                {searchResults.map((place) => (
                  <TouchableOpacity
                    key={place.id}
                    style={styles.resultItem}
                    onPress={() => editingType && saveFavorite(place, editingType)}
                  >
                    <Ionicons name="location" size={20} color={COULEURS.violet} />
                    <View style={styles.resultText}>
                      <Text style={styles.resultName} numberOfLines={1}>
                        {place.name}
                      </Text>
                      <Text style={styles.resultAddress} numberOfLines={1}>
                        {place.display_name}
                      </Text>
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            {editingType && favorites[editingType] && (
              <TouchableOpacity
                style={styles.deleteBtn}
                onPress={async () => {
                  try {
                    await axios.delete(`${API_URL}/api/quick-favorites/${editingType}`);
                    loadFavorites();
                    setModalVisible(false);
                  } catch (e) {
                    // Ignore
                  }
                }}
              >
                <Ionicons name="trash" size={18} color={COULEURS.rouge} />
                <Text style={styles.deleteBtnText}>
                  {langue === 'fr' ? 'Supprimer ce favori' : 'Delete this favorite'}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  favoriteBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: COULEURS.fondSecondaire,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COULEURS.bordure,
  },
  favoriteBtnActive: {
    borderColor: COULEURS.violet + '50',
    backgroundColor: COULEURS.fondSecondaire,
  },
  favoriteLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: COULEURS.texteSecondaire,
  },
  favoriteLabelActive: {
    color: COULEURS.textePrincipal,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: COULEURS.fondPrincipal,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    minHeight: 300,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COULEURS.textePrincipal,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COULEURS.fondSecondaire,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: COULEURS.textePrincipal,
  },
  resultsList: {
    marginTop: 16,
    gap: 8,
  },
  resultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    backgroundColor: COULEURS.fondSecondaire,
    borderRadius: 10,
  },
  resultText: {
    flex: 1,
  },
  resultName: {
    fontSize: 15,
    fontWeight: '600',
    color: COULEURS.textePrincipal,
  },
  resultAddress: {
    fontSize: 12,
    color: COULEURS.texteSecondaire,
    marginTop: 2,
  },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 20,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COULEURS.rouge + '50',
  },
  deleteBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: COULEURS.rouge,
  },
});

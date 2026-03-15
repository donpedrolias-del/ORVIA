import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  StyleSheet,
  Keyboard,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COULEURS } from '../constants/colors';
import { Langue } from '../constants/translations';
import { Lieu, ModeTransport } from '../types';
import axios from 'axios';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

interface NavigationPanelProps {
  langue: Langue;
  userLocation: { latitude: number; longitude: number } | null;
  onCalculateRoute: (destination: Lieu, mode: ModeTransport) => void;
  onClose: () => void;
  initialDestination?: Lieu | null;
}

export default function NavigationPanel({
  langue,
  userLocation,
  onCalculateRoute,
  onClose,
  initialDestination,
}: NavigationPanelProps) {
  const [originText, setOriginText] = useState(langue === 'fr' ? 'Ma position' : 'My location');
  const [destText, setDestText] = useState('');
  const [searchResults, setSearchResults] = useState<Lieu[]>([]);
  const [searching, setSearching] = useState(false);
  const [selectedDest, setSelectedDest] = useState<Lieu | null>(initialDestination || null);
  const [modeTransport, setModeTransport] = useState<ModeTransport>('driving');
  const [activeField, setActiveField] = useState<'origin' | 'dest' | null>('dest');

  // Si une destination initiale est fournie
  useEffect(() => {
    if (initialDestination) {
      setDestText(initialDestination.name);
      setSelectedDest(initialDestination);
    }
  }, [initialDestination]);

  // Recherche de lieux pendant la saisie
  const rechercherLieux = useCallback(async (query: string) => {
    if (query.length < 2) {
      setSearchResults([]);
      return;
    }
    setSearching(true);
    try {
      const r = await axios.post(`${API_URL}/api/places/search`, {
        query,
        lat: userLocation?.latitude || 48.8566,
        lon: userLocation?.longitude || 2.3522,
        limit: 6,
      });
      setSearchResults(r.data || []);
    } catch (e) {
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  }, [userLocation]);

  // Debounce la recherche
  useEffect(() => {
    if (activeField === 'dest' && destText.length >= 2 && !selectedDest) {
      const timer = setTimeout(() => rechercherLieux(destText), 400);
      return () => clearTimeout(timer);
    } else {
      setSearchResults([]);
    }
  }, [destText, activeField, selectedDest]);

  const handleSelectPlace = (lieu: Lieu) => {
    setDestText(lieu.name);
    setSelectedDest(lieu);
    setSearchResults([]);
    Keyboard.dismiss();
  };

  const handleSwap = () => {
    // Inverser départ et destination
    const tempText = originText;
    setOriginText(destText);
    setDestText(tempText);
    setSelectedDest(null);
  };

  const handleGo = () => {
    if (selectedDest) {
      onCalculateRoute(selectedDest, modeTransport);
    }
  };

  const handleDestChange = (text: string) => {
    setDestText(text);
    if (selectedDest && text !== selectedDest.name) {
      setSelectedDest(null);
    }
  };

  const modes: { mode: ModeTransport; icon: string; label: string }[] = [
    { mode: 'driving', icon: 'car', label: langue === 'fr' ? 'Voiture' : 'Car' },
    { mode: 'walking', icon: 'walk', label: langue === 'fr' ? 'À pied' : 'Walk' },
    { mode: 'cycling', icon: 'bicycle', label: langue === 'fr' ? 'Vélo' : 'Bike' },
  ];

  const formaterDistance = (metres: number): string => {
    if (metres < 1000) return `${Math.round(metres)} m`;
    return `${(metres / 1000).toFixed(1)} km`;
  };

  return (
    <View style={styles.container}>
      {/* En-tête avec bouton fermer */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
          <Ionicons name="arrow-back" size={22} color={COULEURS.textePrincipal} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>
          {langue === 'fr' ? 'Itinéraire' : 'Directions'}
        </Text>
        <View style={{ width: 36 }} />
      </View>

      {/* Champs départ / arrivée */}
      <View style={styles.fieldsContainer}>
        {/* Indicateurs visuels (points + ligne) */}
        <View style={styles.indicators}>
          <View style={styles.originDot} />
          <View style={styles.connectLine} />
          <View style={styles.destDot} />
        </View>

        {/* Champs de texte */}
        <View style={styles.fields}>
          {/* Champ départ */}
          <View style={styles.fieldRow}>
            <TextInput
              style={[styles.fieldInput, activeField === 'origin' && styles.fieldInputActive]}
              value={originText}
              onChangeText={setOriginText}
              onFocus={() => setActiveField('origin')}
              placeholder={langue === 'fr' ? 'Point de départ' : 'Starting point'}
              placeholderTextColor={COULEURS.texteSecondaire}
            />
          </View>

          {/* Champ destination */}
          <View style={styles.fieldRow}>
            <TextInput
              style={[styles.fieldInput, activeField === 'dest' && styles.fieldInputActive]}
              value={destText}
              onChangeText={handleDestChange}
              onFocus={() => setActiveField('dest')}
              placeholder={langue === 'fr' ? 'Destination' : 'Destination'}
              placeholderTextColor={COULEURS.texteSecondaire}
              autoFocus
            />
            {destText.length > 0 && (
              <TouchableOpacity onPress={() => { setDestText(''); setSelectedDest(null); }} style={styles.clearBtn}>
                <Ionicons name="close-circle" size={18} color={COULEURS.texteSecondaire} />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Bouton inverser */}
        <TouchableOpacity style={styles.swapBtn} onPress={handleSwap}>
          <Ionicons name="swap-vertical" size={20} color={COULEURS.violet} />
        </TouchableOpacity>
      </View>

      {/* Modes de transport */}
      <View style={styles.modesRow}>
        {modes.map((m) => (
          <TouchableOpacity
            key={m.mode}
            style={[styles.modeBtn, modeTransport === m.mode && styles.modeBtnActive]}
            onPress={() => setModeTransport(m.mode)}
          >
            <Ionicons
              name={m.icon as any}
              size={18}
              color={modeTransport === m.mode ? '#fff' : COULEURS.texteSecondaire}
            />
            <Text style={[styles.modeLabel, modeTransport === m.mode && styles.modeLabelActive]}>
              {m.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Résultats de recherche */}
      {(searchResults.length > 0 || searching) && (
        <ScrollView style={styles.resultsContainer} keyboardShouldPersistTaps="handled">
          {searching && (
            <View style={styles.searchingRow}>
              <ActivityIndicator size="small" color={COULEURS.violet} />
              <Text style={styles.searchingText}>
                {langue === 'fr' ? 'Recherche...' : 'Searching...'}
              </Text>
            </View>
          )}
          {searchResults.map((lieu) => (
            <TouchableOpacity
              key={lieu.id}
              style={styles.resultItem}
              onPress={() => handleSelectPlace(lieu)}
            >
              <View style={styles.resultIcon}>
                <Ionicons name="location" size={18} color={COULEURS.violet} />
              </View>
              <View style={styles.resultInfo}>
                <Text style={styles.resultName} numberOfLines={1}>{lieu.name}</Text>
                <Text style={styles.resultAddress} numberOfLines={1}>{lieu.display_name}</Text>
              </View>
              {lieu.distance != null && (
                <Text style={styles.resultDistance}>{formaterDistance(lieu.distance)}</Text>
              )}
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}

      {/* Bouton "C'est parti !" */}
      {selectedDest && (
        <TouchableOpacity style={styles.goBtn} onPress={handleGo}>
          <Ionicons name="navigate" size={20} color="#fff" />
          <Text style={styles.goBtnText}>
            {langue === 'fr' ? "C'est parti !" : "Let's go!"}
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: COULEURS.fondPrincipal,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
    paddingBottom: 16,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COULEURS.fondSecondaire,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COULEURS.textePrincipal,
  },
  fieldsContainer: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    marginBottom: 12,
  },
  indicators: {
    width: 24,
    alignItems: 'center',
    paddingTop: 18,
    marginRight: 4,
  },
  originDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: COULEURS.bleu,
    borderWidth: 2,
    borderColor: '#fff',
  },
  connectLine: {
    width: 2,
    flex: 1,
    backgroundColor: COULEURS.bordure,
    marginVertical: 4,
  },
  destDot: {
    width: 12,
    height: 12,
    borderRadius: 3,
    backgroundColor: COULEURS.rouge,
    borderWidth: 2,
    borderColor: '#fff',
  },
  fields: {
    flex: 1,
    gap: 8,
  },
  fieldRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  fieldInput: {
    flex: 1,
    backgroundColor: COULEURS.fondSecondaire,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: COULEURS.textePrincipal,
    borderWidth: 1,
    borderColor: COULEURS.bordure,
  },
  fieldInputActive: {
    borderColor: COULEURS.violet,
  },
  clearBtn: {
    position: 'absolute',
    right: 10,
    padding: 4,
  },
  swapBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COULEURS.fondSecondaire,
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'center',
    marginLeft: 8,
    borderWidth: 1,
    borderColor: COULEURS.violet,
  },
  modesRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 8,
    marginBottom: 8,
  },
  modeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: COULEURS.fondSecondaire,
    gap: 6,
  },
  modeBtnActive: {
    backgroundColor: COULEURS.violet,
  },
  modeLabel: {
    fontSize: 13,
    color: COULEURS.texteSecondaire,
    fontWeight: '600',
  },
  modeLabelActive: {
    color: '#fff',
  },
  resultsContainer: {
    maxHeight: 250,
    marginHorizontal: 16,
    backgroundColor: COULEURS.fondSecondaire,
    borderRadius: 12,
    marginBottom: 8,
  },
  searchingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    gap: 8,
  },
  searchingText: {
    fontSize: 13,
    color: COULEURS.texteSecondaire,
  },
  resultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COULEURS.bordure,
  },
  resultIcon: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: COULEURS.fondCarte,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  resultInfo: {
    flex: 1,
  },
  resultName: {
    fontSize: 14,
    fontWeight: '600',
    color: COULEURS.textePrincipal,
  },
  resultAddress: {
    fontSize: 11,
    color: COULEURS.texteSecondaire,
    marginTop: 1,
  },
  resultDistance: {
    fontSize: 12,
    fontWeight: '600',
    color: COULEURS.violet,
    marginLeft: 8,
  },
  goBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COULEURS.vert,
    marginHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 14,
    gap: 8,
  },
  goBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#fff',
  },
});

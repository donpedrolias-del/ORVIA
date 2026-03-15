import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COULEURS } from '../constants/colors';
import { Langue } from '../constants/translations';
import { Lieu } from '../types';

interface ParkingSectionProps {
  langue: Langue;
  onSelectMode: (query: string) => void;
  onSearchParking: (type: string) => void;
  parkingResults: ParkingResult[];
  chargement: boolean;
  onNavigate: (lieu: Lieu) => void;
}

export interface ParkingResult {
  id: string;
  name: string;
  lat: number;
  lon: number;
  distance?: number;
  parking_type: string;
  fee?: string;
  capacity?: number;
  wheelchair: boolean;
  surface?: string;
  operator?: string;
  opening_hours?: string;
}

const formaterDistance = (metres: number): string => {
  if (metres < 1000) return `${Math.round(metres)} m`;
  return `${(metres / 1000).toFixed(1)} km`;
};

export default function ParkingSection({
  langue,
  onSelectMode,
  onSearchParking,
  parkingResults,
  chargement,
  onNavigate,
}: ParkingSectionProps) {
  const [activeFilter, setActiveFilter] = useState<string>('all');

  const parkingTypes = [
    {
      id: 'all',
      icon: 'car',
      label: langue === 'fr' ? 'Tous' : 'All',
      color: COULEURS.violet,
    },
    {
      id: 'free',
      icon: 'pricetag',
      label: langue === 'fr' ? 'Gratuit' : 'Free',
      color: COULEURS.vert,
    },
    {
      id: 'paid',
      icon: 'card',
      label: langue === 'fr' ? 'Payant' : 'Paid',
      color: COULEURS.orange,
    },
    {
      id: 'handicap',
      icon: 'accessibility',
      label: langue === 'fr' ? 'PMR ♿' : 'Disabled ♿',
      color: COULEURS.bleu,
    },
  ];

  const handleFilter = (typeId: string) => {
    setActiveFilter(typeId);
    onSearchParking(typeId);
  };

  const getTypeEmoji = (type: string): string => {
    switch (type) {
      case 'free': return '🆓';
      case 'paid': return '💰';
      case 'handicap': return '♿';
      default: return '🅿️';
    }
  };

  const getTypeLabel = (type: string): string => {
    if (langue === 'fr') {
      switch (type) {
        case 'free': return 'Gratuit';
        case 'paid': return 'Payant';
        case 'handicap': return 'PMR';
        default: return 'Parking';
      }
    } else {
      switch (type) {
        case 'free': return 'Free';
        case 'paid': return 'Paid';
        case 'handicap': return 'Disabled';
        default: return 'Parking';
      }
    }
  };

  const getTypeColor = (type: string): string => {
    switch (type) {
      case 'free': return COULEURS.vert;
      case 'paid': return COULEURS.orange;
      case 'handicap': return COULEURS.bleu;
      default: return COULEURS.violet;
    }
  };

  return (
    <View style={styles.container}>
      {/* Titre */}
      <View style={styles.titleRow}>
        <Text style={styles.sectionIcon}>🅿️</Text>
        <Text style={styles.sectionTitle}>
          {langue === 'fr' ? 'Trouver un parking' : 'Find parking'}
        </Text>
      </View>

      {/* Filtres */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filtersContainer}
      >
        {parkingTypes.map((type) => (
          <TouchableOpacity
            key={type.id}
            style={[
              styles.filterChip,
              activeFilter === type.id && { backgroundColor: type.color, borderColor: type.color },
            ]}
            onPress={() => handleFilter(type.id)}
          >
            <Ionicons
              name={type.icon as any}
              size={14}
              color={activeFilter === type.id ? '#fff' : type.color}
            />
            <Text
              style={[
                styles.filterText,
                activeFilter === type.id && { color: '#fff' },
                activeFilter !== type.id && { color: type.color },
              ]}
            >
              {type.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Bouton AI Parking */}
      <TouchableOpacity
        style={styles.aiParkingBtn}
        onPress={() =>
          onSelectMode(
            langue === 'fr'
              ? `Trouve-moi les meilleurs parkings ${activeFilter === 'free' ? 'gratuits' : activeFilter === 'paid' ? 'payants' : activeFilter === 'handicap' ? 'pour handicapés PMR' : ''} à proximité`
              : `Find me the best ${activeFilter === 'free' ? 'free' : activeFilter === 'paid' ? 'paid' : activeFilter === 'handicap' ? 'disabled accessible' : ''} parking spots nearby`
          )
        }
      >
        <Ionicons name="sparkles" size={16} color="#fff" />
        <Text style={styles.aiParkingText}>
          {langue === 'fr' ? 'Demander à ORVIA' : 'Ask ORVIA'}
        </Text>
      </TouchableOpacity>

      {/* Chargement */}
      {chargement && (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="small" color={COULEURS.violet} />
          <Text style={styles.loadingText}>
            {langue === 'fr' ? 'Recherche de parkings...' : 'Searching for parking...'}
          </Text>
        </View>
      )}

      {/* Résultats */}
      {parkingResults.length > 0 && !chargement && (
        <View style={styles.resultsContainer}>
          <Text style={styles.resultsTitle}>
            {langue === 'fr'
              ? `${parkingResults.length} parking${parkingResults.length > 1 ? 's' : ''} trouvé${parkingResults.length > 1 ? 's' : ''}`
              : `${parkingResults.length} parking${parkingResults.length > 1 ? 's' : ''} found`}
          </Text>
          {parkingResults.slice(0, 8).map((parking) => (
            <TouchableOpacity
              key={parking.id}
              style={styles.parkingCard}
              onPress={() =>
                onNavigate({
                  id: parking.id,
                  name: parking.name,
                  display_name: parking.name,
                  lat: parking.lat,
                  lon: parking.lon,
                  type: 'parking',
                  distance: parking.distance,
                })
              }
            >
              <View style={[styles.parkingIcon, { backgroundColor: getTypeColor(parking.parking_type) + '20' }]}>
                <Text style={styles.parkingEmoji}>{getTypeEmoji(parking.parking_type)}</Text>
              </View>
              <View style={styles.parkingInfo}>
                <Text style={styles.parkingName} numberOfLines={1}>
                  {parking.name}
                </Text>
                <View style={styles.parkingTags}>
                  <View style={[styles.tag, { backgroundColor: getTypeColor(parking.parking_type) + '20' }]}>
                    <Text style={[styles.tagText, { color: getTypeColor(parking.parking_type) }]}>
                      {getTypeLabel(parking.parking_type)}
                    </Text>
                  </View>
                  {parking.wheelchair && (
                    <View style={[styles.tag, { backgroundColor: COULEURS.bleu + '20' }]}>
                      <Text style={[styles.tagText, { color: COULEURS.bleu }]}>♿ PMR</Text>
                    </View>
                  )}
                  {parking.capacity != null && (
                    <View style={[styles.tag, { backgroundColor: COULEURS.fondCarte }]}>
                      <Text style={[styles.tagText, { color: COULEURS.texteSecondaire }]}>
                        {parking.capacity} places
                      </Text>
                    </View>
                  )}
                </View>
                {parking.opening_hours && (
                  <Text style={styles.parkingHours} numberOfLines={1}>
                    🕐 {parking.opening_hours}
                  </Text>
                )}
              </View>
              <View style={styles.parkingRight}>
                {parking.distance != null && (
                  <Text style={styles.parkingDistance}>{formaterDistance(parking.distance)}</Text>
                )}
                <TouchableOpacity
                  style={styles.navigateBtn}
                  onPress={() =>
                    onNavigate({
                      id: parking.id,
                      name: parking.name,
                      display_name: parking.name,
                      lat: parking.lat,
                      lon: parking.lon,
                      type: 'parking',
                      distance: parking.distance,
                    })
                  }
                >
                  <Ionicons name="navigate" size={16} color="#fff" />
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    margin: 16,
    marginTop: 8,
    backgroundColor: COULEURS.fondSecondaire,
    borderRadius: 16,
    padding: 16,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  sectionIcon: {
    fontSize: 18,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COULEURS.textePrincipal,
  },
  filtersContainer: {
    gap: 8,
    marginBottom: 12,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: COULEURS.fondCarte,
    borderRadius: 20,
    gap: 6,
    borderWidth: 1,
    borderColor: COULEURS.bordure,
  },
  filterText: {
    fontSize: 13,
    fontWeight: '600',
  },
  aiParkingBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COULEURS.violet,
    borderRadius: 12,
    paddingVertical: 10,
    gap: 6,
    marginBottom: 8,
  },
  aiParkingText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    gap: 8,
  },
  loadingText: {
    fontSize: 13,
    color: COULEURS.texteSecondaire,
  },
  resultsContainer: {
    marginTop: 4,
  },
  resultsTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: COULEURS.texteSecondaire,
    marginBottom: 10,
  },
  parkingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COULEURS.fondCarte,
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  parkingIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  parkingEmoji: {
    fontSize: 18,
  },
  parkingInfo: {
    flex: 1,
  },
  parkingName: {
    fontSize: 14,
    fontWeight: '600',
    color: COULEURS.textePrincipal,
    marginBottom: 4,
  },
  parkingTags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
  },
  tag: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  tagText: {
    fontSize: 10,
    fontWeight: '600',
  },
  parkingHours: {
    fontSize: 11,
    color: COULEURS.texteSecondaire,
    marginTop: 4,
  },
  parkingRight: {
    alignItems: 'flex-end',
    gap: 6,
    marginLeft: 8,
  },
  parkingDistance: {
    fontSize: 12,
    fontWeight: '600',
    color: COULEURS.violet,
  },
  navigateBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COULEURS.violet,
    justifyContent: 'center',
    alignItems: 'center',
  },
});

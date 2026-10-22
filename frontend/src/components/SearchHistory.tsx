import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import axios from 'axios';
import { COULEURS } from '../constants/colors';
import { Langue } from '../constants/translations';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

interface SearchHistoryItem {
  id: string;
  query: string;
  place_name?: string;
  place_display_name?: string;
  lat?: number;
  lon?: number;
  search_type: string;
  timestamp: string;
}

interface SearchHistoryProps {
  langue: Langue;
  onSelectHistory: (query: string) => void;
  onNavigateToPlace?: (place: { id: string; name: string; display_name: string; lat: number; lon: number }) => void;
  visible: boolean;
}

export default function SearchHistory({ langue, onSelectHistory, onNavigateToPlace, visible }: SearchHistoryProps) {
  const [history, setHistory] = useState<SearchHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (visible) {
      loadHistory();
    }
  }, [visible]);

  const loadHistory = async () => {
    try {
      const response = await axios.get(`${API_URL}/api/search-history?limit=10`);
      setHistory(response.data);
    } catch (e) {
      // Ignore errors
    } finally {
      setLoading(false);
    }
  };

  const clearHistory = async () => {
    try {
      await axios.delete(`${API_URL}/api/search-history`);
      setHistory([]);
    } catch (e) {
      // Ignore
    }
  };

  const deleteItem = async (id: string) => {
    try {
      await axios.delete(`${API_URL}/api/search-history/${id}`);
      setHistory(history.filter(h => h.id !== id));
    } catch (e) {
      // Ignore
    }
  };

  const handleItemPress = (item: SearchHistoryItem) => {
    if (item.lat && item.lon && item.place_name && onNavigateToPlace) {
      onNavigateToPlace({
        id: item.id,
        name: item.place_name,
        display_name: item.place_display_name || item.place_name,
        lat: item.lat,
        lon: item.lon,
      });
    } else {
      onSelectHistory(item.query);
    }
  };

  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return langue === 'fr' ? "À l'instant" : 'Just now';
    if (diffMins < 60) return `${diffMins} min`;
    if (diffHours < 24) return `${diffHours}h`;
    if (diffDays < 7) return `${diffDays}j`;
    return date.toLocaleDateString(langue === 'fr' ? 'fr-FR' : 'en-US');
  };

  const getIcon = (searchType: string) => {
    switch (searchType) {
      case 'navigation':
        return 'navigate';
      case 'place':
        return 'location';
      default:
        return 'search';
    }
  };

  if (!visible) return null;

  if (loading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="small" color={COULEURS.violet} />
      </View>
    );
  }

  if (history.length === 0) {
    return (
      <View style={styles.container}>
        <View style={styles.emptyState}>
          <Ionicons name="time-outline" size={24} color={COULEURS.texteSecondaire} />
          <Text style={styles.emptyText}>
            {langue === 'fr' ? 'Aucune recherche récente' : 'No recent searches'}
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>
          {langue === 'fr' ? 'Recherches récentes' : 'Recent searches'}
        </Text>
        <TouchableOpacity onPress={clearHistory} style={styles.clearBtn}>
          <Text style={styles.clearText}>
            {langue === 'fr' ? 'Effacer' : 'Clear'}
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView 
        style={styles.list} 
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {history.map((item) => (
          <TouchableOpacity
            key={item.id}
            style={styles.item}
            onPress={() => handleItemPress(item)}
            activeOpacity={0.7}
          >
            <View style={styles.iconContainer}>
              <Ionicons
                name={getIcon(item.search_type) as any}
                size={18}
                color={COULEURS.violet}
              />
            </View>
            <View style={styles.itemContent}>
              <Text style={styles.itemQuery} numberOfLines={1}>
                {item.place_name || item.query}
              </Text>
              {item.place_display_name && item.place_display_name !== item.place_name && (
                <Text style={styles.itemAddress} numberOfLines={1}>
                  {item.place_display_name}
                </Text>
              )}
            </View>
            <Text style={styles.itemTime}>{formatTime(item.timestamp)}</Text>
            <TouchableOpacity
              style={styles.deleteBtn}
              onPress={() => deleteItem(item.id)}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons name="close" size={16} color={COULEURS.texteSecondaire} />
            </TouchableOpacity>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: COULEURS.fondSecondaire,
    borderRadius: 16,
    marginHorizontal: 12,
    marginBottom: 8,
    maxHeight: 250,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: COULEURS.bordure,
  },
  title: {
    fontSize: 14,
    fontWeight: '600',
    color: COULEURS.textePrincipal,
  },
  clearBtn: {
    padding: 4,
  },
  clearText: {
    fontSize: 13,
    color: COULEURS.violet,
    fontWeight: '500',
  },
  list: {
    paddingVertical: 4,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 10,
  },
  iconContainer: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: COULEURS.violet + '20',
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemContent: {
    flex: 1,
  },
  itemQuery: {
    fontSize: 14,
    fontWeight: '500',
    color: COULEURS.textePrincipal,
  },
  itemAddress: {
    fontSize: 12,
    color: COULEURS.texteSecondaire,
    marginTop: 2,
  },
  itemTime: {
    fontSize: 11,
    color: COULEURS.texteSecondaire,
    marginRight: 4,
  },
  deleteBtn: {
    padding: 4,
  },
  emptyState: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 20,
  },
  emptyText: {
    fontSize: 14,
    color: COULEURS.texteSecondaire,
  },
});

// Export utility function to save search
export async function saveSearchToHistory(
  query: string,
  place?: { name: string; display_name: string; lat: number; lon: number },
  searchType: string = 'text'
) {
  try {
    await axios.post(`${API_URL}/api/search-history`, {
      query,
      place_name: place?.name,
      place_display_name: place?.display_name,
      lat: place?.lat,
      lon: place?.lon,
      search_type: searchType,
    });
  } catch (e) {
    // Ignore errors - history is not critical
  }
}

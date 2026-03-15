import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Platform,
  KeyboardAvoidingView,
  Keyboard,
  Alert,
  Dimensions,
  FlatList,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import axios from 'axios';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL;
const { width, height } = Dimensions.get('window');

// Types
interface Place {
  id: string;
  name: string;
  display_name: string;
  lat: number;
  lon: number;
  type: string;
  distance?: number;
}

interface RouteStep {
  instruction: string;
  distance: number;
  duration: number;
  name: string;
}

interface DirectionsResponse {
  distance: number;
  duration: number;
  steps: RouteStep[];
  geometry: number[][];
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

interface AIResponse {
  message: string;
  places?: Place[];
  search_query?: string;
  intent: string;
}

export default function Index() {
  // State
  const [location, setLocation] = useState<Location.LocationObject | null>(null);
  const [locationPermission, setLocationPermission] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [places, setPlaces] = useState<Place[]>([]);
  const [selectedPlace, setSelectedPlace] = useState<Place | null>(null);
  const [directions, setDirections] = useState<DirectionsResponse | null>(null);
  const [transportMode, setTransportMode] = useState<'driving' | 'walking' | 'cycling'>('driving');
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [showChat, setShowChat] = useState(false);
  const [favorites, setFavorites] = useState<Place[]>([]);
  const [sessionId] = useState(() => `session_${Date.now()}`);
  
  const scrollViewRef = useRef<ScrollView>(null);

  // Initialize
  useEffect(() => {
    requestLocationPermission();
    loadFavorites();
  }, []);

  // Request location permission
  const requestLocationPermission = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        setLocationPermission(true);
        getCurrentLocation();
      } else {
        Alert.alert(
          'Permission refusée',
          'L\'accès à la localisation est nécessaire pour utiliser cette application.'
        );
      }
    } catch (error) {
      console.error('Location permission error:', error);
    }
  };

  // Get current location
  const getCurrentLocation = async () => {
    try {
      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      setLocation(loc);
    } catch (error) {
      console.error('Error getting location:', error);
    }
  };

  // Load favorites
  const loadFavorites = async () => {
    try {
      const response = await axios.get(`${API_URL}/api/favorites`);
      setFavorites(response.data);
    } catch (error) {
      console.error('Error loading favorites:', error);
    }
  };

  // Search with AI
  const handleAISearch = async () => {
    if (!searchQuery.trim()) return;
    
    Keyboard.dismiss();
    setIsLoading(true);
    setPlaces([]);
    setSelectedPlace(null);
    setDirections(null);
    
    // Add user message to chat
    const userMessage: ChatMessage = {
      id: `msg_${Date.now()}`,
      role: 'user',
      content: searchQuery,
    };
    setChatMessages(prev => [...prev, userMessage]);
    
    try {
      const response = await axios.post<AIResponse>(`${API_URL}/api/ai/query`, {
        query: searchQuery,
        lat: location?.coords.latitude,
        lon: location?.coords.longitude,
        session_id: sessionId,
      });
      
      const aiResponse = response.data;
      
      // Add AI response to chat
      const assistantMessage: ChatMessage = {
        id: `msg_${Date.now()}_ai`,
        role: 'assistant',
        content: aiResponse.message,
      };
      setChatMessages(prev => [...prev, assistantMessage]);
      
      if (aiResponse.places && aiResponse.places.length > 0) {
        setPlaces(aiResponse.places);
      }
      
      setSearchQuery('');
      
    } catch (error) {
      console.error('AI search error:', error);
      const errorMessage: ChatMessage = {
        id: `msg_${Date.now()}_error`,
        role: 'assistant',
        content: 'Désolé, une erreur s\'est produite. Veuillez réessayer.',
      };
      setChatMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  // Get directions
  const getDirections = async (place: Place) => {
    if (!location) {
      Alert.alert('Erreur', 'Position non disponible');
      return;
    }
    
    setIsLoading(true);
    setSelectedPlace(place);
    
    try {
      const response = await axios.post<DirectionsResponse>(`${API_URL}/api/directions`, {
        start_lat: location.coords.latitude,
        start_lon: location.coords.longitude,
        end_lat: place.lat,
        end_lon: place.lon,
        mode: transportMode,
      });
      
      setDirections(response.data);
      
    } catch (error) {
      console.error('Directions error:', error);
      Alert.alert('Erreur', 'Impossible de calculer l\'itinéraire');
    } finally {
      setIsLoading(false);
    }
  };

  // Add to favorites
  const addToFavorites = async (place: Place) => {
    try {
      await axios.post(`${API_URL}/api/favorites`, {
        name: place.name,
        display_name: place.display_name,
        lat: place.lat,
        lon: place.lon,
      });
      loadFavorites();
      Alert.alert('Succès', 'Ajouté aux favoris!');
    } catch (error) {
      console.error('Error adding favorite:', error);
    }
  };

  // Remove from favorites
  const removeFromFavorites = async (favoriteId: string) => {
    try {
      await axios.delete(`${API_URL}/api/favorites/${favoriteId}`);
      loadFavorites();
    } catch (error) {
      console.error('Error removing favorite:', error);
    }
  };

  // Format distance
  const formatDistance = (meters: number): string => {
    if (meters < 1000) {
      return `${Math.round(meters)} m`;
    }
    return `${(meters / 1000).toFixed(1)} km`;
  };

  // Format duration
  const formatDuration = (seconds: number): string => {
    const minutes = Math.round(seconds / 60);
    if (minutes < 60) {
      return `${minutes} min`;
    }
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    return `${hours}h ${remainingMinutes}min`;
  };

  // Transport mode icons
  const transportModes = [
    { mode: 'walking' as const, icon: 'walk-outline', label: 'À pied' },
    { mode: 'driving' as const, icon: 'car-outline', label: 'Voiture' },
    { mode: 'cycling' as const, icon: 'bicycle-outline', label: 'Vélo' },
  ];

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.logoContainer}>
            <Ionicons name="navigate" size={28} color="#4A90D9" />
            <Text style={styles.logoText}>Pathfinder IA</Text>
          </View>
          <TouchableOpacity
            style={styles.locationButton}
            onPress={getCurrentLocation}
          >
            <Ionicons name="location" size={24} color="#4A90D9" />
          </TouchableOpacity>
        </View>

        {/* Search Bar */}
        <View style={styles.searchContainer}>
          <View style={styles.searchInputContainer}>
            <Ionicons name="search" size={20} color="#666" style={styles.searchIcon} />
            <TextInput
              style={styles.searchInput}
              placeholder="Où voulez-vous aller ?"
              placeholderTextColor="#999"
              value={searchQuery}
              onChangeText={setSearchQuery}
              onSubmitEditing={handleAISearch}
              returnKeyType="search"
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <Ionicons name="close-circle" size={20} color="#666" />
              </TouchableOpacity>
            )}
          </View>
          <TouchableOpacity
            style={styles.searchButton}
            onPress={handleAISearch}
            disabled={isLoading}
          >
            {isLoading ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Ionicons name="send" size={20} color="#fff" />
            )}
          </TouchableOpacity>
        </View>

        {/* Quick suggestions */}
        <View style={styles.suggestionsContainer}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {[
              { label: 'Restaurant', icon: 'restaurant-outline' },
              { label: 'Coffee shop', icon: 'cafe-outline' },
              { label: 'Pharmacy', icon: 'medkit-outline' },
              { label: 'Hotel', icon: 'bed-outline' },
              { label: 'Gas station', icon: 'car-outline' },
              { label: 'Supermarket', icon: 'cart-outline' },
            ].map((suggestion) => (
              <TouchableOpacity
                key={suggestion.label}
                style={styles.suggestionChip}
                onPress={() => {
                  setSearchQuery(`Find a ${suggestion.label.toLowerCase()} near me`);
                }}
              >
                <Ionicons name={suggestion.icon as any} size={16} color="#4A90D9" style={{ marginRight: 4 }} />
                <Text style={styles.suggestionText}>{suggestion.label}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Transport Mode Selector */}
        <View style={styles.transportContainer}>
          {transportModes.map((mode) => (
            <TouchableOpacity
              key={mode.mode}
              style={[
                styles.transportButton,
                transportMode === mode.mode && styles.transportButtonActive,
              ]}
              onPress={() => {
                setTransportMode(mode.mode);
                if (selectedPlace) {
                  getDirections(selectedPlace);
                }
              }}
            >
              <Ionicons
                name={mode.icon as any}
                size={24}
                color={transportMode === mode.mode ? '#fff' : '#666'}
              />
              <Text
                style={[
                  styles.transportLabel,
                  transportMode === mode.mode && styles.transportLabelActive,
                ]}
              >
                {mode.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Main Content */}
        <ScrollView
          ref={scrollViewRef}
          style={styles.mainContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Location Status */}
          {location && (
            <View style={styles.locationStatus}>
              <Ionicons name="location" size={16} color="#4A90D9" />
              <Text style={styles.locationText}>
                Position: {location.coords.latitude.toFixed(4)}, {location.coords.longitude.toFixed(4)}
              </Text>
            </View>
          )}

          {/* Chat Messages */}
          {chatMessages.length > 0 && (
            <View style={styles.chatContainer}>
              <View style={styles.chatHeader}>
                <Ionicons name="chatbubbles-outline" size={20} color="#4A90D9" />
                <Text style={styles.chatTitle}>Assistant IA</Text>
                <TouchableOpacity onPress={() => setChatMessages([])}>
                  <Ionicons name="trash-outline" size={18} color="#999" />
                </TouchableOpacity>
              </View>
              {chatMessages.slice(-6).map((msg) => (
                <View
                  key={msg.id}
                  style={[
                    styles.chatMessage,
                    msg.role === 'user' ? styles.userMessage : styles.assistantMessage,
                  ]}
                >
                  <Text
                    style={[
                      styles.chatMessageText,
                      msg.role === 'user' && styles.userMessageText,
                    ]}
                  >
                    {msg.content}
                  </Text>
                </View>
              ))}
            </View>
          )}

          {/* Places Results */}
          {places.length > 0 && (
            <View style={styles.resultsContainer}>
              <Text style={styles.sectionTitle}>Résultats</Text>
              {places.map((place) => (
                <TouchableOpacity
                  key={place.id}
                  style={[
                    styles.placeCard,
                    selectedPlace?.id === place.id && styles.placeCardSelected,
                  ]}
                  onPress={() => getDirections(place)}
                >
                  <View style={styles.placeInfo}>
                    <Ionicons name="location-outline" size={24} color="#4A90D9" />
                    <View style={styles.placeDetails}>
                      <Text style={styles.placeName}>{place.name}</Text>
                      <Text style={styles.placeAddress} numberOfLines={2}>
                        {place.display_name}
                      </Text>
                      {place.distance && (
                        <Text style={styles.placeDistance}>
                          {formatDistance(place.distance)}
                        </Text>
                      )}
                    </View>
                  </View>
                  <View style={styles.placeActions}>
                    <TouchableOpacity
                      style={styles.actionButton}
                      onPress={() => addToFavorites(place)}
                    >
                      <Ionicons name="heart-outline" size={20} color="#E74C3C" />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.actionButton, styles.goButton]}
                      onPress={() => getDirections(place)}
                    >
                      <Ionicons name="navigate" size={20} color="#fff" />
                    </TouchableOpacity>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {/* Directions */}
          {directions && selectedPlace && (
            <View style={styles.directionsContainer}>
              <View style={styles.directionsHeader}>
                <Text style={styles.sectionTitle}>Itinéraire vers {selectedPlace.name}</Text>
                <View style={styles.directionsSummary}>
                  <View style={styles.summaryItem}>
                    <Ionicons name="time-outline" size={20} color="#4A90D9" />
                    <Text style={styles.summaryText}>{formatDuration(directions.duration)}</Text>
                  </View>
                  <View style={styles.summaryItem}>
                    <Ionicons name="map-outline" size={20} color="#4A90D9" />
                    <Text style={styles.summaryText}>{formatDistance(directions.distance)}</Text>
                  </View>
                </View>
              </View>
              
              <View style={styles.stepsContainer}>
                {directions.steps.map((step, index) => (
                  <View key={index} style={styles.stepItem}>
                    <View style={styles.stepIndicator}>
                      <View style={styles.stepDot} />
                      {index < directions.steps.length - 1 && <View style={styles.stepLine} />}
                    </View>
                    <View style={styles.stepContent}>
                      <Text style={styles.stepInstruction}>{step.instruction}</Text>
                      <Text style={styles.stepDistance}>
                        {formatDistance(step.distance)} • {formatDuration(step.duration)}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Favorites */}
          {favorites.length > 0 && !directions && (
            <View style={styles.favoritesContainer}>
              <Text style={styles.sectionTitle}>Favoris</Text>
              {favorites.map((fav) => (
                <TouchableOpacity
                  key={fav.id}
                  style={styles.favoriteCard}
                  onPress={() => getDirections(fav)}
                >
                  <View style={styles.favoriteInfo}>
                    <Ionicons name="heart" size={20} color="#E74C3C" />
                    <Text style={styles.favoriteName}>{fav.name}</Text>
                  </View>
                  <TouchableOpacity onPress={() => removeFromFavorites(fav.id)}>
                    <Ionicons name="close-circle-outline" size={22} color="#999" />
                  </TouchableOpacity>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {/* Empty State */}
          {!isLoading && places.length === 0 && !directions && chatMessages.length === 0 && (
            <View style={styles.emptyState}>
              <View style={styles.aiIconContainer}>
                <Ionicons name="sparkles" size={48} color="#4A90D9" />
              </View>
              <Text style={styles.emptyStateTitle}>AI Navigation Assistant</Text>
              <Text style={styles.emptyStateText}>
                Ask me anything in natural language!
              </Text>
              <View style={styles.examplesContainer}>
                <Text style={styles.examplesTitle}>Try saying:</Text>
                <View style={styles.exampleRow}>
                  <Ionicons name="restaurant-outline" size={16} color="#4A90D9" />
                  <Text style={styles.exampleText}>"Find a restaurant near me"</Text>
                </View>
                <View style={styles.exampleRow}>
                  <Ionicons name="medkit-outline" size={16} color="#4A90D9" />
                  <Text style={styles.exampleText}>"Show nearest pharmacy"</Text>
                </View>
                <View style={styles.exampleRow}>
                  <Ionicons name="cafe-outline" size={16} color="#4A90D9" />
                  <Text style={styles.exampleText}>"Take me to a coffee shop"</Text>
                </View>
                <View style={styles.exampleRow}>
                  <Ionicons name="bus-outline" size={16} color="#4A90D9" />
                  <Text style={styles.exampleText}>"Where is the bus station?"</Text>
                </View>
                <View style={styles.exampleRow}>
                  <Ionicons name="bed-outline" size={16} color="#4A90D9" />
                  <Text style={styles.exampleText}>"Je cherche un hôtel"</Text>
                </View>
              </View>
              <View style={styles.aiFeatures}>
                <View style={styles.featureItem}>
                  <Ionicons name="language-outline" size={20} color="#666" />
                  <Text style={styles.featureText}>English & French</Text>
                </View>
                <View style={styles.featureItem}>
                  <Ionicons name="locate-outline" size={20} color="#666" />
                  <Text style={styles.featureText}>Location-aware</Text>
                </View>
              </View>
            </View>
          )}

          {/* Loading */}
          {isLoading && (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#4A90D9" />
              <Text style={styles.loadingText}>Recherche en cours...</Text>
            </View>
          )}

          <View style={styles.bottomSpacer} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F7FA',
  },
  keyboardView: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#E8E8E8',
  },
  logoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logoText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginLeft: 8,
  },
  locationButton: {
    padding: 8,
    borderRadius: 20,
    backgroundColor: '#F0F7FF',
  },
  searchContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    gap: 10,
  },
  searchInputContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 48,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: '#333',
  },
  searchButton: {
    width: 48,
    height: 48,
    backgroundColor: '#4A90D9',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  suggestionsContainer: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#E8E8E8',
  },
  suggestionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: '#F0F7FF',
    borderRadius: 20,
    marginRight: 8,
  },
  suggestionText: {
    color: '#4A90D9',
    fontSize: 14,
    fontWeight: '500',
  },
  transportContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#E8E8E8',
  },
  transportButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#F5F5F5',
    gap: 6,
  },
  transportButtonActive: {
    backgroundColor: '#4A90D9',
  },
  transportLabel: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  transportLabelActive: {
    color: '#fff',
  },
  mainContent: {
    flex: 1,
  },
  locationStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#F0F7FF',
    margin: 16,
    marginBottom: 8,
    borderRadius: 8,
    gap: 8,
  },
  locationText: {
    fontSize: 12,
    color: '#666',
  },
  chatContainer: {
    margin: 16,
    marginTop: 8,
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  chatHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  chatTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  chatMessage: {
    marginVertical: 4,
    padding: 12,
    borderRadius: 12,
    maxWidth: '85%',
  },
  userMessage: {
    backgroundColor: '#4A90D9',
    alignSelf: 'flex-end',
    borderBottomRightRadius: 4,
  },
  assistantMessage: {
    backgroundColor: '#F5F5F5',
    alignSelf: 'flex-start',
    borderBottomLeftRadius: 4,
  },
  chatMessageText: {
    fontSize: 14,
    color: '#333',
    lineHeight: 20,
  },
  userMessageText: {
    color: '#fff',
  },
  resultsContainer: {
    margin: 16,
    marginTop: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 12,
  },
  placeCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  placeCardSelected: {
    borderWidth: 2,
    borderColor: '#4A90D9',
  },
  placeInfo: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  placeDetails: {
    flex: 1,
  },
  placeName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  placeAddress: {
    fontSize: 13,
    color: '#666',
    lineHeight: 18,
  },
  placeDistance: {
    fontSize: 14,
    color: '#4A90D9',
    fontWeight: '500',
    marginTop: 4,
  },
  placeActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 12,
    gap: 8,
  },
  actionButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F5F5F5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  goButton: {
    backgroundColor: '#4A90D9',
  },
  directionsContainer: {
    margin: 16,
    marginTop: 8,
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  directionsHeader: {
    marginBottom: 16,
  },
  directionsSummary: {
    flexDirection: 'row',
    marginTop: 12,
    gap: 24,
  },
  summaryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  summaryText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  stepsContainer: {
    marginTop: 8,
  },
  stepItem: {
    flexDirection: 'row',
    minHeight: 60,
  },
  stepIndicator: {
    width: 24,
    alignItems: 'center',
  },
  stepDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#4A90D9',
  },
  stepLine: {
    flex: 1,
    width: 2,
    backgroundColor: '#E0E0E0',
    marginVertical: 4,
  },
  stepContent: {
    flex: 1,
    paddingLeft: 12,
    paddingBottom: 16,
  },
  stepInstruction: {
    fontSize: 15,
    color: '#333',
    lineHeight: 22,
  },
  stepDistance: {
    fontSize: 13,
    color: '#999',
    marginTop: 4,
  },
  favoritesContainer: {
    margin: 16,
    marginTop: 8,
  },
  favoriteCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  favoriteInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  favoriteName: {
    fontSize: 15,
    color: '#333',
    fontWeight: '500',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 32,
    paddingHorizontal: 24,
  },
  aiIconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#F0F7FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  emptyStateTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#333',
    marginTop: 12,
    marginBottom: 8,
  },
  emptyStateText: {
    fontSize: 15,
    color: '#666',
    textAlign: 'center',
    lineHeight: 22,
  },
  examplesContainer: {
    marginTop: 24,
    alignItems: 'flex-start',
    width: '100%',
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
  },
  examplesTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#4A90D9',
    marginBottom: 12,
  },
  exampleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
    width: '100%',
  },
  exampleText: {
    fontSize: 14,
    color: '#555',
    flex: 1,
  },
  aiFeatures: {
    flexDirection: 'row',
    marginTop: 20,
    gap: 20,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F5F5F5',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  featureText: {
    fontSize: 12,
    color: '#666',
    fontWeight: '500',
  },
  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 15,
    color: '#666',
  },
  bottomSpacer: {
    height: 32,
  },
});

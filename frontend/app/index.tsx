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
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Speech from 'expo-speech';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL;
const { width, height } = Dimensions.get('window');

// Traductions
const translations = {
  fr: {
    appName: 'Pathfinder IA',
    searchPlaceholder: 'Où voulez-vous aller ?',
    walking: 'À pied',
    driving: 'Voiture',
    cycling: 'Vélo',
    favorites: 'Favoris',
    results: 'Résultats',
    routeTo: 'Itinéraire vers',
    aiTitle: 'Assistant de Navigation IA',
    aiSubtitle: 'Posez-moi une question en langage naturel !',
    trySaying: 'Essayez de dire :',
    example1: '"Trouve un restaurant proche"',
    example2: '"Montre la pharmacie la plus proche"',
    example3: '"Emmène-moi à un café"',
    example4: '"Où est la station de bus ?"',
    example5: '"Je cherche un hôtel"',
    languages: 'Français & Anglais',
    locationAware: 'Géolocalisé',
    position: 'Position',
    searching: 'Recherche en cours...',
    addedToFavorites: 'Ajouté aux favoris !',
    success: 'Succès',
    error: 'Erreur',
    positionUnavailable: 'Position non disponible',
    routeError: 'Impossible de calculer l\'itinéraire',
    permissionDenied: 'Permission refusée',
    permissionMessage: 'L\'accès à la localisation est nécessaire pour utiliser cette application.',
    errorOccurred: 'Désolé, une erreur s\'est produite. Veuillez réessayer.',
    aiAssistant: 'Assistant IA',
    restaurant: 'Restaurant',
    coffeeShop: 'Café',
    pharmacy: 'Pharmacie',
    hotel: 'Hôtel',
    gasStation: 'Station',
    supermarket: 'Supermarché',
    // Traductions pour la navigation vocale
    voiceEnabled: 'Voix activée',
    voiceDisabled: 'Voix désactivée',
    startNavigation: 'Démarrer la navigation',
    stopNavigation: 'Arrêter',
    navigationStarted: 'Navigation démarrée vers',
    youHaveArrived: 'Vous êtes arrivé à destination',
    inMeters: 'Dans %d mètres',
    inKilometers: 'Dans %d kilomètres',
    nextStep: 'Prochaine étape',
    stepOf: 'Étape %d sur %d',
  },
  en: {
    appName: 'Pathfinder AI',
    searchPlaceholder: 'Where do you want to go?',
    walking: 'Walking',
    driving: 'Driving',
    cycling: 'Cycling',
    favorites: 'Favorites',
    results: 'Results',
    routeTo: 'Route to',
    aiTitle: 'AI Navigation Assistant',
    aiSubtitle: 'Ask me anything in natural language!',
    trySaying: 'Try saying:',
    example1: '"Find a restaurant near me"',
    example2: '"Show nearest pharmacy"',
    example3: '"Take me to a coffee shop"',
    example4: '"Where is the bus station?"',
    example5: '"I\'m looking for a hotel"',
    languages: 'English & French',
    locationAware: 'Location-aware',
    position: 'Position',
    searching: 'Searching...',
    addedToFavorites: 'Added to favorites!',
    success: 'Success',
    error: 'Error',
    positionUnavailable: 'Position unavailable',
    routeError: 'Unable to calculate route',
    permissionDenied: 'Permission denied',
    permissionMessage: 'Location access is required to use this app.',
    errorOccurred: 'Sorry, an error occurred. Please try again.',
    aiAssistant: 'AI Assistant',
    restaurant: 'Restaurant',
    coffeeShop: 'Coffee shop',
    pharmacy: 'Pharmacy',
    hotel: 'Hotel',
    gasStation: 'Gas station',
    supermarket: 'Supermarket',
    // Voice navigation translations
    voiceEnabled: 'Voice enabled',
    voiceDisabled: 'Voice disabled',
    startNavigation: 'Start navigation',
    stopNavigation: 'Stop',
    navigationStarted: 'Navigation started to',
    youHaveArrived: 'You have arrived at your destination',
    inMeters: 'In %d meters',
    inKilometers: 'In %d kilometers',
    nextStep: 'Next step',
    stepOf: 'Step %d of %d',
  }
};

type Language = 'fr' | 'en';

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
  // État de la langue
  const [language, setLanguage] = useState<Language>('fr');
  const t = translations[language];
  
  // États de l'application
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
  
  // États pour la navigation vocale
  const [voiceEnabled, setVoiceEnabled] = useState(true); // Voix activée par défaut
  const [isNavigating, setIsNavigating] = useState(false); // Navigation en cours
  const [currentStepIndex, setCurrentStepIndex] = useState(0); // Étape actuelle
  const [isSpeaking, setIsSpeaking] = useState(false); // En train de parler
  
  const scrollViewRef = useRef<ScrollView>(null);

  // Load saved language preference
  useEffect(() => {
    const loadLanguage = async () => {
      try {
        const savedLang = await AsyncStorage.getItem('app_language');
        if (savedLang && (savedLang === 'fr' || savedLang === 'en')) {
          setLanguage(savedLang);
        }
      } catch (error) {
        console.error('Error loading language:', error);
      }
    };
    loadLanguage();
  }, []);

  // Changer la langue
  const toggleLanguage = async () => {
    const newLang = language === 'fr' ? 'en' : 'fr';
    setLanguage(newLang);
    try {
      await AsyncStorage.setItem('app_language', newLang);
    } catch (error) {
      console.error('Erreur sauvegarde langue:', error);
    }
  };

  // ==================== FONCTIONS DE NAVIGATION VOCALE ====================
  
  // Fonction pour parler un texte
  const parler = async (texte: string) => {
    if (!voiceEnabled) return;
    
    try {
      // Arrêter toute parole en cours
      await Speech.stop();
      setIsSpeaking(true);
      
      await Speech.speak(texte, {
        language: language === 'fr' ? 'fr-FR' : 'en-US',
        pitch: 1.0,
        rate: 0.9, // Légèrement plus lent pour une meilleure compréhension
        onDone: () => setIsSpeaking(false),
        onError: () => setIsSpeaking(false),
      });
    } catch (error) {
      console.error('Erreur de synthèse vocale:', error);
      setIsSpeaking(false);
    }
  };

  // Formater la distance pour la voix
  const formaterDistanceVocale = (metres: number): string => {
    if (language === 'fr') {
      if (metres < 100) {
        return `Dans ${Math.round(metres)} mètres`;
      } else if (metres < 1000) {
        return `Dans ${Math.round(metres / 10) * 10} mètres`;
      } else {
        return `Dans ${(metres / 1000).toFixed(1)} kilomètres`;
      }
    } else {
      if (metres < 100) {
        return `In ${Math.round(metres)} meters`;
      } else if (metres < 1000) {
        return `In ${Math.round(metres / 10) * 10} meters`;
      } else {
        return `In ${(metres / 1000).toFixed(1)} kilometers`;
      }
    }
  };

  // Démarrer la navigation vocale
  const demarrerNavigation = async () => {
    if (!directions || !selectedPlace) return;
    
    setIsNavigating(true);
    setCurrentStepIndex(0);
    
    // Annonce de départ
    const messageDepart = language === 'fr' 
      ? `Navigation démarrée vers ${selectedPlace.name}. ${formaterDistanceVocale(directions.distance)} au total.`
      : `Navigation started to ${selectedPlace.name}. ${formaterDistanceVocale(directions.distance)} total.`;
    
    await parler(messageDepart);
    
    // Lire la première instruction après un délai
    setTimeout(() => {
      if (directions.steps.length > 0) {
        lireInstruction(0);
      }
    }, 3000);
  };

  // Lire une instruction de navigation
  const lireInstruction = async (index: number) => {
    if (!directions || !isNavigating) return;
    
    const etapes = directions.steps;
    if (index >= etapes.length) {
      // Arrivée à destination
      const messageArrivee = language === 'fr' 
        ? 'Vous êtes arrivé à destination.'
        : 'You have arrived at your destination.';
      await parler(messageArrivee);
      setIsNavigating(false);
      return;
    }
    
    const etape = etapes[index];
    setCurrentStepIndex(index);
    
    // Construire le message vocal
    const distanceVocale = formaterDistanceVocale(etape.distance);
    const messageEtape = language === 'fr'
      ? `${distanceVocale}. ${etape.instruction}`
      : `${distanceVocale}. ${etape.instruction}`;
    
    await parler(messageEtape);
  };

  // Passer à l'étape suivante
  const etapeSuivante = () => {
    if (!directions || !isNavigating) return;
    
    const nouvelIndex = currentStepIndex + 1;
    if (nouvelIndex < directions.steps.length) {
      lireInstruction(nouvelIndex);
    } else {
      // Arrivée
      const messageArrivee = language === 'fr' 
        ? 'Vous êtes arrivé à destination.'
        : 'You have arrived at your destination.';
      parler(messageArrivee);
      setIsNavigating(false);
    }
  };

  // Arrêter la navigation vocale
  const arreterNavigation = async () => {
    setIsNavigating(false);
    setCurrentStepIndex(0);
    await Speech.stop();
    setIsSpeaking(false);
  };

  // Basculer la voix on/off
  const basculerVoix = async () => {
    const nouvelEtat = !voiceEnabled;
    setVoiceEnabled(nouvelEtat);
    
    if (!nouvelEtat) {
      await Speech.stop();
      setIsSpeaking(false);
    }
    
    // Feedback vocal si activé
    if (nouvelEtat) {
      const message = language === 'fr' ? 'Voix activée' : 'Voice enabled';
      parler(message);
    }
  };

  // Relire l'instruction actuelle
  const relireInstruction = () => {
    if (directions && isNavigating) {
      lireInstruction(currentStepIndex);
    }
  };

  // ==================== FIN FONCTIONS NAVIGATION VOCALE ====================

  // Initialiser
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
          t.permissionDenied,
          t.permissionMessage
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
        content: t.errorOccurred,
      };
      setChatMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  // Get directions
  const getDirections = async (place: Place) => {
    if (!location) {
      Alert.alert(t.error, t.positionUnavailable);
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
      Alert.alert(t.error, t.routeError);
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
      Alert.alert(t.success, t.addedToFavorites);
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
    { mode: 'walking' as const, icon: 'walk-outline', label: t.walking },
    { mode: 'driving' as const, icon: 'car-outline', label: t.driving },
    { mode: 'cycling' as const, icon: 'bicycle-outline', label: t.cycling },
  ];

  // Quick suggestion items
  const quickSuggestions = [
    { label: t.restaurant, icon: 'restaurant-outline', query: language === 'fr' ? 'Trouve un restaurant proche' : 'Find a restaurant near me' },
    { label: t.coffeeShop, icon: 'cafe-outline', query: language === 'fr' ? 'Trouve un café proche' : 'Find a coffee shop near me' },
    { label: t.pharmacy, icon: 'medkit-outline', query: language === 'fr' ? 'Trouve une pharmacie proche' : 'Find a pharmacy near me' },
    { label: t.hotel, icon: 'bed-outline', query: language === 'fr' ? 'Trouve un hôtel proche' : 'Find a hotel near me' },
    { label: t.gasStation, icon: 'car-outline', query: language === 'fr' ? 'Trouve une station essence' : 'Find a gas station near me' },
    { label: t.supermarket, icon: 'cart-outline', query: language === 'fr' ? 'Trouve un supermarché proche' : 'Find a supermarket near me' },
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
            <Text style={styles.logoText}>{t.appName}</Text>
          </View>
          <View style={styles.headerRight}>
            {/* Language Toggle */}
            <TouchableOpacity
              style={styles.languageButton}
              onPress={toggleLanguage}
            >
              <Text style={styles.languageText}>{language.toUpperCase()}</Text>
              <Ionicons name="globe-outline" size={18} color="#4A90D9" />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.locationButton}
              onPress={getCurrentLocation}
            >
              <Ionicons name="location" size={24} color="#4A90D9" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Search Bar */}
        <View style={styles.searchContainer}>
          <View style={styles.searchInputContainer}>
            <Ionicons name="search" size={20} color="#666" style={styles.searchIcon} />
            <TextInput
              style={styles.searchInput}
              placeholder={t.searchPlaceholder}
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
            {quickSuggestions.map((suggestion) => (
              <TouchableOpacity
                key={suggestion.label}
                style={styles.suggestionChip}
                onPress={() => {
                  setSearchQuery(suggestion.query);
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
                {t.position}: {location.coords.latitude.toFixed(4)}, {location.coords.longitude.toFixed(4)}
              </Text>
            </View>
          )}

          {/* Chat Messages */}
          {chatMessages.length > 0 && (
            <View style={styles.chatContainer}>
              <View style={styles.chatHeader}>
                <Ionicons name="chatbubbles-outline" size={20} color="#4A90D9" />
                <Text style={styles.chatTitle}>{t.aiAssistant}</Text>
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
              <Text style={styles.sectionTitle}>{t.results}</Text>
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

          {/* Directions avec Navigation Vocale */}
          {directions && selectedPlace && (
            <View style={styles.directionsContainer}>
              {/* En-tête des directions */}
              <View style={styles.directionsHeader}>
                <Text style={styles.sectionTitle}>{t.routeTo} {selectedPlace.name}</Text>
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

              {/* Contrôles de Navigation Vocale */}
              <View style={styles.voiceControlsContainer}>
                {/* Bouton Activer/Désactiver la voix */}
                <TouchableOpacity
                  style={[
                    styles.voiceToggleButton,
                    voiceEnabled && styles.voiceToggleButtonActive
                  ]}
                  onPress={basculerVoix}
                >
                  <Ionicons 
                    name={voiceEnabled ? "volume-high" : "volume-mute"} 
                    size={20} 
                    color={voiceEnabled ? "#fff" : "#666"} 
                  />
                  <Text style={[
                    styles.voiceToggleText,
                    voiceEnabled && styles.voiceToggleTextActive
                  ]}>
                    {voiceEnabled ? t.voiceEnabled : t.voiceDisabled}
                  </Text>
                </TouchableOpacity>

                {/* Boutons de navigation */}
                {!isNavigating ? (
                  <TouchableOpacity
                    style={styles.startNavigationButton}
                    onPress={demarrerNavigation}
                  >
                    <Ionicons name="play" size={20} color="#fff" />
                    <Text style={styles.startNavigationText}>{t.startNavigation}</Text>
                  </TouchableOpacity>
                ) : (
                  <View style={styles.navigationActiveControls}>
                    <TouchableOpacity
                      style={styles.stopNavigationButton}
                      onPress={arreterNavigation}
                    >
                      <Ionicons name="stop" size={20} color="#fff" />
                      <Text style={styles.stopNavigationText}>{t.stopNavigation}</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>

              {/* Indicateur de navigation en cours */}
              {isNavigating && (
                <View style={styles.navigationStatusContainer}>
                  <View style={styles.navigationStatusHeader}>
                    <Ionicons 
                      name={isSpeaking ? "volume-high" : "navigate"} 
                      size={24} 
                      color="#4A90D9" 
                    />
                    <Text style={styles.navigationStatusText}>
                      {language === 'fr' 
                        ? `Étape ${currentStepIndex + 1} sur ${directions.steps.length}`
                        : `Step ${currentStepIndex + 1} of ${directions.steps.length}`
                      }
                    </Text>
                  </View>
                  
                  {/* Instruction actuelle en grand */}
                  {directions.steps[currentStepIndex] && (
                    <View style={styles.currentInstructionContainer}>
                      <Text style={styles.currentInstructionText}>
                        {directions.steps[currentStepIndex].instruction}
                      </Text>
                      <Text style={styles.currentInstructionDistance}>
                        {formatDistance(directions.steps[currentStepIndex].distance)}
                      </Text>
                    </View>
                  )}

                  {/* Boutons de contrôle */}
                  <View style={styles.navigationControlButtons}>
                    <TouchableOpacity
                      style={styles.navControlButton}
                      onPress={relireInstruction}
                    >
                      <Ionicons name="refresh" size={24} color="#4A90D9" />
                      <Text style={styles.navControlButtonText}>
                        {language === 'fr' ? 'Relire' : 'Repeat'}
                      </Text>
                    </TouchableOpacity>
                    
                    <TouchableOpacity
                      style={[styles.navControlButton, styles.navControlButtonPrimary]}
                      onPress={etapeSuivante}
                    >
                      <Ionicons name="arrow-forward" size={24} color="#fff" />
                      <Text style={[styles.navControlButtonText, { color: '#fff' }]}>
                        {language === 'fr' ? 'Suivant' : 'Next'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}
              
              {/* Liste des étapes */}
              <View style={styles.stepsContainer}>
                {directions.steps.map((step, index) => (
                  <TouchableOpacity 
                    key={index} 
                    style={[
                      styles.stepItem,
                      isNavigating && index === currentStepIndex && styles.stepItemActive
                    ]}
                    onPress={() => {
                      if (isNavigating) {
                        setCurrentStepIndex(index);
                        lireInstruction(index);
                      }
                    }}
                  >
                    <View style={styles.stepIndicator}>
                      <View style={[
                        styles.stepDot,
                        isNavigating && index === currentStepIndex && styles.stepDotActive
                      ]} />
                      {index < directions.steps.length - 1 && <View style={styles.stepLine} />}
                    </View>
                    <View style={styles.stepContent}>
                      <Text style={[
                        styles.stepInstruction,
                        isNavigating && index === currentStepIndex && styles.stepInstructionActive
                      ]}>
                        {step.instruction}
                      </Text>
                      <Text style={styles.stepDistance}>
                        {formatDistance(step.distance)} • {formatDuration(step.duration)}
                      </Text>
                    </View>
                    {isNavigating && index === currentStepIndex && (
                      <Ionicons name="volume-high" size={20} color="#4A90D9" />
                    )}
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

          {/* Favorites */}
          {favorites.length > 0 && !directions && (
            <View style={styles.favoritesContainer}>
              <Text style={styles.sectionTitle}>{t.favorites}</Text>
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
              <Text style={styles.emptyStateTitle}>{t.aiTitle}</Text>
              <Text style={styles.emptyStateText}>
                {t.aiSubtitle}
              </Text>
              <View style={styles.examplesContainer}>
                <Text style={styles.examplesTitle}>{t.trySaying}</Text>
                <View style={styles.exampleRow}>
                  <Ionicons name="restaurant-outline" size={16} color="#4A90D9" />
                  <Text style={styles.exampleText}>{t.example1}</Text>
                </View>
                <View style={styles.exampleRow}>
                  <Ionicons name="medkit-outline" size={16} color="#4A90D9" />
                  <Text style={styles.exampleText}>{t.example2}</Text>
                </View>
                <View style={styles.exampleRow}>
                  <Ionicons name="cafe-outline" size={16} color="#4A90D9" />
                  <Text style={styles.exampleText}>{t.example3}</Text>
                </View>
                <View style={styles.exampleRow}>
                  <Ionicons name="bus-outline" size={16} color="#4A90D9" />
                  <Text style={styles.exampleText}>{t.example4}</Text>
                </View>
                <View style={styles.exampleRow}>
                  <Ionicons name="bed-outline" size={16} color="#4A90D9" />
                  <Text style={styles.exampleText}>{t.example5}</Text>
                </View>
              </View>
              <View style={styles.aiFeatures}>
                <View style={styles.featureItem}>
                  <Ionicons name="language-outline" size={20} color="#666" />
                  <Text style={styles.featureText}>{t.languages}</Text>
                </View>
                <View style={styles.featureItem}>
                  <Ionicons name="locate-outline" size={20} color="#666" />
                  <Text style={styles.featureText}>{t.locationAware}</Text>
                </View>
              </View>
            </View>
          )}

          {/* Loading */}
          {isLoading && (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#4A90D9" />
              <Text style={styles.loadingText}>{t.searching}</Text>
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
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  languageButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#F0F7FF',
    gap: 4,
  },
  languageText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#4A90D9',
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
  // Styles pour l'étape active
  stepItemActive: {
    backgroundColor: '#F0F7FF',
    borderRadius: 8,
    marginHorizontal: -8,
    paddingHorizontal: 8,
  },
  stepDotActive: {
    backgroundColor: '#27AE60',
    width: 16,
    height: 16,
    borderRadius: 8,
  },
  stepInstructionActive: {
    color: '#4A90D9',
    fontWeight: '600',
  },
  // Styles pour les contrôles de navigation vocale
  voiceControlsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#E8E8E8',
  },
  voiceToggleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#F5F5F5',
    gap: 6,
  },
  voiceToggleButtonActive: {
    backgroundColor: '#4A90D9',
  },
  voiceToggleText: {
    fontSize: 12,
    color: '#666',
    fontWeight: '500',
  },
  voiceToggleTextActive: {
    color: '#fff',
  },
  startNavigationButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#27AE60',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    gap: 8,
  },
  startNavigationText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  navigationActiveControls: {
    flexDirection: 'row',
    gap: 8,
  },
  stopNavigationButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E74C3C',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    gap: 8,
  },
  stopNavigationText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  navigationStatusContainer: {
    backgroundColor: '#F0F7FF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  navigationStatusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  navigationStatusText: {
    fontSize: 14,
    color: '#4A90D9',
    fontWeight: '600',
  },
  currentInstructionContainer: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 16,
    marginBottom: 12,
  },
  currentInstructionText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    lineHeight: 26,
  },
  currentInstructionDistance: {
    fontSize: 16,
    color: '#4A90D9',
    fontWeight: '500',
    marginTop: 8,
  },
  navigationControlButtons: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 16,
  },
  navControlButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 25,
    backgroundColor: '#fff',
    gap: 8,
    borderWidth: 1,
    borderColor: '#4A90D9',
  },
  navControlButtonPrimary: {
    backgroundColor: '#4A90D9',
    borderColor: '#4A90D9',
  },
  navControlButtonText: {
    fontSize: 14,
    color: '#4A90D9',
    fontWeight: '600',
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

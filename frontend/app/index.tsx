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
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Speech from 'expo-speech';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL;
const { width, height } = Dimensions.get('window');

// === COULEURS DU THÈME FUTURISTE ===
const COULEURS = {
  fondPrincipal: '#0D1117',      // Noir profond
  fondSecondaire: '#161B22',     // Noir gris
  fondCarte: '#21262D',          // Gris foncé
  violet: '#8B5CF6',             // Violet lumineux
  violetClair: '#A78BFA',        // Violet clair
  violetFonce: '#6D28D9',        // Violet foncé
  bleu: '#3B82F6',               // Bleu
  vert: '#10B981',               // Vert succès
  rouge: '#EF4444',              // Rouge erreur
  textePrincipal: '#FFFFFF',     // Blanc
  texteSecondaire: '#8B949E',    // Gris clair
  bordure: '#30363D',            // Bordure
};

// === TRADUCTIONS ===
const traductions = {
  fr: {
    appName: 'ORVIA',
    slogan: 'Assistant de vie urbain',
    searchPlaceholder: 'Que veux-tu faire ?',
    walking: 'À pied',
    driving: 'Voiture',
    cycling: 'Vélo',
    favorites: 'Favoris',
    results: 'Suggestions',
    routeTo: 'Itinéraire vers',
    aiTitle: 'ORVIA',
    aiSubtitle: 'Ton assistant de vie urbain',
    trySaying: 'Dis-moi ce que tu veux faire :',
    example1: '"Je veux sortir ce soir"',
    example2: '"Plan ma journée de samedi"',
    example3: '"Je suis fatigué, un endroit calme"',
    example4: '"Je veux faire un shooting"',
    languages: 'FR / EN',
    position: 'Position',
    searching: 'Je réfléchis...',
    addedToFavorites: 'Ajouté aux favoris !',
    success: 'Succès',
    error: 'Erreur',
    positionUnavailable: 'Position non disponible',
    routeError: 'Impossible de calculer l\'itinéraire',
    permissionDenied: 'Permission refusée',
    permissionMessage: 'L\'accès à la localisation est nécessaire.',
    errorOccurred: 'Oups, une erreur s\'est produite.',
    aiAssistant: 'ORVIA',
    voiceEnabled: 'Voix activée',
    voiceDisabled: 'Voix off',
    startNavigation: 'C\'est parti !',
    stopNavigation: 'Stop',
    home: 'Maison',
    work: 'Travail',
    addFavorite: 'Ajouter un favori',
    modeCreator: 'Créateur',
    modeSecrets: 'Secrets',
    modeFoodie: 'Foodie',
    modeSocial: 'Sortir',
    modeCalm: 'Détente',
    modePlan: 'Ma journée',
    talkToGuide: 'Parle à ORVIA',
    // Traductions pour la vitesse
    speed: 'Vitesse',
    speedLimit: 'Limite',
    kmh: 'km/h',
    speedWarning: 'Ralentis !',
    speedOk: 'Vitesse OK',
    speedMonitoring: 'Contrôle vitesse',
  },
  en: {
    appName: 'ORVIA',
    slogan: 'Urban life assistant',
    searchPlaceholder: 'What do you want to do?',
    walking: 'Walk',
    driving: 'Drive',
    cycling: 'Bike',
    favorites: 'Favorites',
    results: 'Suggestions',
    routeTo: 'Route to',
    aiTitle: 'ORVIA',
    aiSubtitle: 'Your urban life assistant',
    trySaying: 'Tell me what you want to do:',
    example1: '"I want to go out tonight"',
    example2: '"Plan my Saturday"',
    example3: '"I\'m tired, somewhere quiet"',
    example4: '"I want to do a photoshoot"',
    languages: 'FR / EN',
    position: 'Position',
    searching: 'Thinking...',
    addedToFavorites: 'Added to favorites!',
    success: 'Success',
    error: 'Error',
    positionUnavailable: 'Position unavailable',
    routeError: 'Unable to calculate route',
    permissionDenied: 'Permission denied',
    permissionMessage: 'Location access is required.',
    errorOccurred: 'Oops, something went wrong.',
    aiAssistant: 'ORVIA',
    voiceEnabled: 'Voice on',
    voiceDisabled: 'Voice off',
    startNavigation: 'Let\'s go!',
    stopNavigation: 'Stop',
    home: 'Home',
    work: 'Work',
    addFavorite: 'Add favorite',
    modeCreator: 'Creator',
    modeSecrets: 'Secrets',
    modeFoodie: 'Foodie',
    modeSocial: 'Go out',
    modeCalm: 'Relax',
    modePlan: 'My day',
    talkToGuide: 'Talk to ORVIA',
    // Speed translations
    speed: 'Speed',
    speedLimit: 'Limit',
    kmh: 'km/h',
    speedWarning: 'Slow down!',
    speedOk: 'Speed OK',
    speedMonitoring: 'Speed control',
  }
};

type Langue = 'fr' | 'en';

// === TYPES ===
interface Lieu {
  id: string;
  name: string;
  display_name: string;
  lat: number;
  lon: number;
  type: string;
  distance?: number;
}

interface EtapeItineraire {
  instruction: string;
  distance: number;
  duration: number;
  name: string;
}

interface ReponseItineraire {
  distance: number;
  duration: number;
  steps: EtapeItineraire[];
  geometry: number[][];
}

interface MessageChat {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

export default function Index() {
  // === ÉTATS ===
  const [langue, setLangue] = useState<Langue>('fr');
  const t = traductions[langue];
  
  const [localisation, setLocalisation] = useState<Location.LocationObject | null>(null);
  const [recherche, setRecherche] = useState('');
  const [chargement, setChargement] = useState(false);
  const [lieux, setLieux] = useState<Lieu[]>([]);
  const [lieuSelectionne, setLieuSelectionne] = useState<Lieu | null>(null);
  const [itineraire, setItineraire] = useState<ReponseItineraire | null>(null);
  const [modeTransport, setModeTransport] = useState<'driving' | 'walking' | 'cycling'>('walking');
  const [messagesChat, setMessagesChat] = useState<MessageChat[]>([]);
  const [favoris, setFavoris] = useState<Lieu[]>([]);
  const [sessionId] = useState(() => `session_${Date.now()}`);
  
  // États navigation vocale
  const [voixActivee, setVoixActivee] = useState(true);
  const [navigationEnCours, setNavigationEnCours] = useState(false);
  const [etapeActuelle, setEtapeActuelle] = useState(0);
  const [enTrainDeParler, setEnTrainDeParler] = useState(false);
  
  // === ÉTATS POUR LE CONTRÔLE DE VITESSE ===
  const [vitesseActuelle, setVitesseActuelle] = useState<number>(0); // en km/h
  const [alerteVitesse, setAlerteVitesse] = useState(false);
  const [derniereAlerteVitesse, setDerniereAlerteVitesse] = useState<number>(0);
  const [surveillanceVitesse, setSurveillanceVitesse] = useState(true);
  const locationSubscription = useRef<Location.LocationSubscription | null>(null);
  
  // Limites de vitesse par mode de transport (en km/h)
  const LIMITES_VITESSE = {
    walking: 7,    // Marche rapide max
    cycling: 30,   // Vélo en ville
    driving: 50,   // Vitesse en ville
  };
  
  // États UI
  const [modalChatVisible, setModalChatVisible] = useState(false);
  
  const scrollRef = useRef<ScrollView>(null);

  // === INITIALISATION ===
  useEffect(() => {
    chargerLangue();
    demanderPermissionLocalisation();
    chargerFavoris();
  }, []);

  const chargerLangue = async () => {
    try {
      const langSauvee = await AsyncStorage.getItem('app_language');
      if (langSauvee === 'fr' || langSauvee === 'en') {
        setLangue(langSauvee);
      }
    } catch (e) {
      console.error('Erreur chargement langue:', e);
    }
  };

  const changerLangue = async () => {
    const nouvelleLang = langue === 'fr' ? 'en' : 'fr';
    setLangue(nouvelleLang);
    await AsyncStorage.setItem('app_language', nouvelleLang);
  };

  // === LOCALISATION ===
  const demanderPermissionLocalisation = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        obtenirPosition();
      } else {
        Alert.alert(t.permissionDenied, t.permissionMessage);
      }
    } catch (e) {
      console.error('Erreur permission:', e);
    }
  };

  const obtenirPosition = async () => {
    try {
      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      setLocalisation(loc);
      
      // Mettre à jour la vitesse si disponible
      if (loc.coords.speed !== null && loc.coords.speed >= 0) {
        const vitesseKmh = loc.coords.speed * 3.6; // Convertir m/s en km/h
        setVitesseActuelle(Math.round(vitesseKmh));
      }
    } catch (e) {
      console.error('Erreur localisation:', e);
    }
  };

  // === SURVEILLANCE DE VITESSE EN TEMPS RÉEL ===
  const demarrerSurveillanceVitesse = async () => {
    try {
      // Arrêter la surveillance précédente si elle existe
      if (locationSubscription.current) {
        locationSubscription.current.remove();
      }
      
      locationSubscription.current = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.High,
          timeInterval: 1000, // Mise à jour chaque seconde
          distanceInterval: 5, // Ou chaque 5 mètres
        },
        (nouvellePosition) => {
          setLocalisation(nouvellePosition);
          
          // Calculer la vitesse en km/h
          if (nouvellePosition.coords.speed !== null && nouvellePosition.coords.speed >= 0) {
            const vitesseKmh = nouvellePosition.coords.speed * 3.6;
            setVitesseActuelle(Math.round(vitesseKmh));
            
            // Vérifier si on dépasse la limite
            if (surveillanceVitesse && voixActivee) {
              verifierVitesse(vitesseKmh);
            }
          }
        }
      );
    } catch (e) {
      console.error('Erreur surveillance vitesse:', e);
    }
  };

  const arreterSurveillanceVitesse = () => {
    if (locationSubscription.current) {
      locationSubscription.current.remove();
      locationSubscription.current = null;
    }
  };

  // Vérifier la vitesse et alerter si nécessaire
  const verifierVitesse = (vitesseKmh: number) => {
    const limiteActuelle = LIMITES_VITESSE[modeTransport];
    const maintenant = Date.now();
    
    // Éviter de répéter l'alerte trop souvent (attendre 10 secondes entre chaque alerte)
    if (vitesseKmh > limiteActuelle && maintenant - derniereAlerteVitesse > 10000) {
      setAlerteVitesse(true);
      setDerniereAlerteVitesse(maintenant);
      
      // Message vocal d'avertissement
      const depassement = Math.round(vitesseKmh - limiteActuelle);
      const message = langue === 'fr'
        ? `Attention ! Tu roules à ${Math.round(vitesseKmh)} kilomètres heure. C'est ${depassement} de plus que la limite. Ralentis !`
        : `Warning! You're going ${Math.round(vitesseKmh)} kilometers per hour. That's ${depassement} over the limit. Slow down!`;
      
      parler(message);
      
      // Désactiver l'alerte visuelle après 3 secondes
      setTimeout(() => setAlerteVitesse(false), 3000);
    } else if (vitesseKmh <= limiteActuelle) {
      setAlerteVitesse(false);
    }
  };

  // Démarrer/arrêter la surveillance quand la navigation commence/s'arrête
  useEffect(() => {
    if (navigationEnCours) {
      demarrerSurveillanceVitesse();
    } else {
      arreterSurveillanceVitesse();
    }
    
    return () => {
      arreterSurveillanceVitesse();
    };
  }, [navigationEnCours]);

  // === FAVORIS ===
  const chargerFavoris = async () => {
    try {
      const reponse = await axios.get(`${API_URL}/api/favorites`);
      setFavoris(reponse.data);
    } catch (e) {
      console.error('Erreur favoris:', e);
    }
  };

  const ajouterFavori = async (lieu: Lieu) => {
    try {
      await axios.post(`${API_URL}/api/favorites`, {
        name: lieu.name,
        display_name: lieu.display_name,
        lat: lieu.lat,
        lon: lieu.lon,
      });
      chargerFavoris();
      Alert.alert(t.success, t.addedToFavorites);
    } catch (e) {
      console.error('Erreur ajout favori:', e);
    }
  };

  const supprimerFavori = async (id: string) => {
    try {
      await axios.delete(`${API_URL}/api/favorites/${id}`);
      chargerFavoris();
    } catch (e) {
      console.error('Erreur suppression:', e);
    }
  };

  // === NAVIGATION VOCALE ===
  const parler = async (texte: string) => {
    if (!voixActivee) return;
    try {
      await Speech.stop();
      setEnTrainDeParler(true);
      await Speech.speak(texte, {
        language: langue === 'fr' ? 'fr-FR' : 'en-US',
        pitch: 1.0,
        rate: 0.9,
        onDone: () => setEnTrainDeParler(false),
        onError: () => setEnTrainDeParler(false),
      });
    } catch (e) {
      setEnTrainDeParler(false);
    }
  };

  const formaterDistanceVocale = (metres: number): string => {
    if (langue === 'fr') {
      if (metres < 100) return `Dans ${Math.round(metres)} mètres`;
      if (metres < 1000) return `Dans ${Math.round(metres / 10) * 10} mètres`;
      return `Dans ${(metres / 1000).toFixed(1)} kilomètres`;
    } else {
      if (metres < 100) return `In ${Math.round(metres)} meters`;
      if (metres < 1000) return `In ${Math.round(metres / 10) * 10} meters`;
      return `In ${(metres / 1000).toFixed(1)} kilometers`;
    }
  };

  const demarrerNavigation = async () => {
    if (!itineraire || !lieuSelectionne) return;
    setNavigationEnCours(true);
    setEtapeActuelle(0);
    
    const message = langue === 'fr' 
      ? `C'est parti ! Je te guide vers ${lieuSelectionne.name}. ${formaterDistanceVocale(itineraire.distance)} au total.`
      : `Let's go! I'm guiding you to ${lieuSelectionne.name}. ${formaterDistanceVocale(itineraire.distance)} total.`;
    
    await parler(message);
    setTimeout(() => lireEtape(0), 3000);
  };

  const lireEtape = async (index: number) => {
    if (!itineraire || !navigationEnCours) return;
    if (index >= itineraire.steps.length) {
      const msgArrivee = langue === 'fr' ? 'Tu es arrivé ! Bonne visite !' : 'You\'ve arrived! Enjoy!';
      await parler(msgArrivee);
      setNavigationEnCours(false);
      return;
    }
    
    const etape = itineraire.steps[index];
    setEtapeActuelle(index);
    await parler(`${formaterDistanceVocale(etape.distance)}. ${etape.instruction}`);
  };

  const arreterNavigation = async () => {
    setNavigationEnCours(false);
    setEtapeActuelle(0);
    await Speech.stop();
  };

  // === RECHERCHE IA ===
  const rechercherIA = async () => {
    if (!recherche.trim()) return;
    Keyboard.dismiss();
    setChargement(true);
    setLieux([]);
    setLieuSelectionne(null);
    setItineraire(null);
    
    // Ajouter message utilisateur
    const msgUser: MessageChat = {
      id: `msg_${Date.now()}`,
      role: 'user',
      content: recherche,
    };
    setMessagesChat(prev => [...prev, msgUser]);
    
    try {
      const reponse = await axios.post(`${API_URL}/api/ai/query`, {
        query: recherche,
        lat: localisation?.coords.latitude,
        lon: localisation?.coords.longitude,
        session_id: sessionId,
      });
      
      const msgIA: MessageChat = {
        id: `msg_${Date.now()}_ia`,
        role: 'assistant',
        content: reponse.data.message,
      };
      setMessagesChat(prev => [...prev, msgIA]);
      
      if (reponse.data.places?.length > 0) {
        setLieux(reponse.data.places);
      }
      
      setRecherche('');
      
    } catch (e) {
      const msgErreur: MessageChat = {
        id: `msg_${Date.now()}_err`,
        role: 'assistant',
        content: t.errorOccurred,
      };
      setMessagesChat(prev => [...prev, msgErreur]);
    } finally {
      setChargement(false);
    }
  };

  // === ITINÉRAIRE ===
  const obtenirItineraire = async (lieu: Lieu) => {
    if (!localisation) {
      Alert.alert(t.error, t.positionUnavailable);
      return;
    }
    
    setChargement(true);
    setLieuSelectionne(lieu);
    
    try {
      const reponse = await axios.post(`${API_URL}/api/directions`, {
        start_lat: localisation.coords.latitude,
        start_lon: localisation.coords.longitude,
        end_lat: lieu.lat,
        end_lon: lieu.lon,
        mode: modeTransport,
      });
      setItineraire(reponse.data);
    } catch (e) {
      Alert.alert(t.error, t.routeError);
    } finally {
      setChargement(false);
    }
  };

  // === FORMATAGE ===
  const formaterDistance = (metres: number): string => {
    if (metres < 1000) return `${Math.round(metres)} m`;
    return `${(metres / 1000).toFixed(1)} km`;
  };

  const formaterDuree = (secondes: number): string => {
    const minutes = Math.round(secondes / 60);
    if (minutes < 60) return `${minutes} min`;
    return `${Math.floor(minutes / 60)}h ${minutes % 60}min`;
  };

  // === MODES DE VIE ===
  const modesVie = [
    { id: 'conduite', icon: 'car-sport', label: langue === 'fr' ? 'Conduite' : 'Driving', query: langue === 'fr' ? 'Aide-moi à conduire' : 'Help me drive', color: '#EF4444' },
    { id: 'sortir', icon: 'moon', label: langue === 'fr' ? 'Sortir' : 'Go out', query: langue === 'fr' ? 'Je veux sortir ce soir' : 'I want to go out tonight', color: '#8B5CF6' },
    { id: 'plan', icon: 'calendar', label: langue === 'fr' ? 'Ma journée' : 'My day', query: langue === 'fr' ? 'Plan ma journée' : 'Plan my day', color: '#3B82F6' },
    { id: 'creator', icon: 'camera', label: langue === 'fr' ? 'Créateur' : 'Creator', query: langue === 'fr' ? 'Je veux faire un shooting' : 'I want to do a photoshoot', color: '#EC4899' },
    { id: 'urgence', icon: 'warning', label: langue === 'fr' ? 'Urgence' : 'Emergency', query: langue === 'fr' ? 'Urgence accident' : 'Emergency accident', color: '#F59E0B' },
  ];
  
  // === SOUS-MODES CONDUITE ===
  const modesConduite = [
    { id: 'trafic', icon: 'analytics', label: langue === 'fr' ? 'Trafic' : 'Traffic', query: langue === 'fr' ? 'Y a des embouteillages?' : 'Any traffic jams?' },
    { id: 'essence', icon: 'flame', label: langue === 'fr' ? 'Essence' : 'Fuel', query: langue === 'fr' ? 'Trouve une station essence' : 'Find a gas station' },
    { id: 'parking', icon: 'car', label: 'Parking', query: langue === 'fr' ? 'Trouve un parking' : 'Find parking' },
    { id: 'code', icon: 'book', label: langue === 'fr' ? 'Code' : 'Rules', query: langue === 'fr' ? 'Quiz code de la route' : 'Driving rules quiz' },
    { id: 'pays', icon: 'globe', label: langue === 'fr' ? 'Pays' : 'Country', query: langue === 'fr' ? 'Code de la route en Allemagne' : 'Driving rules in Germany' },
    { id: 'meteo', icon: 'rainy', label: langue === 'fr' ? 'Météo' : 'Weather', query: langue === 'fr' ? 'Conseils conduite sous la pluie' : 'Driving tips in rain' },
  ];

  const modesTransport = [
    { mode: 'walking' as const, icon: 'walk', label: t.walking },
    { mode: 'driving' as const, icon: 'car', label: t.driving },
    { mode: 'cycling' as const, icon: 'bicycle', label: t.cycling },
  ];

  // === RENDU ===
  return (
    <View style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.keyboardView}
        >
          {/* === EN-TÊTE === */}
          <View style={styles.header}>
            <View style={styles.logoContainer}>
              <View style={styles.logoIcon}>
                <Ionicons name="navigate" size={24} color={COULEURS.violet} />
              </View>
              <View>
                <Text style={styles.logoText}>{t.appName}</Text>
                <Text style={styles.sloganText}>{t.slogan}</Text>
              </View>
            </View>
            <TouchableOpacity style={styles.languageBtn} onPress={changerLangue}>
              <Text style={styles.languageText}>{langue.toUpperCase()}</Text>
              <Ionicons name="globe-outline" size={16} color={COULEURS.violet} />
            </TouchableOpacity>
          </View>

          {/* === BARRE DE RECHERCHE === */}
          <View style={styles.searchSection}>
            <View style={styles.searchContainer}>
              <Ionicons name="search" size={20} color={COULEURS.texteSecondaire} />
              <TextInput
                style={styles.searchInput}
                placeholder={t.searchPlaceholder}
                placeholderTextColor={COULEURS.texteSecondaire}
                value={recherche}
                onChangeText={setRecherche}
                onSubmitEditing={rechercherIA}
                returnKeyType="search"
              />
              {recherche.length > 0 && (
                <TouchableOpacity onPress={() => setRecherche('')}>
                  <Ionicons name="close-circle" size={20} color={COULEURS.texteSecondaire} />
                </TouchableOpacity>
              )}
            </View>
            <TouchableOpacity
              style={styles.searchBtn}
              onPress={rechercherIA}
              disabled={chargement}
            >
              {chargement ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Ionicons name="send" size={18} color="#fff" />
              )}
            </TouchableOpacity>
          </View>

          {/* === MODES DE VIE === */}
          <View style={styles.modesContainer}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {modesVie.map((mode) => (
                <TouchableOpacity
                  key={mode.id}
                  style={[styles.modeChip, { borderColor: mode.color }]}
                  onPress={() => {
                    setRecherche(mode.query);
                    rechercherIA();
                  }}
                >
                  <Ionicons name={mode.icon as any} size={16} color={mode.color} />
                  <Text style={[styles.modeText, { color: mode.color }]}>{mode.label}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          {/* === ASSISTANT CONDUITE === */}
          <View style={styles.conduiteSection}>
            <Text style={styles.conduiteSectionTitle}>
              {langue === 'fr' ? '🚗 Assistant Conduite' : '🚗 Driving Assistant'}
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {modesConduite.map((mode) => (
                <TouchableOpacity
                  key={mode.id}
                  style={styles.conduiteChip}
                  onPress={() => {
                    setRecherche(mode.query);
                    rechercherIA();
                  }}
                >
                  <Ionicons name={mode.icon as any} size={14} color={COULEURS.rouge} />
                  <Text style={styles.conduiteChipText}>{mode.label}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          {/* === MODES DE TRANSPORT === */}
          <View style={styles.transportSection}>
            {modesTransport.map((mode) => (
              <TouchableOpacity
                key={mode.mode}
                style={[
                  styles.transportBtn,
                  modeTransport === mode.mode && styles.transportBtnActive,
                ]}
                onPress={() => {
                  setModeTransport(mode.mode);
                  if (lieuSelectionne) obtenirItineraire(lieuSelectionne);
                }}
              >
                <Ionicons
                  name={mode.icon as any}
                  size={20}
                  color={modeTransport === mode.mode ? '#fff' : COULEURS.texteSecondaire}
                />
                <Text style={[
                  styles.transportText,
                  modeTransport === mode.mode && styles.transportTextActive,
                ]}>
                  {mode.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* === CONTENU PRINCIPAL === */}
          <ScrollView
            ref={scrollRef}
            style={styles.mainContent}
            showsVerticalScrollIndicator={false}
          >
            {/* Messages Chat */}
            {messagesChat.length > 0 && (
              <View style={styles.chatSection}>
                <View style={styles.chatHeader}>
                  <Ionicons name="chatbubbles" size={18} color={COULEURS.violet} />
                  <Text style={styles.chatTitle}>{t.aiAssistant}</Text>
                  <TouchableOpacity onPress={() => setMessagesChat([])}>
                    <Ionicons name="trash-outline" size={18} color={COULEURS.texteSecondaire} />
                  </TouchableOpacity>
                </View>
                {messagesChat.slice(-4).map((msg) => (
                  <View
                    key={msg.id}
                    style={[
                      styles.chatBubble,
                      msg.role === 'user' ? styles.userBubble : styles.aiBubble,
                    ]}
                  >
                    <Text style={[
                      styles.chatText,
                      msg.role === 'user' && styles.userText,
                    ]}>
                      {msg.content}
                    </Text>
                  </View>
                ))}
              </View>
            )}

            {/* Résultats */}
            {lieux.length > 0 && (
              <View style={styles.resultsSection}>
                <Text style={styles.sectionTitle}>{t.results}</Text>
                {lieux.map((lieu) => (
                  <TouchableOpacity
                    key={lieu.id}
                    style={[
                      styles.placeCard,
                      lieuSelectionne?.id === lieu.id && styles.placeCardSelected,
                    ]}
                    onPress={() => obtenirItineraire(lieu)}
                  >
                    <View style={styles.placeIcon}>
                      <Ionicons name="location" size={20} color={COULEURS.violet} />
                    </View>
                    <View style={styles.placeInfo}>
                      <Text style={styles.placeName}>{lieu.name}</Text>
                      <Text style={styles.placeAddress} numberOfLines={1}>
                        {lieu.display_name}
                      </Text>
                      {lieu.distance && (
                        <Text style={styles.placeDistance}>
                          {formaterDistance(lieu.distance)}
                        </Text>
                      )}
                    </View>
                    <View style={styles.placeActions}>
                      <TouchableOpacity
                        style={styles.actionBtn}
                        onPress={() => ajouterFavori(lieu)}
                      >
                        <Ionicons name="heart-outline" size={18} color={COULEURS.rouge} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.actionBtn, styles.goBtn]}
                        onPress={() => obtenirItineraire(lieu)}
                      >
                        <Ionicons name="navigate" size={18} color="#fff" />
                      </TouchableOpacity>
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            {/* Itinéraire */}
            {itineraire && lieuSelectionne && (
              <View style={styles.directionsSection}>
                <View style={styles.directionsHeader}>
                  <Text style={styles.sectionTitle}>{t.routeTo} {lieuSelectionne.name}</Text>
                  <View style={styles.directionsSummary}>
                    <View style={styles.summaryItem}>
                      <Ionicons name="time" size={18} color={COULEURS.violet} />
                      <Text style={styles.summaryText}>{formaterDuree(itineraire.duration)}</Text>
                    </View>
                    <View style={styles.summaryItem}>
                      <Ionicons name="map" size={18} color={COULEURS.violet} />
                      <Text style={styles.summaryText}>{formaterDistance(itineraire.distance)}</Text>
                    </View>
                  </View>
                </View>

                {/* Contrôles Navigation Vocale */}
                <View style={styles.voiceControls}>
                  <TouchableOpacity
                    style={[styles.voiceToggle, voixActivee && styles.voiceToggleActive]}
                    onPress={() => setVoixActivee(!voixActivee)}
                  >
                    <Ionicons 
                      name={voixActivee ? "volume-high" : "volume-mute"} 
                      size={18} 
                      color={voixActivee ? "#fff" : COULEURS.texteSecondaire} 
                    />
                    <Text style={[styles.voiceToggleText, voixActivee && { color: '#fff' }]}>
                      {voixActivee ? t.voiceEnabled : t.voiceDisabled}
                    </Text>
                  </TouchableOpacity>

                  {!navigationEnCours ? (
                    <TouchableOpacity style={styles.startNavBtn} onPress={demarrerNavigation}>
                      <Ionicons name="play" size={18} color="#fff" />
                      <Text style={styles.startNavText}>{t.startNavigation}</Text>
                    </TouchableOpacity>
                  ) : (
                    <TouchableOpacity style={styles.stopNavBtn} onPress={arreterNavigation}>
                      <Ionicons name="stop" size={18} color="#fff" />
                      <Text style={styles.stopNavText}>{t.stopNavigation}</Text>
                    </TouchableOpacity>
                  )}
                </View>

                {/* === INDICATEUR DE VITESSE === */}
                {navigationEnCours && (
                  <View style={[
                    styles.speedIndicator,
                    alerteVitesse && styles.speedIndicatorWarning
                  ]}>
                    <View style={styles.speedMainDisplay}>
                      <Ionicons 
                        name={alerteVitesse ? "warning" : "speedometer"} 
                        size={28} 
                        color={alerteVitesse ? COULEURS.rouge : COULEURS.vert} 
                      />
                      <View style={styles.speedNumbers}>
                        <Text style={[
                          styles.speedValue,
                          alerteVitesse && styles.speedValueWarning
                        ]}>
                          {vitesseActuelle}
                        </Text>
                        <Text style={styles.speedUnit}>{t.kmh}</Text>
                      </View>
                    </View>
                    
                    <View style={styles.speedLimitDisplay}>
                      <Text style={styles.speedLimitLabel}>{t.speedLimit}</Text>
                      <Text style={styles.speedLimitValue}>
                        {LIMITES_VITESSE[modeTransport]} {t.kmh}
                      </Text>
                    </View>
                    
                    {alerteVitesse && (
                      <View style={styles.speedWarningBanner}>
                        <Ionicons name="alert-circle" size={16} color="#fff" />
                        <Text style={styles.speedWarningText}>{t.speedWarning}</Text>
                      </View>
                    )}
                    
                    {!alerteVitesse && vitesseActuelle > 0 && (
                      <View style={styles.speedOkBanner}>
                        <Ionicons name="checkmark-circle" size={16} color="#fff" />
                        <Text style={styles.speedOkText}>{t.speedOk}</Text>
                      </View>
                    )}
                  </View>
                )}

                {/* Étape Actuelle */}
                {navigationEnCours && itineraire.steps[etapeActuelle] && (
                  <View style={styles.currentStepCard}>
                    <View style={styles.currentStepHeader}>
                      <Ionicons name={enTrainDeParler ? "volume-high" : "navigate"} size={24} color={COULEURS.violet} />
                      <Text style={styles.currentStepNum}>
                        {langue === 'fr' ? `Étape ${etapeActuelle + 1}/${itineraire.steps.length}` : `Step ${etapeActuelle + 1}/${itineraire.steps.length}`}
                      </Text>
                    </View>
                    <Text style={styles.currentStepText}>
                      {itineraire.steps[etapeActuelle].instruction}
                    </Text>
                    <Text style={styles.currentStepDistance}>
                      {formaterDistance(itineraire.steps[etapeActuelle].distance)}
                    </Text>
                    <View style={styles.navControlBtns}>
                      <TouchableOpacity style={styles.navCtrlBtn} onPress={() => lireEtape(etapeActuelle)}>
                        <Ionicons name="refresh" size={20} color={COULEURS.violet} />
                        <Text style={styles.navCtrlText}>{langue === 'fr' ? 'Relire' : 'Repeat'}</Text>
                      </TouchableOpacity>
                      <TouchableOpacity 
                        style={[styles.navCtrlBtn, styles.navCtrlBtnPrimary]} 
                        onPress={() => lireEtape(etapeActuelle + 1)}
                      >
                        <Ionicons name="arrow-forward" size={20} color="#fff" />
                        <Text style={[styles.navCtrlText, { color: '#fff' }]}>{langue === 'fr' ? 'Suivant' : 'Next'}</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}

                {/* Liste des Étapes */}
                <View style={styles.stepsContainer}>
                  {itineraire.steps.map((etape, index) => (
                    <TouchableOpacity
                      key={index}
                      style={[
                        styles.stepItem,
                        navigationEnCours && index === etapeActuelle && styles.stepItemActive,
                      ]}
                      onPress={() => navigationEnCours && lireEtape(index)}
                    >
                      <View style={styles.stepIndicator}>
                        <View style={[
                          styles.stepDot,
                          navigationEnCours && index === etapeActuelle && styles.stepDotActive,
                        ]} />
                        {index < itineraire.steps.length - 1 && <View style={styles.stepLine} />}
                      </View>
                      <View style={styles.stepContent}>
                        <Text style={[
                          styles.stepInstruction,
                          navigationEnCours && index === etapeActuelle && styles.stepInstructionActive,
                        ]}>
                          {etape.instruction}
                        </Text>
                        <Text style={styles.stepDistance}>
                          {formaterDistance(etape.distance)} • {formaterDuree(etape.duration)}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}

            {/* Favoris */}
            {favoris.length > 0 && !itineraire && (
              <View style={styles.favoritesSection}>
                <Text style={styles.sectionTitle}>{t.favorites}</Text>
                {favoris.map((fav) => (
                  <TouchableOpacity
                    key={fav.id}
                    style={styles.favoriteCard}
                    onPress={() => obtenirItineraire(fav)}
                  >
                    <Ionicons name="heart" size={18} color={COULEURS.rouge} />
                    <Text style={styles.favoriteName}>{fav.name}</Text>
                    <TouchableOpacity onPress={() => supprimerFavori(fav.id)}>
                      <Ionicons name="close-circle" size={20} color={COULEURS.texteSecondaire} />
                    </TouchableOpacity>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            {/* État Vide */}
            {!chargement && lieux.length === 0 && !itineraire && messagesChat.length === 0 && (
              <View style={styles.emptyState}>
                <View style={styles.emptyIcon}>
                  <Ionicons name="sparkles" size={48} color={COULEURS.violet} />
                </View>
                <Text style={styles.emptyTitle}>{t.aiTitle}</Text>
                <Text style={styles.emptySubtitle}>{t.aiSubtitle}</Text>
                
                <View style={styles.examplesCard}>
                  <Text style={styles.examplesTitle}>{t.trySaying}</Text>
                  {[t.example1, t.example2, t.example3, t.example4].map((ex, i) => (
                    <TouchableOpacity
                      key={i}
                      style={styles.exampleRow}
                      onPress={() => setRecherche(ex.replace(/"/g, ''))}
                    >
                      <Ionicons name="chatbubble-outline" size={14} color={COULEURS.violet} />
                      <Text style={styles.exampleText}>{ex}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}

            {/* Chargement */}
            {chargement && (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={COULEURS.violet} />
                <Text style={styles.loadingText}>{t.searching}</Text>
              </View>
            )}

            <View style={styles.bottomSpacer} />
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>

      {/* === BOUTON IA FLOTTANT === */}
      <TouchableOpacity
        style={styles.floatingBtn}
        onPress={() => setModalChatVisible(true)}
      >
        <Ionicons name="chatbubble-ellipses" size={24} color="#fff" />
      </TouchableOpacity>

      {/* === MODAL CHAT === */}
      <Modal
        visible={modalChatVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setModalChatVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{t.talkToGuide}</Text>
              <TouchableOpacity onPress={() => setModalChatVisible(false)}>
                <Ionicons name="close" size={24} color={COULEURS.textePrincipal} />
              </TouchableOpacity>
            </View>
            
            <ScrollView style={styles.modalChat}>
              {messagesChat.map((msg) => (
                <View
                  key={msg.id}
                  style={[
                    styles.modalBubble,
                    msg.role === 'user' ? styles.modalUserBubble : styles.modalAiBubble,
                  ]}
                >
                  <Text style={[styles.modalBubbleText, msg.role === 'user' && { color: '#fff' }]}>
                    {msg.content}
                  </Text>
                </View>
              ))}
            </ScrollView>
            
            <View style={styles.modalInputContainer}>
              <TextInput
                style={styles.modalInput}
                placeholder={t.searchPlaceholder}
                placeholderTextColor={COULEURS.texteSecondaire}
                value={recherche}
                onChangeText={setRecherche}
                onSubmitEditing={() => {
                  rechercherIA();
                }}
              />
              <TouchableOpacity style={styles.modalSendBtn} onPress={rechercherIA}>
                <Ionicons name="send" size={20} color="#fff" />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// === STYLES ===
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COULEURS.fondPrincipal,
  },
  safeArea: {
    flex: 1,
  },
  keyboardView: {
    flex: 1,
  },
  
  // En-tête
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COULEURS.bordure,
  },
  logoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  logoIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COULEURS.fondSecondaire,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoText: {
    fontSize: 20,
    fontWeight: '700',
    color: COULEURS.textePrincipal,
  },
  sloganText: {
    fontSize: 12,
    color: COULEURS.texteSecondaire,
  },
  languageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: COULEURS.fondSecondaire,
    gap: 4,
  },
  languageText: {
    fontSize: 12,
    fontWeight: '600',
    color: COULEURS.violet,
  },

  // Recherche
  searchSection: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 10,
  },
  searchContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COULEURS.fondSecondaire,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 48,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: COULEURS.textePrincipal,
  },
  searchBtn: {
    width: 48,
    height: 48,
    backgroundColor: COULEURS.violet,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },

  // Modes spéciaux
  modesContainer: {
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  modeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: COULEURS.fondSecondaire,
    borderRadius: 20,
    marginRight: 8,
    gap: 6,
    borderWidth: 1,
    borderColor: COULEURS.bordure,
  },
  modeText: {
    color: COULEURS.textePrincipal,
    fontSize: 13,
    fontWeight: '500',
  },

  // Transport
  transportSection: {
    flexDirection: 'row',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 16,
    gap: 12,
  },
  transportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: COULEURS.fondSecondaire,
    gap: 6,
  },
  transportBtnActive: {
    backgroundColor: COULEURS.violet,
  },
  transportText: {
    fontSize: 13,
    color: COULEURS.texteSecondaire,
    fontWeight: '500',
  },
  transportTextActive: {
    color: '#fff',
  },

  // Contenu principal
  mainContent: {
    flex: 1,
  },

  // Chat
  chatSection: {
    margin: 16,
    backgroundColor: COULEURS.fondSecondaire,
    borderRadius: 12,
    padding: 12,
  },
  chatHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  chatTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: COULEURS.textePrincipal,
  },
  chatBubble: {
    maxWidth: '85%',
    marginVertical: 4,
    padding: 12,
    borderRadius: 12,
  },
  userBubble: {
    backgroundColor: COULEURS.violet,
    alignSelf: 'flex-end',
    borderBottomRightRadius: 4,
  },
  aiBubble: {
    backgroundColor: COULEURS.fondCarte,
    alignSelf: 'flex-start',
    borderBottomLeftRadius: 4,
  },
  chatText: {
    fontSize: 14,
    color: COULEURS.textePrincipal,
    lineHeight: 20,
  },
  userText: {
    color: '#fff',
  },

  // Section Assistant Conduite
  conduiteSection: {
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  conduiteSectionTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: COULEURS.rouge,
    marginBottom: 8,
  },
  conduiteChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: COULEURS.fondSecondaire,
    borderRadius: 16,
    marginRight: 8,
    gap: 4,
    borderWidth: 1,
    borderColor: COULEURS.rouge,
  },
  conduiteChipText: {
    color: COULEURS.textePrincipal,
    fontSize: 11,
    fontWeight: '500',
  },

  // Résultats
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

  // Directions
  directionsSection: {
    margin: 16,
    marginTop: 8,
    backgroundColor: COULEURS.fondSecondaire,
    borderRadius: 12,
    padding: 16,
  },
  directionsHeader: {
    marginBottom: 12,
  },
  directionsSummary: {
    flexDirection: 'row',
    marginTop: 8,
    gap: 20,
  },
  summaryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  summaryText: {
    fontSize: 15,
    fontWeight: '600',
    color: COULEURS.textePrincipal,
  },
  
  // Contrôles vocaux
  voiceControls: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COULEURS.bordure,
  },
  voiceToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: COULEURS.fondCarte,
    gap: 6,
  },
  voiceToggleActive: {
    backgroundColor: COULEURS.violet,
  },
  voiceToggleText: {
    fontSize: 12,
    color: COULEURS.texteSecondaire,
    fontWeight: '500',
  },
  startNavBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COULEURS.vert,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    gap: 6,
  },
  startNavText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  stopNavBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COULEURS.rouge,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    gap: 6,
  },
  stopNavText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },

  // === INDICATEUR DE VITESSE ===
  speedIndicator: {
    backgroundColor: COULEURS.fondCarte,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 2,
    borderColor: COULEURS.vert,
  },
  speedIndicatorWarning: {
    borderColor: COULEURS.rouge,
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
  },
  speedMainDisplay: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  speedNumbers: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  speedValue: {
    fontSize: 48,
    fontWeight: '700',
    color: COULEURS.vert,
  },
  speedValueWarning: {
    color: COULEURS.rouge,
  },
  speedUnit: {
    fontSize: 16,
    color: COULEURS.texteSecondaire,
    fontWeight: '500',
  },
  speedLimitDisplay: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COULEURS.bordure,
  },
  speedLimitLabel: {
    fontSize: 12,
    color: COULEURS.texteSecondaire,
  },
  speedLimitValue: {
    fontSize: 14,
    fontWeight: '600',
    color: COULEURS.textePrincipal,
  },
  speedWarningBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COULEURS.rouge,
    borderRadius: 8,
    padding: 8,
    marginTop: 12,
    gap: 6,
  },
  speedWarningText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  speedOkBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COULEURS.vert,
    borderRadius: 8,
    padding: 8,
    marginTop: 12,
    gap: 6,
  },
  speedOkText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },

  // Étape actuelle
  currentStepCard: {
    backgroundColor: COULEURS.fondCarte,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  currentStepHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  currentStepNum: {
    fontSize: 13,
    color: COULEURS.violet,
    fontWeight: '600',
  },
  currentStepText: {
    fontSize: 18,
    fontWeight: '600',
    color: COULEURS.textePrincipal,
    lineHeight: 26,
  },
  currentStepDistance: {
    fontSize: 16,
    color: COULEURS.violet,
    fontWeight: '500',
    marginTop: 8,
  },
  navControlBtns: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
    marginTop: 16,
  },
  navCtrlBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: COULEURS.fondSecondaire,
    gap: 6,
    borderWidth: 1,
    borderColor: COULEURS.violet,
  },
  navCtrlBtnPrimary: {
    backgroundColor: COULEURS.violet,
    borderColor: COULEURS.violet,
  },
  navCtrlText: {
    fontSize: 13,
    color: COULEURS.violet,
    fontWeight: '600',
  },

  // Étapes
  stepsContainer: {
    marginTop: 8,
  },
  stepItem: {
    flexDirection: 'row',
    minHeight: 50,
    paddingVertical: 4,
  },
  stepItemActive: {
    backgroundColor: COULEURS.fondCarte,
    borderRadius: 8,
    marginHorizontal: -8,
    paddingHorizontal: 8,
  },
  stepIndicator: {
    width: 20,
    alignItems: 'center',
  },
  stepDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COULEURS.violet,
  },
  stepDotActive: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: COULEURS.vert,
  },
  stepLine: {
    flex: 1,
    width: 2,
    backgroundColor: COULEURS.bordure,
    marginVertical: 4,
  },
  stepContent: {
    flex: 1,
    paddingLeft: 10,
    paddingBottom: 12,
  },
  stepInstruction: {
    fontSize: 14,
    color: COULEURS.textePrincipal,
    lineHeight: 20,
  },
  stepInstructionActive: {
    color: COULEURS.violet,
    fontWeight: '600',
  },
  stepDistance: {
    fontSize: 12,
    color: COULEURS.texteSecondaire,
    marginTop: 2,
  },

  // Favoris
  favoritesSection: {
    margin: 16,
    marginTop: 8,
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
  favoriteName: {
    flex: 1,
    fontSize: 14,
    color: COULEURS.textePrincipal,
    fontWeight: '500',
  },

  // État vide
  emptyState: {
    alignItems: 'center',
    paddingVertical: 40,
    paddingHorizontal: 24,
  },
  emptyIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: COULEURS.fondSecondaire,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: COULEURS.textePrincipal,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    color: COULEURS.texteSecondaire,
    marginBottom: 24,
  },
  examplesCard: {
    width: '100%',
    backgroundColor: COULEURS.fondSecondaire,
    borderRadius: 12,
    padding: 16,
  },
  examplesTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: COULEURS.violet,
    marginBottom: 12,
  },
  exampleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COULEURS.bordure,
  },
  exampleText: {
    fontSize: 14,
    color: COULEURS.textePrincipal,
  },

  // Chargement
  loadingContainer: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: COULEURS.texteSecondaire,
  },

  // Espace bas
  bottomSpacer: {
    height: 80,
  },

  // Bouton flottant
  floatingBtn: {
    position: 'absolute',
    bottom: 24,
    right: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COULEURS.violet,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 8,
    shadowColor: COULEURS.violet,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },

  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: COULEURS.fondPrincipal,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    height: height * 0.7,
    padding: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COULEURS.textePrincipal,
  },
  modalChat: {
    flex: 1,
    marginBottom: 12,
  },
  modalBubble: {
    maxWidth: '85%',
    marginVertical: 4,
    padding: 12,
    borderRadius: 12,
  },
  modalUserBubble: {
    backgroundColor: COULEURS.violet,
    alignSelf: 'flex-end',
  },
  modalAiBubble: {
    backgroundColor: COULEURS.fondSecondaire,
    alignSelf: 'flex-start',
  },
  modalBubbleText: {
    fontSize: 14,
    color: COULEURS.textePrincipal,
  },
  modalInputContainer: {
    flexDirection: 'row',
    gap: 10,
  },
  modalInput: {
    flex: 1,
    backgroundColor: COULEURS.fondSecondaire,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    color: COULEURS.textePrincipal,
    fontSize: 15,
  },
  modalSendBtn: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: COULEURS.violet,
    justifyContent: 'center',
    alignItems: 'center',
  },
});

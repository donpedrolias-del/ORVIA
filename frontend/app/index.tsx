import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Text,
  Platform,
  KeyboardAvoidingView,
  Keyboard,
  Alert,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Speech from 'expo-speech';

// === Composants ===
import Header from '../src/components/Header';
import SearchBar from '../src/components/SearchBar';
import ModeChips from '../src/components/ModeChips';
import DriveAssistant from '../src/components/DriveAssistant';
import TransportModes from '../src/components/TransportModes';
import ChatSection from '../src/components/ChatSection';
import ResultsList from '../src/components/ResultsList';
import DirectionsPanel from '../src/components/DirectionsPanel';
import FavoritesSection from '../src/components/FavoritesSection';
import EmptyState from '../src/components/EmptyState';
import ChatModal from '../src/components/ChatModal';
import ParkingSection, { ParkingResult } from '../src/components/ParkingSection';

// === Constantes ===
import { COULEURS } from '../src/constants/colors';
import { traductions, Langue } from '../src/constants/translations';
import { Lieu, ReponseItineraire, MessageChat, ModeTransport } from '../src/types';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

// Limites de vitesse par mode de transport (en km/h)
const LIMITES_VITESSE: Record<ModeTransport, number> = {
  walking: 7,
  cycling: 30,
  driving: 50,
};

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
  const [modeTransport, setModeTransport] = useState<ModeTransport>('walking');
  const [messagesChat, setMessagesChat] = useState<MessageChat[]>([]);
  const [favoris, setFavoris] = useState<Lieu[]>([]);
  const [sessionId] = useState(() => `session_${Date.now()}`);

  // Navigation vocale
  const [voixActivee, setVoixActivee] = useState(true);
  const [navigationEnCours, setNavigationEnCours] = useState(false);
  const [etapeActuelle, setEtapeActuelle] = useState(0);
  const [enTrainDeParler, setEnTrainDeParler] = useState(false);

  // Contrôle de vitesse
  const [vitesseActuelle, setVitesseActuelle] = useState(0);
  const [alerteVitesse, setAlerteVitesse] = useState(false);
  const [derniereAlerteVitesse, setDerniereAlerteVitesse] = useState(0);
  const [surveillanceVitesse, setSurveillanceVitesse] = useState(true);
  const locationSubscription = useRef<Location.LocationSubscription | null>(null);

  // UI
  const [modalChatVisible, setModalChatVisible] = useState(false);
  const [showParking, setShowParking] = useState(false);
  const [parkingResults, setParkingResults] = useState<ParkingResult[]>([]);
  const [parkingLoading, setParkingLoading] = useState(false);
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
      if (loc.coords.speed !== null && loc.coords.speed >= 0) {
        setVitesseActuelle(Math.round(loc.coords.speed * 3.6));
      }
    } catch (e) {
      console.error('Erreur localisation:', e);
    }
  };

  // === SURVEILLANCE DE VITESSE ===
  const demarrerSurveillanceVitesse = async () => {
    try {
      if (locationSubscription.current) {
        locationSubscription.current.remove();
      }
      locationSubscription.current = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.High,
          timeInterval: 1000,
          distanceInterval: 5,
        },
        (nouvellePosition) => {
          setLocalisation(nouvellePosition);
          if (nouvellePosition.coords.speed !== null && nouvellePosition.coords.speed >= 0) {
            const vitesseKmh = nouvellePosition.coords.speed * 3.6;
            setVitesseActuelle(Math.round(vitesseKmh));
            if (surveillanceVitesse && voixActivee) {
              verifierVitesse(vitesseKmh);
            }
          }
        },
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

  const verifierVitesse = (vitesseKmh: number) => {
    const limiteActuelle = LIMITES_VITESSE[modeTransport];
    const maintenant = Date.now();
    if (vitesseKmh > limiteActuelle && maintenant - derniereAlerteVitesse > 10000) {
      setAlerteVitesse(true);
      setDerniereAlerteVitesse(maintenant);
      const depassement = Math.round(vitesseKmh - limiteActuelle);
      const message =
        langue === 'fr'
          ? `Attention ! Tu roules à ${Math.round(vitesseKmh)} kilomètres heure. C'est ${depassement} de plus que la limite. Ralentis !`
          : `Warning! You're going ${Math.round(vitesseKmh)} kilometers per hour. That's ${depassement} over the limit. Slow down!`;
      parler(message);
      setTimeout(() => setAlerteVitesse(false), 3000);
    } else if (vitesseKmh <= limiteActuelle) {
      setAlerteVitesse(false);
    }
  };

  useEffect(() => {
    if (navigationEnCours) {
      demarrerSurveillanceVitesse();
    } else {
      arreterSurveillanceVitesse();
    }
    return () => arreterSurveillanceVitesse();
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
    const message =
      langue === 'fr'
        ? `C'est parti ! Je te guide vers ${lieuSelectionne.name}. ${formaterDistanceVocale(itineraire.distance)} au total.`
        : `Let's go! I'm guiding you to ${lieuSelectionne.name}. ${formaterDistanceVocale(itineraire.distance)} total.`;
    await parler(message);
    setTimeout(() => lireEtape(0), 3000);
  };

  const lireEtape = async (index: number) => {
    if (!itineraire || !navigationEnCours) return;
    if (index >= itineraire.steps.length) {
      const msgArrivee = langue === 'fr' ? 'Tu es arrivé ! Bonne visite !' : "You've arrived! Enjoy!";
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
  // FIX: Accepte une query en paramètre pour éviter le bug de state asynchrone
  const rechercherIA = useCallback(
    async (queryDirecte?: string) => {
      const queryAUtiliser = queryDirecte || recherche;
      if (!queryAUtiliser.trim()) return;
      Keyboard.dismiss();
      setChargement(true);
      setLieux([]);
      setLieuSelectionne(null);
      setItineraire(null);

      const msgUser: MessageChat = {
        id: `msg_${Date.now()}`,
        role: 'user',
        content: queryAUtiliser,
      };
      setMessagesChat((prev) => [...prev, msgUser]);

      try {
        const reponse = await axios.post(`${API_URL}/api/ai/query`, {
          query: queryAUtiliser,
          lat: localisation?.coords.latitude,
          lon: localisation?.coords.longitude,
          session_id: sessionId,
        });

        const msgIA: MessageChat = {
          id: `msg_${Date.now()}_ia`,
          role: 'assistant',
          content: reponse.data.message,
        };
        setMessagesChat((prev) => [...prev, msgIA]);

        if (reponse.data.places?.length > 0) {
          setLieux(reponse.data.places);
        }

        setRecherche('');
        
        // Scroll vers le bas pour voir la réponse
        setTimeout(() => {
          scrollRef.current?.scrollTo({ y: 0, animated: true });
        }, 300);
      } catch (e) {
        const msgErreur: MessageChat = {
          id: `msg_${Date.now()}_err`,
          role: 'assistant',
          content: t.errorOccurred,
        };
        setMessagesChat((prev) => [...prev, msgErreur]);
      } finally {
        setChargement(false);
      }
    },
    [recherche, localisation, sessionId, t],
  );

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

  // Quand le mode de transport change, recalculer l'itinéraire
  const changerModeTransport = (mode: ModeTransport) => {
    setModeTransport(mode);
    if (lieuSelectionne) {
      obtenirItineraire(lieuSelectionne);
    }
  };

  // Handler pour les modes (Conduite, Sortir, etc.) - passe directement la query
  const handleSelectMode = useCallback(
    (query: string) => {
      setRecherche(query);
      rechercherIA(query);
    },
    [rechercherIA],
  );

  // Handler pour la recherche de parkings (via API dédiée)
  const handleSearchParking = useCallback(
    async (parkingType: string) => {
      if (!localisation) {
        Alert.alert(t.error, t.positionUnavailable);
        return;
      }
      setParkingLoading(true);
      setShowParking(true);
      try {
        const response = await axios.post(`${API_URL}/api/parking/search`, {
          lat: localisation.coords.latitude,
          lon: localisation.coords.longitude,
          parking_type: parkingType,
          radius: 2000,
        });
        setParkingResults(response.data);
      } catch (e) {
        console.error('Erreur recherche parking:', e);
        setParkingResults([]);
      } finally {
        setParkingLoading(false);
      }
    },
    [localisation, t],
  );

  // Handler pour les exemples
  const handleSelectExample = useCallback(
    (text: string) => {
      setRecherche(text);
    },
    [],
  );

  // === RENDU ===
  const showEmptyState =
    !chargement && lieux.length === 0 && !itineraire && messagesChat.length === 0;

  return (
    <View style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.keyboardView}
        >
          {/* En-tête */}
          <Header
            appName={t.appName}
            slogan={t.slogan}
            langue={langue}
            onChangerLangue={changerLangue}
          />

          {/* Recherche */}
          <SearchBar
            placeholder={t.searchPlaceholder}
            value={recherche}
            onChangeText={setRecherche}
            onSubmit={() => rechercherIA()}
            chargement={chargement}
          />

          {/* Modes de vie */}
          <ModeChips langue={langue} onSelectMode={handleSelectMode} />

          {/* Assistant Conduite */}
          <DriveAssistant langue={langue} onSelectMode={handleSelectMode} />

          {/* Modes de transport */}
          <TransportModes
            modeTransport={modeTransport}
            onChangerMode={changerModeTransport}
            t={t}
          />

          {/* Contenu principal */}
          <ScrollView
            ref={scrollRef}
            style={styles.mainContent}
            showsVerticalScrollIndicator={false}
          >
            {/* Messages Chat */}
            <ChatSection
              messages={messagesChat}
              aiAssistantLabel={t.aiAssistant}
              onClear={() => setMessagesChat([])}
            />

            {/* Résultats */}
            <ResultsList
              lieux={lieux}
              lieuSelectionne={lieuSelectionne}
              sectionTitle={t.results}
              onSelectLieu={obtenirItineraire}
              onAjouterFavori={ajouterFavori}
            />

            {/* Section Parking */}
            <ParkingSection
              langue={langue}
              onSelectMode={handleSelectMode}
              onSearchParking={handleSearchParking}
              parkingResults={parkingResults}
              chargement={parkingLoading}
              onNavigate={obtenirItineraire}
            />

            {/* Itinéraire */}
            {itineraire && lieuSelectionne && (
              <DirectionsPanel
                itineraire={itineraire}
                lieuSelectionne={lieuSelectionne}
                langue={langue}
                voixActivee={voixActivee}
                navigationEnCours={navigationEnCours}
                enTrainDeParler={enTrainDeParler}
                etapeActuelle={etapeActuelle}
                vitesseActuelle={vitesseActuelle}
                alerteVitesse={alerteVitesse}
                modeTransport={modeTransport}
                limitesVitesse={LIMITES_VITESSE}
                t={t}
                onToggleVoix={() => setVoixActivee(!voixActivee)}
                onStartNav={demarrerNavigation}
                onStopNav={arreterNavigation}
                onLireEtape={lireEtape}
              />
            )}

            {/* Favoris */}
            {!itineraire && (
              <FavoritesSection
                favoris={favoris}
                title={t.favorites}
                onNavigate={obtenirItineraire}
                onDelete={supprimerFavori}
              />
            )}

            {/* État vide */}
            {showEmptyState && (
              <EmptyState t={t} onSelectExample={handleSelectExample} />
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

      {/* Bouton flottant IA */}
      <TouchableOpacity
        style={styles.floatingBtn}
        onPress={() => setModalChatVisible(true)}
      >
        <Ionicons name="chatbubble-ellipses" size={24} color="#fff" />
      </TouchableOpacity>

      {/* Modal Chat */}
      <ChatModal
        visible={modalChatVisible}
        onClose={() => setModalChatVisible(false)}
        messages={messagesChat}
        inputValue={recherche}
        onChangeInput={setRecherche}
        onSend={() => rechercherIA()}
        placeholder={t.searchPlaceholder}
        title={t.talkToGuide}
      />
    </View>
  );
}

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
  mainContent: {
    flex: 1,
  },
  loadingContainer: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: COULEURS.texteSecondaire,
  },
  bottomSpacer: {
    height: 80,
  },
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
});

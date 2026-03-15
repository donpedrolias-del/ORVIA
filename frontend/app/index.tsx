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
import QuickActions, { ActiveSection } from '../src/components/QuickActions';
import DriveAssistant from '../src/components/DriveAssistant';
import TransportModes from '../src/components/TransportModes';
import ChatSection from '../src/components/ChatSection';
import ResultsList from '../src/components/ResultsList';
import DirectionsPanel from '../src/components/DirectionsPanel';
import FavoritesSection from '../src/components/FavoritesSection';
import ChatModal from '../src/components/ChatModal';
import ParkingSection, { ParkingResult } from '../src/components/ParkingSection';
import OrviaSuggestions from '../src/components/OrviaSuggestions';

// === Constantes ===
import { COULEURS } from '../src/constants/colors';
import { traductions, Langue } from '../src/constants/translations';
import { Lieu, ReponseItineraire, MessageChat, ModeTransport } from '../src/types';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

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
  const [modeTransport, setModeTransport] = useState<ModeTransport>('driving');
  const [messagesChat, setMessagesChat] = useState<MessageChat[]>([]);
  const [favoris, setFavoris] = useState<Lieu[]>([]);
  const [sessionId] = useState(() => `session_${Date.now()}`);

  // Navigation vocale
  const [voixActivee, setVoixActivee] = useState(true);
  const [navigationEnCours, setNavigationEnCours] = useState(false);
  const [etapeActuelle, setEtapeActuelle] = useState(0);
  const [enTrainDeParler, setEnTrainDeParler] = useState(false);

  // Vitesse
  const [vitesseActuelle, setVitesseActuelle] = useState(0);
  const [alerteVitesse, setAlerteVitesse] = useState(false);
  const [derniereAlerteVitesse, setDerniereAlerteVitesse] = useState(0);
  const [surveillanceVitesse] = useState(true);
  const locationSubscription = useRef<Location.LocationSubscription | null>(null);

  // UI - Sections contextuelles
  const [activeSection, setActiveSection] = useState<ActiveSection>('none');
  const [modalChatVisible, setModalChatVisible] = useState(false);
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
      if (langSauvee === 'fr' || langSauvee === 'en') setLangue(langSauvee);
    } catch (e) { /* ignore */ }
  };

  const changerLangue = async () => {
    const n = langue === 'fr' ? 'en' : 'fr';
    setLangue(n);
    await AsyncStorage.setItem('app_language', n);
  };

  // === LOCALISATION ===
  const demanderPermissionLocalisation = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') obtenirPosition();
    } catch (e) { /* ignore */ }
  };

  const obtenirPosition = async () => {
    try {
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      setLocalisation(loc);
      if (loc.coords.speed !== null && loc.coords.speed >= 0) {
        setVitesseActuelle(Math.round(loc.coords.speed * 3.6));
      }
    } catch (e) { /* ignore */ }
  };

  // === SURVEILLANCE VITESSE ===
  const demarrerSurveillanceVitesse = async () => {
    try {
      if (locationSubscription.current) locationSubscription.current.remove();
      locationSubscription.current = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.High, timeInterval: 1000, distanceInterval: 5 },
        (pos) => {
          setLocalisation(pos);
          if (pos.coords.speed !== null && pos.coords.speed >= 0) {
            const v = pos.coords.speed * 3.6;
            setVitesseActuelle(Math.round(v));
            if (surveillanceVitesse && voixActivee) verifierVitesse(v);
          }
        },
      );
    } catch (e) { /* ignore */ }
  };

  const arreterSurveillanceVitesse = () => {
    if (locationSubscription.current) {
      locationSubscription.current.remove();
      locationSubscription.current = null;
    }
  };

  const verifierVitesse = (v: number) => {
    const limite = LIMITES_VITESSE[modeTransport];
    const now = Date.now();
    if (v > limite && now - derniereAlerteVitesse > 10000) {
      setAlerteVitesse(true);
      setDerniereAlerteVitesse(now);
      const dep = Math.round(v - limite);
      parler(langue === 'fr'
        ? `Attention ! Tu roules à ${Math.round(v)} kilomètres heure. ${dep} de plus que la limite !`
        : `Warning! ${Math.round(v)} km/h. ${dep} over the limit!`);
      setTimeout(() => setAlerteVitesse(false), 3000);
    } else if (v <= limite) {
      setAlerteVitesse(false);
    }
  };

  useEffect(() => {
    if (navigationEnCours) demarrerSurveillanceVitesse();
    else arreterSurveillanceVitesse();
    return () => arreterSurveillanceVitesse();
  }, [navigationEnCours]);

  // === FAVORIS ===
  const chargerFavoris = async () => {
    try {
      const r = await axios.get(`${API_URL}/api/favorites`);
      setFavoris(r.data);
    } catch (e) { /* ignore */ }
  };

  const ajouterFavori = async (lieu: Lieu) => {
    try {
      await axios.post(`${API_URL}/api/favorites`, {
        name: lieu.name, display_name: lieu.display_name, lat: lieu.lat, lon: lieu.lon,
      });
      chargerFavoris();
      Alert.alert(t.success, t.addedToFavorites);
    } catch (e) { /* ignore */ }
  };

  const supprimerFavori = async (id: string) => {
    try {
      await axios.delete(`${API_URL}/api/favorites/${id}`);
      chargerFavoris();
    } catch (e) { /* ignore */ }
  };

  // === VOIX ===
  const parler = async (texte: string) => {
    if (!voixActivee) return;
    try {
      await Speech.stop();
      setEnTrainDeParler(true);
      await Speech.speak(texte, {
        language: langue === 'fr' ? 'fr-FR' : 'en-US',
        pitch: 1.0, rate: 0.9,
        onDone: () => setEnTrainDeParler(false),
        onError: () => setEnTrainDeParler(false),
      });
    } catch (e) { setEnTrainDeParler(false); }
  };

  const formaterDistanceVocale = (m: number): string => {
    if (langue === 'fr') {
      if (m < 100) return `Dans ${Math.round(m)} mètres`;
      if (m < 1000) return `Dans ${Math.round(m / 10) * 10} mètres`;
      return `Dans ${(m / 1000).toFixed(1)} kilomètres`;
    }
    if (m < 100) return `In ${Math.round(m)} meters`;
    if (m < 1000) return `In ${Math.round(m / 10) * 10} meters`;
    return `In ${(m / 1000).toFixed(1)} kilometers`;
  };

  const demarrerNavigation = async () => {
    if (!itineraire || !lieuSelectionne) return;
    setNavigationEnCours(true);
    setEtapeActuelle(0);
    await parler(langue === 'fr'
      ? `C'est parti ! Je te guide vers ${lieuSelectionne.name}.`
      : `Let's go! Guiding you to ${lieuSelectionne.name}.`);
    setTimeout(() => lireEtape(0), 3000);
  };

  const lireEtape = async (index: number) => {
    if (!itineraire || !navigationEnCours) return;
    if (index >= itineraire.steps.length) {
      await parler(langue === 'fr' ? 'Tu es arrivé !' : "You've arrived!");
      setNavigationEnCours(false);
      return;
    }
    setEtapeActuelle(index);
    await parler(`${formaterDistanceVocale(itineraire.steps[index].distance)}. ${itineraire.steps[index].instruction}`);
  };

  const arreterNavigation = async () => {
    setNavigationEnCours(false);
    setEtapeActuelle(0);
    await Speech.stop();
  };

  // === RECHERCHE IA ===
  const rechercherIA = useCallback(async (queryDirecte?: string) => {
    const q = queryDirecte || recherche;
    if (!q.trim()) return;
    Keyboard.dismiss();
    setChargement(true);
    setLieux([]);
    setLieuSelectionne(null);
    setItineraire(null);

    const msgUser: MessageChat = { id: `msg_${Date.now()}`, role: 'user', content: q };
    setMessagesChat((prev) => [...prev, msgUser]);

    try {
      const r = await axios.post(`${API_URL}/api/ai/query`, {
        query: q,
        lat: localisation?.coords.latitude,
        lon: localisation?.coords.longitude,
        session_id: sessionId,
      });

      const msgIA: MessageChat = { id: `msg_${Date.now()}_ia`, role: 'assistant', content: r.data.message };
      setMessagesChat((prev) => [...prev, msgIA]);
      if (r.data.places?.length > 0) setLieux(r.data.places);
      setRecherche('');
    } catch (e) {
      setMessagesChat((prev) => [...prev, { id: `msg_${Date.now()}_err`, role: 'assistant', content: t.errorOccurred }]);
    } finally {
      setChargement(false);
    }
  }, [recherche, localisation, sessionId, t]);

  // === ITINÉRAIRE ===
  const obtenirItineraire = async (lieu: Lieu) => {
    if (!localisation) {
      Alert.alert(t.error, t.positionUnavailable);
      return;
    }
    setChargement(true);
    setLieuSelectionne(lieu);
    setActiveSection('none'); // Fermer les sections
    try {
      const r = await axios.post(`${API_URL}/api/directions`, {
        start_lat: localisation.coords.latitude,
        start_lon: localisation.coords.longitude,
        end_lat: lieu.lat, end_lon: lieu.lon,
        mode: modeTransport,
      });
      setItineraire(r.data);
    } catch (e) {
      Alert.alert(t.error, t.routeError);
    } finally {
      setChargement(false);
    }
  };

  const changerModeTransport = (mode: ModeTransport) => {
    setModeTransport(mode);
    if (lieuSelectionne) obtenirItineraire(lieuSelectionne);
  };

  // === HANDLERS ===
  const handleSelectMode = useCallback((query: string) => {
    setRecherche(query);
    rechercherIA(query);
  }, [rechercherIA]);

  const handleSearchParking = useCallback(async (parkingType: string) => {
    if (!localisation) {
      Alert.alert(t.error, t.positionUnavailable);
      return;
    }
    setParkingLoading(true);
    try {
      const r = await axios.post(`${API_URL}/api/parking/search`, {
        lat: localisation.coords.latitude,
        lon: localisation.coords.longitude,
        parking_type: parkingType,
        radius: 2000,
      });
      setParkingResults(r.data);
    } catch (e) {
      setParkingResults([]);
    } finally {
      setParkingLoading(false);
    }
  }, [localisation, t]);

  const handleQuickAction = (section: ActiveSection) => {
    setActiveSection(section);
    // Si on clique sur "Sortir", envoyer directement une query
    if (section === 'sortir') {
      handleSelectMode(langue === 'fr'
        ? 'Quels sont les meilleurs endroits à explorer autour de moi ?'
        : 'What are the best places to explore around me?');
    }
    // Si "Ma journée", proposer un plan
    if (section === 'journee') {
      handleSelectMode(langue === 'fr'
        ? 'Planifie un itinéraire pour ma journée avec les meilleures étapes'
        : 'Plan a route for my day with the best stops');
    }
  };

  // === RENDU ===
  const hasContent = messagesChat.length > 0 || lieux.length > 0 || itineraire;
  const showSuggestions = !hasContent && activeSection === 'none' && !chargement;

  return (
    <View style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.keyboardView}
        >
          {/* En-tête */}
          <Header appName={t.appName} slogan={t.slogan} langue={langue} onChangerLangue={changerLangue} />

          {/* Recherche */}
          <SearchBar
            placeholder={t.searchPlaceholder}
            value={recherche}
            onChangeText={setRecherche}
            onSubmit={() => rechercherIA()}
            chargement={chargement}
          />

          {/* 4 actions rapides */}
          <QuickActions
            langue={langue}
            activeSection={activeSection}
            onSelect={handleQuickAction}
          />

          {/* Contenu principal */}
          <ScrollView ref={scrollRef} style={styles.mainContent} showsVerticalScrollIndicator={false}>

            {/* Section Conduite (contextuelle) */}
            {activeSection === 'conduite' && (
              <DriveAssistant langue={langue} onSelectMode={handleSelectMode} />
            )}

            {/* Section Parking (contextuelle) */}
            {activeSection === 'parking' && (
              <ParkingSection
                langue={langue}
                onSelectMode={handleSelectMode}
                onSearchParking={handleSearchParking}
                parkingResults={parkingResults}
                chargement={parkingLoading}
                onNavigate={obtenirItineraire}
              />
            )}

            {/* Messages Chat */}
            <ChatSection
              messages={messagesChat}
              aiAssistantLabel={t.aiAssistant}
              onClear={() => { setMessagesChat([]); setLieux([]); setItineraire(null); setLieuSelectionne(null); }}
            />

            {/* Résultats */}
            <ResultsList
              lieux={lieux}
              lieuSelectionne={lieuSelectionne}
              sectionTitle={t.results}
              onSelectLieu={obtenirItineraire}
              onAjouterFavori={ajouterFavori}
            />

            {/* Modes de transport (uniquement quand on a un itinéraire) */}
            {itineraire && (
              <TransportModes modeTransport={modeTransport} onChangerMode={changerModeTransport} t={t} />
            )}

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
            {!itineraire && favoris.length > 0 && !hasContent && (
              <FavoritesSection
                favoris={favoris}
                title={t.favorites}
                onNavigate={obtenirItineraire}
                onDelete={supprimerFavori}
              />
            )}

            {/* Suggestions ORVIA (écran d'accueil) */}
            {showSuggestions && (
              <OrviaSuggestions langue={langue} onSelectSuggestion={handleSelectMode} />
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
      <TouchableOpacity style={styles.floatingBtn} onPress={() => setModalChatVisible(true)}>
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

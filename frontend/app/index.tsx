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
  Dimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Speech from 'expo-speech';

// === Composants ===
import Header from '../src/components/Header';
import QuickActions, { ActiveSection } from '../src/components/QuickActions';
import QuickFavorites from '../src/components/QuickFavorites';
import DriveAssistant from '../src/components/DriveAssistant';
import TransportModes from '../src/components/TransportModes';
import ChatSection from '../src/components/ChatSection';
import ResultsList from '../src/components/ResultsList';
import DirectionsPanel from '../src/components/DirectionsPanel';
import FavoritesSection from '../src/components/FavoritesSection';
import ChatModal from '../src/components/ChatModal';
import ParkingSection, { ParkingResult } from '../src/components/ParkingSection';
import OrviaSuggestions from '../src/components/OrviaSuggestions';
import OrviaInputBar from '../src/components/OrviaInputBar';
import OrviaMap from '../src/components/OrviaMap';
import NavigationPanel from '../src/components/NavigationPanel';
import NavigationView from '../src/components/NavigationView';
import SearchHistory, { saveSearchToHistory } from '../src/components/SearchHistory';

// === Constantes ===
import { COULEURS } from '../src/constants/colors';
import { traductions, Langue } from '../src/constants/translations';
import { Lieu, ReponseItineraire, MessageChat, ModeTransport } from '../src/types';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL;
const { height: SCREEN_HEIGHT } = Dimensions.get('window');

const LIMITES_VITESSE: Record<ModeTransport, number> = {
  walking: 7,
  cycling: 30,
  driving: 50,
};

export default function Index() {
  // === ÉTATS ===
  const [langue, setLangue] = useState<Langue>('fr');
  const t = traductions[langue];
  const insets = useSafeAreaInsets();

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

  // Boussole
  const [heading, setHeading] = useState(0);
  const headingSubscription = useRef<Location.LocationSubscription | null>(null);

  // UI
  const [activeSection, setActiveSection] = useState<ActiveSection>('none');
  const [modalChatVisible, setModalChatVisible] = useState(false);
  const [showNavPanel, setShowNavPanel] = useState(false);
  const [parkingResults, setParkingResults] = useState<ParkingResult[]>([]);
  const [parkingLoading, setParkingLoading] = useState(false);
  const [bottomSheetExpanded, setBottomSheetExpanded] = useState(false);
  const [showSearchHistory, setShowSearchHistory] = useState(false);
  const [locationPermission, setLocationPermission] = useState<'pending' | 'granted' | 'denied'>('pending');
  const [locationLoading, setLocationLoading] = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  // === INITIALISATION ===
  useEffect(() => {
    chargerLangue();
    demanderPermissionLocalisation();
    chargerFavoris();
  }, []);

  const chargerLangue = async () => {
    try {
      const l = await AsyncStorage.getItem('app_language');
      if (l === 'fr' || l === 'en') setLangue(l);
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
      setLocationLoading(true);
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        setLocationPermission('granted');
        obtenirPosition();
      } else {
        setLocationPermission('denied');
        Alert.alert(
          langue === 'fr' ? 'Localisation désactivée' : 'Location disabled',
          langue === 'fr' 
            ? 'Active la localisation dans les paramètres pour profiter pleinement d\'ORVIA'
            : 'Enable location in settings to fully enjoy ORVIA'
        );
      }
    } catch (e) {
      setLocationPermission('denied');
    } finally {
      setLocationLoading(false);
    }
  };

  const obtenirPosition = async () => {
    try {
      setLocationLoading(true);
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      setLocalisation(loc);
      setLocationPermission('granted');
      // Démarrer le suivi de la boussole
      demarrerBoussole();
      // Démarrer le suivi de position en temps réel
      demarrerSuiviPosition();
    } catch (e) {
      console.log('Erreur localisation:', e);
    } finally {
      setLocationLoading(false);
    }
  };

  // Suivi de position en temps réel
  const demarrerSuiviPosition = async () => {
    try {
      if (locationSubscription.current) return;
      locationSubscription.current = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.High, timeInterval: 3000, distanceInterval: 10 },
        (pos) => {
          setLocalisation(pos);
          if (pos.coords.speed !== null && pos.coords.speed >= 0) {
            const v = pos.coords.speed * 3.6;
            setVitesseActuelle(Math.round(v));
            if (navigationEnCours && surveillanceVitesse && voixActivee) verifierVitesse(v);
          }
        },
      );
    } catch (e) {
      console.log('Erreur suivi position:', e);
    }
  };

  // === BOUSSOLE ===
  const demarrerBoussole = async () => {
    try {
      if (headingSubscription.current) return;
      headingSubscription.current = await Location.watchHeadingAsync((headingData) => {
        if (headingData.trueHeading >= 0) {
          setHeading(Math.round(headingData.trueHeading));
        } else if (headingData.magHeading >= 0) {
          setHeading(Math.round(headingData.magHeading));
        }
      }) as any;
    } catch (e) {
      console.log('Boussole non disponible:', e);
    }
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
      parler(langue === 'fr'
        ? `Attention ! ${Math.round(v)} km/h, ralentis !`
        : `Warning! ${Math.round(v)} km/h, slow down!`);
      setTimeout(() => setAlerteVitesse(false), 3000);
    } else if (v <= limite) setAlerteVitesse(false);
  };

  useEffect(() => {
    if (navigationEnCours) demarrerSurveillanceVitesse();
    else arreterSurveillanceVitesse();
    return () => arreterSurveillanceVitesse();
  }, [navigationEnCours]);

  // === FAVORIS ===
  const chargerFavoris = async () => {
    try { setFavoris((await axios.get(`${API_URL}/api/favorites`)).data); } catch (e) { /* ignore */ }
  };

  const ajouterFavori = async (lieu: Lieu) => {
    try {
      await axios.post(`${API_URL}/api/favorites`, { name: lieu.name, display_name: lieu.display_name, lat: lieu.lat, lon: lieu.lon });
      chargerFavoris();
      Alert.alert(t.success, t.addedToFavorites);
    } catch (e) { /* ignore */ }
  };

  const supprimerFavori = async (id: string) => {
    try { await axios.delete(`${API_URL}/api/favorites/${id}`); chargerFavoris(); } catch (e) { /* ignore */ }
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
    await parler(langue === 'fr' ? `C'est parti vers ${lieuSelectionne.name} !` : `Let's go to ${lieuSelectionne.name}!`);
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
    setBottomSheetExpanded(true);
    setShowSearchHistory(false);

    const msgUser: MessageChat = { id: `msg_${Date.now()}`, role: 'user', content: q };
    setMessagesChat((prev) => [...prev, msgUser]);

    // Sauvegarder dans l'historique
    saveSearchToHistory(q, undefined, 'text');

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
    if (!localisation) { Alert.alert(t.error, t.positionUnavailable); return; }
    setChargement(true);
    setLieuSelectionne(lieu);
    setActiveSection('none');
    setBottomSheetExpanded(true);
    setShowSearchHistory(false);
    
    // Sauvegarder dans l'historique
    saveSearchToHistory(lieu.name, {
      name: lieu.name,
      display_name: lieu.display_name,
      lat: lieu.lat,
      lon: lieu.lon,
    }, 'navigation');
    
    try {
      const r = await axios.post(`${API_URL}/api/directions`, {
        start_lat: localisation.coords.latitude, start_lon: localisation.coords.longitude,
        end_lat: lieu.lat, end_lon: lieu.lon, mode: modeTransport,
      });
      setItineraire(r.data);
    } catch (e) { Alert.alert(t.error, t.routeError); }
    finally { setChargement(false); }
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
    if (!localisation) { Alert.alert(t.error, t.positionUnavailable); return; }
    setParkingLoading(true);
    try {
      setParkingResults((await axios.post(`${API_URL}/api/parking/search`, {
        lat: localisation.coords.latitude, lon: localisation.coords.longitude,
        parking_type: parkingType, radius: 2000,
      })).data);
    } catch (e) { setParkingResults([]); }
    finally { setParkingLoading(false); }
  }, [localisation, t]);

  const handleQuickAction = (section: ActiveSection) => {
    if (section === 'journee') {
      // Ouvrir le panneau de navigation
      setShowNavPanel(true);
      setActiveSection('none');
      return;
    }
    setActiveSection(section);
    setShowNavPanel(false);
    if (section === 'sortir') {
      handleSelectMode(langue === 'fr' ? 'Quels sont les meilleurs endroits à explorer autour de moi ?' : 'What are the best places to explore around me?');
    }
  };

  // === MAP DATA ===
  const mapUserLocation = localisation ? {
    latitude: localisation.coords.latitude,
    longitude: localisation.coords.longitude,
  } : null;

  const mapMarkers = lieux.map((lieu) => ({
    id: lieu.id,
    latitude: lieu.lat,
    longitude: lieu.lon,
    title: lieu.name,
    color: COULEURS.violet,
  }));

  const mapRoute = itineraire?.geometry ? {
    coordinates: itineraire.geometry,
  } : null;

  const hasContent = messagesChat.length > 0 || lieux.length > 0 || itineraire;
  const showSuggestions = !hasContent && activeSection === 'none' && !chargement;

  // === RENDU ===
  // MODE NAVIGATION PLEIN ÉCRAN
  if (navigationEnCours && itineraire && lieuSelectionne) {
    const navMapComponent = (
      <OrviaMap
        userLocation={mapUserLocation}
        markers={[{
          id: 'destination',
          latitude: lieuSelectionne.lat,
          longitude: lieuSelectionne.lon,
          title: lieuSelectionne.name,
          color: COULEURS.rouge,
        }]}
        route={mapRoute}
        selectedMarkerId="destination"
        heading={heading}
      />
    );

    return (
      <NavigationView
        langue={langue}
        itineraire={itineraire}
        destinationName={lieuSelectionne.name}
        etapeActuelle={etapeActuelle}
        vitesseActuelle={vitesseActuelle}
        alerteVitesse={alerteVitesse}
        voixActivee={voixActivee}
        enTrainDeParler={enTrainDeParler}
        modeTransport={modeTransport}
        onStop={arreterNavigation}
        onToggleVoix={() => setVoixActivee(!voixActivee)}
        onNextStep={() => lireEtape(etapeActuelle + 1)}
        onPrevStep={() => lireEtape(Math.max(0, etapeActuelle - 1))}
        mapComponent={navMapComponent}
      />
    );
  }
  return (
    <View style={styles.container}>
      {/* Carte en plein écran */}
      <OrviaMap
        userLocation={mapUserLocation}
        markers={mapMarkers}
        route={mapRoute}
        selectedMarkerId={lieuSelectionne?.id}
        heading={heading}
      />

      {/* Bouton de localisation flottant */}
      <TouchableOpacity
        style={[
          styles.locationBtn,
          localisation && styles.locationBtnActive
        ]}
        onPress={demanderPermissionLocalisation}
        disabled={locationLoading}
      >
        {locationLoading ? (
          <ActivityIndicator size="small" color={COULEURS.violet} />
        ) : (
          <Ionicons
            name={localisation ? "navigate" : "navigate-outline"}
            size={22}
            color={localisation ? COULEURS.violet : COULEURS.texteSecondaire}
          />
        )}
      </TouchableOpacity>

      {/* UI Overlay */}
      <View style={[styles.overlay, { paddingTop: insets.top, zIndex: 10 }]} pointerEvents="box-none">
        
        {/* Panneau de navigation (départ → arrivée) */}
        {showNavPanel ? (
          <NavigationPanel
            langue={langue}
            userLocation={mapUserLocation}
            onCalculateRoute={(dest, mode) => {
              setModeTransport(mode);
              setShowNavPanel(false);
              obtenirItineraire(dest);
            }}
            onClose={() => setShowNavPanel(false)}
            initialDestination={lieuSelectionne}
          />
        ) : (
          <>
            {/* En-tête semi-transparent */}
            <View style={[styles.headerOverlay, { pointerEvents: 'box-none' as any }]}>
              <Header appName={t.appName} slogan={t.slogan} langue={langue} onChangerLangue={changerLangue} />
            </View>

            {/* Actions rapides sur la carte */}
            <View style={{ pointerEvents: 'box-none' as any }}>
              <QuickActions langue={langue} activeSection={activeSection} onSelect={handleQuickAction} />
              <QuickFavorites
                langue={langue}
                userLocation={mapUserLocation}
                onNavigate={(dest) => {
                  setLieuSelectionne({ ...dest, type: 'favorite' });
                  obtenirItineraire(dest);
                }}
              />
            </View>
          </>
        )}

        {/* Bottom sheet */}
        <View style={[styles.bottomArea, { pointerEvents: 'box-none' as any }]}>
          {/* Section contextuelle Conduite */}
          {activeSection === 'conduite' && (
            <View style={styles.contextPanel}>
              <DriveAssistant langue={langue} onSelectMode={handleSelectMode} />
            </View>
          )}

          {/* Section contextuelle Parking */}
          {activeSection === 'parking' && (
            <View style={styles.contextPanel}>
              <ParkingSection
                langue={langue}
                onSelectMode={handleSelectMode}
                onSearchParking={handleSearchParking}
                parkingResults={parkingResults}
                chargement={parkingLoading}
                onNavigate={obtenirItineraire}
              />
            </View>
          )}

          {/* Contenu scrollable (messages, résultats, itinéraire) */}
          {hasContent && (
            <View style={styles.bottomSheet}>
              {/* Poignée de glissement */}
              <TouchableOpacity
                style={styles.handleBar}
                onPress={() => setBottomSheetExpanded(!bottomSheetExpanded)}
              >
                <View style={styles.handle} />
                {!bottomSheetExpanded && messagesChat.length > 0 && (
                  <Text style={styles.previewText} numberOfLines={1}>
                    {messagesChat[messagesChat.length - 1].content}
                  </Text>
                )}
              </TouchableOpacity>

              {bottomSheetExpanded && (
                <ScrollView
                  ref={scrollRef}
                  style={styles.sheetContent}
                  showsVerticalScrollIndicator={false}
                  nestedScrollEnabled
                >
                  <ChatSection
                    messages={messagesChat}
                    aiAssistantLabel={t.aiAssistant}
                    onClear={() => { setMessagesChat([]); setLieux([]); setItineraire(null); setLieuSelectionne(null); setBottomSheetExpanded(false); }}
                  />
                  <ResultsList
                    lieux={lieux}
                    lieuSelectionne={lieuSelectionne}
                    sectionTitle={t.results}
                    onSelectLieu={obtenirItineraire}
                    onAjouterFavori={ajouterFavori}
                  />
                  {itineraire && (
                    <TransportModes modeTransport={modeTransport} onChangerMode={changerModeTransport} t={t} />
                  )}
                  {itineraire && lieuSelectionne && (
                    <View style={styles.routeSummary}>
                      <View style={styles.routeInfo}>
                        <Text style={styles.routeDest} numberOfLines={1}>📍 {lieuSelectionne.name}</Text>
                        <View style={styles.routeStats}>
                          <View style={styles.routeStat}>
                            <Ionicons name="time" size={16} color={COULEURS.violet} />
                            <Text style={styles.routeStatText}>
                              {Math.round(itineraire.duration / 60)} min
                            </Text>
                          </View>
                          <View style={styles.routeStat}>
                            <Ionicons name="map" size={16} color={COULEURS.violet} />
                            <Text style={styles.routeStatText}>
                              {itineraire.distance < 1000 ? `${Math.round(itineraire.distance)} m` : `${(itineraire.distance / 1000).toFixed(1)} km`}
                            </Text>
                          </View>
                        </View>
                      </View>
                      <TouchableOpacity style={styles.startNavBtnBig} onPress={demarrerNavigation}>
                        <Ionicons name="navigate" size={20} color="#fff" />
                        <Text style={styles.startNavBtnText}>
                          {langue === 'fr' ? "C'est parti !" : "Let's go!"}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  )}
                  {chargement && (
                    <View style={styles.loadingContainer}>
                      <ActivityIndicator size="large" color={COULEURS.violet} />
                      <Text style={styles.loadingText}>{t.searching}</Text>
                    </View>
                  )}
                  <View style={{ height: 16 }} />
                </ScrollView>
              )}
            </View>
          )}

          {/* Historique de recherche */}
          <SearchHistory
            langue={langue}
            visible={showSearchHistory && !hasContent}
            onSelectHistory={(query) => {
              setRecherche(query);
              rechercherIA(query);
            }}
            onNavigateToPlace={(place) => {
              obtenirItineraire({ ...place, type: 'history' });
            }}
          />

          {/* Suggestions ORVIA (quand pas de contenu) */}
          {showSuggestions && !showSearchHistory && (
            <View style={styles.suggestionsPanel}>
              <OrviaSuggestions langue={langue} onSelectSuggestion={handleSelectMode} />
            </View>
          )}
        </View>

        {/* Barre d'input ORVIA en bas */}
        <OrviaInputBar
          langue={langue}
          value={recherche}
          onChangeText={(text) => {
            setRecherche(text);
            // Afficher l'historique quand on commence à taper ou focus
            if (!text && !hasContent) {
              setShowSearchHistory(true);
            }
          }}
          onSend={(text) => rechercherIA(text)}
          onOpenChat={() => setModalChatVisible(true)}
          onFocus={() => {
            if (!hasContent) {
              setShowSearchHistory(true);
            }
          }}
          onBlur={() => {
            // Cacher l'historique après un délai pour permettre le clic
            setTimeout(() => setShowSearchHistory(false), 200);
          }}
          chargement={chargement}
        />
      </View>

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
    position: 'relative',
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'space-between',
    zIndex: 100,
  },
  headerOverlay: {
    backgroundColor: COULEURS.fondPrincipal + 'CC',
    borderBottomLeftRadius: 16,
    borderBottomRightRadius: 16,
  },
  bottomArea: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  contextPanel: {
    backgroundColor: COULEURS.fondPrincipal + 'EE',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: SCREEN_HEIGHT * 0.30,
  },
  bottomSheet: {
    backgroundColor: COULEURS.fondPrincipal + 'F2',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: SCREEN_HEIGHT * 0.40,
    overflow: 'hidden',
  },
  handleBar: {
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: COULEURS.texteSecondaire,
    marginBottom: 4,
  },
  previewText: {
    fontSize: 13,
    color: COULEURS.texteSecondaire,
    marginTop: 4,
  },
  sheetContent: {
    paddingBottom: 8,
  },
  suggestionsPanel: {
    backgroundColor: COULEURS.fondPrincipal + 'DD',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingBottom: 4,
  },
  loadingContainer: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  loadingText: {
    marginTop: 8,
    fontSize: 14,
    color: COULEURS.texteSecondaire,
  },
  routeSummary: {
    margin: 16,
    marginTop: 4,
    backgroundColor: COULEURS.fondSecondaire,
    borderRadius: 16,
    padding: 16,
  },
  routeInfo: {
    marginBottom: 14,
  },
  routeDest: {
    fontSize: 16,
    fontWeight: '700',
    color: COULEURS.textePrincipal,
    marginBottom: 8,
  },
  routeStats: {
    flexDirection: 'row',
    gap: 20,
  },
  routeStat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  routeStatText: {
    fontSize: 15,
    fontWeight: '600',
    color: COULEURS.textePrincipal,
  },
  startNavBtnBig: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COULEURS.vert,
    borderRadius: 14,
    paddingVertical: 14,
    gap: 8,
  },
  startNavBtnText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  locationBtn: {
    position: 'absolute',
    right: 16,
    top: 180,
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COULEURS.fondPrincipal,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
    borderWidth: 1,
    borderColor: COULEURS.bordure,
    zIndex: 100,
  },
  locationBtnActive: {
    borderColor: COULEURS.violet,
    backgroundColor: COULEURS.fondSecondaire,
  },
});

import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COULEURS } from '../constants/colors';
import { Langue } from '../constants/translations';
import { ReponseItineraire, EtapeItineraire, ModeTransport } from '../types';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface NavigationViewProps {
  langue: Langue;
  itineraire: ReponseItineraire;
  destinationName: string;
  etapeActuelle: number;
  vitesseActuelle: number;
  alerteVitesse: boolean;
  voixActivee: boolean;
  enTrainDeParler: boolean;
  modeTransport: ModeTransport;
  onStop: () => void;
  onToggleVoix: () => void;
  onNextStep: () => void;
  onPrevStep: () => void;
  mapComponent: React.ReactNode;
}

const formaterDistance = (metres: number): string => {
  if (metres < 1000) return `${Math.round(metres)} m`;
  return `${(metres / 1000).toFixed(1)} km`;
};

const formaterDuree = (secondes: number): string => {
  const minutes = Math.round(secondes / 60);
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)}h${(minutes % 60).toString().padStart(2, '0')}`;
};

const getHeureArrivee = (secondes: number): string => {
  const now = new Date();
  now.setSeconds(now.getSeconds() + secondes);
  return `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
};

// Icône de direction basée sur l'instruction
const getDirectionIcon = (instruction: string): string => {
  const lower = instruction.toLowerCase();
  if (lower.includes('gauche') || lower.includes('left')) return 'arrow-back';
  if (lower.includes('droite') || lower.includes('right')) return 'arrow-forward';
  if (lower.includes('demi-tour') || lower.includes('u-turn')) return 'return-up-back';
  if (lower.includes('rond-point') || lower.includes('roundabout')) return 'sync';
  if (lower.includes('arrivé') || lower.includes('arrived') || lower.includes('destination')) return 'flag';
  if (lower.includes('tout droit') || lower.includes('straight') || lower.includes('continuer') || lower.includes('continue')) return 'arrow-up';
  return 'navigate';
};

export default function NavigationView({
  langue,
  itineraire,
  destinationName,
  etapeActuelle,
  vitesseActuelle,
  alerteVitesse,
  voixActivee,
  enTrainDeParler,
  modeTransport,
  onStop,
  onToggleVoix,
  onNextStep,
  onPrevStep,
  mapComponent,
}: NavigationViewProps) {
  const currentStep = itineraire.steps[etapeActuelle];
  const nextStep = etapeActuelle + 1 < itineraire.steps.length ? itineraire.steps[etapeActuelle + 1] : null;

  // Calculer la distance et durée restantes
  let distanceRestante = 0;
  let dureeRestante = 0;
  for (let i = etapeActuelle; i < itineraire.steps.length; i++) {
    distanceRestante += itineraire.steps[i].distance;
    dureeRestante += itineraire.steps[i].duration;
  }

  return (
    <View style={styles.container}>
      {/* Carte en plein écran */}
      <View style={styles.mapContainer}>
        {mapComponent}
      </View>

      {/* Barre d'instruction en haut */}
      {currentStep && (
        <View style={styles.instructionBar}>
          <View style={styles.mainInstruction}>
            <View style={styles.directionIconContainer}>
              <Ionicons
                name={getDirectionIcon(currentStep.instruction) as any}
                size={28}
                color="#fff"
              />
            </View>
            <View style={styles.instructionTextContainer}>
              <Text style={styles.instructionText} numberOfLines={2}>
                {currentStep.instruction}
              </Text>
              {currentStep.name && (
                <Text style={styles.streetName} numberOfLines={1}>
                  {currentStep.name}
                </Text>
              )}
            </View>
            <Text style={styles.stepDistance}>
              {formaterDistance(currentStep.distance)}
            </Text>
          </View>
          {/* Prochaine étape */}
          {nextStep && (
            <View style={styles.nextStepRow}>
              <Ionicons
                name={getDirectionIcon(nextStep.instruction) as any}
                size={14}
                color={COULEURS.texteSecondaire}
              />
              <Text style={styles.nextStepText} numberOfLines={1}>
                {langue === 'fr' ? 'Puis : ' : 'Then: '}{nextStep.instruction}
              </Text>
            </View>
          )}
        </View>
      )}

      {/* Compteur de vitesse (flottant sur la carte) */}
      <View style={[styles.speedBadge, alerteVitesse && styles.speedBadgeWarning]}>
        <Text style={[styles.speedValue, alerteVitesse && styles.speedValueWarning]}>
          {vitesseActuelle}
        </Text>
        <Text style={styles.speedUnit}>km/h</Text>
      </View>

      {/* Boutons latéraux */}
      <View style={styles.sideButtons}>
        <TouchableOpacity
          style={[styles.sideBtn, voixActivee && styles.sideBtnActive]}
          onPress={onToggleVoix}
        >
          <Ionicons
            name={voixActivee ? 'volume-high' : 'volume-mute'}
            size={20}
            color={voixActivee ? '#fff' : COULEURS.texteSecondaire}
          />
        </TouchableOpacity>
      </View>

      {/* Barre de progression des étapes */}
      <View style={styles.progressBarContainer}>
        <View style={styles.progressBar}>
          <View
            style={[
              styles.progressFill,
              { width: `${((etapeActuelle + 1) / itineraire.steps.length) * 100}%` },
            ]}
          />
        </View>
      </View>

      {/* Carte ETA en bas */}
      <View style={styles.etaCard}>
        <View style={styles.etaRow}>
          <View style={styles.etaItem}>
            <Text style={styles.etaValue}>{getHeureArrivee(dureeRestante)}</Text>
            <Text style={styles.etaLabel}>{langue === 'fr' ? 'arrivée' : 'arrival'}</Text>
          </View>
          <View style={styles.etaDivider} />
          <View style={styles.etaItem}>
            <Text style={styles.etaValue}>{formaterDuree(dureeRestante)}</Text>
            <Text style={styles.etaLabel}>{langue === 'fr' ? 'restant' : 'remaining'}</Text>
          </View>
          <View style={styles.etaDivider} />
          <View style={styles.etaItem}>
            <Text style={styles.etaValue}>{formaterDistance(distanceRestante)}</Text>
            <Text style={styles.etaLabel}>{langue === 'fr' ? 'distance' : 'distance'}</Text>
          </View>
        </View>

        {/* Navigation entre étapes + Stop */}
        <View style={styles.navControls}>
          <TouchableOpacity
            style={styles.navBtn}
            onPress={onPrevStep}
            disabled={etapeActuelle === 0}
          >
            <Ionicons name="chevron-back" size={20} color={etapeActuelle === 0 ? COULEURS.bordure : COULEURS.textePrincipal} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.stopBtn} onPress={onStop}>
            <Ionicons name="stop" size={18} color="#fff" />
            <Text style={styles.stopText}>{langue === 'fr' ? 'Arrêter' : 'Stop'}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.navBtn}
            onPress={onNextStep}
          >
            <Ionicons name="chevron-forward" size={20} color={COULEURS.textePrincipal} />
          </TouchableOpacity>
        </View>

        {/* Destination */}
        <Text style={styles.destText} numberOfLines={1}>
          📍 {destinationName}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  mapContainer: {
    ...StyleSheet.absoluteFillObject,
  },
  // Barre d'instruction en haut
  instructionBar: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 50 : 30,
    left: 12,
    right: 12,
    backgroundColor: COULEURS.fondPrincipal + 'F0',
    borderRadius: 16,
    overflow: 'hidden',
  },
  mainInstruction: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    gap: 12,
  },
  directionIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: COULEURS.violet,
    justifyContent: 'center',
    alignItems: 'center',
  },
  instructionTextContainer: {
    flex: 1,
  },
  instructionText: {
    fontSize: 16,
    fontWeight: '700',
    color: COULEURS.textePrincipal,
    lineHeight: 22,
  },
  streetName: {
    fontSize: 13,
    color: COULEURS.texteSecondaire,
    marginTop: 2,
  },
  stepDistance: {
    fontSize: 16,
    fontWeight: '700',
    color: COULEURS.violet,
  },
  nextStepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingBottom: 10,
    paddingTop: 0,
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: COULEURS.bordure,
    paddingVertical: 8,
  },
  nextStepText: {
    fontSize: 12,
    color: COULEURS.texteSecondaire,
    flex: 1,
  },
  // Compteur de vitesse
  speedBadge: {
    position: 'absolute',
    left: 16,
    bottom: 220,
    backgroundColor: COULEURS.fondPrincipal + 'EE',
    borderRadius: 28,
    width: 56,
    height: 56,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: COULEURS.vert,
  },
  speedBadgeWarning: {
    borderColor: COULEURS.rouge,
    backgroundColor: COULEURS.rouge + '30',
  },
  speedValue: {
    fontSize: 18,
    fontWeight: '800',
    color: COULEURS.vert,
  },
  speedValueWarning: {
    color: COULEURS.rouge,
  },
  speedUnit: {
    fontSize: 8,
    color: COULEURS.texteSecondaire,
    fontWeight: '600',
  },
  // Boutons latéraux
  sideButtons: {
    position: 'absolute',
    right: 16,
    bottom: 230,
    gap: 10,
  },
  sideBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COULEURS.fondPrincipal + 'DD',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COULEURS.bordure,
  },
  sideBtnActive: {
    backgroundColor: COULEURS.violet,
    borderColor: COULEURS.violet,
  },
  // Barre de progression
  progressBarContainer: {
    position: 'absolute',
    bottom: 190,
    left: 16,
    right: 16,
  },
  progressBar: {
    height: 4,
    backgroundColor: COULEURS.fondCarte,
    borderRadius: 2,
  },
  progressFill: {
    height: 4,
    backgroundColor: COULEURS.violet,
    borderRadius: 2,
  },
  // Carte ETA en bas
  etaCard: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: COULEURS.fondPrincipal + 'F5',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 20,
    paddingBottom: Platform.OS === 'ios' ? 34 : 16,
    paddingHorizontal: 20,
  },
  etaRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    marginBottom: 16,
  },
  etaItem: {
    alignItems: 'center',
  },
  etaValue: {
    fontSize: 24,
    fontWeight: '800',
    color: COULEURS.textePrincipal,
  },
  etaLabel: {
    fontSize: 11,
    color: COULEURS.texteSecondaire,
    marginTop: 2,
    fontWeight: '500',
  },
  etaDivider: {
    width: 1,
    height: 30,
    backgroundColor: COULEURS.bordure,
  },
  navControls: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
    marginBottom: 10,
  },
  navBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COULEURS.fondSecondaire,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stopBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COULEURS.rouge,
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 20,
    gap: 6,
  },
  stopText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },
  destText: {
    fontSize: 12,
    color: COULEURS.texteSecondaire,
    textAlign: 'center',
  },
});

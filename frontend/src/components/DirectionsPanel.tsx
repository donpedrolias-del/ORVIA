import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COULEURS } from '../constants/colors';
import { Lieu, ReponseItineraire, ModeTransport } from '../types';
import { Langue } from '../constants/translations';

interface DirectionsPanelProps {
  itineraire: ReponseItineraire;
  lieuSelectionne: Lieu;
  langue: Langue;
  voixActivee: boolean;
  navigationEnCours: boolean;
  enTrainDeParler: boolean;
  etapeActuelle: number;
  vitesseActuelle: number;
  alerteVitesse: boolean;
  modeTransport: ModeTransport;
  limitesVitesse: Record<ModeTransport, number>;
  t: any;
  onToggleVoix: () => void;
  onStartNav: () => void;
  onStopNav: () => void;
  onLireEtape: (index: number) => void;
}

const formaterDistance = (metres: number): string => {
  if (metres < 1000) return `${Math.round(metres)} m`;
  return `${(metres / 1000).toFixed(1)} km`;
};

const formaterDuree = (secondes: number): string => {
  const minutes = Math.round(secondes / 60);
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)}h ${minutes % 60}min`;
};

export default function DirectionsPanel({
  itineraire,
  lieuSelectionne,
  langue,
  voixActivee,
  navigationEnCours,
  enTrainDeParler,
  etapeActuelle,
  vitesseActuelle,
  alerteVitesse,
  modeTransport,
  limitesVitesse,
  t,
  onToggleVoix,
  onStartNav,
  onStopNav,
  onLireEtape,
}: DirectionsPanelProps) {
  return (
    <View style={styles.directionsSection}>
      {/* En-tête */}
      <View style={styles.directionsHeader}>
        <Text style={styles.sectionTitle}>
          {t.routeTo} {lieuSelectionne.name}
        </Text>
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

      {/* Contrôles */}
      <View style={styles.voiceControls}>
        <TouchableOpacity
          style={[styles.voiceToggle, voixActivee && styles.voiceToggleActive]}
          onPress={onToggleVoix}
        >
          <Ionicons
            name={voixActivee ? 'volume-high' : 'volume-mute'}
            size={18}
            color={voixActivee ? '#fff' : COULEURS.texteSecondaire}
          />
          <Text style={[styles.voiceToggleText, voixActivee && { color: '#fff' }]}>
            {voixActivee ? t.voiceEnabled : t.voiceDisabled}
          </Text>
        </TouchableOpacity>

        {!navigationEnCours ? (
          <TouchableOpacity style={styles.startNavBtn} onPress={onStartNav}>
            <Ionicons name="play" size={18} color="#fff" />
            <Text style={styles.startNavText}>{t.startNavigation}</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={styles.stopNavBtn} onPress={onStopNav}>
            <Ionicons name="stop" size={18} color="#fff" />
            <Text style={styles.stopNavText}>{t.stopNavigation}</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Indicateur de vitesse */}
      {navigationEnCours && (
        <View style={[styles.speedIndicator, alerteVitesse && styles.speedIndicatorWarning]}>
          <View style={styles.speedMainDisplay}>
            <Ionicons
              name={alerteVitesse ? 'warning' : 'speedometer'}
              size={28}
              color={alerteVitesse ? COULEURS.rouge : COULEURS.vert}
            />
            <View style={styles.speedNumbers}>
              <Text style={[styles.speedValue, alerteVitesse && styles.speedValueWarning]}>
                {vitesseActuelle}
              </Text>
              <Text style={styles.speedUnit}>{t.kmh}</Text>
            </View>
          </View>
          <View style={styles.speedLimitDisplay}>
            <Text style={styles.speedLimitLabel}>{t.speedLimit}</Text>
            <Text style={styles.speedLimitValue}>
              {limitesVitesse[modeTransport]} {t.kmh}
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

      {/* Étape actuelle */}
      {navigationEnCours && itineraire.steps[etapeActuelle] && (
        <View style={styles.currentStepCard}>
          <View style={styles.currentStepHeader}>
            <Ionicons
              name={enTrainDeParler ? 'volume-high' : 'navigate'}
              size={24}
              color={COULEURS.violet}
            />
            <Text style={styles.currentStepNum}>
              {langue === 'fr'
                ? `Étape ${etapeActuelle + 1}/${itineraire.steps.length}`
                : `Step ${etapeActuelle + 1}/${itineraire.steps.length}`}
            </Text>
          </View>
          <Text style={styles.currentStepText}>
            {itineraire.steps[etapeActuelle].instruction}
          </Text>
          <Text style={styles.currentStepDistance}>
            {formaterDistance(itineraire.steps[etapeActuelle].distance)}
          </Text>
          <View style={styles.navControlBtns}>
            <TouchableOpacity style={styles.navCtrlBtn} onPress={() => onLireEtape(etapeActuelle)}>
              <Ionicons name="refresh" size={20} color={COULEURS.violet} />
              <Text style={styles.navCtrlText}>{langue === 'fr' ? 'Relire' : 'Repeat'}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.navCtrlBtn, styles.navCtrlBtnPrimary]}
              onPress={() => onLireEtape(etapeActuelle + 1)}
            >
              <Ionicons name="arrow-forward" size={20} color="#fff" />
              <Text style={[styles.navCtrlText, { color: '#fff' }]}>
                {langue === 'fr' ? 'Suivant' : 'Next'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Liste des étapes */}
      <View style={styles.stepsContainer}>
        {itineraire.steps.map((etape, index) => (
          <TouchableOpacity
            key={index}
            style={[
              styles.stepItem,
              navigationEnCours && index === etapeActuelle && styles.stepItemActive,
            ]}
            onPress={() => navigationEnCours && onLireEtape(index)}
          >
            <View style={styles.stepIndicator}>
              <View
                style={[
                  styles.stepDot,
                  navigationEnCours && index === etapeActuelle && styles.stepDotActive,
                ]}
              />
              {index < itineraire.steps.length - 1 && <View style={styles.stepLine} />}
            </View>
            <View style={styles.stepContent}>
              <Text
                style={[
                  styles.stepInstruction,
                  navigationEnCours && index === etapeActuelle && styles.stepInstructionActive,
                ]}
              >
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
  );
}

const styles = StyleSheet.create({
  directionsSection: {
    margin: 16,
    marginTop: 8,
    backgroundColor: COULEURS.fondSecondaire,
    borderRadius: 16,
    padding: 16,
  },
  directionsHeader: {
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COULEURS.textePrincipal,
    marginBottom: 4,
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
});

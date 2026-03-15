import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COULEURS } from '../constants/colors';
import { ModeTransport } from '../types';
import { Traduction } from '../constants/translations';

interface TransportModesProps {
  modeTransport: ModeTransport;
  onChangerMode: (mode: ModeTransport) => void;
  t: Traduction;
}

export default function TransportModes({ modeTransport, onChangerMode, t }: TransportModesProps) {
  const modes = [
    { mode: 'walking' as ModeTransport, icon: 'walk', label: t.walking },
    { mode: 'driving' as ModeTransport, icon: 'car', label: t.driving },
    { mode: 'cycling' as ModeTransport, icon: 'bicycle', label: t.cycling },
  ];

  return (
    <View style={styles.transportSection}>
      {modes.map((m) => (
        <TouchableOpacity
          key={m.mode}
          style={[
            styles.transportBtn,
            modeTransport === m.mode && styles.transportBtnActive,
          ]}
          onPress={() => onChangerMode(m.mode)}
        >
          <Ionicons
            name={m.icon as any}
            size={20}
            color={modeTransport === m.mode ? '#fff' : COULEURS.texteSecondaire}
          />
          <Text style={[
            styles.transportText,
            modeTransport === m.mode && styles.transportTextActive,
          ]}>
            {m.label}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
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
});

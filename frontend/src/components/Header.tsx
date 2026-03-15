import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COULEURS } from '../constants/colors';
import { Langue } from '../constants/translations';

interface HeaderProps {
  appName: string;
  slogan: string;
  langue: Langue;
  onChangerLangue: () => void;
}

export default function Header({ appName, slogan, langue, onChangerLangue }: HeaderProps) {
  return (
    <View style={styles.header}>
      <View style={styles.logoContainer}>
        <View style={styles.logoIcon}>
          <Ionicons name="navigate" size={24} color={COULEURS.violet} />
        </View>
        <View>
          <Text style={styles.logoText}>{appName}</Text>
          <Text style={styles.sloganText}>{slogan}</Text>
        </View>
      </View>
      <TouchableOpacity style={styles.languageBtn} onPress={onChangerLangue}>
        <Text style={styles.languageText}>{langue.toUpperCase()}</Text>
        <Ionicons name="globe-outline" size={16} color={COULEURS.violet} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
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
});

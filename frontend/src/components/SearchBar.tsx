import React from 'react';
import { View, TextInput, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COULEURS } from '../constants/colors';

interface SearchBarProps {
  placeholder: string;
  value: string;
  onChangeText: (text: string) => void;
  onSubmit: () => void;
  chargement: boolean;
}

export default function SearchBar({ placeholder, value, onChangeText, onSubmit, chargement }: SearchBarProps) {
  return (
    <View style={styles.searchSection}>
      <View style={styles.searchContainer}>
        <Ionicons name="search" size={20} color={COULEURS.texteSecondaire} />
        <TextInput
          style={styles.searchInput}
          placeholder={placeholder}
          placeholderTextColor={COULEURS.texteSecondaire}
          value={value}
          onChangeText={onChangeText}
          onSubmitEditing={onSubmit}
          returnKeyType="search"
        />
        {value.length > 0 && (
          <TouchableOpacity onPress={() => onChangeText('')}>
            <Ionicons name="close-circle" size={20} color={COULEURS.texteSecondaire} />
          </TouchableOpacity>
        )}
      </View>
      <TouchableOpacity
        style={styles.searchBtn}
        onPress={onSubmit}
        disabled={chargement}
      >
        {chargement ? (
          <ActivityIndicator color="#fff" size="small" />
        ) : (
          <Ionicons name="send" size={18} color="#fff" />
        )}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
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
});

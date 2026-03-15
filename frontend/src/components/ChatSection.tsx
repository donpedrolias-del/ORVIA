import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COULEURS } from '../constants/colors';
import { MessageChat } from '../types';

interface ChatSectionProps {
  messages: MessageChat[];
  aiAssistantLabel: string;
  onClear: () => void;
}

export default function ChatSection({ messages, aiAssistantLabel, onClear }: ChatSectionProps) {
  if (messages.length === 0) return null;

  return (
    <View style={styles.chatSection}>
      <View style={styles.chatHeader}>
        <Ionicons name="chatbubbles" size={18} color={COULEURS.violet} />
        <Text style={styles.chatTitle}>{aiAssistantLabel}</Text>
        <TouchableOpacity onPress={onClear}>
          <Ionicons name="trash-outline" size={18} color={COULEURS.texteSecondaire} />
        </TouchableOpacity>
      </View>
      {messages.slice(-6).map((msg) => (
        <View
          key={msg.id}
          style={[
            styles.chatBubble,
            msg.role === 'user' ? styles.userBubble : styles.aiBubble,
          ]}
        >
          {msg.role === 'assistant' && (
            <View style={styles.assistantHeader}>
              <Ionicons name="sparkles" size={12} color={COULEURS.violet} />
              <Text style={styles.assistantLabel}>ORVIA</Text>
            </View>
          )}
          <Text style={[
            styles.chatText,
            msg.role === 'user' && styles.userText,
          ]}>
            {msg.content}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  chatSection: {
    margin: 16,
    backgroundColor: COULEURS.fondSecondaire,
    borderRadius: 16,
    padding: 14,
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
    borderRadius: 16,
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
  assistantHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 6,
  },
  assistantLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: COULEURS.violet,
    letterSpacing: 0.5,
  },
  chatText: {
    fontSize: 14,
    color: COULEURS.textePrincipal,
    lineHeight: 20,
  },
  userText: {
    color: '#fff',
  },
});

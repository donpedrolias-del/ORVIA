import React from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Modal,
  Dimensions,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COULEURS } from '../constants/colors';
import { MessageChat } from '../types';

const { height } = Dimensions.get('window');

interface ChatModalProps {
  visible: boolean;
  onClose: () => void;
  messages: MessageChat[];
  inputValue: string;
  onChangeInput: (text: string) => void;
  onSend: () => void;
  placeholder: string;
  title: string;
}

export default function ChatModal({
  visible,
  onClose,
  messages,
  inputValue,
  onChangeInput,
  onSend,
  placeholder,
  title,
}: ChatModalProps) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalKeyboard}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleRow}>
                <Ionicons name="sparkles" size={20} color={COULEURS.violet} />
                <Text style={styles.modalTitle}>{title}</Text>
              </View>
              <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                <Ionicons name="close" size={24} color={COULEURS.textePrincipal} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalChat} contentContainerStyle={styles.modalChatContent}>
              {messages.length === 0 && (
                <View style={styles.emptyChat}>
                  <Ionicons name="chatbubbles-outline" size={40} color={COULEURS.texteSecondaire} />
                  <Text style={styles.emptyChatText}>
                    {placeholder}
                  </Text>
                </View>
              )}
              {messages.map((msg) => (
                <View
                  key={msg.id}
                  style={[
                    styles.modalBubble,
                    msg.role === 'user' ? styles.modalUserBubble : styles.modalAiBubble,
                  ]}
                >
                  {msg.role === 'assistant' && (
                    <View style={styles.assistantBadge}>
                      <Ionicons name="sparkles" size={10} color={COULEURS.violet} />
                      <Text style={styles.assistantBadgeText}>ORVIA</Text>
                    </View>
                  )}
                  <Text style={[styles.modalBubbleText, msg.role === 'user' && { color: '#fff' }]}>
                    {msg.content}
                  </Text>
                </View>
              ))}
            </ScrollView>

            <View style={styles.modalInputContainer}>
              <TextInput
                style={styles.modalInput}
                placeholder={placeholder}
                placeholderTextColor={COULEURS.texteSecondaire}
                value={inputValue}
                onChangeText={onChangeInput}
                onSubmitEditing={onSend}
                returnKeyType="send"
              />
              <TouchableOpacity style={styles.modalSendBtn} onPress={onSend}>
                <Ionicons name="send" size={20} color="#fff" />
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  modalKeyboard: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: COULEURS.fondPrincipal,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    height: height * 0.75,
    padding: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: COULEURS.bordure,
  },
  modalTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COULEURS.textePrincipal,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COULEURS.fondSecondaire,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalChat: {
    flex: 1,
    marginBottom: 12,
  },
  modalChatContent: {
    paddingBottom: 8,
  },
  emptyChat: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    gap: 12,
  },
  emptyChatText: {
    fontSize: 14,
    color: COULEURS.texteSecondaire,
    textAlign: 'center',
  },
  modalBubble: {
    maxWidth: '85%',
    marginVertical: 4,
    padding: 12,
    borderRadius: 16,
  },
  modalUserBubble: {
    backgroundColor: COULEURS.violet,
    alignSelf: 'flex-end',
    borderBottomRightRadius: 4,
  },
  modalAiBubble: {
    backgroundColor: COULEURS.fondSecondaire,
    alignSelf: 'flex-start',
    borderBottomLeftRadius: 4,
  },
  assistantBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 6,
  },
  assistantBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: COULEURS.violet,
    letterSpacing: 0.5,
  },
  modalBubbleText: {
    fontSize: 14,
    color: COULEURS.textePrincipal,
    lineHeight: 20,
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

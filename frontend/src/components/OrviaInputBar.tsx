import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COULEURS } from '../constants/colors';
import { Langue } from '../constants/translations';

interface OrviaInputBarProps {
  langue: Langue;
  value: string;
  onChangeText: (text: string) => void;
  onSend: (text?: string) => void;
  onOpenChat: () => void;
  chargement: boolean;
  onFocus?: () => void;
  onBlur?: () => void;
}

export default function OrviaInputBar({
  langue,
  value,
  onChangeText,
  onSend,
  onOpenChat,
  chargement,
  onFocus,
  onBlur,
}: OrviaInputBarProps) {
  const [isListening, setIsListening] = useState(false);
  const [recognition, setRecognition] = useState<any>(null);
  const [transcript, setTranscript] = useState('');

  // Démarrer la reconnaissance vocale via Web Speech API
  const startListening = useCallback(() => {
    try {
      const SpeechRecognition =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

      if (!SpeechRecognition) {
        console.log('Web Speech API not supported');
        return;
      }

      const rec = new SpeechRecognition();
      rec.lang = langue === 'fr' ? 'fr-FR' : 'en-US';
      rec.interimResults = true;
      rec.continuous = false;
      rec.maxAlternatives = 1;

      rec.onstart = () => {
        setIsListening(true);
        setTranscript('');
      };

      rec.onresult = (event: any) => {
        let finalTranscript = '';
        let interimTranscript = '';

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          if (result.isFinal) {
            finalTranscript += result[0].transcript;
          } else {
            interimTranscript += result[0].transcript;
          }
        }

        const text = finalTranscript || interimTranscript;
        setTranscript(text);
        onChangeText(text);
      };

      rec.onend = () => {
        setIsListening(false);
        setRecognition(null);
      };

      rec.onerror = (event: any) => {
        console.log('Speech recognition error:', event.error);
        setIsListening(false);
        setRecognition(null);
      };

      rec.start();
      setRecognition(rec);
    } catch (e) {
      console.log('Error starting speech recognition:', e);
    }
  }, [langue, onChangeText]);

  // Arrêter la reconnaissance
  const stopListening = useCallback(() => {
    if (recognition) {
      recognition.stop();
      setRecognition(null);
    }
    setIsListening(false);

    // Envoyer le texte transcrit
    if (transcript.trim()) {
      setTimeout(() => {
        onSend(transcript.trim());
        setTranscript('');
      }, 200);
    }
  }, [recognition, transcript, onSend]);

  const handleMicPress = () => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  };

  const handleSend = () => {
    if (value.trim()) {
      onSend();
    }
  };

  // Cleanup
  useEffect(() => {
    return () => {
      if (recognition) {
        recognition.stop();
      }
    };
  }, [recognition]);

  return (
    <View style={styles.container}>
      <View style={styles.inputRow}>
        {/* Bouton ouvrir chat complet */}
        <TouchableOpacity style={styles.chatBtn} onPress={onOpenChat}>
          <Ionicons name="chatbubbles" size={20} color={COULEURS.violet} />
        </TouchableOpacity>

        {/* Champ de texte */}
        <View style={[styles.inputContainer, isListening && styles.inputContainerListening]}>
          {isListening && <View style={styles.listeningDot} />}
          <TextInput
            style={styles.input}
            placeholder={
              isListening
                ? langue === 'fr'
                  ? 'Je t\'écoute...'
                  : 'Listening...'
                : langue === 'fr'
                  ? 'Parle à ORVIA...'
                  : 'Talk to ORVIA...'
            }
            placeholderTextColor={isListening ? COULEURS.rouge : COULEURS.texteSecondaire}
            value={value}
            onChangeText={onChangeText}
            onSubmitEditing={handleSend}
            returnKeyType="send"
            onFocus={onFocus}
            onBlur={onBlur}
          />
        </View>

        {/* Bouton micro */}
        <TouchableOpacity
          style={[styles.micBtn, isListening && styles.micBtnActive]}
          onPress={handleMicPress}
        >
          <Ionicons
            name={isListening ? 'mic' : 'mic-outline'}
            size={22}
            color={isListening ? '#fff' : COULEURS.violet}
          />
        </TouchableOpacity>

        {/* Bouton envoyer */}
        <TouchableOpacity
          style={[styles.sendBtn, !value.trim() && styles.sendBtnDisabled]}
          onPress={handleSend}
          disabled={chargement || !value.trim()}
        >
          {chargement ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <Ionicons name="send" size={18} color="#fff" />
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 12,
    paddingBottom: Platform.OS === 'ios' ? 28 : 12,
    paddingTop: 8,
    backgroundColor: COULEURS.fondPrincipal,
    borderTopWidth: 1,
    borderTopColor: COULEURS.bordure,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  chatBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COULEURS.fondSecondaire,
    justifyContent: 'center',
    alignItems: 'center',
  },
  inputContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COULEURS.fondSecondaire,
    borderRadius: 22,
    paddingHorizontal: 16,
    height: 44,
  },
  inputContainerListening: {
    borderWidth: 1,
    borderColor: COULEURS.rouge,
  },
  listeningDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COULEURS.rouge,
    marginRight: 8,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: COULEURS.textePrincipal,
  },
  micBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COULEURS.fondSecondaire,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COULEURS.violet,
  },
  micBtnActive: {
    backgroundColor: COULEURS.rouge,
    borderColor: COULEURS.rouge,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COULEURS.violet,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendBtnDisabled: {
    opacity: 0.5,
  },
});

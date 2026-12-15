import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { TranslationStrings } from '../i18n/translations';
import { searchVideos } from '../services/api';
import { COLORS } from '../theme/colors';
import { AppLanguage, VideoItem } from '../types/video';

interface SearchScreenProps {
  t: TranslationStrings;
  language: AppLanguage;
  onOpenVideosInReels: (videos: VideoItem[], startIndex: number, label: string) => void;
}

export const SearchScreen: React.FC<SearchScreenProps> = ({
  t,
  language,
  onOpenVideosInReels,
}) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<VideoItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);

  const runSearch = async (term: string) => {
    const cleaned = term.trim();
    if (!cleaned) return;
    setQuery(cleaned);
    setIsSearching(true);
    setError(null);
    setHasSearched(true);
    try {
      const data = await searchVideos({ q: cleaned, maxResults: 15 });
      setResults(data.videos);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Search failed.');
      setResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  const handleVoiceSearch = () => {
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }
    if (Platform.OS !== 'web' || typeof window === 'undefined') {
      setError(t.search.voiceUnsupported);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
        stop: () => void;
      };
    };

    const SpeechRecognitionCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRecognitionCtor) {
      setError(t.search.voiceUnsupported);
      return;
    }

    setError(null);
    const recognition = new SpeechRecognitionCtor();
    recognition.lang = language === 'ta' ? 'ta-IN' : 'en-IN';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim();
      setIsListening(false);
      if (transcript) {
        runSearch(transcript);
      }
    };
    recognition.onerror = () => {
      setIsListening(false);
      setError(t.search.voiceError);
    };
    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    setIsListening(true);
    recognition.start();
  };

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={[COLORS.navyDeep, COLORS.navyPrimary]}
        style={styles.header}
      >
        <Text style={styles.title}>{t.search.title}</Text>
        <View style={styles.searchBar}>
          <Ionicons name="search" size={18} color={COLORS.gold} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={() => runSearch(query)}
            placeholder={t.search.placeholder}
            placeholderTextColor={COLORS.textMuted}
            style={styles.input}
            returnKeyType="search"
          />
          {query.length > 0 ? (
            <Pressable
              onPress={() => {
                setQuery('');
                setResults([]);
                setHasSearched(false);
                setError(null);
              }}
            >
              <Ionicons name="close-circle" size={18} color={COLORS.textMuted} />
            </Pressable>
          ) : null}
          <Pressable
            style={[styles.micBtn, isListening && styles.micBtnActive]}
            onPress={handleVoiceSearch}
            accessibilityLabel="Voice search"
          >
            <Ionicons
              name={isListening ? 'mic' : 'mic-outline'}
              size={19}
              color={isListening ? COLORS.white : COLORS.gold}
            />
          </Pressable>
          <Pressable style={styles.searchBtn} onPress={() => runSearch(query)}>
            <Text style={styles.searchBtnText}>{t.search.go}</Text>
          </Pressable>
        </View>
        {isListening ? (
          <Text style={styles.listeningHint}>{t.search.voiceListening}</Text>
        ) : null}
      </LinearGradient>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.sectionTitle}>{t.search.popularTitle}</Text>
        <View style={styles.chipsWrap}>
          {t.search.quickChips.map((chip) => (
            <Pressable
              key={chip}
              style={styles.chip}
              onPress={() => runSearch(chip)}
            >
              <Text style={styles.chipText}>{chip}</Text>
            </Pressable>
          ))}
        </View>

        {isSearching ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color={COLORS.gold} />
          </View>
        ) : error ? (
          <View style={styles.centerBox}>
            <Ionicons name="alert-circle-outline" size={38} color={COLORS.saffronBright} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : hasSearched && results.length === 0 ? (
          <View style={styles.centerBox}>
            <Text style={styles.infoText}>{t.search.noResults(query)}</Text>
          </View>
        ) : (
          <View style={styles.resultsList}>
            {results.map((video, idx) => (
              <Pressable
                key={video.video_id}
                style={styles.resultRow}
                onPress={() => onOpenVideosInReels(results, idx, `Search: ${query}`)}
              >
                <View style={styles.thumbWrap}>
                  <Image
                    source={{ uri: video.thumbnail_url }}
                    style={styles.thumb}
                    resizeMode="cover"
                  />
                  {video.duration ? (
                    <View style={styles.durationTag}>
                      <Text style={styles.durationText}>{video.duration}</Text>
                    </View>
                  ) : null}
                </View>

                <View style={styles.resultMeta}>
                  <Text style={styles.resultTitle} numberOfLines={2}>
                    {video.title}
                  </Text>
                  <Text style={styles.resultChannel} numberOfLines={1}>
                    {video.channel_title}
                  </Text>
                  <View style={styles.playPill}>
                    <Ionicons name="play" size={12} color={COLORS.navyDeep} />
                    <Text style={styles.playPillText}>{t.search.playInReels}</Text>
                  </View>
                </View>
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.navyDeep,
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 14,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.navyBorder,
  },
  title: {
    color: COLORS.white,
    fontSize: 20,
    fontWeight: '800',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.navyCard,
    borderWidth: 1,
    borderColor: COLORS.navyBorder,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 6,
    gap: 8,
  },
  input: {
    flex: 1,
    color: COLORS.white,
    fontSize: 14,
    paddingVertical: 6,
  },
  searchBtn: {
    backgroundColor: COLORS.saffron,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 10,
  },
  searchBtnText: {
    color: COLORS.white,
    fontWeight: '800',
    fontSize: 13,
  },
  micBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.navyElevated,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.navyBorder,
  },
  micBtnActive: {
    backgroundColor: COLORS.saffron,
    borderColor: COLORS.gold,
  },
  listeningHint: {
    color: COLORS.gold,
    fontSize: 12,
    fontWeight: '600',
  },
  content: {
    padding: 16,
    gap: 14,
  },
  sectionTitle: {
    color: COLORS.goldWarm,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    backgroundColor: COLORS.navyCard,
    borderWidth: 1,
    borderColor: COLORS.navyBorder,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
  },
  chipText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  centerBox: {
    paddingVertical: 40,
    alignItems: 'center',
    gap: 10,
  },
  infoText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    textAlign: 'center',
  },
  errorText: {
    color: COLORS.saffronBright,
    fontSize: 13,
    textAlign: 'center',
  },
  resultsList: {
    gap: 12,
  },
  resultRow: {
    flexDirection: 'row',
    backgroundColor: COLORS.navyCard,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.navyBorder,
  },
  thumbWrap: {
    width: 136,
    height: 98,
    position: 'relative',
    backgroundColor: '#000',
  },
  thumb: {
    width: '100%',
    height: '100%',
  },
  durationTag: {
    position: 'absolute',
    right: 6,
    bottom: 6,
    backgroundColor: 'rgba(0,0,0,0.78)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  durationText: {
    color: COLORS.white,
    fontSize: 10,
    fontWeight: '700',
  },
  resultMeta: {
    flex: 1,
    padding: 10,
    justifyContent: 'space-between',
  },
  resultTitle: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 18,
  },
  resultChannel: {
    color: COLORS.textMuted,
    fontSize: 12,
  },
  playPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.gold,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  playPillText: {
    color: COLORS.navyDeep,
    fontSize: 11,
    fontWeight: '800',
  },
});

import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { TranslationStrings } from '../i18n/translations';
import { COLORS } from '../theme/colors';
import { AppLanguage, UserPreferences } from '../types/video';

interface SettingsScreenProps {
  preferences: UserPreferences;
  t: TranslationStrings;
  onUpdatePreferences: (next: UserPreferences) => void;
  onResetPreferences: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  preferences,
  t,
  onUpdatePreferences,
  onResetPreferences,
}) => {
  const selectLanguage = (lang: AppLanguage) => {
    onUpdatePreferences({ ...preferences, language: lang });
  };

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={[COLORS.navyDeep, COLORS.navyPrimary]}
        style={styles.header}
      >
        <Text style={styles.title}>{t.settings.title}</Text>
        <Text style={styles.subtitle}>{t.settings.subtitle}</Text>
      </LinearGradient>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Language Selection (English & Tamil only) */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{t.settings.languageTitle}</Text>
          <Text style={styles.cardHint}>{t.settings.languageHint}</Text>

          <View style={styles.langRow}>
            <Pressable
              style={[
                styles.langOption,
                preferences.language === 'en' && styles.langOptionActive,
              ]}
              onPress={() => selectLanguage('en')}
            >
              <Ionicons
                name={preferences.language === 'en' ? 'checkmark-circle' : 'ellipse-outline'}
                size={20}
                color={preferences.language === 'en' ? COLORS.gold : COLORS.textMuted}
              />
              <Text
                style={[
                  styles.langText,
                  preferences.language === 'en' && styles.langTextActive,
                ]}
              >
                {t.settings.english}
              </Text>
            </Pressable>

            <Pressable
              style={[
                styles.langOption,
                preferences.language === 'ta' && styles.langOptionActive,
              ]}
              onPress={() => selectLanguage('ta')}
            >
              <Ionicons
                name={preferences.language === 'ta' ? 'checkmark-circle' : 'ellipse-outline'}
                size={20}
                color={preferences.language === 'ta' ? COLORS.gold : COLORS.textMuted}
              />
              <Text
                style={[
                  styles.langText,
                  preferences.language === 'ta' && styles.langTextActive,
                ]}
              >
                {t.settings.tamil}
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Playback Preferences */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{t.settings.playbackTitle}</Text>
          <Text style={styles.cardHint}>{t.settings.playbackHint}</Text>

          <View style={styles.settingRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.settingLabel}>{t.settings.autoplayLabel}</Text>
              <Text style={styles.settingDesc}>{t.settings.autoplayDesc}</Text>
            </View>
            <Switch
              value={preferences.autoplay}
              onValueChange={(val: boolean) =>
                onUpdatePreferences({ ...preferences, autoplay: val })
              }
              trackColor={{ false: '#334155', true: COLORS.saffron }}
              thumbColor={COLORS.gold}
            />
          </View>

          <View style={styles.settingRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.settingLabel}>{t.settings.mutedLabel}</Text>
              <Text style={styles.settingDesc}>{t.settings.mutedDesc}</Text>
            </View>
            <Switch
              value={preferences.mutedByDefault}
              onValueChange={(val: boolean) =>
                onUpdatePreferences({ ...preferences, mutedByDefault: val })
              }
              trackColor={{ false: '#334155', true: COLORS.saffron }}
              thumbColor={COLORS.gold}
            />
          </View>

          <Pressable style={styles.resetBtn} onPress={onResetPreferences}>
            <Ionicons name="trash-outline" size={16} color={COLORS.saffronBright} />
            <Text style={styles.resetBtnText}>{t.settings.clearPrefs}</Text>
          </Pressable>
        </View>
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
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.navyBorder,
  },
  title: {
    color: COLORS.white,
    fontSize: 22,
    fontWeight: '800',
  },
  subtitle: {
    color: COLORS.goldWarm,
    fontSize: 13,
    marginTop: 2,
  },
  content: {
    padding: 16,
    gap: 14,
    maxWidth: 680,
    width: '100%',
    alignSelf: 'center',
  },
  card: {
    backgroundColor: COLORS.navyCard,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.navyBorder,
    gap: 12,
  },
  cardTitle: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: '800',
  },
  cardHint: {
    color: COLORS.textMuted,
    fontSize: 12,
    lineHeight: 18,
  },
  langRow: {
    flexDirection: 'row',
    gap: 12,
  },
  langOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: COLORS.navyElevated,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  langOptionActive: {
    backgroundColor: COLORS.saffronSoft,
    borderColor: COLORS.gold,
  },
  langText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '700',
  },
  langTextActive: {
    color: COLORS.white,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 4,
  },
  settingLabel: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  settingDesc: {
    color: COLORS.textMuted,
    fontSize: 12,
  },
  resetBtn: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: COLORS.saffronSoft,
    borderWidth: 1,
    borderColor: 'rgba(255, 107, 0, 0.35)',
  },
  resetBtnText: {
    color: COLORS.saffronBright,
    fontSize: 13,
    fontWeight: '700',
  },
});

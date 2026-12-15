import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { TranslationStrings } from '../i18n/translations';
import { COLORS } from '../theme/colors';
import { CategoryInfo } from '../types/video';

interface CategoriesScreenProps {
  categories: CategoryInfo[];
  selectedCategory: string | null;
  t: TranslationStrings;
  onSelectCategory: (slug: string | null) => void;
}

const ICON_MAP: Record<string, keyof typeof Ionicons.glyphMap> = {
  flame: 'flame',
  sparkles: 'sparkles',
  sun: 'sunny',
  flower: 'flower',
  lotus: 'flower-outline',
  disc: 'disc',
  music: 'musical-notes',
  bow: 'ribbon',
  shield: 'shield-checkmark',
  star: 'star',
  book: 'book',
  mountain: 'triangle',
  temple: 'business',
  headphones: 'headset',
  landmark: 'home',
  sunrise: 'partly-sunny',
  moon: 'moon',
};

export const CategoriesScreen: React.FC<CategoriesScreenProps> = ({
  categories,
  selectedCategory,
  t,
  onSelectCategory,
}) => {
  return (
    <View style={styles.container}>
      <LinearGradient
        colors={[COLORS.navyDeep, COLORS.navyPrimary]}
        style={styles.header}
      >
        <Text style={styles.title}>{t.categories.title}</Text>
        <Text style={styles.subtitle}>
          {t.categories.subtitleCount(categories.length)}
        </Text>
      </LinearGradient>

      <ScrollView
        contentContainerStyle={styles.grid}
        showsVerticalScrollIndicator={false}
      >
        <Pressable
          style={[
            styles.card,
            selectedCategory === null && styles.cardSelected,
          ]}
          onPress={() => onSelectCategory(null)}
        >
          <View
            style={[
              styles.iconWrap,
              { backgroundColor: 'rgba(255, 215, 0, 0.16)', borderColor: COLORS.gold },
            ]}
          >
            <Ionicons name="apps" size={22} color={COLORS.gold} />
          </View>
          <Text style={styles.cardTitle}>{t.categories.allCategoriesName}</Text>
          <Text style={styles.cardDesc} numberOfLines={2}>
            {t.categories.allCategoriesDesc}
          </Text>
          <View style={styles.cardFooter}>
            <Text style={styles.watchText}>{t.categories.watchReels}</Text>
            <Ionicons name="arrow-forward" size={14} color={COLORS.gold} />
          </View>
        </Pressable>

        {categories.map((cat) => {
          const isSelected = selectedCategory === cat.slug;
          const iconName = ICON_MAP[cat.icon] || 'sparkles';
          const localized = t.categoryMap[cat.slug];
          const catName = localized?.name || cat.name;
          const catDesc = localized?.description || cat.description;
          return (
            <Pressable
              key={cat.id}
              style={[
                styles.card,
                isSelected && styles.cardSelected,
              ]}
              onPress={() => onSelectCategory(cat.slug)}
            >
              <View
                style={[
                  styles.iconWrap,
                  { backgroundColor: `${cat.accent_color}26`, borderColor: cat.accent_color },
                ]}
              >
                <Ionicons name={iconName} size={22} color={cat.accent_color} />
              </View>
              <Text style={styles.cardTitle}>{catName}</Text>
              <Text style={styles.cardDesc} numberOfLines={2}>
                {catDesc}
              </Text>
              <View style={styles.cardFooter}>
                <Text style={styles.watchText}>{t.categories.watchReels}</Text>
                <Ionicons name="arrow-forward" size={14} color={COLORS.gold} />
              </View>
            </Pressable>
          );
        })}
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
  grid: {
    padding: 14,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    justifyContent: 'center',
  },
  card: {
    width: '47%',
    minWidth: 158,
    maxWidth: 260,
    backgroundColor: COLORS.navyCard,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.navyBorder,
    gap: 8,
  },
  cardSelected: {
    borderColor: COLORS.gold,
    backgroundColor: COLORS.navyElevated,
  },
  iconWrap: {
    width: 42,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardTitle: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '700',
  },
  cardDesc: {
    color: COLORS.textMuted,
    fontSize: 12,
    lineHeight: 16,
    minHeight: 32,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  watchText: {
    color: COLORS.gold,
    fontSize: 12,
    fontWeight: '700',
  },
});

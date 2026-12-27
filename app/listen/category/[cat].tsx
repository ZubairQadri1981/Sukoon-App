/**
 * Category listing — grid of books for one category.
 * The Kids category doubles as the Kids section: same forest hero as every other
 * category (a gradient built from `primary` is a fill, never a hero), with a smiley,
 * only isKids content (no ads/tracking — Play Families friendly).
 */

import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, FlatList, ActivityIndicator, useWindowDimensions } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams } from 'expo-router';
import { useSafeBack } from '@/lib/useSafeBack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/contexts/ThemeContext';
import Hero, { HeroBackButton } from '@/components/Hero';
import { SPACING } from '@/constants/theme';
import { t, useLocale } from '@/lib/i18n';
import { Book, BookCategory, CATEGORY_LABEL_KEYS } from '@/lib/audiobooks/types';
import { CatalogService } from '@/lib/audiobooks/catalog';
import { BookTile } from '@/components/listen/Shelf';

export default function CategoryScreen() {
  const { cat } = useLocalSearchParams<{ cat: string }>();
  const { theme } = useTheme();
  const goBack = useSafeBack('/listen');
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  useLocale();

  const [books, setBooks] = useState<Book[] | null>(null);
  const category = (cat ?? 'spirituality') as BookCategory;
  const isKidsSection = category === 'kids';

  useEffect(() => {
    CatalogService.getByCategory(category).then(setBooks).catch(() => setBooks([]));
  }, [category]);

  const tileWidth = useMemo(() => (width - SPACING.lg * 2 - SPACING.md) / 2, [width]);

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <Hero style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <HeroBackButton onPress={() => goBack()} label={t('common.back')} style={styles.backBtn} />
        <View style={styles.titleRow}>
          {isKidsSection && <Ionicons name="happy" size={24} color={theme.onHeroWarm} style={styles.smiley} />}
          <Text style={[styles.headerTitle, { color: theme.textOnDark }]}>{t(CATEGORY_LABEL_KEYS[category] ?? 'listen.title')}</Text>
        </View>
        {isKidsSection && <Text style={[styles.kidsSubtitle, { color: theme.textOnDarkMuted }]}>{t('listen.kids.subtitle')}</Text>}
      </Hero>

      {books === null ? (
        <ActivityIndicator style={{ marginTop: SPACING['3xl'] }} size="large" color={theme.primary} />
      ) : books.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name="library-outline" size={40} color={theme.textTertiary} />
          <Text style={{ color: theme.textSecondary, marginTop: 10 }}>{t('listen.empty.category')}</Text>
        </View>
      ) : (
        <FlatList
          data={books}
          keyExtractor={(b) => b.id}
          numColumns={2}
          columnWrapperStyle={{ gap: SPACING.md, paddingHorizontal: SPACING.lg }}
          contentContainerStyle={{ paddingTop: SPACING.xl, paddingBottom: 140 + insets.bottom, gap: SPACING.xl }}
          renderItem={({ item }) => <BookTile book={item} width={tileWidth} />}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingBottom: SPACING.xl,
    paddingHorizontal: SPACING.sm,
  },
  // Aligned with the title text (both inset 8 pt inside the header's own 8 pt).
  backBtn: {
    marginStart: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  // Same 16 pt start inset as the back tile above it.
  smiley: { marginStart: SPACING.sm },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    paddingHorizontal: SPACING.sm,
  },
  kidsSubtitle: {
    fontSize: 12,
    paddingHorizontal: SPACING.sm,
    marginTop: 4,
  },
  empty: {
    alignItems: 'center',
    marginTop: SPACING['5xl'],
    paddingHorizontal: SPACING['3xl'],
  },
});

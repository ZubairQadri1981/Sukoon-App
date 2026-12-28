/**
 * The invite, as a card: what Salah Buddy is, the five prayers it counts, and who
 * the invite is from.
 *
 * Fixed emerald palette (the share cards' `emerald` theme) in light and dark
 * alike, so it reads as the same object the friend receives: the chat card and
 * the invite page use these colours too. No edge stripes: depth comes from the
 * gradient alone.
 */

import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { t } from '@/lib/i18n';
import { CARD_THEMES } from '@/lib/shareCard';

const C = CARD_THEMES.emerald;
const PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;
const MARK = require('@/assets/images/share-mark.png');

export default function InviteCard({ name, urdu }: { name: string | null; urdu: boolean }) {
  const initial = (name ?? '').trim().charAt(0).toUpperCase();

  return (
    <LinearGradient
      colors={C.gradient as unknown as [string, string]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={st.card}
      accessible
      accessibilityLabel={`${t('invites.cardTitle')}. ${t('invites.cardBody')}`}
    >
      <View style={st.eyebrowRow}>
        <Image source={MARK} style={[st.mark, { tintColor: C.pillText }]} />
        <Text style={[st.eyebrow, { color: C.pillText }, urdu && st.eyebrowUrdu]}>{t('invites.cardEyebrow')}</Text>
      </View>

      <Text style={[st.title, { color: C.arabic }]}>{t('invites.cardTitle')}</Text>
      <Text style={[st.body, { color: C.translation }, urdu && st.bodyUrdu]}>{t('invites.cardBody')}</Text>

      {/* The five prayers a shared day needs, strung on one line like a streak. */}
      <View style={st.prayers}>
        <View style={[st.thread, { backgroundColor: C.rule }]} />
        {PRAYERS.map((k) => (
          <View key={k} style={st.prayer}>
            <View style={[st.bead, { backgroundColor: C.accent, borderColor: C.gradient[0] }]} />
            <Text style={[st.prayerName, { color: C.muted }]} numberOfLines={1}>{t(`prayer.name.${k}`)}</Text>
          </View>
        ))}
      </View>

      <View style={[st.divider, { backgroundColor: C.divider }]} />

      <View style={st.footer}>
        <View style={[st.avatar, { backgroundColor: C.pillBg }]}>
          {initial ? (
            <Text style={[st.avatarText, { color: C.pillText }]}>{initial}</Text>
          ) : (
            <Image source={MARK} style={[st.avatarMark, { tintColor: C.pillText }]} />
          )}
        </View>
        <Text style={[st.from, { color: C.translation }]} numberOfLines={1}>
          {name ? t('invites.cardFrom', { name }) : t('invites.cardFromYou')}
        </Text>
        <Text style={[st.brand, { color: C.brand }]}>Sukoon</Text>
      </View>
    </LinearGradient>
  );
}

const st = StyleSheet.create({
  card: {
    borderRadius: 22,
    paddingHorizontal: 22,
    paddingTop: 20,
    paddingBottom: 18,
    overflow: 'hidden',
  },
  eyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  mark: { width: 18, height: 18 },
  eyebrow: { fontSize: 11, fontWeight: '800', letterSpacing: 2 },
  eyebrowUrdu: { fontSize: 13, letterSpacing: 0 },
  title: { fontSize: 26, fontWeight: '800', marginTop: 14, letterSpacing: -0.3 },
  body: { fontSize: 14.5, lineHeight: 21, marginTop: 6, opacity: 0.86 },
  bodyUrdu: { fontSize: 15, lineHeight: 26 },

  prayers: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 22 },
  // Runs through the bead centres: bead 16 high → centre at 8.
  thread: { position: 'absolute', left: 18, right: 18, top: 7.5, height: StyleSheet.hairlineWidth * 2 },
  prayer: { alignItems: 'center', width: 58 },
  bead: { width: 16, height: 16, borderRadius: 8, borderWidth: 3 },
  prayerName: { fontSize: 11, fontWeight: '600', marginTop: 7 },

  divider: { height: StyleSheet.hairlineWidth, marginTop: 18, marginBottom: 14 },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 14, fontWeight: '800' },
  avatarMark: { width: 16, height: 16 },
  from: { flex: 1, fontSize: 13, fontWeight: '600' },
  brand: { fontSize: 12, fontWeight: '700', letterSpacing: 1 },
});

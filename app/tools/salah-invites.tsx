/**
 * Invites tab — invite a friend to Salah Buddy.
 *
 *   - The invite card shows what the friend is being asked to join, and from whom.
 *   - Every share and every copied link carries a NEW code (lib/inviteShare.ts), so
 *     each friend gets their own link; links already sent keep working.
 *   - The friend sees the sender's name on the Accept screen, so a placeholder name
 *     is replaced right here before the first share, not via a trip to Settings.
 *   - The link opens public/invite/ on Firebase Hosting, whose Open Graph tags make
 *     WhatsApp and other chats show a card for it.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Platform, ScrollView, Share, StyleSheet, Text, TextInput,
  TouchableOpacity, View,
} from 'react-native';
import { useSafeBack } from '@/lib/useSafeBack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import * as Clipboard from 'expo-clipboard';
import { useTheme } from '@/contexts/ThemeContext';
import Hero from '@/components/Hero';
import { t, useLocale } from '@/lib/i18n';
import { UserProfileService } from '@/lib/userProfileService';
import { BranchService } from '@/lib/branchService';
import { InviteShare } from '@/lib/inviteShare';
import { toFriendsError } from '@/lib/salah/errors';
import SalahTopTabs from '@/components/friends/SalahTopTabs';
import InviteCard from '@/components/friends/InviteCard';

type Busy = 'share' | 'copy' | null;

/** Saving the name waits on the network; past this it is reported, not left spinning. */
const NAME_SAVE_TIMEOUT_MS = 12_000;

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    p.then((v) => { clearTimeout(timer); resolve(v); }, (e) => { clearTimeout(timer); reject(e); });
  });
}

export default function SalahInvitesScreen() {
  const { theme } = useTheme();
  const goBack = useSafeBack('/tools/salah-tracker');
  const insets = useSafeAreaInsets();
  const urdu = useLocale() === 'ur';

  const [loading, setLoading] = useState(true);
  const [name, setName] = useState<string | null>(null);
  const [photoURL, setPhotoURL] = useState('');
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [nameMissing, setNameMissing] = useState(false);
  const [busy, setBusy] = useState<Busy>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let alive = true;
    UserProfileService.ensureProfile()
      .then((profile) => {
        if (!alive) return;
        if (!profile) { setEditingName(true); return; }
        const placeholder = UserProfileService.isLikelyAutoDisplayName(profile.displayName, profile.uid);
        setName(placeholder ? null : profile.displayName);
        setPhotoURL(profile.photoURL ?? '');
        setEditingName(placeholder);
      })
      .catch(() => { if (alive) setEditingName(true); })
      .finally(() => { if (alive) setLoading(false); });
    // Have the next code ready, so the share sheet opens without a wait.
    InviteShare.prepare().catch(() => {});
    return () => {
      alive = false;
      if (copiedTimer.current) clearTimeout(copiedTimer.current);
    };
  }, []);

  /** Save a typed name; false (with the reason shown) when there is none or it fails. */
  const commitName = useCallback(async (): Promise<string | null> => {
    if (!editingName) return name;
    const trimmed = nameDraft.trim().slice(0, 40);
    if (!trimmed) {
      setNameMissing(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
      return null;
    }
    try {
      await withTimeout(UserProfileService.setDisplayName(trimmed), NAME_SAVE_TIMEOUT_MS);
    } catch {
      setError(t('invites.errorName'));
      return null;
    }
    setName(trimmed);
    setEditingName(false);
    return trimmed;
  }, [editingName, name, nameDraft]);

  const send = useCallback(async (kind: 'share' | 'copy') => {
    if (busy) return;
    setError(null);
    setBusy(kind);
    try {
      const sender = await commitName();
      if (!sender) return;

      // A code nobody has been given before: every friend gets their own link.
      const code = await InviteShare.take();
      const url = await BranchService.createInviteLink({ code, inviterDisplayName: sender, inviterPhotoURL: photoURL });

      if (kind === 'share') {
        await Share.share(
          { title: t('invites.shareSheetTitle'), message: t('invites.shareMessage', { url }) },
          { dialogTitle: t('invites.shareSheetTitle') },
        );
      } else {
        await Clipboard.setStringAsync(url);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        setCopied(true);
        if (copiedTimer.current) clearTimeout(copiedTimer.current);
        copiedTimer.current = setTimeout(() => setCopied(false), 2000);
      }
    } catch (e) {
      const { kind: k, message } = toFriendsError(e);
      setError(k === 'unknown' ? t('invites.errorCreate') : message);
    } finally {
      setBusy(null);
    }
  }, [busy, commitName, photoURL]);

  return (
    <View style={[st.root, { backgroundColor: theme.surface }]}>
      <Hero
        variant="bar"
        compact
        title={t('friends.invitesTab')}
        onBack={() => goBack()}
        backLabel={t('common.cancel')}
        style={st.header}
      />

      <SalahTopTabs />

      <ScrollView
        contentContainerStyle={[st.content, { paddingBottom: insets.bottom + 32 }]}
        keyboardShouldPersistTaps="handled"
      >
        <InviteCard name={editingName ? (nameDraft.trim() || null) : name} urdu={urdu} />

        {loading ? (
          <View style={st.loading}><ActivityIndicator color={theme.primary} /></View>
        ) : editingName ? (
          <View style={st.nameBlock}>
            <Text style={[st.nameLabel, { color: theme.text }]}>{t('invites.nameLabel')}</Text>
            <TextInput
              value={nameDraft}
              onChangeText={(v) => { setNameDraft(v); if (nameMissing && v.trim()) setNameMissing(false); }}
              placeholder={t('invites.namePlaceholder')}
              placeholderTextColor={theme.textTertiary}
              maxLength={40}
              autoCapitalize="words"
              returnKeyType="done"
              accessibilityLabel={t('invites.nameLabel')}
              style={[
                st.nameInput,
                {
                  color: theme.text,
                  backgroundColor: theme.surfaceElevated,
                  borderColor: nameMissing ? theme.error : theme.border,
                  textAlign: urdu ? 'right' : 'left',
                },
              ]}
            />
            <Text style={[st.nameHint, { color: nameMissing ? theme.error : theme.textSecondary }]}>
              {nameMissing ? t('invites.nameRequired') : t('invites.nameHint')}
            </Text>
          </View>
        ) : (
          <View style={st.sharingAsRow}>
            <Text style={[st.sharingAs, { color: theme.textSecondary }]} numberOfLines={1}>
              {t('invites.sharingAs', { name: name ?? '' })}
            </Text>
            <TouchableOpacity
              onPress={() => { setNameDraft(name ?? ''); setEditingName(true); }}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              accessibilityRole="button"
              style={st.editBtn}
            >
              <Text style={[st.editText, { color: theme.primary }]}>{t('invites.editName')}</Text>
            </TouchableOpacity>
          </View>
        )}

        {error && (
          <TouchableOpacity
            onPress={() => send('share')}
            activeOpacity={0.8}
            accessibilityRole="button"
            style={[st.errorBox, { backgroundColor: `${theme.error}12`, borderColor: theme.error }]}
          >
            <Ionicons name="alert-circle-outline" size={18} color={theme.error} />
            <Text style={[st.errorText, { color: theme.error }]} numberOfLines={3}>{error}</Text>
            <Text style={[st.retryText, { color: theme.primary }]}>{t('common.retry')}</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          onPress={() => send('share')}
          disabled={!!busy || loading}
          activeOpacity={0.88}
          accessibilityRole="button"
          accessibilityLabel={t('invites.shareCta')}
          style={[st.primary, { backgroundColor: theme.primary }, (busy === 'copy' || loading) && st.dim]}
        >
          {busy === 'share' ? (
            <ActivityIndicator color={theme.textOnPrimary} />
          ) : (
            <>
              <Ionicons name="share-social" size={19} color={theme.textOnPrimary} />
              <Text style={[st.primaryText, { color: theme.textOnPrimary }]}>{t('invites.shareCta')}</Text>
            </>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => send('copy')}
          disabled={!!busy || loading}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel={copied ? t('invites.linkCopied') : t('invites.copyLink')}
          style={[st.secondary, { borderColor: theme.border, backgroundColor: theme.surfaceElevated }, (busy === 'share' || loading) && st.dim]}
        >
          {busy === 'copy' ? (
            <ActivityIndicator color={theme.primary} />
          ) : (
            <>
              <Ionicons name={copied ? 'checkmark-circle' : 'link'} size={18} color={copied ? theme.success : theme.primary} />
              <Text style={[st.secondaryText, { color: copied ? theme.success : theme.text }]}>
                {copied ? t('invites.linkCopied') : t('invites.copyLink')}
              </Text>
            </>
          )}
        </TouchableOpacity>

        <View style={st.noteRow}>
          <Ionicons name="shield-checkmark-outline" size={15} color={theme.textTertiary} />
          <Text style={[st.note, { color: theme.textTertiary }]}>{t('invites.newLinkNote')}</Text>
        </View>
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  root: { flex: 1 },
  header: { paddingBottom: 18 },
  content: { paddingHorizontal: 16, paddingTop: 6, gap: 14 },
  loading: { paddingVertical: 18 },

  nameBlock: { gap: 6 },
  nameLabel: { fontSize: 14, fontWeight: '700' },
  nameInput: {
    borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12,
    fontSize: 16, minHeight: 50,
  },
  nameHint: { fontSize: 12.5, lineHeight: 18 },

  sharingAsRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 4 },
  sharingAs: { flex: 1, fontSize: 13.5 },
  editBtn: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  editText: { fontSize: 14, fontWeight: '700' },

  errorBox: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingVertical: 12, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1, minHeight: 52,
  },
  // A sentence beside a short action: the sentence takes the room, the action keeps its own width.
  errorText: { flex: 1, fontSize: 13, fontWeight: '600' },
  retryText: { fontSize: 13, fontWeight: '800' },

  primary: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9,
    borderRadius: 16, minHeight: 54, paddingVertical: 14,
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.14, shadowRadius: 8 },
      android: { elevation: 2 },
    }),
  },
  primaryText: { fontSize: 16, fontWeight: '700' },
  secondary: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    borderRadius: 16, minHeight: 50, paddingVertical: 12, borderWidth: 1,
  },
  secondaryText: { fontSize: 15, fontWeight: '600' },
  dim: { opacity: 0.55 },

  noteRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingHorizontal: 6 },
  note: { flex: 1, fontSize: 12.5, lineHeight: 18 },
});

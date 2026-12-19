import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { TeamCrest } from '@/components/athetiks/team-crest';
import { ActionPill, HairlineDivider } from '@/components/athetiks/ui-primitives';
import { DisplayFont, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/providers/auth-provider';
import { gamingHubApi, type GameSummary } from '@/services/api';

const REGIONS = [
  'Latin America',
  'North America',
  'Europe',
  'Brazil',
  'Asia-Pacific',
  'Global',
] as const;

interface RegisterTeamScreenProps {
  visible: boolean;
  games: GameSummary[];
  initialSearchText?: string;
  onClose: () => void;
}

export function RegisterTeamScreen({
  visible,
  games,
  initialSearchText = '',
  onClose,
}: RegisterTeamScreenProps) {
  const theme = useTheme();
  const queryClient = useQueryClient();
  const { accessToken } = useAuth();

  const [fullName, setFullName] = useState(initialSearchText);
  const [shortTag, setShortTag] = useState('');
  const [selectedGameId, setSelectedGameId] = useState<string>(games[0]?.id ?? '');
  const [regionName, setRegionName] = useState<string>('Latin America');
  const [countryCode, setCountryCode] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [autoFollow, setAutoFollow] = useState(true);

  const effectiveGameId = selectedGameId || games[0]?.id || '';
  const previewTag =
    shortTag.trim().toUpperCase() ||
    fullName
      .trim()
      .replace(/[^a-zA-Z0-9]/g, '')
      .slice(0, 3)
      .toUpperCase() ||
    'TAG';

  const registerMutation = useMutation({
    mutationFn: () => {
      if (!accessToken) {
        throw new Error('Inicia sesión en Perfil para registrar tu equipo.');
      }
      if (fullName.trim().length < 2) {
        throw new Error('Escribe el nombre completo del equipo (mínimo 2 caracteres).');
      }
      const cleanTag = (shortTag.trim() || previewTag).slice(0, 6).toUpperCase();
      if (cleanTag.length < 2) {
        throw new Error('El tag del equipo debe tener entre 2 y 6 caracteres.');
      }
      if (!effectiveGameId) {
        throw new Error('Selecciona el juego principal del equipo.');
      }

      const trimmedUrl = websiteUrl.trim();
      const trimmedCountry = countryCode.trim().toUpperCase();

      return gamingHubApi.registerOrganization(accessToken, {
        full_name: fullName.trim(),
        short_tag: cleanTag,
        game_id: effectiveGameId,
        region_name: regionName,
        country_code: trimmedCountry.length === 2 ? trimmedCountry : null,
        official_web_address: trimmedUrl.length > 0 ? trimmedUrl : null,
        auto_follow: autoFollow,
      });
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['esports-organizations'] });
      queryClient.invalidateQueries({ queryKey: ['esports-follows'] });
      queryClient.invalidateQueries({ queryKey: ['widget-snapshot'] });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setFullName('');
      setShortTag('');
      setCountryCode('');
      setWebsiteUrl('');
      onClose();
      Alert.alert(
        'Equipo registrado',
        `${result.organization.full_name} [${result.organization.short_tag}] ya está disponible en GamingHub${result.auto_followed ? ' y en tu lista de seguidos' : ''}.`,
      );
    },
    onError: (err) => {
      Alert.alert(
        'No se pudo registrar el equipo',
        err instanceof Error ? err.message : 'Verifica los datos e intenta de nuevo.',
      );
    },
  });

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}>
      <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
        <View style={[styles.topBar, { borderBottomColor: theme.separator }]}>
          <Pressable onPress={onClose} hitSlop={12}>
            <Text style={[styles.cancelText, { color: theme.textSecondary }]}>Cancelar</Text>
          </Pressable>
          <Text style={[styles.topTitle, { color: theme.text }]}>Registrar equipo</Text>
          <View style={{ width: 64 }} />
        </View>

        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled">
          {/* Live Minimalist Crest Preview */}
          <View style={[styles.previewCard, { backgroundColor: theme.backgroundElement }]}>
            <TeamCrest tag={previewTag} size={48} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[styles.previewName, { color: theme.text }]} numberOfLines={1}>
                {fullName.trim() || 'Nombre de tu equipo'}
              </Text>
              <Text style={[styles.previewMeta, { color: theme.textMuted }]}>
                {previewTag} · {regionName}
                {countryCode.trim().length === 2 ? ` · ${countryCode.trim().toUpperCase()}` : ''}
              </Text>
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>Nombre del equipo</Text>
            <TextInput
              value={fullName}
              onChangeText={setFullName}
              placeholder="Ej. KRÜ Esports, Six Karma, Mi Equipo..."
              placeholderTextColor={theme.textMuted}
              style={[
                styles.input,
                { backgroundColor: theme.backgroundElement, color: theme.text },
              ]}
            />
          </View>

          <View style={styles.twoCol}>
            <View style={[styles.fieldGroup, { flex: 1 }]}>
              <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>Tag (2–6 letras)</Text>
              <TextInput
                value={shortTag}
                onChangeText={(text) => setShortTag(text.toUpperCase().slice(0, 6))}
                placeholder="Ej. KRU"
                placeholderTextColor={theme.textMuted}
                autoCapitalize="characters"
                style={[
                  styles.input,
                  { backgroundColor: theme.backgroundElement, color: theme.text },
                ]}
              />
            </View>

            <View style={[styles.fieldGroup, { width: 110 }]}>
              <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>País (ISO)</Text>
              <TextInput
                value={countryCode}
                onChangeText={(text) => setCountryCode(text.toUpperCase().slice(0, 2))}
                placeholder="MX, AR..."
                placeholderTextColor={theme.textMuted}
                autoCapitalize="characters"
                style={[
                  styles.input,
                  { backgroundColor: theme.backgroundElement, color: theme.text },
                ]}
              />
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>Juego principal</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}>
              {games.map((game) => {
                const selected = effectiveGameId === game.id;
                return (
                  <Pressable
                    key={game.id}
                    onPress={() => setSelectedGameId(game.id)}
                    style={[
                      styles.filterPill,
                      { backgroundColor: selected ? theme.text : theme.backgroundElement },
                    ]}>
                    <Text
                      style={[
                        styles.filterText,
                        { color: selected ? theme.background : theme.textSecondary },
                      ]}>
                      {game.full_name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>Región</Text>
            <View style={styles.wrapRow}>
              {REGIONS.map((region) => {
                const selected = regionName === region;
                return (
                  <Pressable
                    key={region}
                    onPress={() => setRegionName(region)}
                    style={[
                      styles.filterPill,
                      { backgroundColor: selected ? theme.text : theme.backgroundElement },
                    ]}>
                    <Text
                      style={[
                        styles.filterText,
                        { color: selected ? theme.background : theme.textSecondary },
                      ]}>
                      {region}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>
              Sitio web o red oficial (opcional)
            </Text>
            <TextInput
              value={websiteUrl}
              onChangeText={setWebsiteUrl}
              placeholder="https://liquipedia.net/... o https://x.com/..."
              placeholderTextColor={theme.textMuted}
              autoCapitalize="none"
              keyboardType="url"
              style={[
                styles.input,
                { backgroundColor: theme.backgroundElement, color: theme.text },
              ]}
            />
          </View>

          <View style={[styles.toggleRow, { backgroundColor: theme.backgroundElement }]}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[styles.toggleTitle, { color: theme.text }]}>
                Seguir automáticamente
              </Text>
              <Text style={[styles.toggleSub, { color: theme.textMuted }]}>
                Añadir este equipo a tus favoritos y widget al registrarlo.
              </Text>
            </View>
            <Switch value={autoFollow} onValueChange={setAutoFollow} />
          </View>

          <HairlineDivider />

          <ActionPill
            label={registerMutation.isPending ? 'Registrando equipo...' : 'Registrar equipo'}
            disabled={registerMutation.isPending}
            onPress={() => registerMutation.mutate()}
          />
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.three,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  cancelText: { fontSize: 15, fontWeight: '600', width: 64 },
  topTitle: { fontFamily: DisplayFont.bold, fontSize: 17, letterSpacing: -0.3 },
  content: { padding: Spacing.three, gap: Spacing.three, paddingBottom: Spacing.six },
  previewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Radius.md,
    borderCurve: 'continuous',
  },
  previewName: { fontFamily: DisplayFont.bold, fontSize: 18, letterSpacing: -0.3 },
  previewMeta: { fontSize: 12, fontWeight: '500' },
  fieldGroup: { gap: 6 },
  fieldLabel: { fontSize: 11, fontWeight: '600', letterSpacing: 0.3 },
  twoCol: { flexDirection: 'row', gap: Spacing.two },
  input: {
    borderRadius: Radius.sm,
    borderCurve: 'continuous',
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
  },
  chipRow: { gap: Spacing.two, paddingVertical: 2 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  filterPill: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: Radius.pill },
  filterText: { fontSize: 12, fontWeight: '600' },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Radius.md,
    borderCurve: 'continuous',
  },
  toggleTitle: { fontSize: 14, fontWeight: '700' },
  toggleSub: { fontSize: 12 },
});

import * as WebBrowser from 'expo-web-browser';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { API_BASE_URL } from '@/services/api';
import { ActionPill, HairlineDivider, ProBadge } from './ui-primitives';

interface ProPaywallModalProps {
  visible: boolean;
  isProActive: boolean;
  isToggling: boolean;
  onClose: () => void;
  onToggleSandboxPro: () => void;
}

const PRO_PERKS = [
  {
    title: 'Foto de perfil animada',
    detail: 'Sube GIFs animados con marco platino discreto en tu perfil.',
  },
  {
    title: 'Portada animada',
    detail: 'Personaliza el encabezado de tu perfil con banners en movimiento.',
  },
  {
    title: 'Presets ilimitados e IA prioritaria',
    detail: 'Sincronización multi-juego y análisis extendido de tus scrimmages.',
  },
];

const IS_DEV_MODE = typeof __DEV__ !== 'undefined' && __DEV__;

export function ProPaywallModal({
  visible,
  isProActive,
  isToggling,
  onClose,
  onToggleSandboxPro,
}: ProPaywallModalProps) {
  const theme = useTheme();

  function handleStoreSubscribe() {
    Alert.alert(
      'GamingHub Pro',
      'En compilaciones de tienda, este botón inicia la suscripción nativa de App Store o Google Play.',
    );
  }

  function handleRestorePurchases() {
    Alert.alert(
      'Restaurar compras',
      'Buscando compras previas asociadas a tu cuenta de App Store o Google Play.',
    );
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { backgroundColor: theme.backgroundElement }]}>
          <View style={styles.grabber} />
          <ScrollView contentContainerStyle={styles.content}>
            <View style={styles.topRow}>
              <ProBadge label="GAMINGHUB PRO" />
              <Pressable onPress={onClose} hitSlop={12}>
                <Text style={[styles.closeText, { color: theme.textSecondary }]}>Cerrar</Text>
              </Pressable>
            </View>

            <Text style={[styles.headline, { color: theme.text }]}>
              Perfil animado y herramientas Pro
            </Text>
            <Text style={[styles.subheadline, { color: theme.textSecondary }]}>
              Desbloquea avatares y portadas en movimiento con sincronización directa en iOS y
              Android.
            </Text>

            <View style={[styles.perkGroup, { backgroundColor: theme.backgroundElevated }]}>
              {PRO_PERKS.map((perk, index) => (
                <View key={perk.title}>
                  {index > 0 ? <HairlineDivider /> : null}
                  <View style={styles.perkRow}>
                    <Text style={[styles.perkTitle, { color: theme.text }]}>{perk.title}</Text>
                    <Text style={[styles.perkDetail, { color: theme.textSecondary }]}>
                      {perk.detail}
                    </Text>
                  </View>
                </View>
              ))}
            </View>

            {!IS_DEV_MODE ? (
              <ActionPill
                label={isProActive ? 'GamingHub Pro activo' : 'Suscribirme a GamingHub Pro'}
                variant="pro"
                disabled={isProActive}
                onPress={handleStoreSubscribe}
              />
            ) : (
              <ActionPill
                label={
                  isToggling
                    ? 'Actualizando...'
                    : isProActive
                      ? 'Desactivar Pro (Dev Sandbox)'
                      : 'Activar Pro (Dev Sandbox)'
                }
                variant={isProActive ? 'danger' : 'pro'}
                disabled={isToggling}
                onPress={onToggleSandboxPro}
              />
            )}

            <ActionPill
              label="Restaurar compras"
              variant="secondary"
              onPress={handleRestorePurchases}
            />

            <View style={styles.legalFooter}>
              <Text style={[styles.legalDisclosure, { color: theme.textMuted }]}>
                La suscripción se cobra a tu cuenta de Apple App Store o Google Play y se renueva
                automáticamente salvo cancelación al menos 24 horas antes del fin del periodo en los
                ajustes de tu tienda.
              </Text>
              <View style={styles.legalLinksRow}>
                <Pressable
                  onPress={() => WebBrowser.openBrowserAsync(`${API_BASE_URL}/legal/privacy`)}>
                  <Text style={[styles.legalLink, { color: theme.textSecondary }]}>Privacidad</Text>
                </Pressable>
                <Text style={{ color: theme.textMuted }}>·</Text>
                <Pressable
                  onPress={() => WebBrowser.openBrowserAsync(`${API_BASE_URL}/legal/terms`)}>
                  <Text style={[styles.legalLink, { color: theme.textSecondary }]}>
                    Términos (EULA)
                  </Text>
                </Pressable>
              </View>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: Radius.lg,
    borderTopRightRadius: Radius.lg,
    borderCurve: 'continuous',
    maxHeight: '88%',
    paddingTop: Spacing.two,
  },
  grabber: {
    width: 38,
    height: 4,
    borderRadius: 999,
    backgroundColor: '#52525B',
    alignSelf: 'center',
    marginBottom: Spacing.one,
  },
  content: { padding: Spacing.three, gap: Spacing.three, paddingBottom: Spacing.five },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  closeText: { fontSize: 14, fontWeight: '600' },
  headline: { fontSize: 24, fontWeight: '800', letterSpacing: -0.6 },
  subheadline: { fontSize: 14, lineHeight: 20 },
  perkGroup: { borderRadius: Radius.md, borderCurve: 'continuous', overflow: 'hidden' },
  perkRow: { padding: Spacing.three, gap: 3 },
  perkTitle: { fontSize: 14, fontWeight: '700' },
  perkDetail: { fontSize: 12, lineHeight: 18 },
  legalFooter: { gap: Spacing.two, paddingTop: 4 },
  legalDisclosure: { fontSize: 11, lineHeight: 16, textAlign: 'center' },
  legalLinksRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10 },
  legalLink: { fontSize: 12, fontWeight: '600' },
});

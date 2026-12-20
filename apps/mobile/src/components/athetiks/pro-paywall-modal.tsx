import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Alert, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { DisplayFont, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { API_BASE_URL } from '@/services/api';
import {
  GAMINGHUB_PRO_PRICE_LABEL,
  purchaseGamingHubPro,
  restoreGamingHubPurchases,
} from '@/services/billing';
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
    title: 'Setups ilimitados y comparación pro',
    detail: 'Guarda más de 10 configuraciones personalizadas con sincronización multi-juego.',
  },
  {
    title: 'Coach IA y escáner de marcador ilimitados',
    detail: 'Consultas tácticas diarias sin límite y análisis por visión de capturas.',
  },
  {
    title: 'Avatar y portada animados (GIF)',
    detail: 'Personaliza tu tarjeta competitiva con medios animados e insignia Pro.',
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
  const storeName = Platform.OS === 'ios' ? 'Apple App Store' : 'Google Play';
  const [isBillingBusy, setIsBillingBusy] = useState(false);

  async function handleStoreSubscribe() {
    setIsBillingBusy(true);
    try {
      const result = await purchaseGamingHubPro();
      if (result.status !== 'cancelled') {
        Alert.alert(`GamingHub Pro · ${GAMINGHUB_PRO_PRICE_LABEL} / mes`, result.message);
      }
      if (result.isProActive && !isProActive) {
        onToggleSandboxPro();
      }
    } finally {
      setIsBillingBusy(false);
    }
  }

  async function handleRestorePurchases() {
    setIsBillingBusy(true);
    try {
      const result = await restoreGamingHubPurchases();
      Alert.alert('Restaurar compras', result.message);
      if (result.isProActive && !isProActive) {
        onToggleSandboxPro();
      }
    } finally {
      setIsBillingBusy(false);
    }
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

            <View style={styles.priceHero}>
              <Text style={[styles.headline, { color: theme.text }]}>
                DESBLOQUEA GAMINGHUB PRO
              </Text>
              <View style={styles.priceRow}>
                <Text style={[styles.priceValue, { color: theme.text }]}>$40 MXN</Text>
                <Text style={[styles.pricePeriod, { color: theme.textSecondary }]}>/ mes</Text>
              </View>
              <Text style={[styles.subheadline, { color: theme.textSecondary }]}>
                Pago seguro vía {storeName} (tarjeta o PayPal). Cancela cuando quieras.
              </Text>
            </View>

            <View style={[styles.perkGroup, { backgroundColor: theme.backgroundCard }]}>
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
                label={
                  isBillingBusy
                    ? 'Conectando con la tienda...'
                    : isProActive
                      ? 'GamingHub Pro activo'
                      : `Suscribirme · ${GAMINGHUB_PRO_PRICE_LABEL} / mes`
                }
                variant="pro"
                disabled={isProActive || isBillingBusy}
                onPress={handleStoreSubscribe}
              />
            ) : (
              <ActionPill
                label={
                  isToggling
                    ? 'Actualizando...'
                    : isProActive
                      ? 'Desactivar Pro (Dev Sandbox)'
                      : `Activar Pro · ${GAMINGHUB_PRO_PRICE_LABEL}/mes (Dev Sandbox)`
                }
                variant={isProActive ? 'danger' : 'pro'}
                disabled={isToggling || isBillingBusy}
                onPress={onToggleSandboxPro}
              />
            )}

            <ActionPill
              label={isBillingBusy ? 'Verificando...' : 'Restaurar compras'}
              variant="secondary"
              disabled={isBillingBusy}
              onPress={handleRestorePurchases}
            />

            <View style={styles.legalFooter}>
              <Text style={[styles.legalDisclosure, { color: theme.textMuted }]}>
                GamingHub Pro (mensual, $40 MXN/mes). El pago se carga a tu cuenta de {storeName}{' '}
                al confirmar la compra y se renueva automáticamente cada mes salvo que desactives la
                renovación al menos 24 horas antes del final del periodo actual en los ajustes de tu
                cuenta de tienda.
              </Text>
              <View style={styles.legalLinksRow}>
                <Pressable
                  onPress={() => WebBrowser.openBrowserAsync(`${API_BASE_URL}/legal/privacy`)}>
                  <Text style={[styles.legalLink, { color: theme.textSecondary }]}>
                    Política de Privacidad
                  </Text>
                </Pressable>
                <Text style={{ color: theme.textMuted }}>·</Text>
                <Pressable
                  onPress={() => WebBrowser.openBrowserAsync(`${API_BASE_URL}/legal/terms`)}>
                  <Text style={[styles.legalLink, { color: theme.textSecondary }]}>
                    Términos de Uso (EULA)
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
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: Radius.lg,
    borderTopRightRadius: Radius.lg,
    maxHeight: '90%',
    paddingTop: Spacing.two,
  },
  grabber: {
    width: 38,
    height: 4,
    borderRadius: 999,
    backgroundColor: '#3A3E47',
    alignSelf: 'center',
    marginBottom: Spacing.one,
  },
  content: { padding: Spacing.three, gap: Spacing.three, paddingBottom: Spacing.five },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  closeText: { fontSize: 14, fontWeight: '600' },
  priceHero: { gap: 4 },
  headline: {
    fontFamily: DisplayFont.bold,
    fontSize: 28,
    lineHeight: 30,
    letterSpacing: -0.2,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    marginTop: 2,
  },
  priceValue: {
    fontFamily: DisplayFont.bold,
    fontSize: 36,
    fontVariant: ['tabular-nums'],
  },
  pricePeriod: { fontSize: 15, fontWeight: '600' },
  subheadline: { fontSize: 13, lineHeight: 19 },
  perkGroup: { borderRadius: Radius.md, overflow: 'hidden' },
  perkRow: { padding: Spacing.three, gap: 3 },
  perkTitle: { fontSize: 14, fontWeight: '700' },
  perkDetail: { fontSize: 12, lineHeight: 18 },
  legalFooter: { gap: Spacing.two, paddingTop: 4 },
  legalDisclosure: { fontSize: 11, lineHeight: 16, textAlign: 'center' },
  legalLinksRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10 },
  legalLink: { fontSize: 12, fontWeight: '600' },
});

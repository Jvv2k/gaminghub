import { Platform } from 'react-native';

export const GAMINGHUB_PRO_PRODUCT_ID = 'gaminghub_pro_monthly';
export const GAMINGHUB_PRO_ENTITLEMENT_ID = 'gaminghub_pro';
export const GAMINGHUB_PRO_PRICE_LABEL = '$40 MXN';

export interface BillingActionResult {
  status: 'purchased' | 'restored' | 'cancelled' | 'unconfigured' | 'error';
  message: string;
  isProActive?: boolean;
}

interface RevenueCatCustomerInfo {
  entitlements?: {
    active?: Record<string, unknown>;
  };
}

interface RevenueCatPackage {
  identifier?: string;
  product?: {
    identifier?: string;
    priceString?: string;
  };
}

interface RevenueCatModule {
  configure: (options: { apiKey: string; appUserID?: string }) => void;
  getOfferings: () => Promise<{
    current?: {
      monthly?: RevenueCatPackage;
      availablePackages?: RevenueCatPackage[];
    };
  }>;
  purchasePackage: (pkg: RevenueCatPackage) => Promise<{ customerInfo: RevenueCatCustomerInfo }>;
  restorePurchases: () => Promise<RevenueCatCustomerInfo>;
}

let isConfigured = false;

function getRevenueCatApiKey(): string | undefined {
  if (Platform.OS === 'ios') {
    return process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY?.trim() || undefined;
  }
  if (Platform.OS === 'android') {
    return process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY?.trim() || undefined;
  }
  return undefined;
}

function getStoreDisplayName(): string {
  return Platform.OS === 'ios' ? 'Apple App Store' : 'Google Play';
}

function loadRevenueCatModule(): RevenueCatModule | null {
  try {
    // Loaded dynamically so Expo Go and web previews stay crash-free before EAS native build.
    const modName = 'react-native-purchases';
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const required = require(modName) as { default?: RevenueCatModule } & RevenueCatModule;
    const purchases = required.default ?? required;
    return typeof purchases?.configure === 'function' ? purchases : null;
  } catch {
    return null;
  }
}

export function getBillingConfigurationStatus() {
  const apiKey = getRevenueCatApiKey();
  const nativeModuleAvailable = loadRevenueCatModule() !== null;
  return {
    productId: GAMINGHUB_PRO_PRODUCT_ID,
    entitlementId: GAMINGHUB_PRO_ENTITLEMENT_ID,
    priceLabel: GAMINGHUB_PRO_PRICE_LABEL,
    storeName: getStoreDisplayName(),
    hasApiKey: Boolean(apiKey),
    nativeModuleAvailable,
    readyForStorePurchases: Boolean(apiKey && nativeModuleAvailable),
  };
}

function ensureConfigured(appUserId?: string): RevenueCatModule | null {
  const apiKey = getRevenueCatApiKey();
  if (!apiKey) return null;

  const purchases = loadRevenueCatModule();
  if (!purchases) return null;

  if (!isConfigured) {
    purchases.configure({ apiKey, appUserID: appUserId });
    isConfigured = true;
  }
  return purchases;
}

function hasActiveProEntitlement(info: RevenueCatCustomerInfo | undefined): boolean {
  return Boolean(info?.entitlements?.active?.[GAMINGHUB_PRO_ENTITLEMENT_ID]);
}

export async function purchaseGamingHubPro(appUserId?: string): Promise<BillingActionResult> {
  const storeName = getStoreDisplayName();
  const purchases = ensureConfigured(appUserId);

  if (!purchases) {
    return {
      status: 'unconfigured',
      message: `La suscripción GamingHub Pro (${GAMINGHUB_PRO_PRICE_LABEL} / mes) se procesará con ${storeName} (tarjeta o PayPal vinculados a tu cuenta) en la build nativa de EAS con RevenueCat.`,
    };
  }

  try {
    const offerings = await purchases.getOfferings();
    const monthlyPkg =
      offerings.current?.monthly ??
      offerings.current?.availablePackages?.find(
        (pkg) => pkg.product?.identifier === GAMINGHUB_PRO_PRODUCT_ID,
      ) ??
      offerings.current?.availablePackages?.[0];

    if (!monthlyPkg) {
      return {
        status: 'error',
        message: `No se encontró el producto ${GAMINGHUB_PRO_PRODUCT_ID} en ${storeName}. Verifica tu Offering en RevenueCat.`,
      };
    }

    const { customerInfo } = await purchases.purchasePackage(monthlyPkg);
    const active = hasActiveProEntitlement(customerInfo);

    return {
      status: 'purchased',
      isProActive: active,
      message: active
        ? '¡Bienvenido a GamingHub Pro! Tus beneficios ilimitados ya están activos.'
        : `Compra registrada en ${storeName}. Sincronizando estado de GamingHub Pro...`,
    };
  } catch (err: unknown) {
    const maybeCancelled =
      typeof err === 'object' &&
      err !== null &&
      'userCancelled' in err &&
      Boolean((err as { userCancelled?: boolean }).userCancelled);

    if (maybeCancelled) {
      return {
        status: 'cancelled',
        message: 'Compra cancelada. No se realizó ningún cargo.',
      };
    }

    return {
      status: 'error',
      message:
        err instanceof Error
          ? err.message
          : `No se pudo completar la suscripción en ${storeName}. Intenta de nuevo.`,
    };
  }
}

export async function restoreGamingHubPurchases(appUserId?: string): Promise<BillingActionResult> {
  const storeName = getStoreDisplayName();
  const purchases = ensureConfigured(appUserId);

  if (!purchases) {
    return {
      status: 'unconfigured',
      message: `La restauración de compras verificará tus suscripciones previas de ${storeName} en la build nativa de tienda.`,
    };
  }

  try {
    const customerInfo = await purchases.restorePurchases();
    const active = hasActiveProEntitlement(customerInfo);

    return {
      status: 'restored',
      isProActive: active,
      message: active
        ? 'Suscripción GamingHub Pro restaurada correctamente.'
        : `No se encontraron suscripciones activas de GamingHub Pro en tu cuenta de ${storeName}.`,
    };
  } catch (err: unknown) {
    return {
      status: 'error',
      message:
        err instanceof Error
          ? err.message
          : `No se pudieron restaurar tus compras de ${storeName}.`,
    };
  }
}

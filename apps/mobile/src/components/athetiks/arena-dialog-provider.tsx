import * as Haptics from 'expo-haptics';
import { useEffect, useState, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { ActionPill } from '@/components/athetiks/ui-primitives';
import { DisplayFont, Radius, Spacing } from '@/constants/theme';

export interface ArenaDialogAction {
  text: string;
  style?: 'default' | 'cancel' | 'destructive';
  onPress?: () => void | Promise<void>;
}

interface ArenaDialogRequest {
  title: string;
  message?: string;
  actions: ArenaDialogAction[];
}

type DialogListener = (req: ArenaDialogRequest) => void;
let activeListener: DialogListener | null = null;

/**
 * Drop-in branded OLED replacement for React Native's system Alert.alert.
 * Matches GamingHub's dark broadcast design system across Android, iOS, and Web.
 */
export function showArenaAlert(
  title: string,
  message?: string,
  actions?: ArenaDialogAction[],
): void {
  const normalizedActions: ArenaDialogAction[] =
    actions && actions.length > 0 ? actions : [{ text: 'Entendido', style: 'default' }];
  activeListener?.({ title, message, actions: normalizedActions });
}

export function ArenaDialogHost({ children }: { children: ReactNode }) {
  const [dialog, setDialog] = useState<ArenaDialogRequest | null>(null);

  useEffect(() => {
    activeListener = (req) => {
      setDialog(req);
    };
    return () => {
      activeListener = null;
    };
  }, []);

  function handleActionPress(action: ArenaDialogAction) {
    Haptics.selectionAsync().catch(() => {});
    setDialog(null);
    if (action.onPress) {
      Promise.resolve(action.onPress()).catch(() => {});
    }
  }

  return (
    <>
      {children}
      <Modal
        visible={Boolean(dialog)}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setDialog(null)}>
        <View style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setDialog(null)} />
          {dialog ? (
            <View style={styles.sheet}>
              <View style={styles.handle} />
              <View style={styles.brandAccentBar} />
              <Text style={styles.title}>{dialog.title}</Text>
              {dialog.message ? <Text style={styles.message}>{dialog.message}</Text> : null}

              <View
                style={[
                  styles.actionsRow,
                  dialog.actions.length > 2 && styles.actionsCol,
                ]}>
                {dialog.actions.map((action, idx) => {
                  const variant =
                    action.style === 'destructive'
                      ? 'danger'
                      : action.style === 'cancel'
                        ? 'secondary'
                        : 'primary';
                  return (
                    <View
                      key={`${action.text}-${idx}`}
                      style={dialog.actions.length <= 2 ? { flex: 1 } : { width: '100%' }}>
                      <ActionPill
                        label={action.text}
                        variant={variant}
                        onPress={() => handleActionPress(action)}
                      />
                    </View>
                  );
                })}
              </View>
            </View>
          ) : null}
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.78)',
    justifyContent: 'flex-end',
    padding: 14,
    paddingBottom: 24,
  },
  sheet: {
    backgroundColor: '#0E1015',
    borderColor: '#232733',
    borderWidth: 1,
    borderRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 20,
    gap: 12,
  },
  handle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#2B303D',
    alignSelf: 'center',
    marginBottom: 4,
  },
  brandAccentBar: {
    width: 28,
    height: 3,
    borderRadius: 2,
    backgroundColor: '#FF5500',
  },
  title: {
    fontFamily: DisplayFont.bold,
    fontSize: 22,
    lineHeight: 26,
    color: '#F5F7FA',
    letterSpacing: -0.2,
  },
  message: {
    fontSize: 14,
    lineHeight: 20,
    color: '#9AA1AE',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    paddingTop: 6,
  },
  actionsCol: {
    flexDirection: 'column',
    gap: 8,
  },
});

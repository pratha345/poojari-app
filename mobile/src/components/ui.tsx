// Shared look for the Pujari app: saffron palette like the website, cards, loading and
// error states, and a small data-fetching hook.
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';

export const C = {
  primary: '#7b341e',
  accent: '#c05c2e',
  saffron: '#e07c40',
  bg: '#fffaf3',
  card: '#ffffff',
  border: '#eedfc8',
  text: '#2b1a10',
  muted: '#7a6555',
  good: '#15803d',
  bad: '#b91c1c',
  tint: '#fff1e2',
};

// Loads data whenever the caller's deps change (deps must be JSON-serialisable values).
// "loading" is derived: the result on hand belongs to an older request.
export function useFetch<T>(load: () => Promise<T>, deps: unknown[]) {
  const [nonce, setNonce] = useState(0);
  const want = `${JSON.stringify(deps)}#${nonce}`;
  const [res, setRes] = useState<{ key: string; data: T | null; error: string | null }>({ key: '', data: null, error: null });

  useEffect(() => {
    let alive = true;
    load().then(
      (data) => { if (alive) setRes({ key: want, data, error: null }); },
      (e) => { if (alive) setRes({ key: want, data: null, error: e instanceof Error ? e.message : 'त्रुटी' }); },
    );
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [want]);

  const loading = res.key !== want;
  const reload = useCallback(() => setNonce((n) => n + 1), []);
  return { data: loading ? null : res.data, error: loading ? null : res.error, loading, reload };
}

export function Loading() {
  return (
    <View style={s.center}>
      <ActivityIndicator size="large" color={C.accent} />
    </View>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <View style={s.center}>
      <Text style={s.errorText}>माहिती मिळवता आली नाही. इंटरनेट तपासा.</Text>
      <Text style={s.muted}>{message}</Text>
      {onRetry && (
        <Pressable style={s.button} onPress={onRetry}>
          <Text style={s.buttonText}>पुन्हा प्रयत्न करा</Text>
        </Pressable>
      )}
    </View>
  );
}

export function Card({ children, style, onPress }: { children: ReactNode; style?: ViewStyle; onPress?: () => void }) {
  if (onPress) {
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [s.card, style, pressed && { opacity: 0.85 }]}>
        {children}
      </Pressable>
    );
  }
  return <View style={[s.card, style]}>{children}</View>;
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <Text style={s.section}>{children}</Text>;
}

export function Button({ title, onPress, variant = 'solid' }: { title: string; onPress: () => void; variant?: 'solid' | 'outline' }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [variant === 'solid' ? s.button : s.outline, pressed && { opacity: 0.85 }]}>
      <Text style={variant === 'solid' ? s.buttonText : s.outlineText}>{title}</Text>
    </Pressable>
  );
}

export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  content: { padding: 16, paddingBottom: 40, gap: 12 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 8, backgroundColor: C.bg },
  card: { backgroundColor: C.card, borderRadius: 14, borderWidth: 1, borderColor: C.border, padding: 14, gap: 6 },
  title: { fontSize: 17, fontWeight: '700', color: C.text },
  body: { fontSize: 15, lineHeight: 24, color: C.text },
  muted: { fontSize: 13, color: C.muted, textAlign: 'center' },
  small: { fontSize: 13, color: C.muted },
  section: { fontSize: 16, fontWeight: '700', color: C.primary, marginTop: 6 },
  errorText: { fontSize: 15, color: C.bad, fontWeight: '600', textAlign: 'center' },
  button: { backgroundColor: C.accent, borderRadius: 10, paddingVertical: 12, paddingHorizontal: 18, alignItems: 'center' },
  buttonText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  outline: { borderWidth: 1.5, borderColor: C.accent, borderRadius: 10, paddingVertical: 10, paddingHorizontal: 16, alignItems: 'center' },
  outlineText: { color: C.accent, fontWeight: '700', fontSize: 14 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  chip: { alignSelf: 'flex-start', backgroundColor: C.tint, color: C.primary, fontSize: 12, fontWeight: '600', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2, overflow: 'hidden' },
});

import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Share, Text, View } from 'react-native';

import { Button, C, Card, ErrorBox, Loading, s, SectionTitle, useFetch } from '@/components/ui';
import { getJSON, SITE, type AartiDetail } from '@/lib/api';
import { cleanText } from '@/lib/html';

export default function AartiScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const [size, setSize] = useState(18);
  const { data: a, error, loading, reload } = useFetch<AartiDetail>(() => getJSON<AartiDetail>(`/aarti/${encodeURIComponent(slug)}`), [slug]);

  if (loading) return <Loading />;
  if (error || !a) return <ErrorBox message={error ?? ''} onRetry={reload} />;

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      <Stack.Screen options={{ title: a.deity_category || 'आरती' }} />
      <Text style={{ fontSize: 21, fontWeight: '800', color: C.primary, lineHeight: 30 }}>{a.title}</Text>
      {a.occasion ? <Text style={s.small}>केव्हा: {a.occasion}</Text> : null}

      <View style={[s.row, { justifyContent: 'flex-end' }]}>
        <Text style={s.small}>अक्षर आकार</Text>
        <Pressable style={s.outline} onPress={() => setSize((x) => Math.max(14, x - 2))}><Text style={s.outlineText}>A−</Text></Pressable>
        <Pressable style={s.outline} onPress={() => setSize((x) => Math.min(30, x + 2))}><Text style={s.outlineText}>A+</Text></Pressable>
      </View>

      <Card style={{ backgroundColor: C.tint, borderColor: '#f0c98d' }}>
        <Text style={{ fontSize: size, lineHeight: size * 1.75, color: C.text, textAlign: 'center' }}>{cleanText(a.lyrics)}</Text>
      </Card>

      {a.meaning ? (
        <>
          <SectionTitle>अर्थ</SectionTitle>
          <Text style={s.body}>{cleanText(a.meaning)}</Text>
        </>
      ) : null}
      {a.source_note ? <Text style={s.small}>{cleanText(a.source_note)}</Text> : null}

      <Button title="आरती शेअर करा" variant="outline"
        onPress={() => Share.share({ message: `${a.title}\n\n${cleanText(a.lyrics)}\n\n${SITE}/aarti/${a.slug}` })} />
    </ScrollView>
  );
}

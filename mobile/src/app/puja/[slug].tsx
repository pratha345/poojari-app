import { Image } from 'expo-image';
import { Stack, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { ScrollView, Text, View } from 'react-native';

import { Button, C, Card, ErrorBox, Loading, s, SectionTitle, useFetch } from '@/components/ui';
import { getJSON, imageUrl, SITE, type PoojaDetail } from '@/lib/api';
import { cleanText } from '@/lib/html';

// steps may arrive as a JSON string, an array of strings, or an array of {title, desc}.
function stepsOf(raw: unknown): string[] {
  let v = raw;
  if (typeof v === 'string') {
    try { v = JSON.parse(v); } catch { return v ? cleanText(v as string).split('\n').filter(Boolean) : []; }
  }
  if (!Array.isArray(v)) return [];
  return v.map((x) => (typeof x === 'string' ? x : [x?.title, x?.desc ?? x?.description].filter(Boolean).join(': '))).filter(Boolean);
}

export default function PujaScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { data: p, error, loading, reload } = useFetch<PoojaDetail>(() => getJSON<PoojaDetail>(`/poojas/${encodeURIComponent(slug)}`), [slug]);

  if (loading) return <Loading />;
  if (error || !p) return <ErrorBox message={error ?? ''} onRetry={reload} />;
  const img = imageUrl(p.image_url);
  const steps = stepsOf(p.steps);
  const samagri = Array.isArray(p.samagri) ? p.samagri : [];

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      <Stack.Screen options={{ title: p.name_mr }} />
      {img && <Image source={img} style={{ width: '100%', height: 190, borderRadius: 14 }} contentFit="cover" />}
      <Text style={{ fontSize: 22, fontWeight: '800', color: C.primary }}>{p.name_mr}</Text>
      <Text style={s.small}>{p.name_en}{p.category_name ? ` · ${p.category_name}` : ''}</Text>

      <Card style={{ backgroundColor: C.tint, borderColor: '#f0c98d' }}>
        <View style={s.row}>
          <Text style={s.body}>दक्षिणा (अंदाजे)</Text>
          <Text style={{ fontSize: 20, fontWeight: '800', color: C.primary }}>₹{Math.round(+p.price)}</Text>
        </View>
        <Text style={s.small}>कालावधी: सुमारे {+p.duration_hrs} तास</Text>
      </Card>

      <Button title="ही पूजा बुक करा" onPress={() => WebBrowser.openBrowserAsync(`${SITE}/booking/${p.slug}`)} />

      {p.description ? (
        <>
          <SectionTitle>माहिती</SectionTitle>
          <Text style={s.body}>{cleanText(p.description)}</Text>
        </>
      ) : p.short_desc ? <Text style={s.body}>{p.short_desc}</Text> : null}

      {steps.length > 0 && (
        <>
          <SectionTitle>पूजेचे टप्पे</SectionTitle>
          {steps.map((st, i) => <Text key={i} style={s.body}>{i + 1}. {st}</Text>)}
        </>
      )}

      {samagri.length > 0 && (
        <>
          <SectionTitle>साहित्य</SectionTitle>
          <Card>
            {samagri.map((m, i) => (
              <View key={i} style={s.row}>
                <Text style={s.body}>• {m.name_mr || m.name}</Text>
                {m.quantity ? <Text style={s.small}>{m.quantity}</Text> : null}
              </View>
            ))}
          </Card>
        </>
      )}

      <Button title="वेबसाइटवर संपूर्ण विधी पहा" variant="outline" onPress={() => WebBrowser.openBrowserAsync(`${SITE}/vidhi/${p.slug}`)} />
    </ScrollView>
  );
}

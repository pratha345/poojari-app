import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, C, Card, ErrorBox, Loading, s, SectionTitle, useFetch } from '@/components/ui';
import { getJSON, SITE, todayISO, type Aarti, type BlogPost, type Panchang, type Pooja } from '@/lib/api';
import { DEFAULT_CITY } from '@/lib/cities';

type HomeData = { p: Panchang; poojas: Pooja[]; posts: BlogPost[]; aartis: Aarti[] };

export default function Home() {
  const { data, error, loading, reload } = useFetch<HomeData>(async () => {
    const [p, pj, bl, aa] = await Promise.all([
      getJSON<Panchang>('/panchang', { date: todayISO(), lat: DEFAULT_CITY.lat, lon: DEFAULT_CITY.lon }),
      getJSON<{ poojas: Pooja[] }>('/poojas', { limit: 6 }),
      getJSON<{ posts: BlogPost[] }>('/blog', { limit: 4 }),
      getJSON<{ aartis: Aarti[] }>('/aarti', { limit: 4 }),
    ]);
    return { p, poojas: pj.poojas, posts: bl.posts, aartis: aa.aartis };
  }, []);

  if (loading) return <Loading />;
  if (error || !data) return <ErrorBox message={error ?? ''} onRetry={reload} />;
  const { p } = data;

  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <ScrollView contentContainerStyle={s.content}>
        <View style={{ paddingVertical: 6 }}>
          <Text style={{ fontSize: 26, fontWeight: '800', color: C.primary }}>🙏 पूजारी</Text>
          <Text style={s.small}>घरी पूजा बुकिंग · पंचांग · आरती · धर्मशास्त्र लेख</Text>
        </View>

        <Card onPress={() => router.navigate('/panchang')} style={{ backgroundColor: C.tint, borderColor: '#f0c98d' }}>
          <Text style={s.small}>आजचे पंचांग · {DEFAULT_CITY.name}</Text>
          <Text style={s.title}>{p.var} · {p.maas} {p.paksha} {p.tithi.name}</Text>
          <Text style={s.body}>नक्षत्र: {p.nakshatra} · योग: {p.yoga}</Text>
          <Text style={s.body}>सूर्योदय {p.sunrise} · सूर्यास्त {p.sunset}</Text>
          <Text style={[s.body, { color: C.bad }]}>राहू काळ {p.rahuKaal.start}–{p.rahuKaal.end}</Text>
          {p.festivals.slice(0, 2).map((f) => (
            <Text key={f.name} style={s.body}>{f.icon ?? '🪔'} {f.name}</Text>
          ))}
          <Text style={{ color: C.accent, fontWeight: '700', marginTop: 4 }}>संपूर्ण पंचांग पहा →</Text>
        </Card>

        <SectionTitle>लोकप्रिय पूजा</SectionTitle>
        {data.poojas.slice(0, 4).map((pj) => (
          <Card key={pj.id} onPress={() => router.push({ pathname: '/puja/[slug]', params: { slug: pj.slug } })}>
            <View style={s.row}>
              <View style={{ flex: 1 }}>
                <Text style={s.title}>{pj.name_mr}</Text>
                <Text style={s.small} numberOfLines={2}>{pj.short_desc}</Text>
              </View>
              <Text style={{ color: C.primary, fontWeight: '800' }}>₹{Math.round(+pj.price)}</Text>
            </View>
          </Card>
        ))}
        <Button title="सर्व पूजा पहा" variant="outline" onPress={() => router.navigate('/puja')} />

        <SectionTitle>नवीन लेख</SectionTitle>
        {data.posts.map((b) => (
          <Card key={b.id} onPress={() => router.push({ pathname: '/blog/[slug]', params: { slug: b.slug } })}>
            <Text style={s.chip}>{b.category}</Text>
            <Text style={s.title} numberOfLines={2}>{b.title}</Text>
          </Card>
        ))}

        <SectionTitle>आरती</SectionTitle>
        {data.aartis.map((a) => (
          <Card key={a.id} onPress={() => router.push({ pathname: '/aarti/[slug]', params: { slug: a.slug } })}>
            <Text style={s.title} numberOfLines={1}>{a.title}</Text>
            <Text style={s.small}>{a.deity_category}</Text>
          </Card>
        ))}

        <Card style={{ marginTop: 8 }}>
          <Text style={s.title}>गुरुजी हवे आहेत?</Text>
          <Text style={s.body}>अनुभवी गुरुजींसोबत घरी पूजा बुक करा.</Text>
          <Button title="गुरुजी बुक करा" onPress={() => WebBrowser.openBrowserAsync(`${SITE}/book-pujari`)} />
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

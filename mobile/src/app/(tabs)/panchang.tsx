import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { C, Card, ErrorBox, Loading, s, SectionTitle, useFetch } from '@/components/ui';
import { getJSON, shiftDate, todayISO, type Panchang } from '@/lib/api';
import { CITIES, DEFAULT_CITY } from '@/lib/cities';

const fmtDate = (iso: string) => {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
};

function Row({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <View style={[s.row, { paddingVertical: 4 }]}>
      <Text style={s.small}>{label}</Text>
      <Text style={[s.body, { fontWeight: '600', color: color ?? C.text, flexShrink: 1, textAlign: 'right' }]}>{value}</Text>
    </View>
  );
}

export default function PanchangScreen() {
  const [date, setDate] = useState(todayISO());
  const [city, setCity] = useState(DEFAULT_CITY);
  const { data: p, error, loading, reload } = useFetch<Panchang>(
    () => getJSON<Panchang>('/panchang', { date, lat: city.lat, lon: city.lon }), [date, city]);

  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <ScrollView contentContainerStyle={s.content}>
        <Text style={{ fontSize: 22, fontWeight: '800', color: C.primary }}>📅 पंचांग</Text>

        <View style={s.row}>
          <Pressable style={s.outline} onPress={() => setDate((d) => shiftDate(d, -1))}><Text style={s.outlineText}>◀ मागे</Text></Pressable>
          <Pressable onPress={() => setDate(todayISO())}>
            <Text style={[s.title, { textAlign: 'center' }]}>{fmtDate(date)}</Text>
            {date !== todayISO() && <Text style={[s.small, { textAlign: 'center', color: C.accent }]}>आज वर जा</Text>}
          </Pressable>
          <Pressable style={s.outline} onPress={() => setDate((d) => shiftDate(d, 1))}><Text style={s.outlineText}>पुढे ▶</Text></Pressable>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {CITIES.map((c) => (
            <Pressable key={c.name} onPress={() => setCity(c)}
              style={[s.outline, { paddingVertical: 6 }, c.name === city.name && { backgroundColor: C.accent }]}>
              <Text style={[s.outlineText, c.name === city.name && { color: '#fff' }]}>{c.name}</Text>
            </Pressable>
          ))}
        </ScrollView>

        {loading && <Loading />}
        {!loading && (error || !p) && <ErrorBox message={error ?? ''} onRetry={reload} />}
        {!loading && p && (
          <>
            <Card style={{ backgroundColor: C.tint, borderColor: '#f0c98d' }}>
              <Text style={s.title}>{p.var}</Text>
              <Text style={s.body}>{p.maas} · {p.paksha} · {p.tithi.name}</Text>
              {p.festivals.map((f) => <Text key={f.name} style={s.body}>{f.icon ?? '🪔'} {f.name}</Text>)}
            </Card>

            <SectionTitle>पंचांग</SectionTitle>
            <Card>
              <Row label="तिथी" value={p.tithi.name} />
              <Row label="नक्षत्र" value={p.nakshatra} />
              <Row label="योग" value={p.yoga} />
              <Row label="करण" value={p.karana} />
              <Row label="चंद्र राशी" value={p.chandraRashi} />
              <Row label="सूर्य राशी" value={p.suryaRashi} />
            </Card>

            <SectionTitle>सूर्य आणि काळ ({city.name})</SectionTitle>
            <Card>
              <Row label="सूर्योदय" value={p.sunrise} />
              <Row label="सूर्यास्त" value={p.sunset} />
              <Row label="अभिजित मुहूर्त" value={`${p.abhijitMuhurat.start} – ${p.abhijitMuhurat.end}`}
                color={p.abhijitMuhurat.avoid ? C.muted : C.good} />
              <Row label="राहू काळ" value={`${p.rahuKaal.start} – ${p.rahuKaal.end}`} color={C.bad} />
              <Row label="गुलिक काळ" value={`${p.gulikaKaal.start} – ${p.gulikaKaal.end}`} color={C.bad} />
              <Row label="यमगंड" value={`${p.yamaganda.start} – ${p.yamaganda.end}`} color={C.bad} />
            </Card>
            <Text style={s.muted}>राहू काळ, गुलिक काळ आणि यमगंड या वेळांत शुभ कार्याची सुरुवात टाळावी.</Text>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

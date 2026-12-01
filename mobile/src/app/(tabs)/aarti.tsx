import { router } from 'expo-router';
import { Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PagedList } from '@/components/paged-list';
import { C, Card, s } from '@/components/ui';
import { getJSON, type Aarti } from '@/lib/api';

type Resp = { aartis: Aarti[]; total: number };
const LIMIT = 20;

export default function AartiList() {
  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <PagedList<Aarti>
        header={<Text style={{ fontSize: 22, fontWeight: '800', color: C.primary }}>🪔 आरती संग्रह</Text>}
        load={async (page) => {
          const r = await getJSON<Resp>('/aarti', { page, limit: LIMIT });
          return { items: r.aartis, hasMore: page * LIMIT < r.total };
        }}
        keyOf={(a) => a.id}
        renderItem={(a) => (
          <Card onPress={() => router.push({ pathname: '/aarti/[slug]', params: { slug: a.slug } })}>
            <Text style={s.title}>{a.title}</Text>
            <Text style={s.small}>{a.deity_category}{a.occasion ? ` · ${a.occasion}` : ''}</Text>
          </Card>
        )}
      />
    </SafeAreaView>
  );
}

import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PagedList } from '@/components/paged-list';
import { C, Card, s } from '@/components/ui';
import { getJSON, imageUrl, type Pooja } from '@/lib/api';

type Resp = { poojas: Pooja[]; pagination: { page: number; pages: number } };

export default function PujaList() {
  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <PagedList<Pooja>
        header={<Text style={{ fontSize: 22, fontWeight: '800', color: C.primary }}>🙏 पूजा</Text>}
        load={async (page) => {
          const r = await getJSON<Resp>('/poojas', { page, limit: 12 });
          return { items: r.poojas, hasMore: r.pagination ? r.pagination.page < r.pagination.pages : false };
        }}
        keyOf={(p) => p.id}
        renderItem={(p) => (
          <Card onPress={() => router.push({ pathname: '/puja/[slug]', params: { slug: p.slug } })}>
            <View style={[s.row, { alignItems: 'flex-start' }]}>
              {imageUrl(p.image_url) && (
                <Image source={imageUrl(p.image_url)!} style={{ width: 64, height: 64, borderRadius: 10 }} contentFit="cover" />
              )}
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={s.title}>{p.name_mr}</Text>
                {p.category_name ? <Text style={s.chip}>{p.category_name}</Text> : null}
                <Text style={s.small} numberOfLines={2}>{p.short_desc}</Text>
                <Text style={{ color: C.primary, fontWeight: '800' }}>₹{Math.round(+p.price)} · {(+p.duration_hrs).toString()} तास</Text>
              </View>
            </View>
          </Card>
        )}
      />
    </SafeAreaView>
  );
}

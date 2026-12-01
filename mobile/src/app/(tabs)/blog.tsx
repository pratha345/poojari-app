import { router } from 'expo-router';
import { Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PagedList } from '@/components/paged-list';
import { C, Card, s } from '@/components/ui';
import { getJSON, type BlogPost } from '@/lib/api';

type Resp = { posts: BlogPost[]; total: number; page: number; limit: number };
const LIMIT = 12;

export default function BlogList() {
  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <PagedList<BlogPost>
        header={<Text style={{ fontSize: 22, fontWeight: '800', color: C.primary }}>📖 धर्मशास्त्र लेख</Text>}
        load={async (page) => {
          const r = await getJSON<Resp>('/blog', { page, limit: LIMIT });
          return { items: r.posts, hasMore: page * LIMIT < r.total };
        }}
        keyOf={(b) => b.id}
        renderItem={(b) => (
          <Card onPress={() => router.push({ pathname: '/blog/[slug]', params: { slug: b.slug } })}>
            <Text style={s.chip}>{b.category}</Text>
            <Text style={s.title}>{b.title}</Text>
            <Text style={s.small} numberOfLines={3}>{b.excerpt}</Text>
          </Card>
        )}
      />
    </SafeAreaView>
  );
}

import { Stack, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useMemo } from 'react';
import { ScrollView, Share, Text, View } from 'react-native';

import { Button, C, ErrorBox, Loading, s, useFetch } from '@/components/ui';
import { getJSON, SITE, type BlogDetail } from '@/lib/api';
import { htmlToBlocks } from '@/lib/html';

export default function BlogScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { data, error, loading, reload } = useFetch<BlogDetail>(() => getJSON<BlogDetail>(`/blog/${encodeURIComponent(slug)}`), [slug]);
  const blocks = useMemo(() => (data ? htmlToBlocks(data.post.content) : []), [data]);

  if (loading) return <Loading />;
  if (error || !data) return <ErrorBox message={error ?? ''} onRetry={reload} />;
  const post = data.post;
  const url = `${SITE}/blog/${post.slug}`;

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      <Stack.Screen options={{ title: post.category || 'लेख' }} />
      <Text style={s.chip}>{post.category}</Text>
      <Text style={{ fontSize: 22, fontWeight: '800', color: C.text, lineHeight: 32 }}>{post.title}</Text>
      {post.read_time ? <Text style={s.small}>{post.read_time} मिनिटांचे वाचन</Text> : null}

      {blocks.map((b, i) => {
        if (b.type === 'h2') return <Text key={i} style={{ fontSize: 19, fontWeight: '800', color: C.primary, marginTop: 10 }}>{b.text}</Text>;
        if (b.type === 'h3') return <Text key={i} style={{ fontSize: 17, fontWeight: '700', color: C.primary, marginTop: 6 }}>{b.text}</Text>;
        if (b.type === 'quote') return (
          <View key={i} style={{ borderLeftWidth: 3, borderLeftColor: C.saffron, backgroundColor: C.tint, padding: 10, borderRadius: 6 }}>
            <Text style={[s.body, { fontStyle: 'italic' }]}>{b.text}</Text>
          </View>
        );
        if (b.type === 'list') return (
          <View key={i} style={{ gap: 4 }}>
            {b.items.map((it, j) => (
              <Text key={j} style={s.body}>{b.ordered ? `${j + 1}. ` : '• '}{it}</Text>
            ))}
          </View>
        );
        if (b.type === 'table') return (
          <View key={i} style={{ borderWidth: 1, borderColor: C.border, borderRadius: 8, overflow: 'hidden' }}>
            {b.rows.map((r, j) => (
              <View key={j} style={{ flexDirection: 'row', backgroundColor: j === 0 ? C.tint : '#fff', borderTopWidth: j ? 1 : 0, borderColor: C.border }}>
                {r.map((c, k) => (
                  <Text key={k} style={[s.body, { flex: 1, padding: 6, fontSize: 13, lineHeight: 19, fontWeight: j === 0 ? '700' : '400' }]}>{c}</Text>
                ))}
              </View>
            ))}
          </View>
        );
        return <Text key={i} style={s.body}>{b.text}</Text>;
      })}

      <View style={{ gap: 10, marginTop: 12 }}>
        <Button title="लेख शेअर करा" variant="outline" onPress={() => Share.share({ message: `${post.title}\n${url}` })} />
        <Button title="वेबसाइटवर उघडा" variant="outline" onPress={() => WebBrowser.openBrowserAsync(url)} />
      </View>
    </ScrollView>
  );
}

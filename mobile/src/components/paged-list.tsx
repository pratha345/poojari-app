// A FlatList that loads page after page from the API as the user scrolls.
// Request state ("which page do we want") and result state ("what arrived") are kept apart,
// so loading flags are derived and no state is set synchronously inside an effect.
import { useEffect, useState, type ReactElement } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, Text, View } from 'react-native';

import { C, ErrorBox, Loading, s } from '@/components/ui';

type Props<T> = {
  load: (page: number) => Promise<{ items: T[]; hasMore: boolean }>;
  renderItem: (item: T) => ReactElement;
  keyOf: (item: T) => string | number;
  header?: ReactElement;
  deps?: unknown[];
};

type Result<T> = { base: string; page: number; items: T[]; hasMore: boolean; error: string | null };

export function PagedList<T>({ load, renderItem, keyOf, header, deps = [] }: Props<T>) {
  const [nonce, setNonce] = useState(0);
  const base = `${JSON.stringify(deps)}#${nonce}`;
  const [want, setWant] = useState({ base, page: 1 });
  const target = want.base === base ? want : { base, page: 1 };
  const [res, setRes] = useState<Result<T>>({ base: '', page: 0, items: [], hasMore: true, error: null });

  useEffect(() => {
    let alive = true;
    const { base: b, page: p } = target;
    load(p).then(
      (r) => {
        if (!alive) return;
        setRes((prev) => ({
          base: b, page: p, hasMore: r.hasMore, error: null,
          items: p === 1 || prev.base !== b ? r.items : [...prev.items, ...r.items],
        }));
      },
      (e) => {
        if (alive) setRes((prev) => ({ ...prev, base: b, page: p, error: e instanceof Error ? e.message : 'त्रुटी' }));
      },
    );
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target.base, target.page]);

  const loading = res.base !== target.base;
  const more = !loading && res.page < target.page;
  const refresh = () => setNonce((n) => n + 1);
  const loadMore = () => {
    if (!loading && !more && res.hasMore && !res.error) setWant({ base: target.base, page: res.page + 1 });
  };

  if (loading) return <Loading />;
  if (res.error && !res.items.length) return <ErrorBox message={res.error} onRetry={refresh} />;

  return (
    <FlatList
      data={res.items}
      keyExtractor={(x) => String(keyOf(x))}
      renderItem={({ item }) => <View style={{ paddingHorizontal: 16, paddingBottom: 10 }}>{renderItem(item)}</View>}
      ListHeaderComponent={header ? <View style={{ padding: 16, paddingBottom: 6 }}>{header}</View> : undefined}
      onEndReachedThreshold={0.4}
      onEndReached={loadMore}
      refreshControl={<RefreshControl refreshing={false} onRefresh={refresh} colors={[C.accent]} />}
      ListFooterComponent={more ? <ActivityIndicator color={C.accent} style={{ margin: 16 }} /> : !res.hasMore && res.items.length ? <Text style={[s.muted, { margin: 16 }]}>· · ·</Text> : undefined}
      ListEmptyComponent={<Text style={[s.muted, { margin: 24 }]}>काहीही सापडले नाही.</Text>}
      style={s.screen}
    />
  );
}

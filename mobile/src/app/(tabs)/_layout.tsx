import { NativeTabs } from 'expo-router/native-tabs';

import { C } from '@/components/ui';

// Five tabs (Android allows at most five). Icons: SF Symbols on iOS, Material Symbols on Android.
export default function TabsLayout() {
  return (
    <NativeTabs backgroundColor="#ffffff" indicatorColor={C.tint} labelStyle={{ selected: { color: C.primary } }}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>मुख्य</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="house.fill" md="home" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="panchang">
        <NativeTabs.Trigger.Label>पंचांग</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="calendar" md="calendar_month" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="puja">
        <NativeTabs.Trigger.Label>पूजा</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="flame.fill" md="temple_hindu" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="blog">
        <NativeTabs.Trigger.Label>लेख</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="book.fill" md="menu_book" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="aarti">
        <NativeTabs.Trigger.Label>आरती</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="music.note" md="music_note" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}

import { Check, ChevronRight } from 'lucide-react-native';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, fonts, radius, ToneKey, toneStyles } from '../theme';

/* ------------------------------------------------------------------ text */

type Variant = 'micro' | 'ui' | 'uiMedium' | 'body' | 'h4' | 'h3' | 'h2' | 'mono';

const variants: Record<Variant, TextStyle> = {
  micro: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 17 },
  ui: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
  uiMedium: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 20 },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 24 },
  h4: { fontFamily: fonts.semibold, fontSize: 18, lineHeight: 24, letterSpacing: -0.3 },
  h3: { fontFamily: fonts.semibold, fontSize: 22, lineHeight: 27, letterSpacing: -0.5 },
  h2: { fontFamily: fonts.semibold, fontSize: 28, lineHeight: 31, letterSpacing: -0.8 },
  mono: { fontFamily: fonts.mono, fontSize: 12, lineHeight: 17, letterSpacing: 0 },
};

export function T({
  v = 'ui',
  color = colors.ink950,
  children,
  style,
  ...rest
}: {
  v?: Variant;
  color?: string;
  children?: React.ReactNode;
  style?: StyleProp<TextStyle>;
} & Omit<React.ComponentProps<typeof Text>, 'style'>) {
  return (
    <Text style={[variants[v], { color }, style]} {...rest}>
      {children}
    </Text>
  );
}

/* ---------------------------------------------------------------- layout */

export function Screen({
  children,
  refreshing,
  onRefresh,
  edges = ['top'],
  background = colors.paper0,
  padded = true,
}: {
  children: React.ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  edges?: ('top' | 'bottom' | 'left' | 'right')[];
  background?: string;
  padded?: boolean;
}) {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: background }} edges={edges}>
      <ScrollView
        contentContainerStyle={{ padding: padded ? 18 : 0, gap: 16, paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={
          onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={colors.forest700} /> : undefined
        }
      >
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

/** Page title block: title, optional description, optional meta row and actions. */
export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  meta,
}: {
  eyebrow?: React.ReactNode;
  title: string;
  description?: string;
  actions?: React.ReactNode;
  meta?: React.ReactNode;
}) {
  return (
    <View style={{ gap: 12, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: colors.line200 }}>
      <View style={{ gap: 6 }}>
        {eyebrow ? <View>{typeof eyebrow === 'string' ? <T v="micro" color={colors.ink500}>{eyebrow}</T> : eyebrow}</View> : null}
        <T v="h2">{title}</T>
        {description ? <T v="body" color={colors.ink600}>{description}</T> : null}
      </View>
      {meta ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 16, rowGap: 8 }}>{meta}</View> : null}
      {actions ? <View style={{ gap: 8 }}>{actions}</View> : null}
    </View>
  );
}

/** A work surface: 12px radius, hairline border on paper. */
export function Panel({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View
      style={[
        { backgroundColor: colors.paper0, borderRadius: radius.panel, borderWidth: 1, borderColor: colors.line200, overflow: 'hidden' },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function PanelHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <View
      style={{
        paddingHorizontal: 16,
        paddingVertical: 14,
        borderBottomWidth: 1,
        borderBottomColor: colors.line200,
        flexDirection: 'row',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        gap: 12,
      }}
    >
      <View style={{ flex: 1, gap: 3 }}>
        <T v="h4">{title}</T>
        {description ? <T v="ui" color={colors.ink600}>{description}</T> : null}
      </View>
      {action}
    </View>
  );
}

export function PanelBody({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ padding: 16, gap: 12 }, style]}>{children}</View>;
}

/** A tappable row inside a Panel: leading icon, title + meta, trailing badge, chevron. */
export function ListRow({
  leading,
  title,
  meta,
  trailing,
  onPress,
  last,
}: {
  leading?: React.ReactNode;
  title: string;
  meta?: string;
  trailing?: React.ReactNode;
  onPress?: () => void;
  last?: boolean;
}) {
  const body = (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingHorizontal: 16,
        paddingVertical: 13,
        borderBottomWidth: last ? 0 : StyleSheet.hairlineWidth,
        borderBottomColor: colors.line200,
      }}
    >
      {leading}
      <View style={{ flex: 1, gap: 2 }}>
        <T v="uiMedium" numberOfLines={1}>{title}</T>
        {meta ? <T v="micro" color={colors.ink500} numberOfLines={2}>{meta}</T> : null}
      </View>
      {trailing}
      {onPress ? <ChevronRight size={16} color={colors.ink400} /> : null}
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => (pressed ? { backgroundColor: colors.paper50 } : undefined)}>
      {body}
    </Pressable>
  );
}

export function ListRowGroup<T>({ items, render }: { items: T[]; render: (item: T, last: boolean) => React.ReactNode }) {
  return <View>{items.map((item, i) => render(item, i === items.length - 1))}</View>;
}

/* ----------------------------------------------------------- indicators */

export function StatusBadge({ tone, label, showDot = true }: { tone: ToneKey; label: string; showDot?: boolean }) {
  const s = toneStyles[tone];
  return (
    <View
      style={{
        alignSelf: 'flex-start',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: s.bg,
        borderColor: s.border,
        borderWidth: 1,
        borderRadius: radius.pill,
        paddingHorizontal: 9,
        paddingVertical: 2,
      }}
    >
      {showDot ? <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: s.dot }} /> : null}
      <Text style={{ fontFamily: fonts.medium, fontSize: 12, color: s.fg }}>{label}</Text>
    </View>
  );
}

export function Banner({
  tone = 'neutral',
  icon,
  title,
  children,
}: {
  tone?: 'info' | 'warning' | 'danger' | 'success' | 'neutral';
  icon?: React.ReactNode;
  title?: string;
  children?: React.ReactNode;
}) {
  const map = {
    info: toneStyles.info,
    warning: toneStyles.warning,
    danger: toneStyles.danger,
    success: toneStyles.positive,
    neutral: { bg: colors.paper50, fg: colors.ink600, border: colors.line200, dot: colors.ink500 },
  }[tone];
  return (
    <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start', backgroundColor: map.bg, borderColor: map.border, borderWidth: 1, borderRadius: radius.panel, paddingHorizontal: 14, paddingVertical: 12 }}>
      {icon ? <View style={{ marginTop: 2 }}>{icon}</View> : null}
      <View style={{ flex: 1, gap: 2 }}>
        {title ? <T v="uiMedium" color={map.fg} style={{ fontFamily: fonts.semibold }}>{title}</T> : null}
        {typeof children === 'string' ? <T v="ui" color={tone === 'neutral' ? colors.ink600 : colors.ink800}>{children}</T> : children}
      </View>
    </View>
  );
}

export function StatTile({ label, value, hint, tone, onPress }: { label: string; value: number | string; hint?: string; tone?: ToneKey; onPress?: () => void }) {
  const accent = tone === 'warning' ? colors.warning700 : tone === 'positive' ? colors.success700 : colors.ink950;
  const inner = (
    <View style={{ flex: 1, gap: 6, padding: 14, backgroundColor: colors.paper0, borderRadius: radius.panel, borderWidth: 1, borderColor: colors.line200 }}>
      <T v="micro" color={colors.ink500} style={{ fontFamily: fonts.medium, letterSpacing: 0.3 }}>{label}</T>
      <Text style={{ fontFamily: fonts.semibold, fontSize: 28, lineHeight: 30, letterSpacing: -0.8, color: accent }}>{value}</Text>
      {hint ? <T v="micro" color={colors.ink500}>{hint}</T> : null}
    </View>
  );
  return onPress ? (
    <Pressable style={{ flex: 1 }} onPress={onPress} accessibilityRole="button">
      {inner}
    </Pressable>
  ) : (
    <View style={{ flex: 1 }}>{inner}</View>
  );
}

export function DefinitionRow({ label, children, mono, last }: { label: string; children: React.ReactNode; mono?: boolean; last?: boolean }) {
  return (
    <View style={{ paddingVertical: 11, gap: 3, borderBottomWidth: last ? 0 : StyleSheet.hairlineWidth, borderBottomColor: colors.line200 }}>
      <T v="ui" color={colors.ink600} style={{ fontFamily: fonts.medium }}>{label}</T>
      {typeof children === 'string' ? (
        <T v={mono ? 'mono' : 'ui'} selectable>{children}</T>
      ) : (
        children
      )}
    </View>
  );
}

/** Ordered result line for verification: passed / failed / info. */
export function CheckRow({ ok, title, detail, last }: { ok: boolean | 'info'; title: string; detail: string; last?: boolean }) {
  const color = ok === true ? colors.success700 : ok === false ? colors.danger700 : colors.ink500;
  const word = ok === true ? 'Passed' : ok === false ? 'Failed' : 'Info';
  return (
    <View style={{ flexDirection: 'row', gap: 12, paddingHorizontal: 16, paddingVertical: 13, borderBottomWidth: last ? 0 : StyleSheet.hairlineWidth, borderBottomColor: colors.line200 }}>
      <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: color, alignItems: 'center', justifyContent: 'center', backgroundColor: ok === 'info' ? 'transparent' : ok ? colors.success50 : colors.danger50, marginTop: 1 }}>
        {ok === true ? <Check size={13} color={color} strokeWidth={2.6} /> : ok === false ? <Text style={{ color, fontFamily: fonts.bold, fontSize: 12, lineHeight: 14 }}>×</Text> : <Text style={{ color, fontFamily: fonts.bold, fontSize: 12, lineHeight: 14 }}>i</Text>}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <T v="uiMedium">{title}</T>
          <Text style={{ fontFamily: fonts.semibold, fontSize: 11, letterSpacing: 1, color, textTransform: 'uppercase' }}>{word}</Text>
        </View>
        <T v="ui" color={colors.ink600}>{detail}</T>
      </View>
    </View>
  );
}

/* --------------------------------------------------------------- inputs */

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'lg',
  icon,
  loading,
  disabled,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'tertiary' | 'danger' | 'inverse';
  size?: 'md' | 'lg';
  icon?: React.ReactNode;
  loading?: boolean;
  disabled?: boolean;
}) {
  const palette = {
    primary: { bg: colors.forest800, fg: colors.white, border: colors.forest800 },
    secondary: { bg: colors.paper0, fg: colors.ink950, border: colors.line300 },
    tertiary: { bg: 'transparent', fg: colors.ink800, border: 'transparent' },
    danger: { bg: colors.danger700, fg: colors.white, border: colors.danger700 },
    inverse: { bg: colors.paper0, fg: colors.ink950, border: colors.paper0 },
  }[variant];
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off }}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: size === 'lg' ? 48 : 40,
        paddingHorizontal: 18,
        borderRadius: radius.control,
        backgroundColor: pressed && variant === 'primary' ? colors.forest900 : pressed ? colors.paper100 : palette.bg,
        borderWidth: 1,
        borderColor: palette.border,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        opacity: off ? 0.45 : 1,
      })}
    >
      {loading ? <ActivityIndicator color={palette.fg} /> : icon}
      {!loading ? <Text style={{ fontFamily: fonts.medium, fontSize: size === 'lg' ? 15 : 14, color: palette.fg }}>{label}</Text> : null}
    </Pressable>
  );
}

export function Field({ label, error, hint, optional, ...props }: TextInputProps & { label: string; error?: string; hint?: string; optional?: boolean }) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <T v="uiMedium" color={colors.ink800}>{label}</T>
        {optional ? <T v="micro" color={colors.ink500}>Optional</T> : null}
      </View>
      <TextInput
        placeholderTextColor={colors.ink400}
        selectionColor={colors.forest700}
        {...props}
        onFocus={(e) => {
          setFocused(true);
          props.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          props.onBlur?.(e);
        }}
        style={{
          height: 46,
          paddingHorizontal: 12,
          fontFamily: fonts.regular,
          fontSize: 15,
          color: colors.ink950,
          backgroundColor: colors.paper0,
          borderRadius: radius.control,
          borderWidth: focused ? 2 : 1,
          borderColor: error ? colors.danger700 : focused ? colors.forest700 : colors.line300,
        }}
      />
      {hint && !error ? <T v="micro" color={colors.ink500}>{hint}</T> : null}
      {error ? <T v="micro" color={colors.danger700} style={{ fontFamily: fonts.medium }}>{error}</T> : null}
    </View>
  );
}

/** Square checkbox used for claim selection, same visual as the web claim list. */
export function Checkbox({ checked }: { checked: boolean }) {
  return (
    <View
      style={{
        width: 22,
        height: 22,
        borderRadius: 6,
        borderWidth: 1.5,
        borderColor: checked ? colors.forest800 : colors.line300,
        backgroundColor: checked ? colors.forest800 : colors.paper0,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {checked ? <Check size={14} color={colors.white} strokeWidth={3} /> : null}
    </View>
  );
}

/** A whole row you tap to toggle a claim on or off. */
export function ClaimToggleRow({ label, value, checked, onToggle, last }: { label: string; value?: string; checked: boolean; onToggle: () => void; last?: boolean }) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={`Share ${label}`}
      onPress={onToggle}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        paddingHorizontal: 16,
        paddingVertical: 13,
        backgroundColor: pressed ? colors.paper50 : colors.paper0,
        borderBottomWidth: last ? 0 : StyleSheet.hairlineWidth,
        borderBottomColor: colors.line200,
      })}
    >
      <Checkbox checked={checked} />
      <View style={{ flex: 1, gap: 1 }}>
        <T v="uiMedium">{label}</T>
        <T v="micro" color={colors.ink500} numberOfLines={1}>{value ?? 'Value hidden until approval'}</T>
      </View>
    </Pressable>
  );
}

/** Underline tabs (Pending / Sharing / History). */
export function SegmentTabs<K extends string>({ tabs, value, onChange }: { tabs: { key: K; label: string; count?: number }[]; value: K; onChange: (k: K) => void }) {
  return (
    <View style={{ flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.line200 }}>
      {tabs.map((t) => {
        const active = t.key === value;
        return (
          <Pressable key={t.key} accessibilityRole="tab" accessibilityState={{ selected: active }} onPress={() => onChange(t.key)} style={{ paddingVertical: 11, paddingHorizontal: 4, marginRight: 22, borderBottomWidth: 2, borderBottomColor: active ? colors.forest800 : 'transparent', marginBottom: -1 }}>
            <T v="uiMedium" color={active ? colors.ink950 : colors.ink500}>
              {t.label}
              {t.count ? ` (${t.count})` : ''}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

/* ---------------------------------------------------------------- states */

export function LoadingBlock({ rows = 3 }: { rows?: number }) {
  return (
    <View style={{ gap: 10 }} accessibilityLabel="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <View key={i} style={{ height: 58, borderRadius: radius.panel, backgroundColor: colors.paper100, opacity: 1 - i * 0.18 }} />
      ))}
    </View>
  );
}

export function EmptyState({ icon, title, description, action }: { icon?: React.ReactNode; title: string; description?: string; action?: React.ReactNode }) {
  return (
    <View style={{ alignItems: 'center', gap: 10, paddingHorizontal: 24, paddingVertical: 36 }}>
      {icon ? (
        <View style={{ width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: colors.line200, backgroundColor: colors.paper50, alignItems: 'center', justifyContent: 'center' }}>{icon}</View>
      ) : null}
      <T v="h4" style={{ textAlign: 'center' }}>{title}</T>
      {description ? <T v="ui" color={colors.ink600} style={{ textAlign: 'center', maxWidth: 300 }}>{description}</T> : null}
      {action}
    </View>
  );
}

export function ErrorBlock({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <Banner tone="danger" title="Something went wrong">
      <View style={{ gap: 10 }}>
        <T v="ui" color={colors.ink800}>{message}</T>
        <View style={{ alignSelf: 'flex-start' }}>
          <Button label="Try again" variant="secondary" size="md" onPress={onRetry} />
        </View>
      </View>
    </Banner>
  );
}

/** Vertical event list (request created, approved, verified ...). */
export interface TimelineItem {
  id: string;
  title: string;
  meta?: string;
  body?: string;
  tone: ToneKey;
}

export function Timeline({ items }: { items: TimelineItem[] }) {
  return (
    <View style={{ paddingHorizontal: 16, paddingVertical: 14 }}>
      {items.map((item, i) => (
        <View key={item.id} style={{ flexDirection: 'row', gap: 14, paddingBottom: i === items.length - 1 ? 0 : 18 }}>
          <View style={{ alignItems: 'center', width: 12 }}>
            <View style={{ width: 10, height: 10, borderRadius: 5, marginTop: 5, backgroundColor: toneStyles[item.tone].dot }} />
            {i < items.length - 1 ? <View style={{ flex: 1, width: 1, backgroundColor: colors.line200, marginTop: 4 }} /> : null}
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <T v="uiMedium">{item.title}</T>
            {item.meta ? <T v="micro" color={colors.ink500}>{item.meta}</T> : null}
            {item.body ? <T v="ui" color={colors.ink600}>{item.body}</T> : null}
          </View>
        </View>
      ))}
    </View>
  );
}

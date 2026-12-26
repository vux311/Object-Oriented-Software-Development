import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '../theme';

interface SegmentedProps<T extends string> {
  label: string;
  options: { value: T; label: string }[];
  /** null khi chưa biết trạng thái thật của thiết bị. */
  value: T | null;
  disabled?: boolean;
  onChange: (value: T) => void;
}

export function Segmented<T extends string>(props: SegmentedProps<T>) {
  const { label, options, value, disabled = false, onChange } = props;
  return (
    <View
      accessibilityLabel={label}
      accessibilityRole="radiogroup"
      style={[styles.group, disabled && styles.disabled]}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityLabel={`${label}: ${option.label}`}
            accessibilityRole="radio"
            aria-checked={selected}
            disabled={disabled || selected}
            onPress={() => onChange(option.value)}
            style={[styles.option, selected && styles.selected]}
          >
            <Text style={[styles.text, selected && styles.selectedText]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: colors.bg,
    borderRadius: 10,
    padding: 3,
  },
  disabled: { opacity: 0.5 },
  option: { flex: 1, minHeight: 42, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  selected: { backgroundColor: colors.primary },
  text: { fontSize: 14, fontWeight: '600', color: colors.text },
  selectedText: { color: '#fff' },
});

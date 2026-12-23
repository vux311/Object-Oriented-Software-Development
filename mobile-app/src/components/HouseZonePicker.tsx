import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useMonitoring } from '../context/monitoring';
import { colors } from '../theme';

export function HouseZonePicker() {
  const { houses, zones, house, zone, isLoading, error, selectHouse, selectZone } = useMonitoring();

  if (houses.length === 0) {
    if (isLoading || error) return null;
    return (
      <Text style={styles.empty}>
        Tài khoản này chưa có nhà yến. Hãy thêm nhà yến trên Web Dashboard rồi kéo xuống để tải lại.
      </Text>
    );
  }

  return (
    <View style={styles.wrap}>
      <ChipRow
        label="Nhà yến"
        items={houses.map((h) => ({ id: h.houseId, name: h.name }))}
        selectedId={house?.houseId}
        onSelect={selectHouse}
      />
      {zones.length > 0 ? (
        <ChipRow
          label="Tầng"
          items={zones.map((z) => ({ id: z.zoneId, name: z.name }))}
          selectedId={zone?.zoneId}
          onSelect={selectZone}
        />
      ) : isLoading || error ? null : (
        <Text style={styles.empty}>Nhà yến này chưa có tầng nào.</Text>
      )}
    </View>
  );
}

interface ChipRowProps {
  label: string;
  items: { id: string; name: string }[];
  selectedId: string | undefined;
  onSelect: (id: string) => void;
}

function ChipRow({ label, items, selectedId, onSelect }: ChipRowProps) {
  return (
    <View>
      <Text style={styles.label}>{label}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {items.map((item) => {
          const selected = item.id === selectedId;
          return (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              aria-selected={selected}
              disabled={selected}
              onPress={() => onSelect(item.id)}
              style={[styles.chip, selected && styles.chipSelected]}
            >
              <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{item.name}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12, marginTop: 16 },
  label: { fontSize: 13, color: colors.muted, marginBottom: 6 },
  row: { gap: 8 },
  chip: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  chipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 14, fontWeight: '600', color: colors.text },
  chipTextSelected: { color: '#fff' },
  empty: { fontSize: 14, color: colors.muted, marginTop: 16, lineHeight: 20 },
});

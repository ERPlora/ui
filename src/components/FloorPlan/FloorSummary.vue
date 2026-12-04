<script setup lang="ts">
import HubIcon from '../../shell/HubIcon.vue';
import { useNarrowPage } from '../../shell/narrow-page';
import { FLOOR_STAT_ICONS, type FloorStat, zoneColor } from './model';

defineProps<{
  label: string;
  title: string;
  subtitle: string;
  /** The zone's Ionic colour name; primary when there is none. */
  color?: string | null;
  stats: FloorStat[];
}>();

// On a narrow page (a phone, or a tablet beside the docked assistant) only the four figures fit.
const narrow = useNarrowPage();
</script>

<template>
  <section
    :class="['floor-summary', { 'floor-summary--narrow': narrow }]"
    :aria-label="label"
    :style="{ '--zone-color': zoneColor(color) }"
  >
    <div
      v-if="!narrow"
      class="floor-summary__zone"
    >
      <h2>{{ title }}</h2>
      <p data-part="occupied-of">
        {{ subtitle }}
      </p>
    </div>
    <div class="floor-summary__stats">
      <div
        v-for="stat in stats"
        :key="stat.key"
        class="floor-summary__stat"
        :data-stat="stat.key"
      >
        <HubIcon
          v-if="!narrow"
          class="floor-summary__icon"
          :name="FLOOR_STAT_ICONS[stat.key]"
        />
        <div>
          <strong>{{ stat.value }}</strong>
          <span>{{ stat.label }}</span>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.floor-summary {
  display: flex;
  flex: none;
  align-items: center;
  gap: 20px;
  min-height: 76px;
  margin: 10px 0;
  padding: 12px 16px;
  border: 1px solid var(--ion-border-color);
  border-radius: var(--ep-radius-lg);
  background: var(--ion-card-background);
  box-shadow: var(--ep-shadow-sm);
}
.floor-summary__zone {
  min-width: 150px;
  padding-left: 11px;
  border-left: 3px solid var(--zone-color);
}
.floor-summary__zone h2 {
  margin: 0;
  font-size: 18px;
  letter-spacing: -0.03em;
}
.floor-summary__zone p {
  margin: 4px 0 0;
  color: var(--ep-text-muted);
  font-size: 10px;
}
.floor-summary__stats {
  display: grid;
  flex: 1;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}
.floor-summary__stat {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
}
.floor-summary__icon {
  flex: none;
  font-size: 18px;
  color: var(--ep-text-muted);
}
.floor-summary__stat[data-stat='available'] .floor-summary__icon {
  color: var(--ep-success-text);
}
.floor-summary__stat[data-stat='occupied'] .floor-summary__icon {
  color: var(--ep-primary-text);
}
.floor-summary__stat[data-stat='reserved'] .floor-summary__icon {
  color: var(--ep-warning-text);
}
.floor-summary__stat strong {
  display: block;
  font-size: 17px;
  font-variant-numeric: tabular-nums;
  line-height: 1.1;
}
.floor-summary__stat span {
  display: block;
  margin-top: 3px;
  color: var(--ep-text-muted);
  font-size: 9px;
  white-space: nowrap;
}
.floor-summary--narrow {
  min-height: 70px;
  margin: 8px 0;
  padding: 10px;
  gap: 8px;
}
.floor-summary--narrow .floor-summary__stats {
  gap: 5px;
}
.floor-summary--narrow .floor-summary__stat {
  justify-content: center;
  gap: 5px;
  text-align: center;
}
.floor-summary--narrow .floor-summary__stat strong {
  font-size: 15px;
}
.floor-summary--narrow .floor-summary__stat span {
  font-size: 8px;
}
</style>

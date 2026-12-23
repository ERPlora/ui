<script setup lang="ts">
import { computed } from 'vue';

import HubIcon from '../../shell/HubIcon.vue';
import { FLOOR_STATUS_ICONS, occupiedAmount, statusIcon, type FloorTable } from './model';

const props = defineProps<{
  table: FloorTable;
  inactiveLabel: string;
  /** The table already says the hour of its reservation inside. */
  hourInside?: boolean;
}>();
const amount = computed(() => occupiedAmount(props.table));
const icon = computed(() => statusIcon(props.table));
/** An occupied table has no room for a name above the next one: only when its next party comes. */
const nextHour = computed(() => (props.table.status === 'occupied' ? props.table.holdTime : ''));
</script>

<template>
  <div class="table-tile__caption">
    <span
      class="table-tile__status"
      data-part="status"
    >
      <HubIcon :name="icon" />
      {{ table.caption }}
    </span>
    <span
      v-if="amount"
      class="table-tile__amount"
      data-part="amount"
    >{{ amount }}</span>
    <span
      v-if="nextHour"
      class="table-tile__status table-tile__hold"
      data-part="hold-time"
    >
      <HubIcon :name="FLOOR_STATUS_ICONS.reserved" />
      {{ nextHour }}
    </span>
    <span
      v-else-if="table.holder"
      class="table-tile__hold"
    >
      <span data-part="hold-name">{{ table.holder }}</span>
      <span
        v-if="table.holdTime && !hourInside"
        class="table-tile__hold-time"
        data-part="hold-time"
      >· {{ table.holdTime }}</span>
    </span>
    <span
      v-if="inactiveLabel"
      class="table-tile__inactive"
      data-part="inactive"
    >{{ inactiveLabel }}</span>
  </div>
</template>

<style scoped>
.table-tile__caption {
  position: absolute;
  top: calc(100% + var(--tile-unit) * 0.17);
  left: 50%;
  display: flex;
  width: max-content;
  max-width: var(--tile-slot);
  flex-direction: column;
  align-items: center;
  font-size: calc(var(--tile-unit) * 0.12);
  font-weight: 600;
  line-height: 1.1;
  text-align: center;
  transform: translateX(-50%);
  pointer-events: none;
}
.table-tile__status {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.25em;
  white-space: nowrap;
}
.table-tile__amount {
  font-weight: 750;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.table-tile__hold {
  max-width: 100%;
  color: var(--ep-warning-text);
}
.table-tile__hold-time {
  margin-inline-start: 0.3em;
  white-space: nowrap;
}
</style>

<script setup lang="ts">
// «Assign to me» never asks to take it from somebody else: the page sends it as «only if unassigned».
import { IonButton } from '@ionic/vue';
import { computed } from 'vue';

import { shellLocale } from '../../shell/i18n';
import Combo from '../Combo/Combo.vue';
import type { ComboOption, ComboSearch } from '../Combo/types';
import { useComponentLocale } from '../locale';
import en from './locales/en.json';
import es from './locales/es.json';
import type { InboxPerson } from './types';

const CATALOGUES = { en: en.inbox, es: es.inbox } as const;

const props = withDefaults(
  defineProps<{
    /** Who has the conversation, or `null`. */
    assignee: InboxPerson | null;
    /** The id of the person looking at it. */
    me: string;
    /** May give it to anybody of the team (and take it from them). */
    canAssign?: boolean;
    /** The team who may have it, asked while the person types. */
    search: ComboSearch;
    /** An assignment is being saved. */
    pending?: boolean;
    /** Prefix of the parts' test ids: `-assignee`, `-assigned`, `-assign-me` and `-unassign`. */
    testid?: string;
  }>(),
  { canAssign: false, pending: false, testid: undefined },
);

const emit = defineEmits<{
  assign: [personId: string];
  assignToMe: [];
  unassign: [];
}>();

const locale = useComponentLocale();
const text = computed(() => CATALOGUES[shellLocale(locale.value)]);
const part = (name: string) => (props.testid ? `${props.testid}-${name}` : undefined);

const mine = computed(() => props.assignee !== null && props.assignee.id === props.me);
const mayUnassign = computed(() => props.assignee !== null && (props.canAssign || mine.value));
const chosen = computed<ComboOption | null>(() => (props.assignee ? { id: props.assignee.id, label: props.assignee.name } : null));

function pick(option: ComboOption | null): void {
  if (option) emit('assign', option.id);
  else emit('unassign');
}
</script>

<template>
  <div class="inbox-assignee">
    <span class="inbox-assignee__label">{{ text.assignedTo }}</span>
    <Combo
      v-if="canAssign"
      class="inbox-assignee__team"
      :testid="part('assignee')"
      :model-value="chosen"
      :search="search"
      :aria-label="text.assignedTo"
      :placeholder="text.choosePerson"
      :empty-label="text.nobodyMatches"
      :clearable="false"
      @update:model-value="pick"
    />
    <strong
      v-else
      :data-testid="part('assigned')"
    >{{ assignee?.name || text.nobody }}</strong>
    <ion-button
      v-if="!mine"
      size="small"
      fill="outline"
      :data-testid="part('assign-me')"
      :disabled="pending"
      @click="emit('assignToMe')"
    >
      {{ text.assignToMe }}
    </ion-button>
    <ion-button
      v-if="mayUnassign"
      size="small"
      fill="clear"
      :data-testid="part('unassign')"
      :disabled="pending"
      @click="emit('unassign')"
    >
      {{ text.unassign }}
    </ion-button>
  </div>
</template>

<style scoped>
.inbox-assignee {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin: 0.35rem 0;
}
.inbox-assignee__label {
  font-size: 0.85rem;
  font-weight: 600;
  min-width: 7rem;
}
.inbox-assignee__team {
  min-width: 14rem;
  flex: 0 1 18rem;
}
</style>

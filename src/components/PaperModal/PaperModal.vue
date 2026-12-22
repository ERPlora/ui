<script setup lang="ts">
// A paper shown in a window before it is printed or downloaded: a sale's receipt, a table's QR card on A4.
//   <PaperModal v-model:open="showing" :label="title" testid="sale-document">
//     <SaleDocument … />
//     <template #footer>…its buttons…</template>
//   </PaperModal>
// No header: the paper on a light background (centred when short, scrolling when long), a floating ✕ that is its icon
// alone, and the page's buttons in the footer; `ep-paper-modal__actions` lays several of them side by side, three
// to a row on a phone too narrow for six. As wide as a receipt, or as an A4 sheet with `sheet`. The paper is only there while the window is open. A paper open at an
// address of its own (`copyLink`) carries «Copy link» beside its ✕.
import { IonButton, IonButtons, IonContent, IonFooter, IonModal, IonToolbar } from '@ionic/vue';
import { computed } from 'vue';

import HubIcon from '../../shell/HubIcon.vue';
import { shellLocale } from '../../shell/i18n';
import { CopyLinkButton } from '../CopyLinkButton';
import { useComponentLocale } from '../locale';
import en from './locales/en.json';
import es from './locales/es.json';

const CATALOGUES = { en: en.paperModal, es: es.paperModal } as const;

const props = defineProps<{
  /** The window's name for a screen reader. */
  label: string;
  /** Prefix of the test ids: `-modal` and `-close`. */
  testid: string;
  /** Holds an A4 sheet: as wide as one. */
  sheet?: boolean;
  /** The paper is open at an address of its own: «Copy link» beside the ✕. */
  copyLink?: boolean;
}>();

const open = defineModel<boolean>('open', { required: true });

const locale = useComponentLocale();
const text = computed(() => CATALOGUES[shellLocale(locale.value)]);
</script>

<template>
  <ion-modal
    class="ep-paper-modal"
    :data-sheet="props.sheet || undefined"
    :is-open="open"
    :aria-label="props.label"
    :data-testid="`${props.testid}-modal`"
    @did-dismiss="open = false"
  >
    <ion-content class="ep-paper-modal__body">
      <ion-buttons
        slot="fixed"
        class="ep-paper-modal__corner"
      >
        <CopyLinkButton
          v-if="props.copyLink"
          fill="clear"
          color="medium"
          :data-testid="`${props.testid}-copy-link`"
        />
        <ion-button
          class="ep-paper-modal__close"
          fill="clear"
          color="medium"
          :aria-label="text.close"
          :title="text.close"
          :data-testid="`${props.testid}-close`"
          @click="open = false"
        >
          <HubIcon
            slot="icon-only"
            name="ion:close"
          />
        </ion-button>
      </ion-buttons>
      <div class="ep-paper-modal__paper">
        <slot v-if="open" />
      </div>
    </ion-content>
    <ion-footer class="ep-paper-modal__footer">
      <ion-toolbar>
        <slot name="footer" />
      </ion-toolbar>
    </ion-footer>
  </ion-modal>
</template>

<style>
/* Not scoped: Ionic moves the modal to the app root. Every rule hangs from `ion-modal.ep-paper-modal`.
   The sheet is an attribute, not a class: Vue writes the whole `class` again when a bound one changes, and that takes
   away Ionic's own, `overlay-hidden` of a closed window among them, which then stays over the screen taking the touches.
   440 × 720 at most for a receipt, an A4's width for a sheet; radius 14, the paper on the light background. Its height
   is capped by the page, not by `100vh`: in Chrome on a tablet or a phone, `100vh` also counts the screen under the
   address bar. */
ion-modal.ep-paper-modal {
  --width: min(440px, 100vw);
  --height: min(720px, 100%);
  --border-radius: 14px;
}
ion-modal.ep-paper-modal[data-sheet] {
  --width: min(calc(210mm + 24px), 100vw);
  --height: min(900px, 100%);
}
ion-modal.ep-paper-modal .ep-paper-modal__body {
  --background: var(--ion-color-light, #f4f5f8);
}
ion-modal.ep-paper-modal .ep-paper-modal__corner {
  top: 4px;
  right: 4px;
}
/* A touch's size, not a toolbar button's. */
ion-modal.ep-paper-modal .ep-paper-modal__corner ion-button {
  height: 44px;
  min-width: 44px;
}
ion-modal.ep-paper-modal .ep-paper-modal__paper {
  box-sizing: border-box;
  min-height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 44px 12px 16px;
}
ion-modal.ep-paper-modal .ep-paper-modal__footer ion-toolbar {
  --padding-start: 12px;
  --padding-end: 12px;
  --padding-top: 8px;
  --padding-bottom: 8px;
}
ion-modal.ep-paper-modal .ep-paper-modal__actions {
  display: grid;
  grid-auto-columns: 1fr;
  grid-auto-flow: column;
  gap: 8px;
}
/* A row of six buttons needs 350px between the window's margins: a narrower phone puts three to a row. */
@media (max-width: 389px) {
  ion-modal.ep-paper-modal .ep-paper-modal__actions {
    grid-auto-flow: row;
    grid-template-columns: repeat(auto-fit, minmax(88px, 1fr));
  }
}
</style>

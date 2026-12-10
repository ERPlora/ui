<script lang="ts">
/** A line under an address: what opens it, or why it does not open what it says yet. */
export interface ShareNote {
  /** Test id of the line. */
  testid: string;
  text: string;
  /** Said in the warning tone. */
  warning?: boolean;
}

/** One address the page shares, with the QR of it and what to say under it. */
export interface ShareTarget {
  /** Prefix of the parts' test ids: `-label`, `-url`, `-copy`, `-copy-error`, `-qr`, `-png`, `-svg`. */
  testid: string;
  /** The address, shown and copied as it is. */
  url: string;
  /** What the address is («Your website's address»). */
  label: string;
  /** Alt text of the QR image. */
  alt: string;
  /** Where each format of the QR comes from; the API serves it as the image file it is. */
  qr: { png: string; svg: string };
  notes?: readonly ShareNote[];
}
</script>

<script setup lang="ts">
// «Share and QR» of a page: each address it shares, to copy beside it, with its QR to download (a PNG to print, an SVG
// to scale). Saving the file is the page's job (`save`): the browser's downloads, or the installed app's, which says
// where. The two downloads keep their words because the format is what tells them apart.
import { IonButton, IonButtons, IonContent, IonHeader, IonModal, IonTitle, IonToolbar } from '@ionic/vue';
import { computed } from 'vue';

import { fetchFile } from '../../sdk/download';
import HubIcon from '../../shell/HubIcon.vue';
import { shellLocale } from '../../shell/i18n';
import { toastError, toastSuccess } from '../../shell/toast';
import CopyField from '../CopyField/CopyField.vue';
import { useComponentLocale } from '../locale';
import en from './locales/en.json';
import es from './locales/es.json';

const CATALOGUES = { en: en.shareDialog, es: es.shareDialog } as const;
const QR_TYPES = { png: 'image/png', svg: 'image/svg+xml' } as const;
type Format = keyof typeof QR_TYPES;

const props = defineProps<{
  open: boolean;
  targets: readonly ShareTarget[];
  /** Keeps the file and says where; its refusals are its own, the dialog adds nothing. */
  save: (name: string, blob: Blob) => Promise<boolean>;
  /** The dialog's title (default «Share and QR»). */
  title?: string;
}>();

const emit = defineEmits<{ 'update:open': [value: boolean] }>();

const locale = useComponentLocale();
const text = computed(() => CATALOGUES[shellLocale(locale.value)]);

function close(): void {
  emit('update:open', false);
}

async function download(format: Format, target: ShareTarget): Promise<void> {
  try {
    const { blob, name } = await fetchFile(target.qr[format], QR_TYPES[format]);
    await props.save(name || `qr.${format}`, blob);
  } catch (error) {
    console.error('the QR did not come', error);
    toastError(text.value.downloadFailed);
  }
}
</script>

<template>
  <ion-modal
    :is-open="open"
    class="ep-share-dialog"
    data-testid="share-dialog"
    @did-dismiss="close"
  >
    <ion-header>
      <ion-toolbar>
        <ion-title><span>{{ title ?? text.title }}</span></ion-title>
        <ion-buttons slot="end">
          <ion-button
            data-testid="share-dialog-close"
            :aria-label="text.close"
            :title="text.close"
            @click="close"
          >
            <HubIcon
              slot="icon-only"
              name="ion:close-outline"
            />
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      <section
        v-for="one in targets"
        :key="one.testid"
        class="ep-share-dialog__target"
      >
        <p
          class="ep-share-dialog__label"
          :data-testid="`${one.testid}-label`"
        >
          {{ one.label }}
        </p>
        <CopyField
          class="ep-share-dialog__url"
          :value="one.url"
          :testid="one.testid"
          @copied="toastSuccess"
        />
        <p
          v-for="note in one.notes ?? []"
          :key="note.testid"
          class="ep-share-dialog__note"
          :class="{ 'ep-share-dialog__note--warning': note.warning }"
          :data-testid="note.testid"
        >
          {{ note.text }}
        </p>
        <img
          class="ep-share-dialog__qr"
          :src="one.qr.svg"
          :alt="one.alt"
          width="220"
          height="220"
          :data-testid="`${one.testid}-qr`"
        >
        <div class="ep-share-dialog__downloads">
          <ion-button
            fill="outline"
            :data-testid="`${one.testid}-png`"
            @click="download('png', one)"
          >
            <HubIcon
              slot="start"
              name="ion:download-outline"
            />
            {{ text.downloadPng }}
          </ion-button>
          <ion-button
            fill="outline"
            :data-testid="`${one.testid}-svg`"
            @click="download('svg', one)"
          >
            <HubIcon
              slot="start"
              name="ion:download-outline"
            />
            {{ text.downloadSvg }}
          </ion-button>
        </div>
      </section>
    </ion-content>
  </ion-modal>
</template>

<style scoped>
.ep-share-dialog__label {
  margin: 0;
  color: var(--ion-color-medium);
  font-size: 0.875rem;
}
.ep-share-dialog__url {
  margin: 4px 0 12px;
  font-size: 1rem;
}
.ep-share-dialog__note {
  font-size: 0.875rem;
  color: var(--ion-color-medium);
}
.ep-share-dialog__note--warning {
  color: var(--ion-color-warning-shade);
}
.ep-share-dialog__qr {
  display: block;
  margin: 16px auto;
  background: #fff;
  border-radius: 8px;
}
.ep-share-dialog__downloads {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
}
.ep-share-dialog__target + .ep-share-dialog__target {
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid var(--ep-border);
}
</style>

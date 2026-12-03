<script setup lang="ts">
// A redirect would be silent (it rewrites the address bar and destroys the evidence that the link was wrong), so
// the router's catch-all mounts this instead: it says so and offers Home and, where the project gives one, its
// support, painted inside the shell's layout so the menu stays at hand.
import { IonButton } from '@ionic/vue';
import { useI18n } from 'vue-i18n';

import EmptyState from '../components/EmptyState/EmptyState.vue';
import AppPage from './AppPage.vue';
import { useShellConfig } from './shell-config';

const { t } = useI18n();
const { homePath, supportHref } = useShellConfig();
</script>

<template>
  <AppPage
    :title="t('notFound.title')"
    content-layout="detail"
  >
    <EmptyState
      icon="help-circle-outline"
      :heading="t('notFound.title')"
      :message="t('notFound.body')"
      data-testid="not-found"
    >
      <template #action>
        <ion-button
          :router-link="homePath"
          data-testid="not-found-home"
        >
          {{ t('notFound.action') }}
        </ion-button>
        <ion-button
          v-if="supportHref"
          :href="supportHref"
          fill="clear"
          data-testid="not-found-support"
        >
          {{ t('notFound.support') }}
        </ion-button>
      </template>
    </EmptyState>
  </AppPage>
</template>

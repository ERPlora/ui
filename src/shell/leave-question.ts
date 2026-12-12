// The bar's side of `useUnsavedScreen`: leaving its screen while a part of it holds unsaved changes asks «Discard
// changes?». Its Back asks before it moves (a route guard that cancels a history step leaves Ionic's router believing
// the next push is a Back), and any other way out of the route asks in the route's own guard. Once Back asked, the
// navigation it starts is not asked again.
import { getCurrentInstance, inject } from 'vue';
import { useI18n } from 'vue-i18n';
import { matchedRouteKey, onBeforeRouteLeave } from 'vue-router';

import { useConfirm } from '../components/ConfirmDialog/useConfirm';
import { unsavedOn } from './unsaved-screen';

/** Called from the bar's setup; gives back what its Back awaits before it moves: `false` keeps the screen. */
export function useLeaveQuestion(): () => Promise<boolean> {
  const { t } = useI18n();
  const { confirm } = useConfirm();
  const instance = getCurrentInstance();
  /** Back asked and the person chose to leave. */
  let asked = false;

  async function ask(): Promise<boolean> {
    const bar = instance?.vnode.el;
    if (!(bar instanceof Element) || !unsavedOn(bar)) return true;
    return confirm({
      title: t('unsavedChanges.title'),
      message: t('unsavedChanges.screen'),
      tone: 'danger',
      confirmLabel: t('unsavedChanges.discard'),
      cancelLabel: t('unsavedChanges.keep'),
    });
  }

  if (inject(matchedRouteKey, null)?.value) {
    onBeforeRouteLeave(() => {
      if (!asked) return ask();
      asked = false;
      return true;
    });
  }

  return async () => {
    asked = await ask();
    return asked;
  };
}

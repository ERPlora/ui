// A page whose conversation with the assistant is its own (a report's notebook): what is asked there is not in the
// panel, nor on another page. It belongs to the person of the session, as the panel's does: after a switch, whoever
// comes in finds it empty.
import { watch } from 'vue';

import { useSession } from '../../shell/session';
import { type Assistant, pageAssistant } from './state';

/** Called from `setup()`: the assistant of the page named `scope`, for the person of the session. */
export function usePageAssistant(scope: string): Assistant {
  const assistant = pageAssistant(scope);
  const session = useSession();
  watch(
    () => session.user.value?.id,
    (id) => {
      if (id) assistant.forUser(id);
    },
    { immediate: true },
  );
  return assistant;
}

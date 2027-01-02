// How the host reads the form of an operation from its server, set once when the app boots:
//   configureOperationForms({ load: (client, operation) => client.api.call('base.operation.form', { operation }) })
import type { LiveClient } from '../../sdk/live-client';
import type { OperationFormModel } from './types';

export interface OperationFormsConfig {
  /** `language` is the page's: the server answers in the person's, which is the same. */
  load(client: LiveClient, operation: string, language: string): Promise<OperationFormModel>;
}

let current: OperationFormsConfig | undefined;
/** What was read, by language and operation: the model changes only with a new release of the server. */
const read = new Map<string, Promise<OperationFormModel>>();

/** Sets how the forms are read; what was read before is forgotten. */
export function configureOperationForms(config: OperationFormsConfig | undefined): void {
  current = config;
  read.clear();
}

export function readOperationForm(client: LiveClient, operation: string, language: string): Promise<OperationFormModel> {
  const loader = current;
  if (!loader) return Promise.reject(new Error('No form can be read: the host has not called configureOperationForms.'));
  const key = `${language}:${operation}`;
  let answer = read.get(key);
  if (!answer) {
    answer = loader.load(client, operation, language);
    read.set(key, answer);
    answer.catch(() => read.delete(key));
  }
  return answer;
}

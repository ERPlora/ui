// The person and the shell's config of the hub that the topbar's tests mount it with.
import type { SessionMe } from '../session';
import type { ShellConfig } from '../shell-config';

export const HUB_ME: SessionMe = {
  user: { id: 'u1', label: 'Ana Pérez' },
  permissions: ['demo.view'],
  menu: [{ id: 'demo', label: 'Demo', items: [{ path: '/demo/items', label: 'Items', icon: 'ion:flask-outline' }] }],
  apps: [{ label: 'demo', state: 'on' }],
  language: 'en',
};

/** With its Home and its side menu. */
export const HUB_CONFIG: Partial<ShellConfig> = { homePath: '/', home: true, sidebar: { groups: [] } };

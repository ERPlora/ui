// `@erplora/ui/testing`: helpers for the tests of this package and of the apps (hub, saas). Node
// only (they read the disk): import them from tests, never from app code.
export { bareIonIcons, unnamedButtons, unnamedIcons, untitledIconButtons } from './a11y';
export { ionicButtons, staleIonicAria } from './ionicAria';
export type { IonicButton, StaleIonicAria } from './ionicAria';
export { offBrandBlues } from './brandBlues';
export type { BrandBluesResult, OffBrandBlue } from './brandBlues';
export { nameElementClasses } from './elementNames';
export { fillHappyDomGaps } from './happyDom';
export { iconReferences, isRegisteredIcon, registerShellIcons, scanIcons, scanIconsAsync } from './icons';
export { addressesAsUsted, formalMessages } from './informalSpanish';
export type { IconKind, IconReference, ScanIconsOptions, ScanIconsResult, UnregisteredIcon } from './icons';
export {
  MAIL_CODE,
  PASSWORD_RESET_LINK,
  readMailCode,
  readMails,
  readMailsSince,
  readPasswordResetLink,
  waitForMail,
} from './mail';
export type { Mail, MailQuery } from './mail';
export { saysWhereToBreak } from './textWrapping';
export { paleWarningInks } from './warningInk';
export type { PaleWarningInk, PaleWarningInksResult } from './warningInk';

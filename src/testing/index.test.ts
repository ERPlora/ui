import { describe, expect, it } from 'vitest';

import pkg from '../../package.json';
import * as a11y from './a11y';
import * as elementNames from './elementNames';
import * as happyDom from './happyDom';
import * as icons from './icons';
import * as testing from './index';
import * as informalSpanish from './informalSpanish';
import * as mail from './mail';
import * as textWrapping from './textWrapping';
import * as warningInk from './warningInk';

describe('@erplora/ui/testing (helpers for the tests of this package and of the apps; Node only)', () => {
  it('is a package entry point', () => {
    expect((pkg.exports as Record<string, string>)['./testing']).toBe('./src/testing/index.ts');
  });

  it('carries the icon guardrail: scanIcons, scanIconsAsync, iconReferences and isRegisteredIcon', () => {
    expect(testing.scanIcons).toBe(icons.scanIcons);
    expect(testing.scanIconsAsync).toBe(icons.scanIconsAsync);
    expect(testing.iconReferences).toBe(icons.iconReferences);
    expect(testing.isRegisteredIcon).toBe(icons.isRegisteredIcon);
  });

  it('carries what an app’s test setup calls so `ion-icon` paints by name: registerShellIcons', () => {
    expect(testing.registerShellIcons).toBeTypeOf('function');
    expect(testing.registerShellIcons).toBe(icons.registerShellIcons);
  });

  it('carries the accessible-name guardrail: unnamedIcons, unnamedButtons, bareIonIcons and untitledIconButtons', () => {
    expect(testing.unnamedIcons).toBe(a11y.unnamedIcons);
    expect(testing.unnamedButtons).toBe(a11y.unnamedButtons);
    expect(testing.bareIonIcons).toBe(a11y.bareIonIcons);
    expect(testing.untitledIconButtons).toBe(a11y.untitledIconButtons);
  });

  it('carries the guardrail of the text written in the yellow of the warnings: paleWarningInks', () => {
    expect(testing.paleWarningInks).toBe(warningInk.paleWarningInks);
  });

  it('carries the guardrail of where a text may break: saysWhereToBreak', () => {
    expect(testing.saysWhereToBreak).toBeTypeOf('function');
    expect(testing.saysWhereToBreak).toBe(textWrapping.saysWhereToBreak);
  });

  it('carries the happy-dom gaps an app’s test setup fills for Ionic: fillHappyDomGaps', () => {
    expect(testing.fillHappyDomGaps).toBe(happyDom.fillHappyDomGaps);
  });

  it('carries what an app’s test setup calls so a failing assertion prints an Ionic element as HTML: nameElementClasses', () => {
    expect(testing.nameElementClasses).toBe(elementNames.nameElementClasses);
  });

  it('carries the guardrail of the catalogues’ Spanish, which says «tú» and never «usted»: addressesAsUsted and formalMessages', () => {
    expect(testing.addressesAsUsted).toBe(informalSpanish.addressesAsUsted);
    expect(testing.formalMessages).toBe(informalSpanish.formalMessages);
  });

  it('carries the mails of a Django file backend: readMailCode, readPasswordResetLink, waitForMail, readMails, readMailsSince', () => {
    expect(testing.readMailCode).toBe(mail.readMailCode);
    expect(testing.readPasswordResetLink).toBe(mail.readPasswordResetLink);
    expect(testing.waitForMail).toBe(mail.waitForMail);
    expect(testing.readMails).toBe(mail.readMails);
    expect(testing.readMailsSince).toBeTypeOf('function');
    expect(testing.readMailsSince).toBe(mail.readMailsSince);
    expect(testing.MAIL_CODE).toBe(mail.MAIL_CODE);
  });

  it('serves the mails alone for an e2e in plain Node (Playwright), without the icons Vite bakes', () => {
    expect((pkg.exports as Record<string, string>)['./testing/mail']).toBe('./src/testing/mail.ts');
  });
});

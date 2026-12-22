// A control whose value changes with no keystroke tells the form around it as a typed field does.
import { describe, expect, it } from 'vitest';

import { tellTheForm } from './tell-the-form';

describe('tellTheForm', () => {
  it('sends a native `input` up from the control, and nothing without one', () => {
    const form = document.createElement('form');
    const control = form.appendChild(document.createElement('div'));
    const heard: EventTarget[] = [];
    form.addEventListener('input', (event) => heard.push(event.target!));
    tellTheForm(control);
    tellTheForm(null);
    expect(heard).toEqual([control]);
  });
});

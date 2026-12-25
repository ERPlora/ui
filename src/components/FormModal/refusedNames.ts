/** The key of the whole form's reason (Django forms' `NON_FIELD_ERRORS`): it is no field. */
export const NON_FIELD_ERRORS = '__all__';

/** Whether the refused `key` is about `field`: the field itself, or an item of the list typed in it (`send_to.2`, the third
 *  email of «Send to»). A field of a row (`lines.0.price`) has a control of its own. Whether an item goes with its list
 *  is for whoever knows the form: one with a control of its own (a week's days) goes alone. */
export const isAbout = (key: string, field: string): boolean => key === field || key.replace(/\.\d+$/, '') === field;

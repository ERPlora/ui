import { arrowRedoOutline, ellipsisHorizontal, partlySunnyOutline } from 'ionicons/icons';

/** The Ionicons of the shared inbox pieces (forward, the folded quote, «Tomorrow at 13:00»), spread into `ION_ICONS`;
 *  their icons of the other sets live in `set-icons.ts`. */
export const INBOX_ION_ICONS: Readonly<Record<string, string>> = Object.freeze({
  'arrow-redo-outline': arrowRedoOutline,
  'ellipsis-horizontal': ellipsisHorizontal,
  'partly-sunny-outline': partlySunnyOutline,
});

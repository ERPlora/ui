import { arrowRedoOutline, ellipsisHorizontal, gitBranchOutline, partlySunnyOutline } from 'ionicons/icons';

/** The Ionicons of the shared inbox pieces (forward, the folded quote, «Tomorrow at 13:00», moving an email to a new
 *  conversation), spread into `ION_ICONS`; their icons of the other sets live in `set-icons.ts`. */
export const INBOX_ION_ICONS: Readonly<Record<string, string>> = Object.freeze({
  'arrow-redo-outline': arrowRedoOutline,
  'ellipsis-horizontal': ellipsisHorizontal,
  'git-branch-outline': gitBranchOutline,
  'partly-sunny-outline': partlySunnyOutline,
});

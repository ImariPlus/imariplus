export interface PopupOptions {
  title: string;
  message?: string; // separate paragraphs with a blank line
  confirmLabel?: string;
  danger?: boolean; // for actions that remove something
}

export interface PopupRequest extends PopupOptions {
  isQuestion: boolean;
  answer: (confirmed: boolean) => void;
}

let show: ((request: PopupRequest) => void) | null = null;

/** Called by the Popup component, which is what draws the popups. */
export const setPopupHandler = (handler: typeof show) => {
  show = handler;
};

const open = (options: PopupOptions, isQuestion: boolean) =>
  new Promise<boolean>((resolve) => {
    if (show) show({ ...options, isQuestion, answer: resolve });
    else resolve(false);
  });

/** Asks the user to confirm. Resolves to false if they cancel. */
export const askToConfirm = (options: PopupOptions) => open(options, true);

/** Tells the user something, with a single button to close it. */
export const showMessage = (options: PopupOptions) => open(options, false);

import { useEffect, useRef, useState } from "react";
import { Info, TriangleAlert } from "lucide-react";
import { setPopupHandler, type PopupRequest } from "../utils/popup";
import "../styles/Popup.css";

// Draws every popup in the app. Use askToConfirm and showMessage to open one.
export default function Popup() {
  const [popup, setPopup] = useState<PopupRequest | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const confirmed = useRef(false);

  useEffect(() => {
    setPopupHandler(setPopup);
    return () => setPopupHandler(null);
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!popup || !dialog) return;
    confirmed.current = false;
    if (!dialog.open) dialog.showModal();
    // Start on Cancel for risky actions, so pressing Enter can't delete by accident.
    (popup.danger && popup.isQuestion ? cancelRef : confirmRef).current?.focus();
  }, [popup]);

  const close = (result: boolean) => {
    confirmed.current = result;
    dialogRef.current?.close();
  };

  // Also runs when the popup is closed with the Escape key.
  const handleClose = () => {
    popup?.answer(confirmed.current);
    setPopup(null);
  };

  const Icon = popup?.danger ? TriangleAlert : Info;

  return (
    <dialog
      ref={dialogRef}
      className="popup"
      role="alertdialog"
      aria-labelledby="popup-title"
      aria-describedby={popup?.message ? "popup-message" : undefined}
      onClose={handleClose}
      onClick={(e) => { if (e.target === e.currentTarget) close(false); }}
    >
      {popup && (
        <div className="popup__content">
          <span className={`popup__icon ${popup.danger ? "popup__icon--danger" : ""}`}>
            <Icon size={22} aria-hidden="true" />
          </span>
          <h3 id="popup-title">{popup.title}</h3>
          {popup.message && <p id="popup-message">{popup.message}</p>}
          <div className="popup__actions">
            {popup.isQuestion && (
              <button ref={cancelRef} type="button" className="popup__cancel" onClick={() => close(false)}>
                Cancel
              </button>
            )}
            <button
              ref={confirmRef}
              type="button"
              className={`btn-primary ${popup.danger && popup.isQuestion ? "popup__confirm--danger" : ""}`}
              onClick={() => close(true)}
            >
              {popup.confirmLabel ?? (popup.isQuestion ? "Confirm" : "OK")}
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}

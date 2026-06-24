import { useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useModal } from "../hooks/useModal";

type ModalProps = {
  open: boolean;
  onClose: () => void;
  children: (closeRef: React.RefObject<HTMLButtonElement | null>) => ReactNode;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  ariaLive?: "polite" | "assertive" | "off";
  panelClassName?: string;
};

export default function Modal({
  open,
  onClose,
  children,
  ariaLabel,
  ariaLabelledBy,
  ariaLive,
  panelClassName = "modal-panel animate-fade-in-scale",
}: ModalProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useModal(open, onClose, panelRef);

  if (!open) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      aria-live={ariaLive}
      className="modal-overlay"
      onClick={onClose}
    >
      <div
        ref={panelRef}
        className={panelClassName}
        onClick={(e) => e.stopPropagation()}
      >
        {children(closeRef)}
      </div>
    </div>,
    document.body
  );
}

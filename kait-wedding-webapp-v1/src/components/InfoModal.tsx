import type { ReactNode } from "react";
import { X } from "lucide-react";
import Modal from "./Modal";

type InfoModalProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  icon?: ReactNode;
  subtitle?: string;
  children: ReactNode;
  align?: "center" | "left";
  size?: "default" | "sm";
  ariaLabelledBy?: string;
  ariaLive?: "polite" | "assertive" | "off";
};

export default function InfoModal({
  open,
  onClose,
  title,
  icon,
  subtitle,
  children,
  align = "left",
  size = "default",
  ariaLabelledBy,
  ariaLive,
}: InfoModalProps) {
  const titleId = ariaLabelledBy ?? "info-modal-title";
  const panelClass =
    size === "sm"
      ? "modal-panel modal-panel--sm animate-fade-in-scale"
      : "modal-panel animate-fade-in-scale";

  return (
    <Modal
      open={open}
      onClose={onClose}
      ariaLabelledBy={titleId}
      ariaLive={ariaLive}
      panelClassName={panelClass}
    >
      {(closeRef) => (
        <>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="modal-close"
          >
            <X size={18} strokeWidth={2} />
          </button>

          <header className="modal-header">
            {icon && <div className="modal-icon-wrap">{icon}</div>}
            <div className="min-w-0 flex-1">
              {subtitle && <p className="modal-subtitle">{subtitle}</p>}
              <h2 id={titleId} className="modal-title">
                {title}
              </h2>
            </div>
          </header>

          <div className={`modal-body modal-scroll modal-body--${align}`}>{children}</div>
        </>
      )}
    </Modal>
  );
}

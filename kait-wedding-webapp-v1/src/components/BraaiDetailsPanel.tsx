import { Calendar, Clock, MapPin } from "lucide-react";
import type { BraaiDetails } from "../App";

export function hasBraaiContent(details: BraaiDetails): boolean {
  return Boolean(details.date || details.time || details.location || details.notes);
}

export function BraaiDetailsPanel({ details }: { details: BraaiDetails }) {
  if (!hasBraaiContent(details)) {
    return <p className="modal-empty">Braai details to be confirmed.</p>;
  }

  return (
    <div className="space-y-3">
      {details.date && (
        <p className="modal-detail-row">
          <Calendar size={16} strokeWidth={2} />
          <span>{details.date}</span>
        </p>
      )}
      {details.time && (
        <p className="modal-detail-row">
          <Clock size={16} strokeWidth={2} />
          <span>{details.time}</span>
        </p>
      )}
      {details.location && (
        <p className="modal-detail-row">
          <MapPin size={16} strokeWidth={2} />
          <span>{details.location}</span>
        </p>
      )}
      {details.notes && (
        <p className="modal-prose pt-2 border-t" style={{ borderColor: "rgba(52, 53, 22, 0.1)" }}>
          {details.notes}
        </p>
      )}
    </div>
  );
}

export { Calendar as BraaiIcon };

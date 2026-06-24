import { Home, ExternalLink } from "lucide-react";

export type AccommodationOption = {
  name: string;
  distance: string;
  url: string;
  notes?: string;
};

type AccommodationListProps = {
  options: AccommodationOption[];
};

export function AccommodationList({ options }: AccommodationListProps) {
  if (!options.length) {
    return <p className="modal-empty">Accommodation options to be confirmed.</p>;
  }

  return (
    <div>
      <p className="modal-intro">
        For those needing a place to stay, here are some nearby options.
      </p>
      <ul className="modal-list" style={{ gap: "0.625rem" }}>
        {options.map((opt, i) => (
          <li key={`${opt.name}-${i}`}>
            <a
              href={opt.url}
              target="_blank"
              rel="noopener noreferrer"
              className="modal-link-card"
            >
              <div className="flex items-start gap-3">
                <Home size={17} className="shrink-0 mt-0.5" style={{ color: "#8F4930" }} strokeWidth={2} />
                <div className="min-w-0 flex-1">
                  <p className="modal-link-card-title">{opt.name}</p>
                  {opt.distance && (
                    <p className="modal-link-card-meta">{opt.distance} from venue</p>
                  )}
                  {opt.notes && <p className="modal-link-card-notes">{opt.notes}</p>}
                  <span className="modal-link-card-action">
                    View details
                    <ExternalLink size={12} strokeWidth={2} />
                  </span>
                </div>
              </div>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

export { Home as AccommodationIcon };

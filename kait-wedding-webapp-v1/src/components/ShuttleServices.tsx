import { Bus, Phone, Mail } from "lucide-react";

/** Edit to customise shuttle service details. */
export const SHUTTLE = {
  name: "Christo Jordaan",
  phone: "081 806 2202",
  email: "cjordaan464@gmail.com",
};

export function ShuttleContent() {
  return (
    <div>
      <p className="modal-intro">
        Need a lift to or from the venue? Contact our shuttle service directly.
      </p>
      <div className="modal-card text-center">
        <p className="font-semibold mb-3" style={{ color: "#343516" }}>
          {SHUTTLE.name}
        </p>
        <div className="flex flex-col items-center gap-2.5">
          <a
            href={`tel:${SHUTTLE.phone.replace(/\s/g, "")}`}
            className="modal-contact-link"
          >
            <Phone size={16} strokeWidth={2} />
            {SHUTTLE.phone}
          </a>
          <a href={`mailto:${SHUTTLE.email}`} className="modal-contact-link">
            <Mail size={16} strokeWidth={2} />
            {SHUTTLE.email}
          </a>
        </div>
      </div>
    </div>
  );
}

export { Bus as ShuttleIcon };

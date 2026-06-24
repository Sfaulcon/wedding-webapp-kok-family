import { useState } from "react";
import {
  UtensilsCrossed,
  CalendarClock,
  Info,
  ChevronDown,
  Banknote,
} from "lucide-react";
import type { WebsiteInfo } from "../App";
import InfoModal from "./InfoModal";
import { AccommodationList, type AccommodationOption, AccommodationIcon } from "./AccommodationCards";
import { ShuttleContent, ShuttleIcon } from "./ShuttleServices";

type InviteInfoProps = {
  websiteInfo: WebsiteInfo;
  accommodationOptions?: AccommodationOption[];
  showAccommodation?: boolean;
};

type LightboxKey = "service" | "food" | "additional" | "shuttle" | "accommodation";

type BankingInfo = WebsiteInfo["banking"];

function hasBankingDetails(banking: BankingInfo): boolean {
  return (
    banking.bank_name !== "TBD" &&
    banking.account_holder !== "TBD" &&
    banking.account_number !== "TBD"
  );
}

const InfoButton: React.FC<{
  title: string;
  icon: React.ReactNode;
  onClick: () => void;
  delay?: number;
  bounce?: boolean;
}> = ({ title, icon, onClick, delay = 0, bounce = false }) => (
  <div className={bounce ? "animate-attention-bounce" : undefined}>
    <button
      type="button"
      onClick={onClick}
      className="w-full info-btn py-4 px-5 rounded-xl animate-fade-in-up glass-subtle text-left flex items-center gap-3 sm:gap-4 transition-colors hover:border-[#8F4930]/50 border border-transparent"
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="shrink-0" style={{ color: "#8F4930" }}>
        {icon}
      </div>
      <span className="font-medium flex-1" style={{ color: "#343516" }}>
        {title}
      </span>
      <ChevronDown size={18} strokeWidth={2} style={{ color: "#8F4930", opacity: 0.85 }} aria-hidden />
    </button>
  </div>
);

function ServiceProgramContent({ items }: { items: WebsiteInfo["service_program"] }) {
  if (items.length === 0) {
    return <p className="modal-empty">Service program to be confirmed.</p>;
  }

  return (
    <ol className="modal-timeline">
      {items.map((item, i) => (
        <li key={`${item.order_num}-${i}`} className="modal-timeline-item">
          <span className="modal-timeline-marker">{item.order_num}</span>
          {item.time && <p className="modal-timeline-time">{item.time}</p>}
          {item.title && <p className="modal-timeline-title">{item.title}</p>}
          {item.notes && <p className="modal-timeline-notes">{item.notes}</p>}
        </li>
      ))}
    </ol>
  );
}

function FoodMenuContent({ food }: { food: WebsiteInfo["food_options"] }) {
  const sections = [
    { key: "starters", label: "Starters", items: food.starters },
    { key: "mains", label: "Main course", items: food.mains },
    { key: "desserts", label: "Desserts", items: food.desserts },
  ].filter((s) => s.items.length > 0);

  if (sections.length === 0) {
    return <p className="modal-empty">Food options to be confirmed.</p>;
  }

  return (
    <div>
      {sections.map((section) => (
        <div key={section.key} className="modal-section">
          <h4 className="modal-section-title modal-section-title--center">{section.label}</h4>
          <ul className="modal-list">
            {section.items.map((item, i) => (
              <li key={i} className="modal-list-item">
                {item}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

function AdditionalInfoContent({ items }: { items: WebsiteInfo["additional_information"] }) {
  if (items.length === 0) {
    return <p className="modal-empty">Additional details to be confirmed.</p>;
  }

  return (
    <ul className="modal-bullets">
      {items.map((item) => (
        <li key={item.id} className="modal-bullet-item">
          <span className="modal-bullet-dot" aria-hidden />
          <div className="min-w-0">
            {item.title && <p className="modal-bullet-title">{item.title}</p>}
            {item.note && <p className="modal-bullet-text">{item.note}</p>}
          </div>
        </li>
      ))}
    </ul>
  );
}

function BankingDetailsContent({
  banking,
  showDivider = true,
}: {
  banking: BankingInfo;
  showDivider?: boolean;
}) {
  const rows = [
    { label: "Bank", value: banking.bank_name },
    { label: "Account holder", value: banking.account_holder },
    banking.account_type && banking.account_type !== "TBD"
      ? { label: "Account type", value: banking.account_type }
      : null,
    { label: "Account number", value: banking.account_number },
    banking.branch_code && banking.branch_code !== "TBD"
      ? { label: "Branch code", value: banking.branch_code }
      : null,
  ].filter(Boolean) as Array<{ label: string; value: string }>;

  return (
    <div>
      {showDivider && <hr className="modal-divider" />}
      <div className="modal-section">
        <h4 className="modal-section-title flex items-center gap-2">
          <Banknote size={14} strokeWidth={2} />
          Banking details for gifts
        </h4>
        <dl className="modal-dl">
          {rows.map(({ label, value }) => (
            <div key={label} className="modal-dl-row">
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}

const InviteInfo: React.FC<InviteInfoProps> = ({
  websiteInfo,
  accommodationOptions = [],
  showAccommodation = false,
}) => {
  const [openLightbox, setOpenLightbox] = useState<LightboxKey | null>(null);
  const close = () => setOpenLightbox(null);

  const hasAdditionalContent =
    websiteInfo.additional_information.length > 0 || hasBankingDetails(websiteInfo.banking);

  let buttonDelay = 0;
  const nextDelay = () => {
    const d = buttonDelay;
    buttonDelay += 100;
    return d;
  };

  return (
    <section className="pt-2 pb-2 space-y-4">
      <div className="flex flex-col gap-3">
        <InfoButton
          title="Service Program"
          icon={<CalendarClock size={22} strokeWidth={2} />}
          onClick={() => setOpenLightbox("service")}
          delay={nextDelay()}
          bounce
        />
        <InfoButton
          title="Food"
          icon={<UtensilsCrossed size={22} strokeWidth={2} />}
          onClick={() => setOpenLightbox("food")}
          delay={nextDelay()}
        />
        {hasAdditionalContent && (
          <InfoButton
            title="Additional Information"
            icon={<Info size={22} strokeWidth={2} />}
            onClick={() => setOpenLightbox("additional")}
            delay={nextDelay()}
          />
        )}
        <InfoButton
          title="Shuttle Services"
          icon={<ShuttleIcon size={22} strokeWidth={2} />}
          onClick={() => setOpenLightbox("shuttle")}
          delay={nextDelay()}
        />
        {showAccommodation && (
          <InfoButton
            title="Accommodation Options"
            icon={<AccommodationIcon size={22} strokeWidth={2} />}
            onClick={() => setOpenLightbox("accommodation")}
            delay={nextDelay()}
          />
        )}
      </div>

      <InfoModal
        open={openLightbox === "service"}
        onClose={close}
        title="Service Program"
        icon={<CalendarClock size={20} strokeWidth={2} />}
        align="left"
      >
        <ServiceProgramContent items={websiteInfo.service_program} />
      </InfoModal>

      <InfoModal
        open={openLightbox === "food"}
        onClose={close}
        title="Food"
        icon={<UtensilsCrossed size={20} strokeWidth={2} />}
        align="center"
      >
        <FoodMenuContent food={websiteInfo.food_options} />
      </InfoModal>

      <InfoModal
        open={openLightbox === "additional"}
        onClose={close}
        title="Additional Information"
        icon={<Info size={20} strokeWidth={2} />}
        align="left"
      >
        {websiteInfo.additional_information.length > 0 && (
          <AdditionalInfoContent items={websiteInfo.additional_information} />
        )}
        {hasBankingDetails(websiteInfo.banking) && (
          <BankingDetailsContent
            banking={websiteInfo.banking}
            showDivider={websiteInfo.additional_information.length > 0}
          />
        )}
      </InfoModal>

      <InfoModal
        open={openLightbox === "shuttle"}
        onClose={close}
        title="Shuttle Services"
        icon={<ShuttleIcon size={20} strokeWidth={2} />}
        align="center"
      >
        <ShuttleContent />
      </InfoModal>

      <InfoModal
        open={openLightbox === "accommodation"}
        onClose={close}
        title="Accommodation Options"
        icon={<AccommodationIcon size={20} strokeWidth={2} />}
        align="left"
      >
        <AccommodationList options={accommodationOptions} />
      </InfoModal>
    </section>
  );
};

export default InviteInfo;

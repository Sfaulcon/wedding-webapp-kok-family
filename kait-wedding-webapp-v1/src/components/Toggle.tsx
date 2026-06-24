import { Check, X } from "lucide-react";

type ToggleProps = {
  label: string;
  value: boolean | null;
  setValue: (value: boolean) => void;
  disabled?: boolean;
  prompt?: string;
};

export default function Toggle({
  label,
  value,
  setValue,
  disabled,
  prompt,
}: ToggleProps) {
  const groupLabel = prompt ?? `Choose ${label.toLowerCase()} attendance`;

  return (
    <div>
      <p className="rsvp-toggle-prompt">{groupLabel}</p>
      <div className="rsvp-toggle-group" role="group" aria-label={groupLabel}>
        <button
          type="button"
          disabled={disabled}
          onClick={() => setValue(true)}
          aria-pressed={value === true}
          className={`rsvp-toggle-btn ${value === true ? "rsvp-toggle-btn--on" : "rsvp-toggle-btn--off"}`}
        >
          <Check size={18} strokeWidth={2.5} aria-hidden />
          <span>Attending</span>
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => setValue(false)}
          aria-pressed={value === false}
          className={`rsvp-toggle-btn ${value === false ? "rsvp-toggle-btn--on" : "rsvp-toggle-btn--off"}`}
        >
          <X size={18} strokeWidth={2.5} aria-hidden />
          <span>Not attending</span>
        </button>
      </div>
    </div>
  );
}

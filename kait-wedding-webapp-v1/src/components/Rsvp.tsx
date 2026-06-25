import { useEffect, useState, type ReactNode } from "react";
import { User, Check, Music, UtensilsCrossed, ChevronLeft, ChevronRight, ChevronDown, Building2, Banknote, CircleCheck, CreditCard } from "lucide-react";
import Toggle from "./Toggle";
import SectionCard from "./SectionCard";
import InfoModal from "./InfoModal";
import { API_BASE } from "../config";
import { formatDisplayDate } from "../utils/formatDate";
import { parseSheetBool } from "../utils/sheetBool";
import type { BraaiDetails, InviteApiResponse } from "../App";
import { BraaiDetailsPanel, hasBraaiContent } from "./BraaiDetailsPanel";

type Guest = {
  guest_id: string;
  name: string;
  invited_wedding: boolean;
  invited_braai: boolean;
  accomodation_required: boolean;
  has_rsvped?: boolean;
  attending_wedding?: boolean | null;
  attending_braai?: boolean | null;
  dietary_requirements?: string;
  cottage_number?: string;
  amount_owed?: string;
  payment_received?: boolean;
};

type RsvpProps = {
  inviteToken: string | null;
  inviteData: InviteApiResponse | null;
  inviteLoading: boolean;
  inviteError: string;
};

function parseAttendance(val: unknown): boolean | null {
  if (val === true || val === false) return val;
  if (val == null || val === "") return null;
  const s = String(val).toUpperCase();
  if (s === "YES" || s === "TRUE" || s === "1") return true;
  if (s === "NO" || s === "FALSE" || s === "0") return false;
  return null;
}

function applyGuestRsvpToForm(
  guest: Guest,
  setters: {
    setAttendingWedding: (v: boolean | null) => void;
    setAttendingBraai: (v: boolean | null) => void;
    setDietary: (v: string) => void;
  }
) {
  setters.setAttendingWedding(
    guest.invited_wedding ? (guest.attending_wedding ?? null) : null
  );
  setters.setAttendingBraai(
    guest.invited_braai ? (guest.attending_braai ?? null) : null
  );
  setters.setDietary(guest.dietary_requirements ?? "");
}

function pick<T>(obj: Record<string, unknown>, ...keys: string[]): T | undefined {
  const norm = (s: string) => s.toLowerCase().replace(/\s/g, "_");
  const k = Object.keys(obj).find(
    (objKey) => keys.some((key) => norm(objKey) === norm(key)) &&
      obj[objKey] !== undefined && obj[objKey] !== null && String(obj[objKey]).trim() !== ""
  );
  return k ? (obj[k] as T) : undefined;
}

function mapInviteGuests(data: InviteApiResponse): Guest[] {
  return data.guests.map((g: Record<string, unknown>) => {
    const paymentVal = g.payment_received ?? g.payment_recieved;
    const weddingRaw = pick<string>(g, "invited_wedding", "invited wedding") ?? g.invited_wedding;
    const braaiRaw = pick<string>(g, "invited_braai", "invited braai") ?? g.invited_braai;
    return {
      guest_id: String(g.guest_id ?? ""),
      name: String(g.full_name ?? ""),
      invited_wedding: parseSheetBool(weddingRaw),
      invited_braai: parseSheetBool(braaiRaw),
      accomodation_required: parseSheetBool(g.accomodation_required ?? g.accommodation_required),
      has_rsvped: Boolean(g.has_rsvped),
      attending_wedding: parseAttendance(g.attending_wedding),
      attending_braai: parseAttendance(g.attending_braai),
      dietary_requirements: String(g.dietary_requirements ?? ""),
      cottage_number: pick<string>(g, "cottage_number", "cottage", "cottage number") ?? undefined,
      amount_owed: pick<string>(g, "amount_owed", "amount", "amount owed") ?? undefined,
      payment_received: paymentVal === true || paymentVal === "TRUE" || String(paymentVal).toUpperCase() === "YES",
    };
  });
}

function shouldShowDietary(
  guest: Guest,
  attendingWedding: boolean | null,
  attendingBraai: boolean | null
): boolean {
  if (!guest.invited_wedding && !guest.invited_braai) return false;

  const weddingAttending = guest.invited_wedding && attendingWedding === true;
  const braaiAttending = guest.invited_braai && attendingBraai === true;
  if (weddingAttending || braaiAttending) return true;

  const weddingDeclined = guest.invited_wedding && attendingWedding === false;
  const braaiDeclined = guest.invited_braai && attendingBraai === false;

  if (guest.invited_wedding && !guest.invited_braai && weddingDeclined) return false;
  if (guest.invited_braai && !guest.invited_wedding && braaiDeclined) return false;
  if (guest.invited_wedding && guest.invited_braai && weddingDeclined && braaiDeclined) return false;

  return true;
}

export default function Rsvp({ inviteToken, inviteData, inviteLoading, inviteError }: RsvpProps) {
  const [guests, setGuests] = useState<Guest[]>([]);
  const [songRequests, setSongRequests] = useState<Array<{ song_title: string; artist?: string }>>([]);
  const [selectedGuest, setSelectedGuest] = useState<Guest | null>(null);
  const [bankingDetails, setBankingDetails] = useState<string>("TBD");
  const [banking, setBanking] = useState<{
    bank_name?: string;
    account_holder?: string;
    account_type?: string;
    account_number?: string;
    branch_code?: string;
  } | null>(null);

  const [attendingWedding, setAttendingWedding] = useState<boolean | null>(null);
  const [attendingBraai, setAttendingBraai] = useState<boolean | null>(null);
  const [dietary, setDietary] = useState("");

  const [songTitle, setSongTitle] = useState("");
  const [songArtist, setSongArtist] = useState("");
  const [songGuestId, setSongGuestId] = useState<string>("");

  const [lockAt, setLockAt] = useState<string | null>(null);
  const [rsvpDeadline, setRsvpDeadline] = useState<string>("");
  const [accommodationPaymentDeadline, setAccommodationPaymentDeadline] = useState<string>("");
  const [braaiDetails, setBraaiDetails] = useState<BraaiDetails | null>(null);
  const [error, setError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [successMessage, setSuccessMessage] = useState<"rsvp" | "song" | null>(null);
  const [isSubmittingRsvp, setIsSubmittingRsvp] = useState(false);
  const [isSubmittingSong, setIsSubmittingSong] = useState(false);

  const isLocked = lockAt ? new Date() > new Date(lockAt) : false;

  useEffect(() => {
    if (!inviteToken) {
      setError("Invalid invitation link.");
      return;
    }
    if (inviteLoading) return;
    if (inviteError) {
      setError(inviteError);
      return;
    }
    if (!inviteData) return;

    const mappedGuests = mapInviteGuests(inviteData);
    setGuests(mappedGuests);
    setLockAt(inviteData.rsvp_lock_at);
    setRsvpDeadline(inviteData.website_info?.site?.rsvp_deadline ?? "");
    setAccommodationPaymentDeadline(
      inviteData.website_info?.site?.accomodation_payment_deadline ?? ""
    );
    setBraaiDetails(inviteData.website_info?.braai_details ?? null);
    setBankingDetails(inviteData.banking_details || "TBD");
    setBanking(inviteData.website_info?.banking ?? null);
    setSongRequests(inviteData.song_requests || []);
    setSongGuestId(mappedGuests[0]?.guest_id ?? "");
    setError("");
  }, [inviteToken, inviteData, inviteLoading, inviteError]);

  const handleGuestSelect = (guest: Guest) => {
    setSubmitError("");
    if (selectedGuest?.guest_id === guest.guest_id) {
      setSelectedGuest(null);
      setAttendingWedding(null);
      setAttendingBraai(null);
      setDietary("");
    } else {
      setSelectedGuest(guest);
      applyGuestRsvpToForm(guest, {
        setAttendingWedding,
        setAttendingBraai,
        setDietary,
      });
    }
  };

  const submit = async () => {
    if (!selectedGuest || !inviteToken || isSubmittingRsvp) return;

    setSubmitError("");
    setIsSubmittingRsvp(true);
    try {
      const res = await fetch(`${API_BASE}/api/rsvp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invite_token: inviteToken,
          guest_id: selectedGuest.guest_id,
          attending_wedding: selectedGuest.invited_wedding ? attendingWedding : null,
          attending_braai: selectedGuest.invited_braai ? attendingBraai : null,
          dietary_requirements: dietary,
        }),
      });

      if (res.ok) {
        setGuests((prev) =>
          prev.map((g) =>
            g.guest_id === selectedGuest.guest_id
              ? {
                  ...g,
                  has_rsvped: true,
                  attending_wedding: selectedGuest.invited_wedding ? attendingWedding : null,
                  attending_braai: selectedGuest.invited_braai ? attendingBraai : null,
                  dietary_requirements: dietary,
                }
              : g
          )
        );
        setSuccessMessage("rsvp");
      } else {
        setSubmitError("Something went wrong saving your RSVP. Please try again.");
      }
    } catch {
      setSubmitError("Something went wrong saving your RSVP. Please try again.");
    } finally {
      setIsSubmittingRsvp(false);
    }
  };

  const submitSongRequest = async () => {
    if (!inviteToken || !songTitle.trim() || !songGuestId || isSubmittingSong) return;

    setSubmitError("");
    setIsSubmittingSong(true);
    try {
      const res = await fetch(`${API_BASE}/api/song-request`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invite_token: inviteToken,
          guest_id: songGuestId,
          song_title: songTitle.trim(),
          artist: songArtist.trim(),
        }),
      });

      if (res.ok) {
        setSongRequests((prev) => [
          ...prev,
          { song_title: songTitle.trim(), artist: songArtist.trim() || undefined },
        ]);
        setSongTitle("");
        setSongArtist("");
        setSuccessMessage("song");
      } else {
        setSubmitError("Something went wrong sending your song request. Please try again.");
      }
    } catch {
      setSubmitError("Something went wrong sending your song request. Please try again.");
    } finally {
      setIsSubmittingSong(false);
    }
  };

  if (!inviteToken) {
    return (
      <div className="text-center py-16" style={{ color: "#8F4930" }}>
        Invalid invitation link.
      </div>
    );
  }

  if (inviteLoading) {
    return (
      <div
        className="text-center py-16 font-light animate-gentle-pulse"
        style={{ color: "#343516" }}
      >
        Loading your invitation…
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-16" style={{ color: "#8F4930" }}>
        {error}
      </div>
    );
  }

  const showDietary =
    selectedGuest &&
    shouldShowDietary(selectedGuest, attendingWedding, attendingBraai);

  const hasVenueAccommodation = (guest: Guest) =>
    Boolean(guest.cottage_number || guest.amount_owed);

  const showDietaryInWedding = (guest: Guest) =>
    Boolean(showDietary && guest.invited_wedding);

  const showDietaryInBraai = (guest: Guest) =>
    Boolean(showDietary && guest.invited_braai && !guest.invited_wedding);

  return (
    <>
      <SectionCard>
      <section>
        <h2
          className="text-2xl font-serif text-center mb-2 animate-fade-in-up flex items-center justify-center gap-2"
          style={{ color: "#343516", animationDelay: "150ms" }}
        >
          <User size={26} style={{ color: "#8F4930" }} strokeWidth={2} />
          Kindly Respond
        </h2>
        {rsvpDeadline && (
          <p
            className="text-center text-sm md:text-base mb-6 font-medium"
            style={{ color: "#8F4930" }}
          >
            Please RSVP by {formatDisplayDate(rsvpDeadline)}
          </p>
        )}
        {!rsvpDeadline && <div className="mb-6" />}

        {isLocked && (
          <div
            className="mb-6 p-4 rounded-xl text-center text-sm shadow-sm glass-subtle"
            style={{ color: "#343516" }}
          >
            RSVPs are now closed.
          </div>
        )}

        {submitError && (
          <div
            role="alert"
            className="mb-6 p-4 rounded-xl text-center text-sm shadow-sm"
            style={{ color: "#8F4930", backgroundColor: "rgba(143, 73, 48, 0.08)" }}
          >
            {submitError}
          </div>
        )}

        <div className="space-y-3">
          {guests.map((guest, idx) => {
            const isExpanded = selectedGuest?.guest_id === guest.guest_id;
            return (
            <div
              key={guest.guest_id}
              className="rounded-lg overflow-hidden animate-fade-in-up"
              style={{ animationDelay: `${Math.min(idx * 80, 300)}ms` }}
            >
              <button
                type="button"
                aria-expanded={isExpanded}
                aria-controls={`guest-panel-${guest.guest_id}`}
                disabled={isLocked}
                onClick={() => !isLocked && handleGuestSelect(guest)}
                className={`rsvp-guest-btn w-full text-left rounded-lg border transition-colors duration-200 shadow-sm ${
                  isLocked ? "cursor-not-allowed opacity-80" : ""
                } ${
                  isExpanded
                    ? "rounded-b-none text-white"
                    : "text-[#343516] hover:border-[#8F4930]/50"
                }`}
                style={
                  isExpanded
                    ? { backgroundColor: "#343516", borderColor: "#343516" }
                    : {
                        background: "rgba(226, 228, 216, 0.6)",
                        backdropFilter: "blur(8px)",
                        WebkitBackdropFilter: "blur(8px)",
                        borderColor: "rgba(52, 53, 22, 0.2)",
                      }
                }
              >
                <span className="flex items-center justify-between gap-3">
                  <span className="flex flex-col items-start gap-0.5 min-w-0 flex-1">
                    <span className="rsvp-guest-name flex items-center gap-2">
                      <User size={17} className="flex-shrink-0 opacity-70" aria-hidden />
                      <span className="truncate">{guest.name}</span>
                    </span>
                    {guest.cottage_number && (
                      <span
                        className={`text-xs font-medium ${isExpanded ? "text-white/90" : ""}`}
                        style={!isExpanded ? { color: "#8F4930" } : undefined}
                      >
                        Cottage {guest.cottage_number}
                      </span>
                    )}
                    {!guest.has_rsvped && !isLocked && (
                      <span
                        className={`text-xs italic ${isExpanded ? "text-white/75" : "opacity-70"}`}
                        style={!isExpanded ? { color: "#8F4930" } : undefined}
                      >
                        Not yet responded
                      </span>
                    )}
                  </span>
                  <span className="flex items-center gap-2 flex-shrink-0">
                    {guest.has_rsvped && (
                      <span
                        className={`flex items-center gap-1 text-xs font-medium ${isExpanded ? "text-white" : ""}`}
                        style={!isExpanded ? { color: "#8F4930" } : undefined}
                      >
                        <Check size={18} strokeWidth={2.5} aria-hidden />
                        <span className="sr-only">RSVP submitted</span>
                        <span aria-hidden className="hidden sm:inline">Responded</span>
                      </span>
                    )}
                    <ChevronDown
                      size={20}
                      strokeWidth={2}
                      aria-hidden
                      className={`flex-shrink-0 opacity-70 transition-transform duration-200 ${
                        isExpanded ? "rotate-180 text-white" : ""
                      }`}
                      style={!isExpanded ? { color: "#8F4930" } : undefined}
                    />
                  </span>
                </span>
              </button>

              {isExpanded && (
                <div
                  id={`guest-panel-${guest.guest_id}`}
                  className="px-3 sm:px-4 pt-3 sm:pt-4 pb-4 rounded-b-lg border border-t-0 space-y-4 animate-expand-in glass-subtle"
                  style={{ borderColor: "#343516" }}
                >
                  {hasVenueAccommodation(guest) && (
                    <EventSection title="Venue accommodation">
                      <VenueAccommodationBlock
                        guest={guest}
                        accommodationPaymentDeadline={accommodationPaymentDeadline}
                        banking={banking}
                        bankingDetails={bankingDetails}
                      />
                    </EventSection>
                  )}

                  {guest.invited_wedding && (
                    <EventSection title="Wedding RSVP">
                      <Toggle
                        label="Wedding"
                        prompt="Will you be attending the wedding?"
                        value={attendingWedding}
                        setValue={setAttendingWedding}
                        disabled={isLocked}
                      />

                      {showDietaryInWedding(guest) && (
                        <DietaryField
                          guestId={guest.guest_id}
                          dietary={dietary}
                          setDietary={setDietary}
                          disabled={isLocked}
                        />
                      )}
                    </EventSection>
                  )}

                  {guest.invited_braai && (
                    <EventSection title="BRAAI RSVP">
                      {braaiDetails && hasBraaiContent(braaiDetails) && (
                        <div className="modal-card">
                          <BraaiDetailsPanel details={braaiDetails} />
                        </div>
                      )}

                      <Toggle
                        label="Braai"
                        prompt="Will you be attending the braai?"
                        value={attendingBraai}
                        setValue={setAttendingBraai}
                        disabled={isLocked}
                      />

                      {showDietaryInBraai(guest) && (
                        <DietaryField
                          guestId={guest.guest_id}
                          dietary={dietary}
                          setDietary={setDietary}
                          disabled={isLocked}
                        />
                      )}
                    </EventSection>
                  )}

                  {!guest.invited_wedding && !guest.invited_braai && !hasVenueAccommodation(guest) && (
                    <p className="text-sm text-center" style={{ color: "#8F4930" }}>
                      No RSVP is required for this guest.
                    </p>
                  )}

                  {(guest.invited_wedding || guest.invited_braai) && (
                  <button
                    type="button"
                    disabled={isLocked || isSubmittingRsvp}
                    onClick={submit}
                    className={`rsvp-primary-btn ${
                      isLocked || isSubmittingRsvp ? "rsvp-primary-btn--disabled" : "rsvp-primary-btn--active"
                    }`}
                  >
                    {isLocked ? "RSVP Closed" : isSubmittingRsvp ? "Saving…" : "Save RSVP"}
                  </button>
                  )}
                </div>
              )}
            </div>
          );
          })}
        </div>

        <div
          className="my-8 border-t"
          style={{ borderColor: "rgba(52, 53, 22, 0.12)" }}
          aria-hidden
        />

        <section>
        <h3 className="text-lg font-serif text-center mb-4 flex items-center justify-center gap-2" style={{ color: "#343516" }}>
          <Music size={20} style={{ color: "#8F4930" }} strokeWidth={2} />
          Song Requests
        </h3>

        {songRequests.length > 0 && (
          <div className="mb-6">
            <p className="text-sm mb-3" style={{ color: "#8F4930" }}>
              Your requests:
            </p>
            <SongRequestList requests={songRequests} />
          </div>
        )}

        <div className="space-y-3">
          <label htmlFor="song-guest" className="block text-sm font-medium flex items-center gap-2" style={{ color: "#343516" }}>
            <Music size={16} style={{ color: "#8F4930" }} strokeWidth={2} />
            Add a song
          </label>
          <select
            id="song-guest"
            value={songGuestId}
            onChange={(e) => setSongGuestId(e.target.value)}
            className="rsvp-field text-sm"
          >
            {guests.map((g) => (
              <option key={g.guest_id} value={g.guest_id}>
                {g.name}
              </option>
            ))}
          </select>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              placeholder="Song title"
              value={songTitle}
              onChange={(e) => setSongTitle(e.target.value)}
              className="rsvp-field text-sm sm:flex-1"
            />
            <input
              type="text"
              placeholder="Artist (optional)"
              value={songArtist}
              onChange={(e) => setSongArtist(e.target.value)}
              className="rsvp-field text-sm sm:flex-1"
            />
          </div>
          <button
            type="button"
            disabled={!songTitle.trim() || isSubmittingSong}
            onClick={submitSongRequest}
            className="rsvp-secondary-btn btn-song-request disabled:opacity-50"
          >
            {isSubmittingSong ? "Sending…" : "Add song request"}
          </button>
        </div>
        </section>
      </section>
      </SectionCard>

      <InfoModal
        open={successMessage !== null}
        onClose={() => setSuccessMessage(null)}
        title="Thank you!"
        size="sm"
        align="center"
        ariaLive="polite"
      >
        <div className="modal-success-icon">
          <CircleCheck size={44} strokeWidth={2} />
        </div>
        <p className="modal-prose">
          {successMessage === "rsvp"
            ? "Your response has been sent. We look forward to celebrating with you."
            : "Your song request has been sent. We can't wait to hear it!"}
        </p>
      </InfoModal>
    </>
  );
}

const ITEMS_PER_PAGE = 3;

function EventSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="rsvp-section space-y-4">
      <h4 className="rsvp-section-title">{title}</h4>
      <div className="space-y-4">{children}</div>
    </div>
  );
}

function DietaryField({
  guestId,
  dietary,
  setDietary,
  disabled,
}: {
  guestId: string;
  dietary: string;
  setDietary: (v: string) => void;
  disabled: boolean;
}) {
  return (
    <div>
      <label
        htmlFor={`dietary-${guestId}`}
        className="block mb-2 text-sm font-medium flex items-center gap-2"
        style={{ color: "#343516" }}
      >
        <UtensilsCrossed size={16} style={{ color: "#8F4930" }} strokeWidth={2} />
        Dietary requirements
      </label>
      <textarea
        id={`dietary-${guestId}`}
        disabled={disabled}
        value={dietary}
        onChange={(e) => setDietary(e.target.value)}
        placeholder="Allergies, preferences, etc."
        className="rsvp-field rsvp-field--textarea text-sm disabled:opacity-60"
      />
    </div>
  );
}

function VenueAccommodationBlock({
  guest,
  accommodationPaymentDeadline,
  banking,
  bankingDetails,
}: {
  guest: Guest;
  accommodationPaymentDeadline: string;
  banking: {
    bank_name?: string;
    account_holder?: string;
    account_type?: string;
    account_number?: string;
    branch_code?: string;
  } | null;
  bankingDetails: string;
}) {
  return (
    <div className="p-3 rounded-xl text-sm space-y-2 glass">
      <p className="font-medium flex items-center gap-2" style={{ color: "#343516" }}>
        <Building2 size={16} style={{ color: "#8F4930" }} strokeWidth={2} />
        {guest.cottage_number ? `Cottage ${guest.cottage_number}` : "Venue accommodation"}
      </p>
      {guest.amount_owed && (
        <p className="flex items-center gap-2" style={{ color: "#8F4930" }}>
          <Banknote size={14} strokeWidth={2} />
          Amount due: ZAR {guest.amount_owed}
        </p>
      )}
      {accommodationPaymentDeadline && (
        <p className="text-xs font-medium" style={{ color: "#343516" }}>
          Payment due by {formatDisplayDate(accommodationPaymentDeadline)}
        </p>
      )}
      <p
        className="flex items-center gap-2 text-xs font-medium"
        style={{ color: guest.payment_received ? "#22c55e" : "#8F4930" }}
      >
        {guest.payment_received ? (
          <>
            <CircleCheck size={14} strokeWidth={2} />
            Payment received
          </>
        ) : (
          <>Payment pending</>
        )}
      </p>
      <div className="space-y-1.5 pt-1 border-t border-[#343516]/20">
        <p className="text-xs font-semibold flex items-center gap-2" style={{ color: "#343516" }}>
          <CreditCard size={12} style={{ color: "#8F4930" }} strokeWidth={2} />
          Banking details
        </p>
        {banking &&
        banking.bank_name &&
        banking.bank_name !== "TBD" &&
        banking.account_holder &&
        banking.account_holder !== "TBD" &&
        banking.account_number &&
        banking.account_number !== "TBD" ? (
          <div className="text-xs space-y-1" style={{ color: "#343516" }}>
            <p>Bank: {banking.bank_name}</p>
            <p>Account holder: {banking.account_holder}</p>
            {banking.account_type && banking.account_type !== "TBD" && (
              <p>Account type: {banking.account_type}</p>
            )}
            <p>Account number: {banking.account_number}</p>
            {banking.branch_code && banking.branch_code !== "TBD" && (
              <p>Branch code: {banking.branch_code}</p>
            )}
          </div>
        ) : (
          <p className="text-xs opacity-90" style={{ color: "#343516" }}>
            {bankingDetails === "TBD"
              ? "Banking details to be confirmed."
              : bankingDetails}
          </p>
        )}
      </div>
    </div>
  );
}

function SongRequestList({ requests }: { requests: Array<{ song_title: string; artist?: string }> }) {
  const [page, setPage] = useState(0);
  const totalPages = Math.ceil(requests.length / ITEMS_PER_PAGE);
  const start = page * ITEMS_PER_PAGE;
  const visible = requests.slice(start, start + ITEMS_PER_PAGE);

  return (
    <div>
      <ul className="space-y-2">
        {visible.map((r, i) => (
          <li
            key={`${r.song_title}-${r.artist ?? ""}-${start + i}`}
            className="flex items-center gap-2 py-2 px-3 rounded-xl glass-subtle"
          >
            <Music size={14} className="flex-shrink-0" style={{ color: "#8F4930" }} strokeWidth={2} />
            <span className="text-sm font-medium" style={{ color: "#343516" }}>
              {r.song_title}
              {r.artist && (
                <span className="font-normal opacity-80"> · {r.artist}</span>
              )}
            </span>
          </li>
        ))}
      </ul>
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 mt-3">
          <button
            type="button"
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            disabled={page === 0}
            aria-label="Previous"
            className="w-8 h-8 rounded-full flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed glass-subtle"
            style={{ color: "#343516" }}
          >
            <ChevronLeft size={16} strokeWidth={2} />
          </button>
          <span className="text-sm" style={{ color: "#8F4930" }}>
            {page + 1} of {totalPages}
          </span>
          <button
            type="button"
            onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
            disabled={page >= totalPages - 1}
            aria-label="Next"
            className="w-8 h-8 rounded-full flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed glass-subtle"
            style={{ color: "#343516" }}
          >
            <ChevronRight size={16} strokeWidth={2} />
          </button>
        </div>
      )}
    </div>
  );
}

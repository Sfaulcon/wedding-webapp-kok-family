import { useEffect, useState } from "react";
import { Routes, Route, useParams } from "react-router-dom";
import BackgroundCollage from "./components/BackgroundCollage";
import Letter from "./components/Letter";
import Header from "./components/Header";
import WelcomeSection from "./components/WelcomeSection";
import InviteInfo from "./components/InviteInfo";
import StoryTimeline from "./components/StoryTimeline";
import Rsvp from "./components/Rsvp";
import SectionCard from "./components/SectionCard";
import SectionDivider from "./components/SectionDivider";
import WebsiteInfoSkeleton from "./components/WebsiteInfoSkeleton";
import type { AccommodationOption } from "./components/AccommodationCards";
import { API_BASE } from "./config";

export type SiteSettings = {
  venue_name: string;
  venue_address: string;
  maps_url: string;
  wedding_time: string;
  rsvp_deadline: string;
  welcome_message: string;
  accomodation_payment_deadline: string;
};

export type BraaiDetails = {
  date: string;
  time: string;
  location: string;
  notes: string;
};

export type WebsiteInfo = {
  food_options: { starters: string[]; mains: string[]; desserts: string[] };
  story: Array<{ id: string; date: string; title: string; description: string }>;
  service_program: Array<{ order_num: number; time: string; title: string; notes: string }>;
  additional_information: Array<{ id: number; title: string; note: string }>;
  site: SiteSettings;
  braai_details: BraaiDetails;
  banking: {
    bank_name: string;
    account_holder: string;
    account_type: string;
    account_number: string;
    branch_code: string;
    formatted: string;
  };
};

export type InviteApiResponse = {
  group_name: string;
  guests: Array<Record<string, unknown>>;
  accommodation_options: Array<Record<string, unknown>>;
  banking_details: string;
  song_requests: Array<{ song_title: string; artist?: string; guest_id?: string }>;
  website_info: WebsiteInfo;
  rsvp_lock_at: string | null;
};

export const defaultWebsiteInfo: WebsiteInfo = {
  food_options: { starters: [], mains: [], desserts: [] },
  story: [],
  service_program: [],
  additional_information: [],
  site: {
    venue_name: "",
    venue_address: "",
    maps_url: "",
    wedding_time: "",
    rsvp_deadline: "",
    welcome_message: "",
    accomodation_payment_deadline: "",
  },
  braai_details: { date: "", time: "", location: "", notes: "" },
  banking: {
    bank_name: "TBD",
    account_holder: "TBD",
    account_type: "TBD",
    account_number: "TBD",
    branch_code: "TBD",
    formatted: "TBD",
  },
};

function AppWithInvite() {
  const { token } = useParams<{ token: string }>();
  const [websiteInfo, setWebsiteInfo] = useState<WebsiteInfo | null>(null);
  const [inviteData, setInviteData] = useState<InviteApiResponse | null>(null);
  const [infoLoading, setInfoLoading] = useState(true);
  const [inviteError, setInviteError] = useState("");

  const legacyCode =
    !token && typeof window !== "undefined"
      ? new URLSearchParams(window.location.search).get("code")
      : null;
  const inviteToken = token ?? legacyCode ?? null;

  useEffect(() => {
    setInfoLoading(true);
    setInviteError("");
    setInviteData(null);

    if (inviteToken) {
      fetch(`${API_BASE}/api/invite/${inviteToken}`)
        .then((res) => {
          if (!res.ok) throw new Error("not_found");
          return res.json() as Promise<InviteApiResponse>;
        })
        .then((data) => {
          setWebsiteInfo(data.website_info ?? defaultWebsiteInfo);
          setInviteData(data);
        })
        .catch(() => {
          setWebsiteInfo(defaultWebsiteInfo);
          setInviteError("We couldn't find your invitation.");
        })
        .finally(() => setInfoLoading(false));
      return;
    }

    fetch(`${API_BASE}/api/website-info`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => setWebsiteInfo(data ?? defaultWebsiteInfo))
      .catch(() => setWebsiteInfo(defaultWebsiteInfo))
      .finally(() => setInfoLoading(false));
  }, [inviteToken]);

  const info = websiteInfo ?? defaultWebsiteInfo;
  const hasStory = info.story.length > 0;
  const showWelcome =
    info.site.welcome_message || info.site.venue_name || info.site.venue_address;
  const accommodationOptions = (inviteData?.accommodation_options ?? []) as AccommodationOption[];
  const showAccommodation = Boolean(
    inviteData?.guests.some((g) => g.accomodation_required === "TRUE") &&
      accommodationOptions.length > 0
  );

  return (
    <div className="min-h-screen py-8 md:py-12">
      <BackgroundCollage />
      <Letter>
        {infoLoading ? (
          <WebsiteInfoSkeleton />
        ) : (
          <>
            <Header weddingTime={info.site.wedding_time || undefined} />
            <SectionDivider />
            {showWelcome && (
              <SectionCard>
                <WelcomeSection site={info.site} showGreeting={!!inviteToken} />
              </SectionCard>
            )}
            <SectionDivider />
            <SectionCard>
              <InviteInfo
                websiteInfo={info}
                accommodationOptions={accommodationOptions}
                showAccommodation={showAccommodation}
              />
            </SectionCard>
            {hasStory && (
              <>
                <SectionDivider />
                <SectionCard>
                  <StoryTimeline story={info.story} />
                </SectionCard>
              </>
            )}
            <SectionDivider />
            <Rsvp
              inviteToken={inviteToken}
              inviteData={inviteData}
              inviteLoading={infoLoading && Boolean(inviteToken)}
              inviteError={inviteError}
            />
          </>
        )}
      </Letter>
    </div>
  );
}

const App: React.FC = () => {
  return (
    <Routes>
      <Route path="/invite/:token" element={<AppWithInvite />} />
      <Route path="/" element={<AppWithInvite />} />
    </Routes>
  );
};

export default App;

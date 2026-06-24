import { MapPin, ExternalLink } from "lucide-react";
import type { SiteSettings } from "../App";

type WelcomeSectionProps = {
  site: SiteSettings;
  showGreeting?: boolean;
};

function mapsEmbedSrc(site: SiteSettings): string | null {
  const address = site.venue_address?.trim();
  if (!address) return null;
  return `https://maps.google.com/maps?q=${encodeURIComponent(address)}&t=&z=14&ie=UTF8&iwloc=&output=embed`;
}

const WelcomeSection: React.FC<WelcomeSectionProps> = ({ site, showGreeting }) => {
  const hasWelcome = Boolean(site.welcome_message?.trim());
  const hasLocation = Boolean(site.venue_name || site.venue_address);
  const embedSrc = mapsEmbedSrc(site);
  const mapsHref = site.maps_url?.trim() || undefined;

  if (!hasWelcome && !hasLocation) return null;

  return (
    <section className="animate-fade-in-up">
      <div className="rounded-xl glass-subtle overflow-hidden">
        {(hasWelcome || showGreeting) && (
          <div className="px-6 pt-6 pb-5 text-center space-y-4 border-b" style={{ borderColor: "rgba(52, 53, 22, 0.08)" }}>
            <h2
              className="text-2xl md:text-3xl font-serif tracking-wide"
              style={{ color: "#8F4930" }}
            >
              Welcome
            </h2>
            {hasWelcome && (
              <p
                className="text-sm md:text-base leading-relaxed whitespace-pre-line max-w-md mx-auto"
                style={{ color: "#343516" }}
              >
                {site.welcome_message}
              </p>
            )}
          </div>
        )}

        {hasLocation && (
          <>
            <div className="px-6 py-5 space-y-2 text-center">
              <h3
                className="text-lg md:text-xl font-serif uppercase tracking-[0.2em] flex items-center justify-center gap-2"
                style={{ color: "#343516" }}
              >
                <MapPin size={20} style={{ color: "#8F4930" }} strokeWidth={2} />
                Wedding Venue
              </h3>
              <div className="text-sm md:text-base leading-relaxed space-y-1" style={{ color: "#343516" }}>
                {site.venue_name && <p className="font-medium">{site.venue_name}</p>}
                {site.venue_address && <p className="opacity-90">{site.venue_address}</p>}
                {mapsHref && (
                  <a
                    href={mapsHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 mt-2 text-sm font-medium hover:opacity-80 transition-opacity"
                    style={{ color: "#8F4930" }}
                  >
                    <ExternalLink size={14} strokeWidth={2} />
                    Open in Google Maps
                  </a>
                )}
              </div>
            </div>
            {embedSrc && (
              <div className="border-t" style={{ borderColor: "rgba(52, 53, 22, 0.1)" }}>
                <iframe
                  title="Wedding venue map"
                  src={embedSrc}
                  className="w-full h-48 md:h-56 border-0"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  allowFullScreen
                />
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
};

export default WelcomeSection;

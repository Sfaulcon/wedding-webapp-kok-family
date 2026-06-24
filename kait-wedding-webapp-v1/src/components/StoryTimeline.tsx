import { useState } from "react";
import { BookOpen } from "lucide-react";
import InfoModal from "./InfoModal";

type TimelineEntry = {
  id: string;
  date: string;
  title: string;
  description: string;
};

type StoryTimelineProps = {
  story: TimelineEntry[];
};

const VIEW_WIDTH = 520;
const VIEW_HEIGHT = 100;

function getPointPositions(count: number): Array<{ x: number; y: number }> {
  if (count <= 0) return [];
  if (count === 1) return [{ x: 260, y: 50 }];
  const points: Array<{ x: number; y: number }> = [];
  const stepX = 440 / (count - 1);
  for (let i = 0; i < count; i++) {
    const x = 40 + i * stepX;
    const y = i % 2 === 0 ? 30 : 70;
    points.push({ x, y });
  }
  return points;
}

function getPathD(positions: Array<{ x: number; y: number }>): string {
  if (positions.length === 0) return "";
  return positions.map((p, i) => (i === 0 ? `M ${p.x} ${p.y}` : `L ${p.x} ${p.y}`)).join(" ");
}

const StoryTimeline: React.FC<StoryTimelineProps> = ({ story }) => {
  const [selectedEntry, setSelectedEntry] = useState<TimelineEntry | null>(null);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const entries = story.length > 0 ? story : [];
  const pointPositions = getPointPositions(entries.length);
  const pathD = getPathD(pointPositions);

  if (entries.length === 0) return null;

  return (
    <section className="pb-4">
      <h3 className="text-xl font-serif text-center mb-6 flex items-center justify-center gap-2" style={{ color: "#343516" }}>
        <BookOpen size={22} style={{ color: "#8F4930" }} strokeWidth={2} />
        Our Story
      </h3>

      <div
        className="relative w-full max-w-2xl mx-auto px-4"
        style={{ aspectRatio: `${VIEW_WIDTH} / ${VIEW_HEIGHT}` }}
      >
        <svg
          viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
          className="absolute inset-0 w-full h-full block"
          aria-hidden
        >
          <path
            d={pathD}
            fill="none"
            stroke="rgba(52, 53, 22, 0.35)"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray="6 8"
          />
        </svg>
        <div className="absolute inset-0 pointer-events-none">
          <div className="relative w-full h-full pointer-events-auto">
            {entries.map((entry, i) => {
              const pos = pointPositions[i];
              if (!pos) return null;
              const xPct = (pos.x / VIEW_WIDTH) * 100;
              const yPct = (pos.y / VIEW_HEIGHT) * 100;
              const isHovered = hoveredIndex === i;

              return (
                <div
                  key={entry.id}
                  className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-auto flex flex-col items-center"
                  style={{ left: `${xPct}%`, top: `${yPct}%` }}
                >
                  <button
                    type="button"
                    className="timeline-point relative w-10 h-10 rounded-full cursor-pointer flex items-center justify-center focus:outline-none focus:ring-2 focus:ring-[#8F4930]/50 focus:ring-offset-2 transition-all duration-200 hover:scale-95"
                    style={{
                      backgroundColor: "#E2E4D8",
                      border: "2px solid rgba(143, 73, 48, 0.5)",
                    }}
                    onClick={() => setSelectedEntry(entry)}
                    onMouseEnter={() => setHoveredIndex(i)}
                    onMouseLeave={() => setHoveredIndex(null)}
                    aria-label={`${entry.date}: ${entry.title}. Tap to read more.`}
                  >
                    <span className="text-[10px] font-medium hidden sm:inline" style={{ color: "#343516" }}>
                      {entry.date}
                    </span>
                    <span className="text-[10px] font-medium sm:hidden" style={{ color: "#343516" }}>
                      {i + 1}
                    </span>
                    {isHovered && (
                      <span
                        className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-2 rounded-lg text-left whitespace-nowrap pointer-events-none z-10 animate-fade-in hidden sm:block"
                        style={{
                          backgroundColor: "#CCB89D",
                          border: "1px solid rgba(52, 53, 22, 0.2)",
                          boxShadow: "0 4px 12px rgba(52, 53, 22, 0.15)",
                          color: "#343516",
                        }}
                      >
                        <span className="text-xs font-semibold block" style={{ color: "#8F4930" }}>
                          {entry.date}
                        </span>
                        <span className="text-sm font-medium block">{entry.title}</span>
                        <span className="text-xs opacity-80 mt-1 block" style={{ color: "#343516" }}>
                          Click to read more
                        </span>
                      </span>
                    )}
                  </button>
                  <div className="mt-2 text-center max-w-[5.5rem] sm:hidden pointer-events-none">
                    <p className="text-[10px] font-semibold leading-tight" style={{ color: "#8F4930" }}>
                      {entry.date}
                    </p>
                    <p className="text-[10px] font-medium leading-tight line-clamp-2" style={{ color: "#343516" }}>
                      {entry.title}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <InfoModal
        open={selectedEntry !== null}
        onClose={() => setSelectedEntry(null)}
        title={selectedEntry?.title ?? ""}
        subtitle={selectedEntry?.date}
        icon={<BookOpen size={20} strokeWidth={2} />}
        align="center"
        ariaLabelledBy="timeline-lightbox-title"
      >
        {selectedEntry && <p className="modal-prose">{selectedEntry.description}</p>}
      </InfoModal>
    </section>
  );
};

export default StoryTimeline;

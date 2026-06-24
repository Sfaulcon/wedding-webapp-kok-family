const pulse = "animate-gentle-pulse rounded-lg";

const WebsiteInfoSkeleton: React.FC = () => (
  <div className="space-y-6" aria-busy="true" aria-label="Loading wedding details">
    <div className="text-center space-y-3 pb-2">
      <div className={`h-10 w-64 mx-auto ${pulse}`} style={{ backgroundColor: "rgba(52, 53, 22, 0.08)" }} />
      <div className={`h-5 w-48 mx-auto ${pulse}`} style={{ backgroundColor: "rgba(143, 73, 48, 0.12)" }} />
      <div className={`h-16 w-56 mx-auto ${pulse}`} style={{ backgroundColor: "rgba(52, 53, 22, 0.06)" }} />
    </div>
    <div className={`h-32 w-full ${pulse}`} style={{ backgroundColor: "rgba(52, 53, 22, 0.06)" }} />
    <div className="space-y-3">
      <div className={`h-14 w-full ${pulse}`} style={{ backgroundColor: "rgba(52, 53, 22, 0.06)" }} />
      <div className={`h-14 w-full ${pulse}`} style={{ backgroundColor: "rgba(52, 53, 22, 0.06)" }} />
      <div className={`h-14 w-full ${pulse}`} style={{ backgroundColor: "rgba(52, 53, 22, 0.06)" }} />
    </div>
    <div className={`h-24 w-full ${pulse}`} style={{ backgroundColor: "rgba(52, 53, 22, 0.06)" }} />
  </div>
);

export default WebsiteInfoSkeleton;

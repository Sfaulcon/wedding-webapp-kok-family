import Countdown from "./Countdown";

type HeaderProps = {
  weddingTime?: string;
};

const Header: React.FC<HeaderProps> = ({ weddingTime }) => {
  const dateLine = weddingTime ? `12 December 2026 · ${weddingTime}` : "12 December 2026";

  return (
    <header className="text-center pb-6">
      <h1
        className="text-4xl md:text-5xl font-serif tracking-wide"
        style={{ color: "#343516" }}
      >
        Francois & Kaitlyn
      </h1>
      <p
        className="text-xl md:text-2xl mt-4 font-medium tracking-wide"
        style={{ color: "#B85A38" }}
      >
        {dateLine}
      </p>
      <Countdown targetDate="2026-12-12T00:00:00" />
    </header>
  );
};

export default Header;

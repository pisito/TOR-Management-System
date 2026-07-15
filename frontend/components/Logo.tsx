// Placeholder brand mark — swap the SVG for a real asset when available.
export default function Logo({ size = 40 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      role="img"
      aria-label="TOR-System logo"
      className="shrink-0"
    >
      <rect x="2" y="2" width="44" height="44" rx="12" fill="#4f46e5" />
      <path
        d="M14 17h20M24 17v16"
        stroke="#fff"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <circle cx="24" cy="33" r="2.6" fill="#c7d2fe" />
    </svg>
  );
}

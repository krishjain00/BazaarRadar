type StorefrontLogoProps = {
  size?: number;
};

const AWNING_PATH =
  "M12.5 8 Q10.5 8 9.7 9.8 L5 20.5 A3.8 3.4 0 0 0 12.6 20.5 A3.8 3.4 0 0 0 20.2 20.5 A3.8 3.4 0 0 0 27.8 20.5 A3.8 3.4 0 0 0 35.4 20.5 A3.8 3.4 0 0 0 43 20.5 L38.3 9.8 Q37.5 8 35.5 8 Z";

export default function StorefrontLogo({
  size = 40,
}: StorefrontLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="BazaarRadar"
    >
      {/* Shop body (clean white, rounded bottom corners) */}
      <path
        d="M9.5 20 V37 Q9.5 40 12.5 40 H35.5 Q38.5 40 38.5 37 V20 Z"
        fill="#FFFFFF"
        stroke="#086E34"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />

      {/* Awning green base */}
      <path d={AWNING_PATH} fill="#20A458" />

      {/* Awning light-mint stripes */}
      <path
        d="M15.9 8 L12.6 20.5 A3.8 3.4 0 0 0 20.2 20.5 L21.3 8 Z"
        fill="#E3F6EB"
      />
      <path
        d="M26.7 8 L27.8 20.5 A3.8 3.4 0 0 0 35.4 20.5 L32.1 8 Z"
        fill="#E3F6EB"
      />

      {/* Awning outer border */}
      <path
        d={AWNING_PATH}
        stroke="#086E34"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}
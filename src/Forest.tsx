import { memo } from "react";
// Deterministic ink silhouettes for the opening spread.
export const Forest = memo(function Forest() {
  let state = 758;
  const rnd = () => (state = (state * 16807) % 2147483647) / 2147483647;
  const pine = (n: number) => {
    let d = "M-1 0L0-100L1 0Z";
    for (let j = 0; j < 26; j++) {
      const y = -98 + j * 3.15,
        w = (1 + j * 0.48) * (0.8 + 0.45 * rnd());
      for (const side of [1, -1]) {
        d += `M0 ${y} l${w * side * 0.65} ${4 + rnd() * 4} l${-w * side * 0.14} -1 l${w * side * 0.52} ${2 + rnd() * 3} l${-w * side * 0.37} -1 l${w * side * 0.08} 1.5 L0 ${y + 6 + rnd() * 5}Z`;
      }
    }
    return <path id={"p" + n} key={n} d={d} />;
  };
  const ridge = (
    layer: number,
    color: string,
    width: number,
    base: number,
    height: number,
    depth: number,
    flip = false,
  ) => {
    const edge = (x: number) =>
      base +
      depth * (1 - Math.pow((width - x) / width, 1.45)) +
      12 * Math.sin(x / 44 + layer) +
      5 * Math.cos(x / 20 + layer);
    const land = Array.from({ length: 101 }, (_, i) =>
      [(i * width) / 100, edge((i * width) / 100) + rnd() * 6].join(","),
    ).join(" ");
    return (
      <g transform={flip ? "translate(1600 0) scale(-1 1)" : ""} fill={color}>
        <polygon
          points={
            "0," +
            (base + depth + 34) +
            " " +
            land +
            " " +
            (width + 33) +
            "," +
            (base + depth + 34)
          }
        />
        {Array.from({ length: Math.ceil((width * 7) / height) }, (_, i) => {
          const x = (i * height) / 7,
            h =
              height *
              (0.28 + 0.72 * rnd()) *
              Math.min(1, ((width - x) / width) * 2 + 0.08);
          return (
            <use
              key={i}
              href={"#p" + (i % 4)}
              transform={`translate(${x} ${edge(x) + h * 0.2 + 6}) scale(${h / 100})`}
            />
          );
        })}
      </g>
    );
  };
  return (
    <svg
      className="forest"
      viewBox="0 0 1600 880"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="dusk" x2="0" y2="1">
          <stop stopColor="#151815" />
          <stop offset=".38" stopColor="#202b26" />
          <stop offset=".71" stopColor="#556453" />
          <stop offset=".8" stopColor="#303b34" />
          <stop offset="1" stopColor="#151815" />
        </linearGradient>
        <linearGradient id="lake" x2="0" y2="1">
          <stop stopColor="#48584c" />
          <stop offset="1" stopColor="#161b18" />
        </linearGradient>
        <linearGradient id="fade" x2="0" y2="1">
          <stop offset=".72" stopColor="#151815" stopOpacity="0" />
          <stop offset="1" stopColor="#151815" />
        </linearGradient>
        <radialGradient id="shade">
          <stop stopColor="#101510" stopOpacity=".62" />
          <stop offset="1" stopColor="#151815" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="glint">
          <stop stopColor="#d4c9a2" stopOpacity=".18" />
          <stop offset="1" stopColor="#d4c9a2" stopOpacity="0" />
        </radialGradient>
        {[0, 1, 2, 3].map(pine)}
      </defs>
      <rect width="1600" height="880" fill="url(#dusk)" />
      {Array.from({ length: 170 }, (_, i) => (
        <circle
          key={i}
          fill="#e4dfd6"
          opacity={rnd() * 0.48 + 0.06}
          cx={rnd() * 1600}
          cy={rnd() * 470}
          r={rnd() * 1.18 + 0.3}
        />
      ))}
      <circle cx="1232" cy="227" r="204" fill="url(#glint)" />
      <path
        className="moon"
        fill="#d1cbb1"
        d="M1243 197a30 30 0 1 0 19 43a27 27 0 0 1-19-43"
      />
      <path
        fill="#3a493e"
        d="M0 330L170 433 255 414 370 481 440 477 660 568 752 580 870 550 940 554 1100 494 1160 505 1320 439 1380 445 1600 370V700H0Z"
      />
      {ridge(2, "#334337", 947, 405, 41, 209)}
      {ridge(4, "#2e4036", 868, 384, 46, 249, true)}
      {ridge(1, "#27392f", 639, 417, 87, 209)}
      {ridge(3, "#22332b", 585, 420, 107, 213, true)}
      <rect y="659" width="1600" height="221" fill="url(#lake)" />
      {Array.from({ length: 220 }, (_, i) => (
        <rect
          key={i}
          fill="#c4c4a3"
          opacity={rnd() * 0.16}
          x={rnd() * 1600}
          y={660 + rnd() * 197}
          width={10 + rnd() * 134}
          height={rnd() * 1.6}
        />
      ))}
      {ridge(0, "#1b2c24", 540, 436, 165, 224)}
      {ridge(4, "#17271f", 472, 470, 211, 198, true)}
      <path
        fill="#15211a"
        d="M0 560L342 681 598 697 363 734 0 821ZM1600 623L1268 689 1050 711 1412 756 1600 854Z"
      />
      {ridge(2, "#101c17", 362, 524, 327, 217)}
      {ridge(1, "#101b16", 334, 455, 312, 308, true)}
      <path
        fill="#101b16"
        d="M0 680L470 801 848 880H0ZM1600 686L1100 835 770 880H1600Z"
      />
      <ellipse cx="800" cy="406" rx="557" ry="486" fill="url(#shade)" />
      <rect width="1600" height="880" fill="url(#fade)" />
    </svg>
  );
});

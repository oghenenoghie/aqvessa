const particles = Array.from({ length: 64 }, (_, index) => {
  const angle = index * 2.399963;
  const radius = 92 + ((index * 37) % 150);
  return {
    x: 250 + Math.cos(angle) * radius,
    y: 220 + Math.sin(angle) * radius * 0.72,
    r: index % 9 === 0 ? 2.2 : index % 4 === 0 ? 1.5 : 0.85,
    delay: (index % 13) * -0.7,
    duration: 5 + (index % 7),
  };
});

export function FrontierCore() {
  return (
    <div className="frontier-core-stage" aria-label="AQVESSA Intelligence Core: a luminous green digital sphere surrounded by orbiting particles and orbital rings">
      <div className="core-coordinate core-coordinate-top"><span>CORE / 001</span><span>ACTIVE SYSTEMS</span></div>
      <div className="core-particle-field" aria-hidden="true">
        {particles.map((particle, index) => (
          <span key={index} className="core-particle" style={{
            left: `${particle.x / 5}%`, top: `${particle.y / 4.4}%`,
            width: particle.r, height: particle.r,
            animationDelay: `${particle.delay}s`, animationDuration: `${particle.duration}s`,
          }} />
        ))}
      </div>
      <div className="core-orbit core-orbit-one" aria-hidden="true"><i /></div>
      <div className="core-orbit core-orbit-two" aria-hidden="true"><i /></div>
      <div className="core-orbit core-orbit-three" aria-hidden="true" />
      <div className="core-energy-halo" aria-hidden="true" />
      <svg className="core-object" viewBox="0 0 500 440" role="img" aria-labelledby="core-title">
        <title id="core-title">The AQVESSA Intelligence Core</title>
        <defs>
          <radialGradient id="core-glass" cx="34%" cy="25%" r="76%">
            <stop offset="0" stopColor="#f1ffd5" stopOpacity=".96" />
            <stop offset=".22" stopColor="#b7ff62" stopOpacity=".92" />
            <stop offset=".55" stopColor="#4b8d2c" stopOpacity=".82" />
            <stop offset=".82" stopColor="#16351d" stopOpacity=".96" />
            <stop offset="1" stopColor="#08150d" />
          </radialGradient>
          <linearGradient id="core-facet" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#efffcf" stopOpacity=".9" />
            <stop offset=".48" stopColor="#b7ff62" stopOpacity=".22" />
            <stop offset="1" stopColor="#d8ffad" stopOpacity=".04" />
          </linearGradient>
          <filter id="core-blur"><feGaussianBlur stdDeviation="16" /></filter>
          <clipPath id="core-clip"><path d="M250 65 C324 62 393 122 397 205 C403 292 332 356 251 359 C166 362 101 302 102 216 C103 130 164 69 250 65Z" /></clipPath>
        </defs>
        <ellipse cx="250" cy="222" rx="170" ry="158" fill="#b7ff62" opacity=".12" filter="url(#core-blur)" />
        <g className="core-sphere">
          <path d="M250 65 C324 62 393 122 397 205 C403 292 332 356 251 359 C166 362 101 302 102 216 C103 130 164 69 250 65Z" fill="url(#core-glass)" stroke="#d9ffae" strokeOpacity=".65" strokeWidth="2" />
          <g clipPath="url(#core-clip)">
            <path d="M70 160 190 76 257 124 220 203 120 232Z" fill="url(#core-facet)" opacity=".75" />
            <path d="m190 76 136 5 71 110-140-25-43-42Z" fill="#d7ff9b" opacity=".23" />
            <path d="m120 232 100-29 82 71-44 99-117-26Z" fill="#0b2412" opacity=".48" />
            <path d="m220 203 37-79 140 67-95 83Z" fill="#b7ff62" opacity=".3" />
            <path d="m190 76 67 48-37 79-100 29 22-106Z" fill="#efffd3" opacity=".2" />
            <path d="m302 275 95-84 19 129-106 72-52-19Z" fill="#d6ff9b" opacity=".18" />
            <path d="M90 254 Q210 115 410 173" fill="none" stroke="#efffd3" strokeOpacity=".55" strokeWidth="3" />
            <path d="M110 290 Q245 170 402 235" fill="none" stroke="#b7ff62" strokeOpacity=".48" strokeWidth="2" />
            <path d="M180 60 Q150 220 250 380" fill="none" stroke="#efffd3" strokeOpacity=".25" strokeWidth="2" />
            <circle cx="174" cy="148" r="28" fill="#f3ffe1" opacity=".18" filter="url(#core-blur)" />
          </g>
          <path d="M150 127 Q194 78 248 83" fill="none" stroke="#fff" strokeOpacity=".75" strokeWidth="5" strokeLinecap="round" />
          <path d="M125 178 Q139 143 162 127" fill="none" stroke="#fff" strokeOpacity=".46" strokeWidth="3" strokeLinecap="round" />
        </g>
      </svg>
      <div className="core-label core-label-ai"><span className="core-label-dot" /> AI ENGINEERING <b>01</b></div>
      <div className="core-label core-label-cloud"><span className="core-label-dot" /> CLOUD SYSTEMS <b>02</b></div>
      <div className="core-label core-label-software"><span className="core-label-dot" /> SOFTWARE <b>03</b></div>
      <div className="core-coordinate core-coordinate-bottom"><span>LATENCY / OPTIMISED</span><span>STATUS / ONLINE</span></div>
    </div>
  );
}

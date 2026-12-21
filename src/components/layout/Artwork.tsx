export default function Artwork() {
  return (
    <svg className="art" viewBox="0 0 480 200" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="face" x2="0.22" y2="1">
          <stop stopColor="#ac8bff" />
          <stop offset=".35" stopColor="#8450fc" />
          <stop offset="1" stopColor="#572ad0" stopOpacity=".09" />
        </linearGradient>
        <linearGradient id="side" x2="0.2" y2="1">
          <stop stopColor="#693df5" />
          <stop offset="1" stopColor="#2b167d" stopOpacity=".2" />
        </linearGradient>
        <linearGradient id="lid">
          <stop stopColor="#a380ff" />
          <stop offset=".64" stopColor="#ebdbff" />
          <stop offset="1" stopColor="#ae81ff" />
        </linearGradient>
        <linearGradient id="trail">
          <stop stopColor="#8b5cf6" stopOpacity="0" />
          <stop offset=".55" stopColor="#b799ff" />
          <stop offset="1" stopColor="#f4eaff" />
        </linearGradient>
        <linearGradient id="fade" x2="0" y2="1">
          <stop stopColor="white" />
          <stop offset=".65" stopColor="white" />
          <stop offset="1" />
        </linearGradient>
        <mask id="mask">
          <rect width="480" height="200" fill="url(#fade)" />
        </mask>
        <filter id="glow" x="-60%" width="220%" y="-60%" height="220%">
          <feGaussianBlur stdDeviation="4" />
        </filter>
        <path
          id="path"
          d="M5 169 Q75 164 129 140 L193 110 Q204 105 216 108 L252 116 Q263 119 275 111 L323 77 Q330 72 341 72 L363 71 Q373 70 380 63 L421 22"
        />
      </defs>
      <g mask="url(#mask)">
        <g stroke="#ab8bff" opacity=".17" strokeWidth=".7">
          {Array.from({ length: 22 }, (_, i) => (
            <path key={i} d={`M${-230 + i * 48} 230l560 -218 M${-220 + i * 48} 50l560 215`} />
          ))}
        </g>
        {[
          [125, 170],
          [181, 144],
          [237, 151],
          [293, 117],
          [349, 100],
          [405, 65],
        ].map(([x, y], i) => (
          <g key={x} transform={`translate(${x} ${y})`} opacity={0.48 + 0.1 * i} strokeWidth=".7">
            <path d="M-23 0L0 9V160L-23 151Z" fill="url(#face)" stroke="#c1a8ff" />
            <path d="M0 9L23 0V151L0 160Z" fill="url(#side)" stroke="#a57fff" />
            <path d="M-23 0L0 -9L23 0L0 9Z" fill="url(#lid)" stroke="#ede2ff" />
            <path d="M-23 0L0 9L23 0" stroke="white" />
          </g>
        ))}
        <use href="#path" stroke="#9855ff" strokeWidth="7" filter="url(#glow)" />
        <use href="#path" stroke="url(#trail)" strokeWidth="2.7" />
        <path
          d="M403 22H421V40"
          stroke="#efe7ff"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {[
          [128, 140],
          [205, 107],
          [262, 117],
          [333, 72],
          [371, 69],
        ].map(([x, y]) => (
          <g key={x}>
            <circle cx={x} cy={y} r={8} fill="#b494ff" filter="url(#glow)" />
            <circle cx={x} cy={y} r={4} fill="white" stroke="#ac86ff" strokeWidth="1.5" />
          </g>
        ))}
        {[
          [315, 35],
          [176, 68],
          [450, 95],
          [71, 129],
        ].map(([x, y]) => (
          <path key={x} d={`M${x} ${y}v8m-4 -4h8`} stroke="#ccbaff" />
        ))}
      </g>
    </svg>
  )
}

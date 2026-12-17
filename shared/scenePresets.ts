export interface SceneBackdropPreset {
  id: string;
  title: string;
  subtitle: string;
  recommendedTheme: "dark" | "light";
  imageUrl: string;
}

function svgToDataUri(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const SCENE_BACKDROP_PRESETS: SceneBackdropPreset[] = [
  {
    id: "preset-capitol-hall",
    title: "Capital — Salão Imperial de Triagem",
    subtitle: "Mármore claro, colunas monumentais e vigilância dourada",
    recommendedTheme: "light",
    imageUrl: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#F7F2E4"/>
          <stop offset="55%" stop-color="#E6DEC8"/>
          <stop offset="100%" stop-color="#C8BC9E"/>
        </linearGradient>
        <radialGradient id="sun" cx="50%" cy="22%" r="52%">
          <stop offset="0%" stop-color="#DFB85C" stop-opacity="0.45"/>
          <stop offset="100%" stop-color="#DFB85C" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="1600" height="900" fill="url(#bg)"/>
      <rect width="1600" height="900" fill="url(#sun)"/>
      <g stroke="#B49242" stroke-opacity="0.28" stroke-width="2" fill="none">
        <circle cx="800" cy="220" r="180"/>
        <circle cx="800" cy="220" r="290"/>
        <circle cx="800" cy="220" r="430"/>
        <line x1="800" y1="40" x2="800" y2="900"/>
        <line x1="420" y1="0" x2="180" y2="900"/>
        <line x1="1180" y1="0" x2="1420" y2="900"/>
      </g>
      <g fill="#B8AC8E" fill-opacity="0.38">
        <rect x="90" y="0" width="95" height="900"/>
        <rect x="280" y="0" width="75" height="900"/>
        <rect x="1245" y="0" width="75" height="900"/>
        <rect x="1415" y="0" width="95" height="900"/>
      </g>
    </svg>`),
  },
  {
    id: "preset-district-12",
    title: "Distrito 12 — A Costura & Minas",
    subtitle: "Fuligem suspensa, cercas altas e brasas subterrâneas",
    recommendedTheme: "dark",
    imageUrl: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#0B0C11"/>
          <stop offset="60%" stop-color="#1A1615"/>
          <stop offset="100%" stop-color="#2B1812"/>
        </linearGradient>
        <radialGradient id="ember" cx="50%" cy="88%" r="55%">
          <stop offset="0%" stop-color="#D9531E" stop-opacity="0.38"/>
          <stop offset="100%" stop-color="#D9531E" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="1600" height="900" fill="url(#bg)"/>
      <rect width="1600" height="900" fill="url(#ember)"/>
      <g fill="#08080B" fill-opacity="0.82">
        <polygon points="0,900 0,620 210,540 420,650 670,510 920,640 1210,530 1440,620 1600,570 1600,900"/>
        <rect x="250" y="390" width="46" height="290"/>
        <rect x="1175" y="360" width="56" height="310"/>
      </g>
      <g stroke="#C9A24D" stroke-opacity="0.14" stroke-width="1.5">
        <line x1="0" y1="680" x2="1600" y2="680"/>
        <line x1="0" y1="730" x2="1600" y2="730"/>
        <line x1="0" y1="780" x2="1600" y2="780"/>
      </g>
    </svg>`),
  },
  {
    id: "preset-district-7",
    title: "Distrito 7 — Floresta & Neblina Noturna",
    subtitle: "Pinheiros gigantes sob luar frio além da cerca",
    recommendedTheme: "dark",
    imageUrl: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#071112"/>
          <stop offset="60%" stop-color="#0E221F"/>
          <stop offset="100%" stop-color="#071210"/>
        </linearGradient>
        <radialGradient id="moon" cx="76%" cy="22%" r="40%">
          <stop offset="0%" stop-color="#6EE7B7" stop-opacity="0.22"/>
          <stop offset="100%" stop-color="#6EE7B7" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="1600" height="900" fill="url(#bg)"/>
      <rect width="1600" height="900" fill="url(#moon)"/>
      <circle cx="1210" cy="195" r="68" fill="#D1FAE5" fill-opacity="0.16"/>
      <g fill="#050B0A" fill-opacity="0.86">
        <polygon points="140,900 220,360 300,900"/>
        <polygon points="290,900 385,290 480,900"/>
        <polygon points="470,900 550,420 630,900"/>
        <polygon points="990,900 1090,320 1190,900"/>
        <polygon points="1160,900 1265,260 1370,900"/>
        <polygon points="1340,900 1435,380 1530,900"/>
      </g>
    </svg>`),
  },
  {
    id: "preset-district-3",
    title: "Distrito 3 — Complexo de Frequências",
    subtitle: "Torres de transmissão, grade energética e terminais ativos",
    recommendedTheme: "dark",
    imageUrl: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#070B17"/>
          <stop offset="55%" stop-color="#0D162B"/>
          <stop offset="100%" stop-color="#080B12"/>
        </linearGradient>
        <radialGradient id="pulse" cx="50%" cy="45%" r="48%">
          <stop offset="0%" stop-color="#38BDF8" stop-opacity="0.22"/>
          <stop offset="100%" stop-color="#38BDF8" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="1600" height="900" fill="url(#bg)"/>
      <rect width="1600" height="900" fill="url(#pulse)"/>
      <g stroke="#38BDF8" stroke-opacity="0.16" stroke-width="1">
        <line x1="0" y1="640" x2="1600" y2="640"/>
        <line x1="0" y1="710" x2="1600" y2="710"/>
        <line x1="0" y1="790" x2="1600" y2="790"/>
        <line x1="800" y1="540" x2="100" y2="900"/>
        <line x1="800" y1="540" x2="500" y2="900"/>
        <line x1="800" y1="540" x2="1100" y2="900"/>
        <line x1="800" y1="540" x2="1500" y2="900"/>
      </g>
    </svg>`),
  },
  {
    id: "preset-sub-arena",
    title: "Arena Experimental — Setor Subterrâneo 04",
    subtitle: "Sirenes de emergência carmesim e comportas blindadas",
    recommendedTheme: "dark",
    imageUrl: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#09070A"/>
          <stop offset="55%" stop-color="#1D0B0E"/>
          <stop offset="100%" stop-color="#09080B"/>
        </linearGradient>
        <radialGradient id="beacon" cx="50%" cy="32%" r="45%">
          <stop offset="0%" stop-color="#DC2626" stop-opacity="0.34"/>
          <stop offset="100%" stop-color="#DC2626" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="1600" height="900" fill="url(#bg)"/>
      <rect width="1600" height="900" fill="url(#beacon)"/>
      <g stroke="#EF4444" stroke-opacity="0.22" stroke-width="2" fill="none">
        <polygon points="800,110 1280,820 320,820"/>
        <circle cx="800" cy="430" r="190"/>
      </g>
    </svg>`),
  },
];

// Simple drawings, so that each crop is easy to recognise without reading.
const ART = {
  Paddy: (
    <>
      <path d="M0 50q16-5 32 0t32 0v14H0z" fill="#8cc7dd" />
      <g stroke="#3f8f3a" strokeWidth="3" fill="none" strokeLinecap="round"><path d="M20 56V30M32 57V22M44 56V30M20 44q-8-2-10-10M44 44q8-2 10-10" /></g>
      <g fill="#e2b23c"><ellipse cx="32" cy="16" rx="3.500" ry="6" /><ellipse cx="27" cy="22" rx="3" ry="5" /><ellipse cx="37" cy="22" rx="3" ry="5" /><ellipse cx="20" cy="25" rx="3" ry="6" /><ellipse cx="44" cy="25" rx="3" ry="6" /></g>
    </>
  ),
  Wheat: (
    <>
      <path d="M0 54q32-8 64 0v10H0z" fill="#b98a4a" />
      <g stroke="#c99a2e" strokeWidth="3" fill="none" strokeLinecap="round"><path d="M18 56V30M32 56V22M46 56V30" /></g>
      <g fill="#ecc04a">{[[18, 14], [32, 6], [46, 14]].map(([x, y]) => [0, 6, 12].map((d) => (
        <g key={`${x}${d}`}><ellipse cx={x - 4} cy={y + d + 4} rx="3" ry="5" /><ellipse cx={x + 4} cy={y + d + 4} rx="3" ry="5" /></g>
      )))}</g>
    </>
  ),
  Sugarcane: (
    <>
      <path d="M0 56q32-6 64 0v8H0z" fill="#a9773f" />
      <g stroke="#7aa544" strokeWidth="7" strokeLinecap="round"><path d="M20 56V22M33 56V16M46 56V24" /></g>
      <g stroke="#f1f7dc" strokeWidth="1.600"><path d="M16 34h8M16 45h8M29 28h8M29 39h8M29 50h8M42 36h8M42 47h8" /></g>
      <g stroke="#3f8f3a" strokeWidth="3" fill="none" strokeLinecap="round"><path d="M20 20Q10 12 5 20M20 20Q22 8 28 6M33 14Q40 2 50 6M46 22Q56 12 61 20" /></g>
    </>
  ),
};

function CropArt({ crop }) {
  return <svg className={`crop-art ${crop}`} viewBox="0 0 64 64" aria-hidden="true">{ART[crop]}</svg>;
}

export default CropArt;

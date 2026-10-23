/**
 * The hero picture: a calm clinic waiting room, drawn rather than
 * photographed. Reception at the desk, patients seated, the wall TV calling
 * number 12 to room 2, and that patient walking to the door with a ticket.
 *
 * Flat shapes in the site's blues and neutrals, Ethiopian skin tones, a
 * netela on one patient. Text on it is the one thing a clinic will recognise
 * from their own wall: the number and the room, in Amharic.
 */

const SKIN = ['#6B4226', '#8D5A3B', '#7A4B2E', '#A06A46', '#5C3920'];
const font = 'Figtree, "Noto Sans Ethiopic", system-ui, sans-serif';

function Chair({ x }: { x: number }) {
    return (
        <g>
            <rect x={x} y={248} width={70} height={46} rx={9} fill="#4E85CA" />
            <rect x={x - 2} y={288} width={74} height={14} rx={6} fill="#2563B5" />
            <rect x={x + 8} y={302} width={5} height={28} rx={2} fill="#8A97A6" />
            <rect x={x + 57} y={302} width={5} height={28} rx={2} fill="#8A97A6" />
        </g>
    );
}

/** A seated patient on the chair whose left edge is x. */
function Seated({ x, skin, cloth, hair = '#1E1A17', netela = false, child = false }: {
    x: number; skin: string; cloth: string; hair?: string; netela?: boolean; child?: boolean;
}) {
    const cx = x + 35;
    return (
        <g>
            {netela && <path d={`M${cx - 20} 232 Q${cx} 196 ${cx + 20} 232 L${cx + 24} 292 L${cx - 24} 292 Z`} fill="#FAFAF7" />}
            <rect x={cx - 17} y={240} width={34} height={52} rx={13} fill={netela ? '#FAFAF7' : cloth} />
            {netela && <rect x={cx - 24} y={280} width={48} height={4} fill="#3B8F5A" />}
            {netela && <rect x={cx - 24} y={284} width={48} height={2} fill="#E3B23C" />}
            <rect x={cx - 14} y={286} width={44} height={13} rx={6} fill={netela ? '#5A6B7D' : '#3A4654'} />
            <rect x={cx + 18} y={290} width={12} height={38} rx={5} fill={netela ? '#5A6B7D' : '#3A4654'} />
            <rect x={cx + 14} y={324} width={20} height={7} rx={3} fill="#1E1A17" />
            <circle cx={cx} cy={226} r={15} fill={skin} />
            {netela
                ? <path d={`M${cx - 17} 228 Q${cx} 200 ${cx + 17} 228 Q${cx + 12} 214 ${cx} 213 Q${cx - 12} 214 ${cx - 17} 228 Z`} fill="#FAFAF7" />
                : <path d={`M${cx - 15} 223 Q${cx} 204 ${cx + 15} 223 Q${cx + 9} 214 ${cx} 214 Q${cx - 9} 214 ${cx - 15} 223 Z`} fill={hair} />}
            {child && (
                <g>
                    <rect x={cx - 6} y={258} width={22} height={26} rx={9} fill="#E3B23C" />
                    <circle cx={cx + 5} cy={252} r={9} fill={skin} />
                    <path d={`M${cx - 4} 250 Q${cx + 5} 239 ${cx + 14} 250 Q${cx + 5} 245 ${cx - 4} 250 Z`} fill="#1E1A17" />
                </g>
            )}
        </g>
    );
}

export default function WaitingRoomIllustration({ label }: { label: string }) {
    return (
        <svg viewBox="0 50 1200 312" role="img" aria-label={label} preserveAspectRatio="xMidYMid slice" className="w-full h-[230px] sm:h-auto block" style={{ fontFamily: font }}>
            {/* room */}
            <rect y="50" width="1200" height="280" fill="#EDF2F8" />
            <rect y="330" width="1200" height="32" fill="#DFE7F0" />
            <rect y="326" width="1200" height="5" fill="#CFD9E4" />

            {/* reception */}
            <rect x="74" y="96" width="132" height="30" rx="6" fill="#FFFFFF" stroke="#CFD9E4" />
            <text x="140" y="117" textAnchor="middle" fontSize="15" fontWeight="600" fill="#0B4F9F">መቀበያ</text>
            <circle cx="150" cy="200" r="16" fill={SKIN[0]} />
            <path d="M134 197 Q150 176 166 197 Q160 186 150 186 Q140 186 134 197 Z" fill="#1E1A17" />
            <rect x="128" y="216" width="44" height="36" rx="13" fill="#0B4F9F" />
            <rect x="198" y="208" width="46" height="32" rx="4" fill="#1B1F24" />
            <rect x="216" y="240" width="10" height="8" fill="#8A97A6" />
            <rect x="40" y="246" width="240" height="14" rx="4" fill="#C9D6E5" />
            <rect x="50" y="258" width="220" height="70" rx="3" fill="#FFFFFF" stroke="#CFD9E4" />
            <rect x="66" y="272" width="188" height="3" rx="1.5" fill="#E3EAF2" />

            {/* wall TV, calling number 12 to room 2 */}
            <rect x="398" y="64" width="250" height="148" rx="12" fill="#1B1F24" />
            <rect x="407" y="73" width="232" height="130" rx="6" fill="#0A1A30" />
            <text x="424" y="96" fontSize="11" fill="#FFFFFF" fillOpacity="0.55">አሁን</text>
            <text x="420" y="172" fontSize="78" fontWeight="600" fill="#F2B544" letterSpacing="-3">12</text>
            <text x="526" y="140" fontSize="28" fontWeight="600" fill="#FFFFFF">ክፍል 2</text>
            <text x="528" y="163" fontSize="13" fill="#FFFFFF" fillOpacity="0.6">Room 2</text>
            <line x1="420" y1="182" x2="626" y2="182" stroke="#FFFFFF" strokeOpacity="0.12" />
            <text x="424" y="196" fontSize="11" fill="#FFFFFF" fillOpacity="0.55">ቀጣይ  13  14  15</text>

            {/* clock */}
            <circle cx="770" cy="104" r="24" fill="#FFFFFF" stroke="#CFD9E4" strokeWidth="2" />
            <line x1="770" y1="104" x2="770" y2="88" stroke="#3A4654" strokeWidth="2.5" strokeLinecap="round" />
            <line x1="770" y1="104" x2="782" y2="110" stroke="#3A4654" strokeWidth="2.5" strokeLinecap="round" />

            {/* chairs and seated patients */}
            {[318, 420, 522, 624, 726].map(x => <Chair key={x} x={x} />)}
            <Seated x={318} skin={SKIN[1]} cloth="#0B4F9F" netela />
            <Seated x={420} skin={SKIN[2]} cloth="#3A4654" />
            <Seated x={624} skin={SKIN[3]} cloth="#B5654A" child />
            <Seated x={726} skin={SKIN[4]} cloth="#7A8F5A" hair="#C9CED4" />

            {/* the patient called: walking to room 2 with a ticket */}
            <g>
                <rect x="902" y="268" width="13" height="60" rx="6" fill="#3A4654" transform="rotate(8 908 268)" />
                <rect x="920" y="268" width="13" height="60" rx="6" fill="#3A4654" transform="rotate(-10 926 268)" />
                <rect x="896" y="208" width="42" height="66" rx="15" fill="#2563B5" />
                <rect x="934" y="236" width="12" height="16" rx="2" fill="#FFFFFF" stroke="#CFD9E4" />
                <circle cx="917" cy="190" r="16" fill={SKIN[0]} />
                <path d="M901 187 Q917 168 933 187 Q926 177 917 177 Q908 177 901 187 Z" fill="#1E1A17" />
            </g>

            {/* room 2 */}
            <rect x="1012" y="82" width="96" height="26" rx="5" fill="#0B4F9F" />
            <text x="1060" y="100" textAnchor="middle" fontSize="14" fontWeight="600" fill="#FFFFFF">ክፍል 2</text>
            <rect x="1008" y="116" width="104" height="212" rx="3" fill="#FFFFFF" stroke="#CFD9E4" strokeWidth="2" />
            <rect x="1022" y="132" width="76" height="80" rx="2" fill="#F3F6FA" />
            <circle cx="1094" cy="232" r="5" fill="#8A97A6" />

            {/* plant */}
            <ellipse cx="1150" cy="262" rx="14" ry="30" fill="#6E9E7A" transform="rotate(-18 1150 262)" />
            <ellipse cx="1166" cy="258" rx="12" ry="28" fill="#5F8F6B" transform="rotate(16 1166 258)" />
            <path d="M1138 290 L1178 290 L1172 330 L1144 330 Z" fill="#C9D6E5" />
        </svg>
    );
}

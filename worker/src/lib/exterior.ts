// 居家外局 (owner 2027-01-01; layout preview Docs/previews/home_exterior_layout_2027-01-01.html).
//
// Sources, all rewritten in our own words (no course text is stored): 一眼斷頂級巒頭學 講義 — 四獸 meanings pp.52-55 and 62-77,
// 外局 ch.5 pp.88-162 (水局, 明堂, 玄武, 青龍, 白虎, the 龍虎 / 雀武 / 龍武 / 龍雀 combinations), 外巒頭 ch.6 pp.164-203 (山, 土地,
// 風水五煞, 建築結構); 風水小貼士合集 居家外局 (2022) for most of the remedies (「化解」), page refs in `ref`.
// Left / right: stand inside the home facing the way it faces (向: a house's main front; an apartment's balcony or main window,
// 21天創造財富八字課程 讲义 p.12 「公寓的宅向…以陽台或主要大窗戶的納氣口為方向」); left hand = 青龍, right hand = 白虎 (小貼士 pp.7, 34).
// Tone rule (owner: 白話, friendly): the book's harsh predictions (death, suicide, madness, affairs) are softened to health,
// stress and relationship reminders. A remedy is given only where the course gives one; otherwise the item just says to avoid it.
// The catalogue is data, so the portal and the AI fact sheet apply the same combination rules (`evalExterior`).

export type Side = "back" | "left" | "right" | "front";
export type Tone = "good" | "warn" | "bad" | "info";
export interface BeastOpt { key: string; zh: string; en: string; tone: Tone; x?: string; effZh: string; effEn: string; fixZh?: string; fixEn?: string; ref: string }
export interface BeastSide { side: Side; zh: string; en: string; whoZh: string; whoEn: string; likeZh: string; likeEn: string; opts: BeastOpt[] }
export interface Combo { key: string; zh: string; en: string; tone: Tone; need: Partial<Record<Side, string[]>>; effZh: string; effEn: string; fixZh?: string; fixEn?: string; ref: string }
export interface ExtItem { key: string; zh: string; en: string; tone: Tone; effZh: string; effEn: string; fixZh?: string; fixEn?: string; ref: string; dirs?: boolean }
export interface ExtGroup { key: string; zh: string; en: string; items: ExtItem[] }
export interface ExteriorCatalog { sides: BeastSide[]; combos: Combo[]; groups: ExtGroup[] }
/** what the member ticked, stored in the house overlay `env` */
export interface ExteriorAnswers { beasts?: Partial<Record<Side, string[]>>; ext?: string[]; que?: number[] }

const Y = "一眼斷", T = "小貼士";

const SIDES: BeastSide[] = [
  { side: "back", zh: "玄武 · 后面", en: "Back (Black Tortoise)", whoZh: "靠山：家里的男丁、长辈和上司的照顾、自信和财库", whoEn: "Backing: support from elders and bosses, confidence, savings",
    likeZh: "宜有靠、宜安静", likeEn: "Should be solid and quiet", opts: [
      { key: "kao", x: "h", zh: "有靠（后面较高较实）", en: "Solid backing", tone: "good", effZh: "后面有依靠：精力足、有长辈贵人照顾，做事有底气，财运稳。", effEn: "Good backing: energy, support from elders, confidence and steady money.", ref: `${Y} pp.63-66` },
      { key: "ping", x: "h", zh: "平平（和房子差不多高）", en: "Level", tone: "info", effZh: "后面不高不低：靠自己努力为主。", effEn: "Neither high nor low: you mostly rely on yourself.", ref: `${Y} p.66` },
      { key: "kong", x: "h", zh: "后空（后面比房子低、没有靠）", en: "Nothing behind", tone: "bad", effZh: "后面没有靠：少了长辈和贵人的助力，精力容易透支，存钱较难。", effEn: "No backing: less support from elders and helpers, energy drains, saving is harder.", fixZh: "房子后面可以种一排树或建实墙来补靠。", fixEn: "A row of trees or a solid wall behind the house gives some backing.", ref: `${Y} pp.64, 124, 129` },
      { key: "xian", x: "h", zh: "后面陷下去（比一个人还深）", en: "Drops away behind", tone: "bad", effZh: "后面落空很深：家里人精力弱，多留意健康和意外。", effEn: "A deep drop behind: energy is weak; take extra care of health and safety.", ref: `${Y} pp.119, 124` },
      { key: "ya", x: "h", zh: "后面太高太近（压下来）", en: "Towering close behind", tone: "bad", effZh: "后面的楼太高太逼：压力大、性子急，住顶楼的人最明显。", effEn: "Too tall and close behind: heavy pressure and short tempers, worst on the top floor.", ref: `${Y} p.126` },
      { key: "dong", zh: "后面有路、水沟、常施工（玄武动）", en: "Road, drain or works behind", tone: "bad", effZh: "后面不安静：脑子静不下来，容易判断错、破财；孩子读书难专心。", effEn: "No quiet behind: hard to think clearly, money decisions go wrong, children struggle to focus.", ref: `${Y} pp.64-66, 94, 125` },
      { key: "chong", zh: "后面有路直冲过来", en: "A road points at the back", tone: "bad", effZh: "后面被路冲：家里人丁较弱，也容易被人欠钱不还。", effEn: "A road aims at the back: the family's strength suffers and money lent may not come back.", ref: `${Y} p.126` },
    ] },
  { side: "left", zh: "青龙 · 左边", en: "Left (Green Dragon)", whoZh: "男主人、父亲、长子、老板；思考和赚钱能力", whoEn: "The man of the house, father, eldest son, the boss; thinking and earning",
    likeZh: "宜有靠、可以热闹", likeEn: "Should be solid; some activity is fine", opts: [
      { key: "qiang", x: "l", zh: "长 / 强（左边房子连得长）", en: "Long and strong", tone: "good", effZh: "左边有力：男主人精神体力好、思路清楚、赚钱能力强。", effEn: "Strong left: the man of the house is healthy, clear-headed and earns well.", ref: `${Y} pp.72-73, 127` },
      { key: "gao", zh: "比较高（但不逼人）", en: "Taller, not crowding", tone: "good", effZh: "左边高而不逼：家里平安，有贵人和朋友相助。", effEn: "Taller but not crowding: a peaceful home with help from friends.", ref: `${Y} p.127` },
      { key: "duan", x: "l", zh: "短 / 断（左边空地、巷子或马路）", en: "Short or cut off", tone: "bad", effZh: "左边断了：男主人气势和健康容易往下走，家里男丁要多保重。", effEn: "Cut-off left: the man of the house loses drive and health; look after the men in the family.", fixZh: "左边种一排树或建围墙，就算有靠。", fixEn: "A row of trees or a wall on the left counts as backing.", ref: `${Y} pp.128-129, 152` },
      { key: "ya", zh: "左边楼太高太近（压）", en: "Towering on the left", tone: "bad", effZh: "左边压力太大：男主人容易失眠、焦虑。", effEn: "Too much pressure on the left: the man of the house may sleep badly and worry.", ref: `${Y} p.131` },
      { key: "xian", x: "l", zh: "左边陷下去", en: "Drops away on the left", tone: "bad", effZh: "左边落空：想得多、用脑过度，身体容易透支。", effEn: "A drop on the left: overthinking, and the body wears out.", ref: `${Y} p.132` },
      { key: "lu", zh: "左边有路（龙带路）", en: "Road on the left", tone: "warn", effZh: "左边热闹：男主人闲不下来、爱往外跑；左边有靠的话是积极打拼。", effEn: "Busy left: the man of the house is always on the go; with backing it means hard work.", ref: `${Y} pp.73, 130, 133` },
      { key: "guo", zh: "左边的楼或树包到前面（龙过堂）", en: "Left side wraps to the front", tone: "good", effZh: "左边包过来：男人在外有面子、肯出力。", effEn: "The left wraps round: the man of the house is respected and works hard outside.", ref: `${Y} pp.112, 129` },
      { key: "shui", zh: "左边的水或路往外流走", en: "Water or road drains away on the left", tone: "bad", effZh: "左边的水流走：开支大、为面子花钱，要防小偷。", effEn: "Water drains away on the left: big spending, money spent on appearances, watch for theft.", ref: `${Y} pp.89, 93, 133` },
    ] },
  { side: "right", zh: "白虎 · 右边", en: "Right (White Tiger)", whoZh: "女主人、母亲、孩子、员工；行为和情绪", whoEn: "The woman of the house, mother, children, staff; behaviour and moods",
    likeZh: "宜低、宜安静（虎怕闹）", likeEn: "Should be low and quiet", opts: [
      { key: "jing", x: "r", zh: "低而安静", en: "Low and quiet", tone: "good", effZh: "右边低又静：家里各安其位，女主人是好帮手，孩子听教，员工得力。", effEn: "Low and quiet right: everyone in their place; a capable partner, children who listen, reliable staff.", ref: `${Y} pp.55, 77` },
      { key: "qiang", x: "r", zh: "长 / 强（右边房子连得长）", en: "Long and strong", tone: "warn", effZh: "右边有力：女主人能干、主导家里；太长的话女儿晚婚。", effEn: "Strong right: a capable woman who runs the home; if very long, daughters marry late.", ref: `${Y} p.134` },
      { key: "duan", x: "r", zh: "短 / 断（右边空地、巷子）", en: "Short or cut off", tone: "bad", effZh: "右边太空：女主人容易累、精神不够，要多照顾身体。", effEn: "Empty right: the woman of the house tires easily; look after her health.", fixZh: "右边不要再开门，以免更弱。", fixEn: "Don't add a door on the right; it weakens it further.", ref: `${Y} p.135` },
      { key: "ya", zh: "右边楼太高太近（压）", en: "Towering on the right", tone: "bad", effZh: "右边压力大：家人容易紧张、情绪化，男主人较弱势。", effEn: "Pressure on the right: tension and moods; the man of the house feels overshadowed.", ref: `${Y} pp.76, 134, 139` },
      { key: "xian", x: "r", zh: "右边陷下去", en: "Drops away on the right", tone: "bad", effZh: "右边落空：女主人多留意身体；也要防小人。", effEn: "A drop on the right: the woman of the house should watch her health; beware of people who stir trouble.", ref: `${Y} p.140` },
      { key: "lu", zh: "右边有路、很吵（虎带路）", en: "Road or noise on the right", tone: "bad", effZh: "右边太吵：家人容易心浮气躁，孩子叛逆，钱难留住；员工难管。", effEn: "A noisy right: restless moods, rebellious children, money slips away, staff are hard to manage.", ref: `${Y} pp.55, 138` },
      { key: "guo", zh: "右边的楼包到前面（虎过堂）", en: "Right side wraps to the front", tone: "warn", effZh: "右边包过来：女主人勤快当家，但夫妻容易各有主张。", effEn: "The right wraps round: a hard-working woman runs things, but the couple may clash.", ref: `${Y} pp.112, 136` },
      { key: "taitou", zh: "右边比左边高（白虎抬头）", en: "Right higher than left", tone: "bad", effZh: "右边压过左边：家里容易不和、婆媳有摩擦，孩子较冲动，多口舌是非。", effEn: "Right higher than left: friction at home, in-law tension, impulsive children, gossip.", fixZh: "在右边种高大的树或建围墙缓和；也可以把左边的门柱立高一点，让左右平衡。", fixEn: "Tall trees or a wall on the right soften it; raising the left gatepost helps balance.", ref: `${Y} p.142；${T} p.34` },
      { key: "huitou", zh: "右边的楼转过来对着你家（白虎回头）", en: "Right-side building turns toward you", tone: "bad", effZh: "右边回头：家人多留意出行安全和脚伤；有孕妇的要特别小心。", effEn: "The right turns back on you: take care on the road and of the feet; extra care in pregnancy.", ref: `${Y} p.143` },
      { key: "shui", zh: "右边的水或路往外流走", en: "Water or road drains away on the right", tone: "bad", effZh: "右边的水流走：女性做生意特别辛苦；孩子容易不听话。", effEn: "Water drains away on the right: business is hard work for women; children may not listen.", ref: `${Y} pp.94, 141` },
    ] },
  { side: "front", zh: "朱雀 · 前面（明堂）", en: "Front (Red Phoenix, the forecourt)", whoZh: "女主人、孩子、前途、人缘和名声", whoEn: "The woman of the house, children, prospects, reputation",
    likeZh: "宜开阔、明亮、安静", likeEn: "Should be open, bright and calm", opts: [
      { key: "kuo", x: "f", zh: "开阔明亮", en: "Open and bright", tone: "good", effZh: "前面开阔：心胸宽、人缘好，事业和孩子前途都看好。", effEn: "An open front: broad outlook, good relationships, bright prospects for work and children.", ref: `${Y} pp.53, 68-69, 111` },
      { key: "zhai", x: "f", zh: "太窄、堆满东西", en: "Cramped or cluttered", tone: "bad", effZh: "前面太窄：钱容易周转不灵，做事施展不开。", effEn: "A cramped front: cash flow gets tight and there's no room to grow.", fixZh: "清掉杂物，保持前面干净宽敞。", fixEn: "Clear it and keep it clean and roomy.", ref: `${Y} p.122；${T} p.9` },
      { key: "an", zh: "昏暗（大遮阳棚、树太密）", en: "Dark (big awning, dense trees)", tone: "bad", effZh: "前面昏暗潮湿：好气进不来，家人精神差。", effEn: "A dark, damp front: good energy can't come in and everyone feels low.", fixZh: "把过大的遮阳棚改小、修剪树木，让阳光照进来。", fixEn: "Shrink the awning and trim the trees to let the sun in.", ref: `${Y} p.123；${T} p.11` },
      { key: "ya", zh: "前面 30 米内有大楼或土丘压着（压堂）", en: "Something big within 30 m in front", tone: "bad", effZh: "一出去就碰壁：事业和财运多阻碍。", effEn: "You walk out into a wall: obstacles at work and with money.", ref: `${Y} pp.113, 154` },
      { key: "bi", zh: "对面的楼比你家高很多、挡住阳光（暗堂）", en: "Much taller building opposite", tone: "bad", effZh: "前面被挡：前途不开展，心情容易闷。", effEn: "The view is blocked: prospects feel stuck and moods get heavy.", ref: `${Y} pp.119, 162；${T} p.10` },
      { key: "xian", zh: "前面突然低下去（陷）", en: "Drops away in front", tone: "bad", effZh: "前面落空：钱财留不住，不宜冒险投资。", effEn: "A drop in front: money doesn't stay; avoid risky investments.", ref: `${Y} pp.119, 154` },
      { key: "baitang", zh: "有水或路从前面迎过来（拜堂水）", en: "Water or road comes toward the front", tone: "good", effZh: "前面有来水：财运稳定。", effEn: "Water comes toward the door: steady income.", ref: `${Y} pp.92, 115` },
      { key: "chao", zh: "前面很吵、常有人车乱窜", en: "Noisy, busy front", tone: "bad", effZh: "前面太吵：家人心烦气躁，多口舌是非。", effEn: "A noisy front: irritable moods and quarrels.", ref: `${Y} pp.53, 69` },
    ] },
];

const COMBOS: Combo[] = [
  { key: "lqhr", zh: "龙强虎弱", en: "Strong left, weak right", tone: "info", need: { left: ["qiang", "gao"], right: ["duan", "xian", "jing"] }, effZh: "左强右弱：家里男方做主、长幼有序；女方的意见要多听。", effEn: "Left strong, right weak: the man leads and there's order; make room for her views.", ref: `${Y} p.144` },
  { key: "hqlr", zh: "虎强龙弱", en: "Strong right, weak left", tone: "warn", need: { right: ["qiang", "taitou", "ya"], left: ["duan", "xian"] }, effZh: "右强左弱：女方当家，夫妻容易意见不合，做事易冒进。", effEn: "Right strong, left weak: she runs the home; disagreements and rash moves are likelier.", ref: `${Y} p.144` },
  { key: "lghd", zh: "龙高虎低", en: "High left, low right", tone: "warn", need: { left: ["ya"], right: ["duan", "xian"] }, effZh: "左边压到右边：女主人压力大，要多体谅她。", effEn: "The left weighs on the right: the woman of the house carries the strain.", ref: `${Y} pp.146-147` },
  { key: "hgld", zh: "虎高龙低", en: "High right, low left", tone: "bad", need: { right: ["ya", "taitou"], left: ["duan", "xian"] }, effZh: "右边压到左边：男主人压力重，兄弟容易不和，做生意要防被骗。", effEn: "The right weighs on the left: pressure on the man, sibling friction, watch for being cheated.", fixZh: "要做假山、种高树，只做在左边，不要做在右边。", fixEn: "Any rockery or tall planting goes on the left, never the right.", ref: `${Y} pp.146-147` },
  { key: "lhxb", zh: "左右都压（龙虎相逼）", en: "Pressed from both sides", tone: "bad", need: { left: ["ya"], right: ["ya"] }, effZh: "两边都高逼：全家压力大，多留意血压和心血管。", effEn: "Pressed on both sides: heavy strain for everyone; watch blood pressure and the heart.", ref: `${Y} pp.150-151` },
  { key: "lgtt", zh: "龙过堂、虎抬头", en: "Left wraps, right is higher", tone: "good", need: { left: ["guo"], right: ["taitou"] }, effZh: "女方作主、男方有面子：夫妻反而和谐。", effEn: "She decides, he keeps his standing: the couple gets along.", ref: `${Y} p.148` },
  { key: "hglg", zh: "虎过堂、龙抬头", en: "Right wraps, left is higher", tone: "warn", need: { right: ["guo"], left: ["gao", "ya"] }, effZh: "两个人都想作主：夫妻容易争执，多商量。", effEn: "Both want to lead: talk things through to avoid clashes.", ref: `${Y} p.148` },
  { key: "lqhl", zh: "龙强、虎有路", en: "Strong left, busy right", tone: "info", need: { left: ["qiang", "gao"], right: ["lu"] }, effZh: "认真打拼事业；女主人要多注意身体和休息。", effEn: "Hard work at the business; the woman of the house needs rest.", ref: `${Y} p.149` },
  { key: "hqll", zh: "虎强、龙有路", en: "Strong right, busy left", tone: "warn", need: { right: ["qiang", "taitou"], left: ["lu"] }, effZh: "女方掌权，男方在家待不住；不宜合伙做生意。", effEn: "She holds the reins and he's rarely home; avoid business partnerships.", ref: `${Y} p.150` },
  { key: "qghk", zh: "前高后无靠", en: "High in front, nothing behind", tone: "bad", need: { front: ["ya", "bi"], back: ["kong", "xian"] }, effZh: "前面压、后面空：孩子和下属不听话，事业容易节节后退。", effEn: "Blocked in front, empty behind: children and staff don't listen, work slides backward.", ref: `${Y} p.153` },
  { key: "qhgb", zh: "前后都压", en: "Pressed front and back", tone: "bad", need: { front: ["ya", "bi"], back: ["ya"] }, effZh: "前后夹住：有志难伸，精神压力大。", effEn: "Squeezed front and back: hard to get ahead, heavy mental strain.", ref: `${Y} p.154` },
  { key: "qxhk", zh: "前陷后无靠", en: "Drop in front, nothing behind", tone: "bad", need: { front: ["xian"], back: ["kong", "xian"] }, effZh: "前后都空：钱留不住，不宜投资；女主人多保重身体。", effEn: "Empty front and back: money won't stay, don't invest; the woman of the house should rest.", ref: `${Y} p.154` },
  { key: "ldyk", zh: "龙断有靠", en: "Left cut off, solid behind", tone: "info", need: { left: ["duan"], back: ["kao"] }, effZh: "左边断但后面有靠：身体毛病会改善；大儿子投资要小心。", effEn: "Left cut off but backed: health improves; the eldest should invest carefully.", ref: `${Y} p.155` },
  { key: "ldwk", zh: "龙断无靠", en: "Left cut off, nothing behind", tone: "bad", need: { left: ["duan"], back: ["kong", "xian"] }, effZh: "左边断、后面又空：少了贵人帮忙，事事靠自己，钱和健康都要保守。", effEn: "No left and no backing: little outside help; be careful with money and health.", ref: `${Y} p.155` },
  { key: "ldhd", zh: "龙断、后面有路", en: "Left cut off, road behind", tone: "bad", need: { left: ["duan"], back: ["dong", "chong"] }, effZh: "左边断、后面又动：理财要小心，借钱给人容易收不回。", effEn: "No left and a busy back: manage money carefully; loans may not come back.", ref: `${Y} p.156` },
  { key: "lghx", zh: "龙高后陷", en: "High left, drop behind", tone: "bad", need: { left: ["gao", "ya"], back: ["xian", "kong"] }, effZh: "爱面子硬撑：量力而为，多留意血压。", effEn: "Keeping up appearances: do what you can afford; watch blood pressure.", ref: `${Y} p.158` },
  { key: "llhk", zh: "龙有路、后有靠", en: "Busy left, solid behind", tone: "good", need: { left: ["lu"], back: ["kao"] }, effZh: "脑筋灵活、有实力，适合自己创业，但不宜合伙。", effEn: "Quick-minded and capable: good for your own business, not for partnerships.", ref: `${Y} p.159` },
  { key: "llhl", zh: "龙有路、后也有路", en: "Busy left and back", tone: "info", need: { left: ["lu"], back: ["dong"] }, effZh: "家里人都爱往外跑，在家待不住。", effEn: "Everyone likes to be out; nobody stays home.", ref: `${Y} p.160` },
  { key: "lgat", zh: "龙高、前面暗", en: "High left, dark front", tone: "warn", need: { left: ["gao", "ya"], front: ["bi", "an"] }, effZh: "想法多、出路少：容易烦躁，多找人聊聊。", effEn: "Big ideas, few outlets: frustration; talk it through with others.", ref: `${Y} p.161` },
  { key: "qgld", zh: "前高、龙断", en: "High front, left cut off", tone: "warn", need: { front: ["ya", "bi"], left: ["duan"] }, effZh: "前面受阻、左边又弱：男方遇挫容易放弃，要多鼓励。", effEn: "Blocked ahead and weak left: he may give up after setbacks; encourage him.", ref: `${Y} p.161` },
];

const GROUPS: ExtGroup[] = [
  { key: "road", zh: "路和水", en: "Roads and water", items: [
    { key: "fangong", zh: "反弓煞：弯路的外弯对着你家", en: "Road curves away from you (outer bend facing the home)", tone: "bad", effZh: "容易有意外、破财，反弓点正对大门更要小心。", effEn: "Accidents and money loss, worse if the bend points at the door.", fixZh: "面向反弓的地方放大型的水性植物挡住。", fixEn: "Put large leafy plants facing the bend.", ref: `${Y} p.100；${T} p.17` },
    { key: "luchong", zh: "路冲：门口正对一条直路（丁字路口）", en: "A road points straight at the door (T-junction)", tone: "bad", effZh: "冲进来的气太强：意外、是非较多。车越多、路越长越宽，影响越大。", effEn: "Too much force coming in: accidents and disputes; worse with more traffic and a longer, wider road.", ref: `${Y} p.102；${T} pp.19-20` },
    { key: "shejian", zh: "往下斜的路直冲向你家", en: "A downhill road runs at you", tone: "bad", effZh: "最凶的一种路冲，多留意意外。", effEn: "The harshest kind of road hit: take extra care.", ref: `${T} p.21` },
    { key: "qianniu", zh: "门前是往下的斜坡或楼梯，门前又窄（牵牛水）", en: "Slope or stairs run down from a cramped door", tone: "bad", effZh: "钱留不住、辛苦劳碌。", effEn: "Money slips away; lots of toil.", ref: `${Y} p.95；${T} p.21` },
    { key: "liandao", zh: "镰刀煞：弯的高架桥或高路靠得很近", en: "A curved flyover close by", tone: "bad", effZh: "精神和健康受影响，高架桥挡住的楼层最明显。", effEn: "Affects health and mood, most on the floors it blocks.", fixZh: "多种树，用水和木来缓冲。", fixEn: "Plant trees to soften it.", ref: `${Y} p.101；${T} p.17` },
    { key: "kaijiao", zh: "房子在路的分岔口（开脚水、剪刀水）", en: "The home sits where a road forks", tone: "bad", effZh: "事业容易受阻，感情容易有波折。", effEn: "Career setbacks and romantic trouble.", fixZh: "在路分开的地方种大树挡一挡。", fixEn: "Plant a big tree where the road splits.", ref: `${Y} p.98；${T} p.18` },
    { key: "wuqing", zh: "门前车流又快又多（无情水）", en: "Fast, heavy traffic in front", tone: "bad", effZh: "气太急：脾气暴躁、健康容易出毛病，噪音也是声煞。", effEn: "The energy rushes past: short tempers and health trouble; the noise is harmful too.", ref: `${Y} pp.101, 104；${T} p.16` },
    { key: "train", zh: "靠近火车、地铁轨道", en: "Near a railway", tone: "bad", effZh: "噪音和急促的气流：难专心、睡不好。", effEn: "Noise and rushing air: poor focus and sleep.", ref: `${Y} p.108；${T} p.16` },
    { key: "sishui", zh: "房子在死路尽头", en: "At the end of a dead-end road", tone: "bad", effZh: "路上的气直接冲进屋里。", effEn: "The road's energy runs straight into the home.", ref: `${Y} p.109` },
    { key: "houshui", zh: "屋后有水沟或河", en: "Drain or river behind the house", tone: "bad", effZh: "后面不宜有水：脏水流得急更不好，影响运气和健康。", effEn: "Water doesn't belong behind the home, especially fast, dirty water.", ref: `${Y} p.94` },
    { key: "taohua", zh: "门前的路或水弯弯曲曲经过", en: "A winding road or stream passes in front", tone: "warn", effZh: "感情容易有波折，夫妻要多经营。", effEn: "Relationships can wobble; put care into the marriage.", ref: `${Y} pp.95-97` },
    { key: "gejiao", zh: "水紧贴着门前（割脚水）", en: "Water right at the doorstep", tone: "warn", effZh: "太近反而把气散掉；偶尔住的度假屋影响不大。", effEn: "Too close scatters the energy; a holiday home is barely affected.", ref: `${Y} p.103` },
    { key: "fanshe", zh: "屋前正对池塘", en: "A pond directly in front", tone: "warn", effZh: "正对池塘不是好格局，水最好在前面但不要太近太正。", effEn: "Not ideal; water is best in front but not too close or head-on.", ref: `${Y} p.106` },
    { key: "pubu", zh: "附近有瀑布或很吵的流水声", en: "A waterfall or loud water nearby", tone: "bad", effZh: "水声像哭声：让人心神不宁。", effEn: "The roar unsettles everyone.", ref: `${Y} p.106` },
    { key: "huoshao", zh: "门前两个屋顶或两条路斜着交成尖角", en: "Two roofs or roads meet in a point in front", tone: "bad", effZh: "尖角交会，要特别注意防火。", effEn: "A sharp meeting point: take fire safety seriously.", ref: `${Y} pp.99-100` },
    { key: "yudai", zh: "玉带环腰：车不多的路温和地绕着房子", en: "A quiet road curves around the home", tone: "good", effZh: "好格局：气会回旋，事业和运势都顺。", effEn: "A good sign: energy gathers and things go smoothly.", ref: `${Y} p.101；${T} p.18` },
    { key: "jiuqu", zh: "弯弯曲曲、慢慢流的干净水（有情水）", en: "A slow, clean, winding stream", tone: "good", effZh: "好水：慢慢流、留得住好气。", effEn: "Good water: slow and holds the good energy.", ref: `${Y} pp.104-105` },
    { key: "lake", zh: "附近有干净、有鱼的湖", en: "A clean lake with fish nearby", tone: "good", effZh: "湖水最能聚气，但要干净、是活水。", effEn: "Lakes gather energy best, if clean and alive.", ref: `${Y} p.107` },
  ] },
  { key: "hall", zh: "明堂（门前）", en: "The forecourt", items: [
    { key: "bidao", zh: "别家的墙角对着你家（壁刀）", en: "A neighbour's wall edge points at you", tone: "bad", effZh: "像刀一样切过来：家人多是非，孩子容易学坏。", effEn: "Cuts in like a blade: disputes, and children fall in with bad company.", ref: `${Y} pp.68, 114` },
    { key: "tianzhan", zh: "对面两栋楼中间有一道窄缝对着门（天斩）", en: "A narrow gap between two buildings faces the door", tone: "bad", effZh: "急风直吹进来：精神和情绪不稳，多留意意外和病痛。", effEn: "A sharp draught rushes in: unsettled moods; watch for accidents and illness.", ref: `${Y} pp.116, 187` },
    { key: "chuanxin", zh: "门前正对电线杆、街灯、大树或柱子（穿心煞）", en: "A pole, lamp post, big tree or pillar faces the door", tone: "bad", effZh: "影响健康，事业也不顺。", effEn: "Affects health and career.", ref: `${Y} pp.121, 185` },
    { key: "jiaosha", zh: "别家的屋角尖角对着大门", en: "A building corner points at the door", tone: "bad", effZh: "家人健康和和气受影响。对方屋顶比大门高两层以上就影响不大。", effEn: "Harms health and harmony; little effect if it's two storeys above the door.", ref: `${Y} pp.186, 212` },
    { key: "yancong", zh: "门前看得到烟囱", en: "A chimney in view from the door", tone: "bad", effZh: "家人要留意烟瘾和不良嗜好。", effEn: "Watch for smoking and bad habits in the family.", ref: `${Y} p.117` },
    { key: "luolei", zh: "门前晒满衣服（堂前落泪）", en: "Laundry hung in front of the door", tone: "bad", effZh: "衣服滴水像流泪：影响财运。", effEn: "Dripping laundry is like tears: it drags on money.", fixZh: "在家里别的地方用晒衣架晒。", fixEn: "Dry clothes elsewhere on a rack.", ref: `${Y} p.122；${T} p.10` },
    { key: "car", zh: "车子常停得很贴近大门", en: "A car parked right at the door", tone: "warn", effZh: "门前被重物压着：自己造成的小煞。", effEn: "Something heavy crowding the door: a self-made problem.", fixZh: "车停远一点，门前留空。", fixEn: "Park further away and keep the door clear.", ref: `${T} p.10` },
    { key: "qkou", zh: "门前右边和前面都有楼，只有左前方空着（青龙开口）", en: "Only the front-left is open", tone: "warn", effZh: "男主人感情上要多自律。", effEn: "He should keep his relationships in check.", ref: `${Y} p.120` },
    { key: "hkou", zh: "门前左边和前面都有楼，只有右前方空着（白虎开口）", en: "Only the front-right is open", tone: "warn", effZh: "女主人感情上要多自律。", effEn: "She should keep her relationships in check.", ref: `${Y} p.120` },
    { key: "houxiang", zh: "大门开向后巷或堆垃圾的地方", en: "The door opens onto a back lane or rubbish area", tone: "bad", effZh: "阴气重、脏乱：影响健康和心情。", effEn: "Dark and dirty: drags on health and mood.", ref: `${Y} pp.115, 218` },
    { key: "park", zh: "门前是开阔的公园、游乐场", en: "An open park or playground in front", tone: "good", effZh: "等于多了一个大明堂，好格局；大树不要太多。", effEn: "A bonus forecourt: a good sign, as long as there aren't too many big trees.", ref: `${Y} p.121` },
  ] },
  { key: "wall", zh: "围墙和大门", en: "Walls and gates", items: [
    { key: "spike", zh: "围墙上加尖刺或碎玻璃", en: "Spikes or broken glass on the wall", tone: "bad", effZh: "尖刺反而招来官非、盗窃这类麻烦。", effEn: "Spikes invite the very trouble they're meant to stop.", fixZh: "改用闭路电眼和防盗铃。", fixEn: "Use cameras and an alarm instead.", ref: `${Y} p.199；${T} p.13` },
    { key: "high", zh: "围墙建得很高（入囚煞）", en: "A very tall wall", tone: "bad", effZh: "回家像坐牢：心情郁闷，运气和财气进不来。", effEn: "Home feels like a cell: low moods, luck and money can't get in.", fixZh: "围墙比大人高一两尺就够，不要高过大门。", fixEn: "A foot or two above head height is enough; never above the door.", ref: `${Y} p.200；${T} p.13` },
    { key: "crack", zh: "围墙没被敲过却自己裂开、油漆剥落", en: "The wall cracks or peels by itself", tone: "bad", effZh: "保护家的屏障在变弱。", effEn: "The home's protective barrier is weakening.", fixZh: "尽快修补。", fixEn: "Repair it soon.", ref: `${Y} p.200；${T} p.14` },
    { key: "vine", zh: "围墙爬满藤蔓", en: "Vines cover the wall", tone: "bad", effZh: "墙又湿又阴：家人容易多病、多口舌。", effEn: "Damp and gloomy: more illness and quarrels.", fixZh: "把藤蔓清掉。", fixEn: "Clear the vines.", ref: `${Y} p.199；${T} p.14` },
    { key: "zimu", zh: "大门一大一小（子母门）", en: "Double door with one big and one small leaf", tone: "warn", effZh: "左右失衡：左大不利女主人，右大不利男主人，夫妻容易口角。", effEn: "Out of balance: a bigger left leaf is hard on her, a bigger right leaf on him; more arguments.", fixZh: "平时只开大门，小门长期关着。", fixEn: "Use only the big leaf; keep the small one shut.", ref: `${Y} p.208；${T} p.7` },
    { key: "twodoors", zh: "有两个一样的大门", en: "Two identical front doors", tone: "bad", effZh: "气乱：家里容易争执、分家。", effEn: "Confused energy: arguments and the family drifting apart.", ref: `${Y} pp.201, 209` },
    { key: "tallgate", zh: "大门比房子还高", en: "The gate is taller than the house", tone: "warn", effZh: "气流不动：事业难突破。", effEn: "The energy stalls: hard to break through at work.", ref: `${Y} p.200` },
    { key: "fence", zh: "栏栅贴得太近房子", en: "A fence hugging the house", tone: "warn", effZh: "把气困住：家人难往外发展。", effEn: "Traps the energy: hard for the family to branch out.", ref: `${Y} p.200` },
  ] },
  { key: "five", zh: "附近的建筑（五煞）", en: "Nearby buildings", items: [
    { key: "tower", zh: "500 米内有高压电塔", en: "High-voltage pylon within 500 m", tone: "bad", effZh: "很凶的形煞：精神和身体健康都受影响。", effEn: "A serious hazard for mind and body.", fixZh: "种高大的树木挡一挡。", fixEn: "Plant tall trees to screen it.", ref: `${Y} p.180；${T} p.43` },
    { key: "substation", zh: "500 米内有配电房或发电厂", en: "Substation or power plant within 500 m", tone: "bad", effZh: "电流磁场影响健康和运势；小电箱没有角对着大门就可以。", effEn: "Affects health and luck; a small utility box is fine if no corner faces the door.", ref: `${T} p.43` },
    { key: "watertower", zh: "旁边有水塔", en: "A water tower next to the home", tone: "bad", effZh: "水塔当建筑看，不当好水：正面对着水塔更不好。", effEn: "It counts as a building, not good water; facing its front is worse.", ref: `${Y} p.180；${T} p.44` },
    { key: "police", zh: "靠近警局、法庭、监狱", en: "Near a police station, court or prison", tone: "bad", effZh: "气场太刚：容易惹是非、官司和情绪问题。", effEn: "Harsh energy: disputes, legal trouble and stress.", ref: `${Y} p.181；${T} p.44` },
    { key: "temple", zh: "紧贴着庙宇或宗教场所", en: "Right next to a temple or church", tone: "warn", effZh: "周围偏阴：家人容易孤单、晚婚。隔几间房子就影响很轻。", effEn: "The area runs quiet and lonely: later marriages; a few houses away it hardly matters.", ref: `${Y} p.183；${T} p.45` },
    { key: "hospital", zh: "靠近医院", en: "Near a hospital", tone: "bad", effZh: "病气和煞气重，影响健康；小诊所没关系。", effEn: "Heavy with illness, bad for health; a small clinic is fine.", ref: `${Y} p.182；${T} p.45` },
    { key: "rubbish", zh: "靠近垃圾房", en: "Near a rubbish collection point", tone: "bad", effZh: "臭味和垃圾车的噪音都影响健康和心情。", effEn: "Smell and noise affect health and mood.", ref: `${Y} p.182` },
    { key: "lift", zh: "大门正对电梯", en: "The door faces a lift", tone: "bad", effZh: "气被电梯带走又乱：家人关系不融洽，多小人是非。", effEn: "The lift drags the energy around: strained relationships and gossip.", ref: `${Y} p.184` },
    { key: "neighbours", zh: "左右邻居的房子都比你家高", en: "Both neighbours are taller", tone: "warn", effZh: "财运容易被压，男主人感受最明显。", effEn: "Money feels held down, felt most by the man of the house.", ref: `${Y} p.185` },
    { key: "tuiguan", zh: "正前方两栋一样高的楼把你家夹在中间", en: "Two equal towers frame the home in front", tone: "bad", effZh: "很凶的格局，多留意家人健康和安全。", effEn: "A harsh layout; take extra care of health and safety.", ref: `${Y} p.187` },
    { key: "bridge", zh: "天桥的尖角对着大门", en: "A footbridge's corner points at the door", tone: "bad", effZh: "像穿心煞，影响健康和事业。", effEn: "Like a pole at the door: health and career suffer.", ref: `${Y} p.183` },
    { key: "well", zh: "屋里有水井", en: "A well inside the home", tone: "warn", effZh: "屋里太阴太湿。", effEn: "Makes the home cold and damp.", ref: `${Y} p.188` },
    { key: "pets", zh: "宠物窝贴着房子建", en: "Pet shelters built against the house", tone: "warn", effZh: "噪音和气味会影响家人。", effEn: "Noise and smell bother the family.", fixZh: "宠物窝离房子远一点，保持干净。", fixEn: "Move them away and keep them clean.", ref: `${Y} p.203` },
  ] },
  { key: "shape", zh: "房子本身的外形", en: "The building's shape", items: [
    { key: "quejiao", zh: "缺角（某一格缺了超过三分之一）", en: "A missing corner (over a third of a grid square)", tone: "bad", dirs: true, effZh: "缺哪一角，就影响那一位家人（下面选方向）；缺不到三分之一影响不大。阳台、车廊不算。", effEn: "The missing corner affects one family member (pick the direction below); under a third matters little. Balconies and car porches don't count.", fixZh: "缺的那一角屋里没有地方摆东西：改为催旺家里其他好的方位，或每个人自己的财位；谁的大财库落在缺角，就用另一位家人的财库。", fixEn: "There is nowhere to place anything in a missing corner: strengthen the home's other good sides or each person's own money spot; if someone's vault falls there, use another family member's.", ref: `${Y} p.191；${T} pp.35-37；創富學習營 Day 2；21天 Day 19` },
    { key: "lshape", zh: "L 形、U 形、T 形或十字形的房子", en: "L, U, T or cross-shaped building", tone: "bad", effZh: "缺角太多、中心乱：家人容易郁闷、争吵。", effEn: "Too many missing corners and a muddled centre: low moods and quarrels.", fixZh: "用植物挡住或隔开尖角。", fixEn: "Screen the sharp corners with plants.", ref: `${Y} pp.189-190；${T} p.30` },
    { key: "tianjing", zh: "天井在房子正中间", en: "A courtyard in the middle of the home", tone: "bad", effZh: "房子的中心空了：家人感情疏离、是非多。", effEn: "The heart of the home is empty: family drifts apart.", ref: `${Y} p.192；${T} p.24` },
    { key: "thin", zh: "又瘦又高、根基不稳的楼", en: "A thin, tall building with a narrow base", tone: "bad", effZh: "容易招风：家里多口角，越住越紧。", effEn: "Catches every wind: more arguments and money gets tight.", ref: `${Y} p.193；${T} p.24` },
    { key: "tilt", zh: "年久失修、墙歪的旧屋", en: "Neglected house with leaning walls", tone: "bad", effZh: "宅相很差，影响家人运气和安全。", effEn: "A poor sign for luck and safety.", ref: `${Y} p.194` },
    { key: "cliff", zh: "建在悬崖或山边孤零零的楼", en: "Isolated on a cliff edge", tone: "bad", effZh: "风煞大、少贵人，也要注意土崩。", effEn: "Windswept, few helpers, and landslide risk.", ref: `${Y} p.194；${T} p.25` },
    { key: "backlean", zh: "前高后低的屋形", en: "High at the front, low at the back", tone: "bad", effZh: "退财的屋形：做事劳碌、运势往后退。", effEn: "A money-draining shape: hard work, luck slips back.", ref: `${Y} p.195；${T} p.33` },
    { key: "glass", zh: "外墙玻璃超过一半", en: "More than half the walls are glass", tone: "bad", effZh: "太阳、不聚气：难专心、容易累。", effEn: "Too bright, energy won't settle: poor focus and fatigue.", fixZh: "把部分玻璃遮起来，或改成实墙。", fixEn: "Cover some glass or replace it with solid wall.", ref: `${Y} p.196；${T} p.25` },
    { key: "stilts", zh: "用柱子架空的房子（浮脚屋）", en: "A house raised on stilts", tone: "bad", effZh: "坐不实：事业和运程浮浮沉沉。", effEn: "No solid footing: career and luck go up and down.", ref: `${Y} p.196；${T} p.26` },
    { key: "tantou", zh: "后面的楼从你家屋后探出头来", en: "A building behind peeks over your roof", tone: "bad", effZh: "容易遭小偷、招小人。", effEn: "Invites theft and troublemakers.", ref: `${Y} pp.114, 197` },
    { key: "pillars", zh: "门前立着两根大柱子", en: "Two big pillars at the front", tone: "bad", effZh: "像张开的虎口：容易有财务问题；门楣也不要太高。", effEn: "Like open jaws: money trouble; keep the door lintel low too.", ref: `${Y} p.197；${T} p.27` },
    { key: "roof", zh: "三角形尖屋顶，或尖角对着邻居", en: "Pointed roof, or roof corner aimed at neighbours", tone: "warn", effZh: "属火：家人容易不和。", effEn: "A fiery shape: less harmony at home.", ref: `${Y} p.192` },
    { key: "vroof", zh: "V 形（中间凹下）的屋顶", en: "V-shaped roof dipping in the middle", tone: "bad", effZh: "压着房子中心：家人压力和脾气都大。", effEn: "Presses on the centre of the home: stress and tempers.", ref: `${Y} p.202` },
    { key: "weird", zh: "奇形怪状、看起来不稳的楼", en: "An oddly shaped, unstable-looking building", tone: "bad", effZh: "气的流动被打乱，住的人感应不好。", effEn: "Disturbs the flow of energy for everyone inside.", ref: `${T} p.26` },
  ] },
  { key: "land", zh: "山和土地", en: "Hills and land", items: [
    { key: "greenhill", zh: "后面有青翠、圆润的山", en: "A green, rounded hill behind", tone: "good", effZh: "好靠山：人丁、健康和财富都有帮助。", effEn: "Good backing: helps family, health and wealth.", ref: `${Y} pp.165-166` },
    { key: "frontfar", zh: "前面远处有山（200 尺以上）", en: "Hills far away in front (over 200 ft)", tone: "good", effZh: "远山在前可以锁住好气。", effEn: "Distant hills in front hold the good energy in.", ref: `${Y} pp.169-170` },
    { key: "stonehill", zh: "附近是石头山或光秃秃的山", en: "A rocky or bare hill nearby", tone: "bad", effZh: "山不秀：孩子健康和脾气受影响，大人难得到尊重。", effEn: "A harsh hill: affects children's health and temper, and adults' standing.", ref: `${Y} pp.166-168` },
    { key: "lonelyhill", zh: "孤零零的一座山", en: "A single isolated hill", tone: "bad", effZh: "气太强：家人性情孤僻、人丁单薄。", effEn: "Too much force: loners and a small family.", ref: `${Y} p.167` },
    { key: "steephill", zh: "很陡的山直冲下来", en: "A steep slope rushing down", tone: "bad", effZh: "太急、没有情：住着不安稳。", effEn: "Too abrupt: an unsettled home.", ref: `${Y} p.167` },
    { key: "nearhill", zh: "门前很近就是山", en: "A hill right in front of the door", tone: "bad", effZh: "出门就被挡：山最好在后面，前面的山要在 200 尺以外。", effEn: "Blocked as you step out: hills belong behind, or over 200 ft in front.", ref: `${Y} p.170` },
    { key: "square", zh: "地形方正", en: "A square plot", tone: "good", effZh: "最理想：气分布均匀，家人平安和睦。", effEn: "The best: even energy, a peaceful family.", ref: `${Y} p.176；${T} p.31` },
    { key: "narrow", zh: "地又窄又长（深度超过宽度 6 倍）", en: "Very long and narrow (depth over 6× width)", tone: "bad", effZh: "进气口小：屋里缺生气，做事没动力。", effEn: "A small intake: the home lacks life and drive.", ref: `${T} p.29` },
    { key: "shallow", zh: "地太浅（一进门就看到后面）", en: "Too shallow (you see the back from the door)", tone: "bad", effZh: "气留不住，不利聚财。", effEn: "Energy doesn't linger; hard to build savings.", ref: `${T} p.29` },
    { key: "irregular", zh: "地形不规则、有尖角", en: "Irregular plot with sharp corners", tone: "bad", effZh: "气乱人乱：家里容易争吵。", effEn: "Messy energy, messy moods: more quarrels.", fixZh: "用植物挡住或隔开尖角。", fixEn: "Screen the corners with plants.", ref: `${Y} p.177；${T} p.30` },
    { key: "funnel", zh: "前大后小的地形", en: "Wide at the front, narrow at the back", tone: "bad", effZh: "吸进来也留不住。", effEn: "Whatever comes in can't be kept.", ref: `${Y} p.178；${T} p.30` },
    { key: "bag", zh: "前小后大的地形", en: "Narrow at the front, wide at the back", tone: "info", effZh: "比较能聚气，但后面不要太大，避开尖角。", effEn: "Holds energy better, but the back shouldn't be huge; avoid sharp corners.", fixZh: "种树或把围墙拉平。", fixEn: "Plant trees or straighten the wall.", ref: `${T} p.31` },
    { key: "slope", zh: "地势前高后低（倒骑龙）", en: "Ground higher in front than behind", tone: "bad", effZh: "运势往后退，做事劳碌。", effEn: "Luck slides back; lots of toil.", ref: `${T} p.33` },
    { key: "landfill", zh: "填海地、以前是沼泽", en: "Reclaimed land or a former swamp", tone: "bad", effZh: "地气不稳，不容易聚气。", effEn: "Unsettled ground that doesn't hold energy.", ref: `${Y} p.174` },
    { key: "formeruse", zh: "以前是监狱、医院或屠场", en: "Formerly a prison, hospital or slaughterhouse", tone: "bad", effZh: "这类旧用途的土地最好避开。", effEn: "Best avoided.", ref: `${Y} p.175` },
    { key: "grave", zh: "以前是坟地", en: "Formerly a graveyard", tone: "warn", effZh: "清干净遗骸、空置晒太阳至少 3 年后开发，是可以接受的。", effEn: "Acceptable if fully cleared and left open to the sun for at least 3 years first.", ref: `${Y} p.175` },
    { key: "mud", zh: "烂泥地，潮湿、有臭味", en: "Muddy, damp, smelly ground", tone: "bad", effZh: "不带财，健康也容易出问题。", effEn: "Bad for money and health.", ref: `${Y} p.174` },
  ] },
  { key: "plant", zh: "院子和植物", en: "Garden and plants", items: [
    { key: "lush", zh: "院子花草长得很茂盛", en: "The garden thrives", tone: "good", effZh: "植物对气很敏感：长得好代表家里气场稳。", effEn: "Plants sense the energy: thriving plants mean a steady home.", ref: `${T} p.39` },
    { key: "wither", zh: "种什么都容易枯", en: "Nothing grows well", tone: "warn", effZh: "要留意土地和家里气场发出的讯号。", effEn: "A warning sign about the ground and the home's energy.", ref: `${T} p.39` },
    { key: "toomany", zh: "植物太多，把房子遮得很暗", en: "So many plants the house is dark", tone: "bad", effZh: "阳气不足、阴气重，家人精神差。", effEn: "Too little light: gloomy, tired household.", fixZh: "修剪，让房子透光。", fixEn: "Trim back to let light in.", ref: `${T} p.39` },
    { key: "spiky", zh: "门前有仙人掌、龙舌兰等多刺植物", en: "Cactus or other spiky plants by the door", tone: "bad", effZh: "尖刺招小人、口舌。", effEn: "Spikes invite gossip and troublemakers.", fixZh: "换成金钱树、虎尾兰、铜钱草这类宽叶植物。", fixEn: "Swap for broad-leaved plants such as the money tree or snake plant.", ref: `${T} p.40` },
    { key: "fruit", zh: "大果树种得很靠近大门", en: "A big fruit tree near the door", tone: "bad", effZh: "树根和枝叶跟房子抢气。", effEn: "Roots and branches compete with the home for energy.", fixZh: "大果树离大门至少 50 到 100 尺。", fixEn: "Keep big fruit trees 50-100 ft from the door.", ref: `${T} p.41` },
  ] },
];

/** 缺角: the family member of each direction (小貼士 p.37; 一眼斷 p.191), by palace number */
export const QUE_WHO: Record<number, [string, string]> = {
  6: ["父亲、男主人", "the father"], 2: ["母亲、女主人", "the mother"], 3: ["长子", "the eldest son"], 1: ["次子", "the middle son"],
  8: ["小儿子", "the youngest son"], 4: ["长女", "the eldest daughter"], 9: ["次女", "the middle daughter"], 7: ["小女儿", "the youngest daughter"],
};

const QUE_DIR: Record<number, string> = { 1: "正北", 2: "西南", 3: "正東", 4: "東南", 6: "西北", 7: "正西", 8: "東北", 9: "正南" };

export const EXTERIOR_CATALOG: ExteriorCatalog = { sides: SIDES, combos: COMBOS, groups: GROUPS };

export interface ExteriorResult {
  sides: { side: Side; zh: string; en: string; opt: BeastOpt }[];
  combos: Combo[];
  items: ExtItem[];
  que: number[];
}

/** the readings for what the member ticked (same rules on the worker and in the portal) */
export function evalExterior(a: ExteriorAnswers | undefined | null, cat: ExteriorCatalog = EXTERIOR_CATALOG): ExteriorResult {
  const b = a?.beasts ?? {};
  const sides = cat.sides.flatMap((s) => (b[s.side] ?? []).map((k) => s.opts.find((o) => o.key === k)).filter((o): o is BeastOpt => !!o).map((opt) => ({ side: s.side, zh: s.zh, en: s.en, opt })));
  const combos = cat.combos.filter((c) => (Object.keys(c.need) as Side[]).every((s) => (b[s] ?? []).some((k) => c.need[s]!.includes(k))));
  const ticked = new Set(a?.ext ?? []);
  const items = cat.groups.flatMap((g) => g.items.filter((i) => ticked.has(i.key)));
  return { sides, combos, items, que: (a?.que ?? []).filter((n) => QUE_WHO[n]) };
}

/** plain-text lines for the 问 AI fact sheet */
export function exteriorFacts(a: ExteriorAnswers | undefined | null): string[] {
  const r = evalExterior(a);
  if (!r.sides.length && !r.items.length) return [];
  const out = ["居家外局（住戶自己勾選的屋外情況；左右＝站在屋內面向大門往外看）："];
  for (const s of r.sides) out.push(`- ${s.zh}：${s.opt.zh}。${s.opt.effZh}${s.opt.fixZh ? "化解：" + s.opt.fixZh : ""}`);
  for (const c of r.combos) out.push(`- 組合 ${c.zh}：${c.effZh}${c.fixZh ? "化解：" + c.fixZh : ""}`);
  for (const i of r.items) out.push(`- ${i.zh}：${i.effZh}${i.fixZh ? "化解：" + i.fixZh : ""}${i.key === "quejiao" && r.que.length ? "（缺 " + r.que.map((n) => `${QUE_DIR[n]}（${QUE_WHO[n][0]}）`).join("、") + " 的角；這些方位若屋裡沒有房間，就不要建議在那裡擺放任何東西）" : ""}`);
  return out;
}

import { type Difficulty, type Region, type WordCategory } from '../types.js';
import { type SeedTuple } from './catalogFoodCulture.js';

export function classifyBanglish(rawWord: string): { category: WordCategory; region: Region } {
  const w = rawWord.toLowerCase();

  if (
    /\b(chutney|ilish|muri|alu|aloo|sondesh|sandesh|aam|postor|posto|lotkon|peti|gur|roshogolla|rosogolla|sauce|shorshe|jhol|bora|rosh|tikki|lau|chingri|patishapta|borir|chire|payesh|bhog|parota|paratha|malpua|kulfi|cha|mishri|dudh|til|dal|methi|mocha|chhola|bhaja|ghugni|shol|bhetki|curry|bel|shorbot|biryani|tyangra|macher|machh|mach|golda|malaikari|korola|aamra|kofta|muitha|kasundi|kaju|luchi|pulao|toast|phoron|chop|palong|panta|lemon tea|devil|moa|katla|pabda|tangra|tui|sorpuria|chanabora|langcha|sitabhog|mihidana|doi|chhanar|jolbhora|narikel|jeera|tetul|anarosh|shukno|lonka|kankra|gondhoraj|rezala|kheer|khichuri|patali|parshe|akhrot|halud|masala|bagda|narkel|panifol|kakrol|amloki|dhundul|bonde|sendha|naru|peya|roshun|kalojire|mug|kakra|roast|fita|paturi|kochu|shak|note|ol|tormuj|fulkopi|begun|potol|dorma|dab|tal|taler|khaja|shutki|roshomalai|sharifa|kamranga|kul|sheem|borsha|pitha|pithe|nimki|singara|samosa|beguni|papad|bhat|bhaat|ruti|ghee|suji|maida|paneer|hing|lobongo|pudina|amshotto|aamshotto)\b/.test(
      w,
    ) ||
    /^(aam|alu|dim|gur|doi|cha|lau|muri|mach|koi|rui|pan|noon|cini|chini|bel)\b/.test(w)
  ) {
    return { category: 'Bengali Food', region: 'Both' };
  }

  if (
    /\b(taxi|tram|toto|rickshaw|auto|bus|train|steamer|nouka|ferry|launch|cycle|rail|van gari|van rickshaw|toy train)\b/.test(
      w,
    )
  ) {
    return { category: 'Transportation', region: 'Both' };
  }

  if (
    /\b(metro|ghat|gariahat|baguiati|bidhannagar|rabindra sadan|tollygunge|shyambazar|park street|camac|elgin|hazra|rashbehari|deshapriya|salt lake|new town|jadavpur|bhowanipore|behala|belgachia|baghbazar|ahiritola|dhakuria|hatibagan|sealdah|howrah|college street|mitra cafe|anadi cabin|basanta cabin|dacre lane|bow barracks|tcs gitobitan|wipro more|dlf|ruby|axis|city centre|mani square|avani|burra bazar|tiretta|armenian|shobhabazar|sovabazar|kumartuli|kumortuli|bosepukur|kasba|tangra|topsia|mukundapur|anandapur|thakurpukur|joka|parnasree|sarsuna|barisha club|em bypass|vip road|strand road|college square|kashi bose|biren roy|raja rammohan|s n roy|a j c bose|dalhousie|girish|minerva|uttam mancha|sisir mancha|rabindra tirtha|rabindra sarobar|dum dum|asutosh|aliah|bhawanipur|esplanade|eden gardens|victoria memorial|indian museum|science city|birla planetarium|academy of fine arts)\b/.test(
      w,
    )
  ) {
    return { category: 'Kolkata Special', region: 'West Bengal' };
  }

  if (
    /\b(parob|pandal|pujo|puja|biye|biha|mahishasur|shiva|kartik|durga|lakshmi|lokkhi|ram|sita|krishna|hanuman|shoshankali|sampradan|bijoya|jamai shashti|jamai shoshthi|konokanjoli|bhasha|nababarsho|noboborsher|dipaboli|tritiya|chaturthi|navami|ashtami|dol|rathyatra|rath|alpona|alpana|dhunuchi|dhak|shankha|kanshor|ghomta|topor|alta|uludhwoni|uludhoni|jhulon|jhulan|satyanarayan|annaprashon|annaprashan|ashirbad|bisorjon|debipokkho|tarpan|mahalaya|amavasya|purnima|chaitra|snan|dodhi|sindur|sindoor|saat paak|naam sankirtan|kirtan|prasad|aarti|arti|bodhon|pushpanjali|prodip|halkhata|ekushe|eid|christmas|sankranti|poush|nabanna|nabanno)\b/.test(
      w,
    )
  ) {
    return { category: 'Bengali Festivals', region: 'Both' };
  }

  if (
    /\b(ghor|bati|kolshi|balti|jhata|jharu|thala|chamoch|chhuri|boti|shil|korai|kadai|chaki|belon|hata|khunti|piri|alna|almari|ayna|chiruni|sabaan|gamla|moshari|balish|toshok|chador|gamcha|gamchha|dhuti|saree|sharee|sari|pajama|payjama|churidar|frock|petticoat|choti|chappal|juto|juta|dupatta|rumal|khata|boi|kolom|rabar|rubber|sharpener|inkpot|lantern|hariken|tubewell|ghori|tala|chabi|baranda|janla|thakur ghor|taktaposh|surma|sinduk|pata|jhajhri|lot|lota|kham|kagoj|dori|sutli|sui suto|suto|perek|kodal|randa|chheni|pakha|kantha|plate|glass|bottle|botol|box|baksho|card|marksheet|bench|khorkhori|kupi|dhupkathi|agarbati|mombati|switch|plug|drum|belt|kapor|jama|lungi|panjabi|nupur|bala|choshma|chhata|boroline|kulo|madur|pidim|hamandista|shora)\b/.test(
      w,
    )
  ) {
    return { category: 'Household Items', region: 'Both' };
  }

  if (
    /\b(pahar|jheel|beach|island|dwip|river|nodi|canal|road|town|market|bazar|crossing|station|stand|barrage|dam|mondir|mosque|palace|rajbari|plassey|palashi|tarakeshwar|kalna|contai|tamluk|haldia|asansol|madhyamgram|barrackpore|kanchrapara|nabadwip|krishnanagar|baharampur|berhampore|balurghat|sandakphu|lolegaon|samsing|lataguri|chopra|islampur|farakka|mayapur|tarapith|arambagh|joyrambati|belur|dakshineswar|gangasagar|santragachi|shankarpur|mandarmani|digha|tajpur|chandipur|purulia|bankura|midnapore|cooch behar|darjeeling|kalimpong|kurseong|malda|birbhum|nadia|hooghly|sodepur|halisahar|gobardanga|ranaghat|shantipur|chakdaha|bongaon|basirhat|canning|gosaba|kakdwip|namkhana|hasimara|birpara|falakata|alipurduar|jalpaiguri|english bazar|raiganj|gangarampur|katwa|uluberia|kolaghat|singalila|tiger hill|phalut|sevoke|buxa|jaldapara|chapramari|neora|mirik|suntalekhola|jhalong|bindu|rishop|joychandi|garhpanchkot|barh|barhanti|baranti|mukutmanipur|panchet|maithon|durgapur|siliguri|kharagpur|debagram|nawabganj|kanthi|sonada|salanpur|lalgarh|indas|bakhali|rajabhatkhawa|kotulpur|bally|nalban|jamuria|bandwan|kultali|patharpratima|baduria|hasnabad|tufanganj|baidyabati|kalchini|adra|agarpara|dankuni|dinajpur|raniganj|domjur|ukhra|madarihat|memari|amta|bhangor|baghmundi|malbazar|pandabeswar|kalyani|nibedita|rupnarayan|bhagirathi|ajay|teesta|padma|mayurakshi)\b/.test(
      w,
    )
  ) {
    return { category: 'Famous Places', region: 'West Bengal' };
  }

  if (
    /\b(gachh|gach|ful|phool|phul|bon|jongol|jhorna|nodi|pukur|dheu|megh|brishti|kuasha|akasha|akash|rod|hawa|shapla|shaluk|kash|padma|bokul|joba|shiuli|krishnachura|krishnochura|radhachura|palash|togor|bel|neem|banyan|mango|khejur|kathal|supari|narikel|ashwattha)\b/.test(
      w,
    )
  ) {
    return { category: 'Nature', region: 'Both' };
  }

  if (
    /\b(pakhi|pakhir|shalik|kokil|bok|moyur|moyna|ghughu|chorui|doel|payra|babui|pankouri|kak|machhranga|tiya|pecha|hash|hansh)\b/.test(
      w,
    )
  ) {
    return { category: 'Birds', region: 'Both' };
  }

  if (
    /\b(goru|chhagol|kukur|biral|shial|khorgosh|badur|pipre|poka|makorsha|kachhim|byang|shap|ajogor|gokhro|keute|darash|kathbirali|bagh|horin|bhimrul|moumachhi|shushuk|kumir|beji|banor|bachhur|jonaki|ghash phoring)\b/.test(
      w,
    )
  ) {
    return { category: 'Animals', region: 'Both' };
  }

  if (
    /\b(didun|thakurma|thamma|thammi|dida|didar|nanabari|mama bari|mamar bari|mashi|mashir|pishi|pishir|kaku|jethu|jethur|jethima|jethamoshai|jamai|shashuri|boudi|notun bor|notun bou|nati|bondhu|didi bhai|dutta bari|thakur bari|meshor|mesho|mejodidi|sejodidi|boro jamai|boro pishi|chhoto mashi|atiyo|nanad|deor|bhagne|bhatija|bhashur|nonod|shala|boroma|borodidi|dadabhai|didibhai)\b/.test(
      w,
    )
  ) {
    return { category: 'Bengali Relationships', region: 'Both' };
  }

  if (
    /\b(wala|cobbler|midwife|potter|muchi|darji|dhopa|napit|rakhal|chashi|jele|majhi|majhir|ghatak|purohit|granthi|mali|ukil|vakil|daktar|teacher|mastermoshai|headmaster|compounder|karigor|tantubay|shilpi|panchayat|member|chalok|puller|feriwala|kormi|ticket babu|office babu|police babu|thana babu|guard|sepoy|kotwal|zamindar|babu|sutradhar|conductor|hawker|mistri|dakpiyon|moual)\b/.test(
      w,
    )
  ) {
    return { category: 'Professions', region: 'Both' };
  }

  if (
    /\b(khela|football|cricket|badminton|carrom|ludo|ekka dokka|danguli|kushti|kusti|mallakhamb|catch dhora|boundary|pitthu|guli|ha-du-du|kabaddi|gollachut|bouchi|lukochuri|kanamachi|pasha|marbel|latim|lattoo|ghuri)\b/.test(
      w,
    )
  ) {
    return { category: 'Sports', region: 'Both' };
  }

  if (
    /\b(gaan|sitar|tabla|dotara|ektara|dhrupad|bhawaiya|jhumur|baul|khanjani|khanjari|manjira|kartal|ranasingha|turhi|nagara|sanai|shinga|madol|tanpura|sarangi|cymbal|khol|theatre|mancha|natok|tarja|jatra|kabigaan|kobigan|panchali|pala|patachitra|terracotta|dokra|putul|shola|tant|bengali|upokotha|rupkotha|upanyas|comics|rabindranath|arijit|shreya|rituparno|satyajit|soumitra|uttam|suman|gopal bhar|thakumar|goenda|bhoot|brahmadaitya|nishi|daini|jinn|rakhosh|chhau|alkap|tusu|bhatiali|gambhira|nazrul|feluda|byomkesh|tenida|kakababu|manna dey|hemanta|lata|sandhya|prosenjit|dev|jeet|mithun)\b/.test(
      w,
    )
  ) {
    return { category: 'Bengali Culture', region: 'West Bengal' };
  }

  return { category: 'Trending Bengali Expressions', region: 'West Bengal' };
}

export function toSeedTuples(rawList: readonly string[]): SeedTuple[] {
  return rawList.map((raw) => {
    const clean = raw.trim().replace(/\s+/g, ' ');
    const display = clean.charAt(0).toUpperCase() + clean.slice(1);
    const { category, region } = classifyBanglish(clean);
    const diff: Difficulty =
      clean.length <= 8
        ? 'easy'
        : clean.length >= 17 || clean.split(' ').length >= 3
          ? 'hard'
          : 'medium';
    return [display, [], category, diff, region];
  });
}

const RAW_USER_EXPANDED_2: readonly string[] = [
  'Aamer chutney', 'Tusu parob', 'Madhyamgram', 'selfie tola', 'Arijit Singh',
  'Ilish machher paturi', 'kola muri', 'bazar goli', 'Sabaan', 'Barrackpore',
  'khanjani', 'Pandal', 'Man obhiman', 'debagram', 'bhawanipore', 'nawabganj',
  'alu chop', 'khunsuti', 'Suman', 'susunia pahar', 'daat maja', 'nil bari',
  'Katra Mosque', 'dhak er chamra', 'mill para', 'Kumartuli', 'makha sondesh',
  'Dherosh', 'aam kuri', 'Postor bora', 'jol khawa', 'axis mall', 'Arey baba',
  'lotkon', 'rajbari', 'gola betha', 'toto chora', 'rui peti', 'Machh wala',
  'plassey', 'gur er gondho', 'mountain road', 'alu posto', 'Matha gorom',
  'Nanabari', 'Asansol', 'Susunia', 'Aam', 'aam pora', 'result berono',
  'purohit thakur', 'shankha shona', 'roshogolla rosh', 'roll er sauce',
  'sada bari', 'kanthi', 'grihokormi', 'Protibeshi', 'shorshe ilish er jhol',
  'sonada', 'Biye', 'chhagoler haat', 'taktaposh', 'bioscope dekha', 'nupur',
  'sagar beach', 'Ghomta', 'shankha kaj', 'ashwattha gachh', 'alu tikki',
  'dhai ma', 'Hawai choti', 'Goenda', 'jhogra kora', 'pui shak bora', 'rosh bora',
  'Bosha', 'pata jhora', 'Chol beriye pori', 'rangoli', 'lal shak',
  'ward member', 'rabindra sadan metro', 'alarm ghori', 'terracotta',
  'Lau chingri', 'Kothay jabi', 'dhrupad', 'dlf two', 'machh kata', 'halud',
  'chondon', 'shankarpur', 'Nolen gurer patishapta', 'karigor', 'matir bati',
  'outram ghat', 'Shoshankali', 'borir jhol', 'boi er molat', 'mukh dhowa',
  'haat tali', 'gur er chire', 'bijoya', 'Baharampur', 'Sampradan',
  'Purulia Chhau', 'goru ghor', 'Abhiman', 'Rui machher jhol', 'kulhar', 'nadia',
  'ada bata', 'gur er chamoch', 'ghatak', 'theater road', 'payesh bhog',
  'kathi roll er paratha', 'gur er malpua', 'Dhunuchi protijogita', 'sada dhuti',
  'ATM booth', 'jal fela', 'baguiati crossing', 'princep ferry', 'Kartik',
  'pitthu', 'cha chhana', 'Kanchrapara', 'pan pata', 'dhuno', 'airport gate',
  'kobiraj', 'muri bhaja', 'dala sajano', 'Tangra machher jhol', 'malai kulfi',
  'cha dokan', 'lakhsmikanta rajbari', 'city centre crossing', 'Pujo committee',
  'bidhannagar road', 'farakka barrage', 'Sagar Island', 'launch ghat', 'sutli',
  'Cha', 'Dakshineswar', 'joynagar', 'baansh', 'Puchka', 'Sabdhane ja',
  'poush parbon', 'baranti', 'midwife', 'cobbler', 'level crossing',
  'sandesh er chhancha', 'anadi cabin', 'current chole jawa', 'Shiva', 'Didun',
  'Thak na', 'Kal dekha hobe', 'hash charano', 'Ayna', 'new town road', 'bali',
  'shobjir bajar', 'Mahishasur', 'Jolbhora sandesh', 'mathabhanga',
  'Nababarsho procession', 'shorshe chingri', 'midnapore', 'Rabindranath Tagore',
  'banshi shona', 'muchi', 'simlapal', 'college street coffee house', 'muri moa',
  'airport bus stand', 'jol er dhar', 'salanpur', 'Contai', 'mati diye putul',
  'Jamai Shashti', 'konokanjoli', 'tollygunge metro', 'kestopur canal',
  'lalgarh', 'alor roshnai', 'mishri', 'dudh er payesh', 'shorshe guro',
  'Nabadwip', 'baghbazar ferry', 'sanai bajna', 'Kanna', 'chaap', 'Kola bou',
  'Radhatilak chaal', 'Prinsep Ghat', 'Ebar ki hobe', 'frock',
  'Bhasha shahid dibas', 'chandannagar er jolbhora', 'roll call', 'boro tip',
  'Pithe', 'Madan Mohan temple', 'tarakeshwar', 'lantern', 'notun gur', 'Tala',
  'ferry ghat', 'manjira', 'toofanganj', 'alu diye dal', 'kolaghat',
  'gur er til', 'alu parota', 'methi', 'gitanjali metro', 'pala gaan', 'ajogor',
  'kolai', 'alu diye mocha', 'dipaboli', 'bajubandh', 'chokh dekha', 'bangaliana',
  'santragachi jheel', 'Gangasagar', 'badam bhaja', 'Kanshor', 'navaratna mondir',
  'rag kora', 'panchali gaan', 'Kojagori Lakshmi pujo', 'Eto deri keno',
  'sada til', 'Thakurma', 'tejpata', 'teesta nodi', 'Cholbe na', 'Bondhu',
  'radio antenna', 'Parshe machher jhal', 'pajama', 'gokhro', 'Titagarh',
  'chicken biryani', 'tok jol', 'shapla', 'kochu shak', 'alpana',
  'Ganga nimonton', 'radhatilak chal', 'kolomdan', 'basmati chal', 'pola',
  'Chitol mach', 'tant er haat', 'purono rajbari', 'dori', 'tant shilpo',
  'dim curry', 'lal saree', 'chhola bhaja', 'pranayam', 'aya', 'ghugni makha',
  'howrah market', 'bou er paye alta', 'shol machh', 'Boi Mela', 'shonibar',
  'Alakshmi bidai', 'bel er shorbot', 'noukar pal', 'bhetki fry', 'man bhangano',
  'ruby crossing', 'tyangra machh', 'curry pata', 'Mahishasuramardini',
  'bhawaiya gaan', 'shalik dak', 'Pujo parikrama', 'Mechho bhoot', 'Chitoi pithe',
  'Didi bhai', 'shorshe tel', 'city college', 'math er dhar', 'phooler mala',
  'biryani', 'ochena poth', 'kaan fota', 'dukkho', 'shinga', 'rail line',
  'madol shona', 'Howrah Bridge', 'dhan bhana', 'nath', 'Eden Gardens',
  'Golda chingri malaikari', 'deuri', 'tubewell', 'korola', 'Mukundapur', 'Jalebi',
  'rongin kagoj', 'haate tholi', 'shobhabazar natmandir', 'aamra', 'Rabar',
  'Rath mela Mahesh', 'tritiya', 'Chhanar kofta', 'thor chorchori', 'Marksheet',
  'Chitol machher muitha', 'shankha bajano', 'surma dani', 'kasundi guro',
  'Shreya Ghoshal', 'uttam mancha', 'Dida bari', 'lal alu', 'kakra',
  'bhaat nama', 'shap', 'mon kemon', 'jagannath mondir', 'Kochuri', 'Jonmodin',
  'holud saree', 'kaju', 'jhajhri', 'notun bor', 'gariahat tram depot',
  'admit card', 'Dhuti', 'kalna', 'deshapriya park', 'indas', 'luchi alur dom',
  'shankha dhoni', 'Upanyas', 'Alur dom', 'bidhan sarani', 'singalila',
  'Mishti doi in matir bhnaar', 'gur er dokan', 'kochuripana',
  'purono diner kotha', 'petticoat', 'Jele', 'Bonbibi pujo', 'bidyut chomkano',
  'para culture', 'shani bar', 'Arambagh', 'langol', 'dhol shona',
  'naktala udayan', 'Mishti pulao', 'lebu cha', 'school bell', 'morai',
  'jadavpur railway', 'dol yatra', 'Salt Lake', 'kesar bhog', 'dim toast',
  'methi phoron', 'Makha bhaat', 'agarbati', 'malai chop', 'Fuchka wala',
  'magnet', 'pata khat', 'cha wala', 'rabindra sarobar metro', 'Kirtaniya',
  'chhagol charano', 'santragachi ferry', 'alipurduar town', 'girish mancha',
  'bakhali', 'switch board', 'shial', 'dewal tak', 'Darun byapar', 'rail kormi',
  'palong shak', 'posto dana', 'gur er haat', 'rajabhatkhawa', 'nouka baich',
  'belur', 'dudh er glass', 'chain', 'khat er niche', 'dim er jhol',
  'mukher hasi', 'Laf', 'surma', 'Bhog', 'camac street', 'Chhelebela', 'Mihidana',
  'baul er sur', 'notun gur er naru', 'nacha', 'telebhaja adda', 'Chandannagar',
  'Park Circus', 'Jagaddhatri pujo Chandannagar', 'joka bus stand',
  'grishmer dupur', 'rickshaw puller', 'aam gur', 'New Town', 'Minerva Theatre',
  'kagojer plate', 'Balurghat', 'Nati natni', 'dim er devil', 'kokil',
  'piyal bon', 'Lake Gardens', 'Papor bhaja', 'college para', 'Haldia',
  'chomchom', 'utsaho', 'Rasgulla', 'annapurna pujo', 'chalak', 'baansh bon',
  'goru kena', 'hasnahena', 'kol chhara', 'Seen kore rakhish na',
  'peyaj roshun bata', 'cha er dokan', 'doi chire', 'telengabagan',
  'garden reach ferry', 'haat bosha', 'uludhwoni', 'Shashuri', 'jhulon yatra',
  'natun boi', 'Jamai', 'prodip mala', 'kupi bati', 'bajarer tholi',
  'Mochar ghonto', 'pet betha', 'chashi', 'bel', 'IIT Kharagpur',
  'purono chhobi', 'nodir dhar', 'Ledikeni', 'natai dhora', 'uluberia',
  'lemon tea', 'rakhal', 'katwa', 'Benchmate', 'rubber', 'khor diye kathamo',
  'mitra cafe', 'khanjari', 'shil nora', 'post office babu', 'Muri naru',
  'dhakuria', 'pakhi basa', 'elgin road', 'bhoot er raat', 'Bati', 'ranasingha',
  'chowki', 'ruby bus stand', 'diamond harbour road', 'city centre new town',
  'Dim sheddho', 'jeera rice', 'ghungur', 'thor', 'Nabanna dhan', 'Farakka',
  'Jhata', 'babu', 'kharbuja', 'Luchi torkari', 'tetul achar', 'bhajan',
  'Lalbagh', 'kaner dul', 'Sarsuna', 'kagojer pakhi', 'digha sea beach',
  'Lolegaon', 'Jadavpur', 'Himalayan Mountaineering Institute',
  'tollygunge tram depot', 'Shosha', 'cholar ghugni', 'morer matha', 'gombhir',
  'biyer mishti', 'chalta bagan', 'Rakhi', 'kabigaan', 'taka bag',
  'nouko baich', 'Jethamoshai', 'nodir dheu', 'enchor kosha', 'jol rong',
  'Sandakphu', 'kolaghat tap bidyut', 'aam kora', 'kolaboti', 'dhone pata', 'bok',
  'Bhaja muger dal', 'tel er shishi', 'kotulpur', 'phuchka aloo', 'hichki otha',
  'mathar topi', 'rumal', 'bally', 'Mama bari', 'boti', 'cha khawa',
  'Santhali hul', 'bhata pora', 'hari', 'baliganj station', 'shukno lonka bata',
  'anarosh', 'nib', 'Chol kheye ashi', 'Ekdom thik', 'mathay haat',
  'police babu', 'potua', 'jeere phoron', 'Mulo', 'chheni', 'Bhalo kore',
  'Gobardanga', 'Kolkata', 'nalban', 'rubber hariye', 'Halisahar',
  'machher haat', 'kajol lota', 'matir handi', 'Gram panchayat pradhan',
  'luchi bhog', 'phuchka wala', 'gur er sandesh', 'haat bar', 'pora bari',
  'vakil', 'alu diye kochu', 'Aam pora shorbot', 'shola kaj', 'dacre lane',
  'borof gola', 'perek', 'zamindar', 'tantubay', 'gur er nimki', 'borof pani',
  'Koi machher tel jhol', 'ghum bhanga', 'Bujhte parli', 'data chingri', 'Bori',
  'biryani dim', 'shankarpur sea beach', 'lukono sinduk', 'buxa tiger reserve',
  'muro ghonto', 'krishnanagar sarpuria', 'Aloo chop', 'peyaj bata',
  'gur er jol', 'alosh', 'boroshi', 'mali', 'ticket babu', 'porichito',
  'Vishwakarma Pujo', 'jadavpur market', 'meshor bari', 'Kheerer naru',
  'Taaler bora', 'Ilish dim bhaja', 'boro rasta', 'supari', 'Gopal Bhar',
  'jagannath rath', 'councillor babu', 'jolpai', 'atar', 'Bhasha Dibas',
  'Mall Road Darjeeling', 'ghee prodip', 'ektara shona', 'jhumur gaan',
  'murgi dak', 'Mashi', 'Toto parob', 'jadavpur central road',
  'Shanti te thakte de', 'potter', 'ajay nodi', 'thakur bari', 'shibpur ferry',
  'ilish diye khichuri', 'kole neowa', 'Dhur baba', 'golapkhas aam', 'Rajarhat',
  'Aarti', 'gondhoraj lebu', 'station para', 'gur er bati', 'mastermoshai',
  'Aanka', 'bazar kora', 'chapramari', 'Loha', 'shapla pata', 'Kheye ne',
  'Rosogolla', 'shyambazar metro', 'terracotta mondir', 'drawing khata', 'Papad',
  'Diamond Harbour', 'cream biscuit', 'Tarakeswar', 'punti', 'dhama',
  'shishir pora', 'karpur', 'birendra krishna', 'Tangra mach', 'ludo khela',
  'andarmahal', 'turhi', 'mocha', 'boi', 'biyer alpona', 'Raj Bhavan', 'jamuria',
  'Kathal', 'Krishna', 'hurricane', 'Lau ghonto', 'bonde', 'sendha noon',
  'tridhara', 'pakhir dak shona', 'Hindustan Park', 'Katla mach', 'Tenzing Rock',
  'Jinn', 'Mughlai parota', 'Samsing', 'cymbal', 'krishna mondir', 'Mojar',
  'birbhum', 'asutosh college', 'gorom cha', 'mukhe hasi', 'choti',
  'gur er purono', 'tikli', 'moong dal khichuri', 'hindustan club', 'dotara shona',
  'Langcha', 'panifol', 'Bhai Phonta', 'gayeshpur', 'rodela dupur',
  'chokh muchhe dewa', 'mahalayar bhore', 'muri makha', 'Malai cha',
  'malda r aam', 'rabindra sarobar stadium', 'basanta cabin', 'school dress',
  'kakrol', 'matka kulfi', 'kham', 'Ki re', 'Durga', 'dudh chire', 'Ballygunge',
  'thanda jol er botol', 'magur machh', 'krishnanagar sarbhaja', 'dutta bari',
  'Ektu komao', 'Aloo bhaja', 'Monohara', 'biyer topor', 'kotha rakha',
  'dhak er awaj', 'boi er haat', 'Mombati', 'dal dhowa', 'mecho bhoot',
  'juta selai', 'Prodip', 'Jol kheye ne', 'Hatibagan', 'satyanarayan pujo',
  'koi machh', 'Rasikbil', 'Pishi bari', 'rasmancha', 'alu diye ghugni', 'amra',
  'dhan jhara', 'Kanta chamoch', 'Chor', 'Dudh wala', 'majhir gaan',
  'Matha noshto', 'Dekha jak', 'lake market', 'gol tip', 'lichu bagan',
  'kali mondir', 'biral dak', 'akhrot', 'bandwan', 'alu diye shak', 'fulshojja',
  'shukno lonka phoron', 'Kash phool', 'chaturthi', 'jol kochu', 'piri',
  'janla bondho', 'machher bajar', 'Kochuri torkari', 'bishnupurer pera', 'Malda',
  'narkel bora', 'bagda chingri', 'lau bora', 'album khola', 'notun jama',
  'sagar dwip', 'sal bon', 'pitaler lota', 'mohammad ali park', 'radhaballavi',
  'Savlon', 'kultali', 'Kolom', 'jama khola', 'alu dom', 'Durgapur barrage',
  'aam kasundi', 'carrom khela', 'Mejodidi', 'Nabanna', 'Sejodidi', 'babubagan',
  'ganga aarti', 'bow barracks', 'bhaja jeere', 'cha er bhar', 'Ki byapar',
  'compounder', 'tiffin break', 'Mayapur', 'Thakur ghor', 'Shitala pujo',
  'salt lake campus', 'pipre', 'Katla machher kalia', 'park street metro',
  'gubore poka', 'dhakna', 'jaldapara', 'Belur Math', 'Swadhinota Dibosh',
  'jamai shoshthi', 'Belgachia', 'toto chalok', 'gachh lagano',
  'aparajita phool', 'Alna', 'Golpo boi', 'bus stand', 'Rabindra Bharati',
  'sil batta', 'patharpratima', 'Tajpur', 'Lebu', 'Bhaat ghee alu sheddho',
  'pet khide', 'kath', 'putli', 'bankura town', 'Thamma', 'Porha', 'lal gamchha',
  'muchi para', 'football goal', 'mora', 'sovabazar ghat',
  'karunamoyee bus stand', 'Garh Panchkot', 'Bodhon', 'Hanuman', 'catch dhora',
  'Ram', 'hazra road', 'barisha club', 'kansh ghash', 'gur er jilipi',
  'mach dhorar jal', 'chala', 'Golpo marish na', 'khaler jol', 'hash dak',
  'patali gur', 'Joyrambati', 'dhaker kathhi', 'hatibagan market', 'parshe',
  'Jhinge posto', 'beli phool', 'khirki', 'Dharma thakur pujo',
  'oshudher dokan', 'bosepukur', 'ol', 'cholar dal e narkel', 'Fuluri',
  'sheet er kuasha', 'gorib', 'Kothay jaccho', 'korai', 'obhiman', 'Lataguri',
  'teghoria', 'bhoot mukhosh', 'projapoti', 'sombar', 'Camphor',
  'chicken roll er sauce', 'dokra kaj', 'rupkothar golpo', 'kulor bati',
  'rai bahadur', 'taar jora', 'jhal chanachur', 'Birpara', 'Rabindra Sadan',
  'sisir mancha', 'mashkalai dal', 'Notun bou', 'alu diye potol', 'mani square',
  'chilapata', 'Bhowanipore', 'alu diye lau', 'bell', 'Ki moja', 'palashi',
  'narkel bhog', 'khejur gur er ice cream', 'Bati chorchori', 'Shorshe bata',
  'chand tara', 'ata fol', 'jhinuk bhaja', 'sector four', 'kacha aam',
  'Brahmadaitya', 'club er adda', 'dupatta', 'Adda', 'ghori meramot',
  'sui suto', 'purohit', 'tram bell', 'nodir ghat', 'shankhari', 'Baranda',
  'dangal', 'kodal', 'kosha mangsho luchi', 'Kharagpur', 'fire asha',
  'patrasayer', 'Gaye holud', 'Bhai phota thala', 'kalimpong town',
  'ahiritola ghat', 'sonar', 'chhagol dak', 'noon', 'Khata', 'Koi mach',
  'kestopur', 'badur', 'tejpata phoron', 'andal', 'Furfura Sharif',
  'shyambazar tram depot', 'kak', 'neora valley', 'pet bhore', 'tiretta bazar',
  'Dekha', 'tabla', 'nagara', 'sitar', 'Balti', 'kavi subhash metro',
  'jui phool', 'annaprashon', 'Rash mela Cooch Behar', 'patla chador',
  'Bhadu gaan', 'girish park', 'Henry Island', 'phuljhari', 'shobjir haat',
  'Chopra', 'Echor chingri', 'Siliguri', 'hachi', 'lal tip', 'mohuri',
  'Islampur', 'Bou boron', 'baghbazar', 'karimpur', 'Prasad', 'coaching bari',
  'Chop', 'Aiburo bhaater bhoj', 'naam sankirtan', 'city centre one', 'Daini',
  'uchhe bhaja', 'dhakuria station', 'anklet', 'nabami', 'mukh bhar kora',
  'chakla', 'armenian ghat', 'ahiritola', 'Chire pulao', 'Nolen gur er sandesh',
  'Antorjatik Matribhasha Dibosh', 'fisherman', 'Krishnanagarer sorpuria',
  'kashi', 'ghugni wala', 'kashipur', 'shaluk phool', 'kanshar thala',
  'jharu dewa', 'nayagram', 'prodip jala', 'misti kumro', 'Phool sojja',
  'ghughu', 'purnima raat', 'shapla phool', 'khatar pata', 'Sandhi pujo',
  'howrah bus stand', 'hooghly riverbank', 'Hoye jabe', 'pailan',
  'Rituparno Ghosh', 'dab er jol', 'kak dak', 'Jhamela koris na',
  'Satyajit Ray', 'rater bazar', 'avani riverside', 'kanshi', 'Soumitra Chatterjee',
  'gur er naru', 'Amar pala', 'shola', 'burra bazar', 'amavasya', 'bon biral',
  'paan pata', 'Aloo tikki chaat', 'churi', 'chokhe kajol', 'brishti pora',
  'boi ferot', 'Golpo', 'Musur dal', 'Ghum', 'biye raat', 'chorui', 'khushi',
  'moja', 'alta dani', 'biye bari', 'Sarpuria', 'Malpua pithe', 'Kacha lonka',
  'phuchka jhal', 'baduria', 'ekka dokka', 'mamar bari', 'hasnabad',
  'kukur dak', 'nagordola chora', 'mon mora', 'ghonta bajano', 'thakur dalan',
  'chander raat', 'jatishpur', 'Marble Palace', 'bag kandhe', 'Ki bhoyanok',
  'baul gaan', 'alu diye torkari', 'taler rosh', 'Aloo sheddho', 'plug point',
  'kumor para', 'potol er dorma', 'kissa', 'Shantipur', 'pecha dak',
  'shukrobar haat', 'boundary mara', 'Dhonepata bata', 'Dhopa', 'sarangi',
  'Chhanar jilipi', 'kosha patha', 'nishi dak', 'class er bench', 'dhakai saree',
  'ranna bati', 'alu khete', 'Pui chingri', 'Aajke adda hobe', 'slate pencil',
  'dak baksho', 'kakra bhuna', 'chingri', 'doel', 'payra', 'Sobji wala',
  'pukurer dheu', 'patachitra gaan', 'a j c bose road', 'tufanganj', 'kalojire',
  'peyaji lonka', 'Khichuri bhog', 'gur er pitha', 'sepoy', 'bamboo pakha',
  'Chorchori', 'Kolhapuri chappal', 'kirtan', 'Lakshmi', 'mehendi aka',
  'gorur gari', 'Chinigura chaal', 'sealdah bus stand', 'Ghoti gorom', 'chini',
  'machher kalia', 'Tok jol phuchka', 'alukabli masala', 'tcs gitobitan',
  'topshe machh', 'Toshok', 'MCB', 'ranaghat er pantua', 'machh kena',
  'kacha tetul', 'samudrik noon', 'rashbehari', 'Chashabhai', 'chalta',
  'shobji kena', 'khali pete', 'note shak', 'khorkhori', 'Dekhe shune',
  'college street tram route', 'Shol machher jhol', 'khol shona',
  'machher jhol', 'dhak bajna', 'natok', 'Joynagarer moa', 'pat', 'Ki jinish',
  'kalyani university', 'narikel gachh', 'baul', 'babughat ferry',
  'belur math ferry', 'Pore kotha bolbo', 'debipokkho', 'Narkel sandesh',
  'pranohora', 'Navami', 'dorjar toron', 'Halkhata', 'Cooch Behar palace',
  'tholi', 'Rahasya', 'dum dum metro', 'dhaaker taal', 'ful bajar',
  'Kheerer chop', 'bhoy', 'Kosha mangsho', 'Ilish bhaja', 'haar pora',
  'pakhir dak', 'Ghol', 'sector one', 'kapor pora', 'Chandipur', 'tal gachh',
  'Mala bodol', 'jal er phans', 'dewal ghori', 'Boudi', 'churmur makha',
  'bandhakopi ghonto', 'sealdah market', 'Joss hoyeche', 'chaler payesh',
  'Tollywood', 'sindur pora', 'ashirbad', 'kashbon', 'Dhak protijogita',
  'bisorjon', 'baidyabati', 'katla machh', 'pishir bari', 'kathgolap',
  'raja rammohan roy road', 'kalchini', 'ful wala', 'notun gur er gondho',
  'andhokar goli', 'cha biscuit', 'tarja', 'mutton chop', 'adra', 'alta',
  'bhagirathi nodi', 'nak fota', 'Netaji', 'chutor', 'rohu', 'em bypass',
  'mukhe chondon', 'kabiraji salad', 'sutradhar', 'bhanga mondir', 'O ma go',
  'daton', 'kochu chingri', 'agarpara', 'nurse didi', 'gur er khai',
  'chupchap', 'gamchha', 'dhak bajano', 'doel dak', 'dankuni', 'jute craft',
  'boka', 'Shukto', 'Labra torkari', 'narkel diye chingri', 'Thammi',
  'phool tola', 'Devi bodhon', 'ada roshun bata', 'lal bari', 'mishti dokan',
  'Suchitra Sen', 'baithak khana', 'Gangarampur', 'chabi wala', 'Bardhaman',
  'jatra pala', 'motor bhaja', 'bajarer jhuri', 'sofeda', 'pabda',
  'dab chingri', 'dinajpur', 'comics', 'ghor', 'sreebhumi sporting',
  'lebur achar', 'Rannaghor', 'Shyambazar', 'Echorer torkari', 'khorgosh',
  'Ashtami', 'khata jama', 'inland letter', 'chop muri', 'Boro pishi', 'kotwal',
  'Gaan', 'padma nodi', 'Dalpuri', 'Olabibi pujo', 'fan bondho', 'behala bazar',
  'norom pak', 'Ja baba', 'biren roy road', 'dhone', 'bus chalok', 'chhakni',
  'Malpua', 'Kaku', 'boat ride', 'katla kalia', 'Azimganj',
  'Bou er mukh dekha', 'Canning', 'gamchha pora', 'Hasimara', 'gur er handi',
  'belt', 'gaan gaoa', 'narkel diye dal', 'toto wala',
  'Narkel diye chholar dal', 'Gosaba', 'feriwala', 'khoi bhaja',
  'mangshor jhol', 'cycle mechanic', 'Kalimpong', 'keute', 'Khir er goja',
  'krishnanagar putul', 'golbari', 'kagojer tukro', 'behala friends', 'moyur',
  'Rock Garden Darjeeling', 'machher dim bora', 'ranna didi', 'Peas kochuri',
  'kathbirali', 'garam masala', 'posto diye torkari', 'Bou bhat', 'suto',
  'jire', 'Adina mosque', 'kochu shak bora', 'Thik ache', 'Poila Boishakh',
  'ahiritola ferry', 'chand tip', 'princep ghat', 'kapor mela',
  'rabindra tirtha', 'Haarikath', 'Shona', 'matha forest', 'kamarbandh',
  'Lichu', 'mishti wala', 'joychandi pahar', 'nolen gur sandesh', 'dalhousie',
  'Bindu', 'bhaja mug', 'fuler haat', 'Chhoto mashi', 'kamar', 'gupto dhon',
  'mangsho bhuna', 'begun pora', 'paan sajano', 'mourala', 'Ranaghat',
  'mishti kena', 'Dol Jatra', 'bhangor', 'baghmundi', 'kumro bhaja', 'guard',
  'Ashke pithe', 'Kone jatri', 'memari', 'khopa', 'chhoto tip', 'hariye jawa',
  'amta', 'pata pora', 'kala mandir', 'rakhosh mukhosh', 'Chabi', 'thana babu',
  'dewal chhobi', 'makorsha', 'randa', 'krishnachura', 'khunti narano',
  'baul mela', 'load shedding', 'Boroline tube', 'muri cha', 'English Bazar',
  'kapor bodlano', 'Granthi', 'achar dewa', 'atap chal', 'gangasagar ferry',
  'daktar babu', 'robibar', 'ultadanga flyover', 'matir kolshi', 'tram depot',
  'Snan yatra', 'Lata Mangeshkar', 'Jeere', 'Gamla', 'Khejurer rosh',
  'fulkopi bora', 'Boro jamai', 'kham bondho', 'Kothay achish', 'kagoj wala',
  'kantha silai', 'prasad er thala', 'gur er rosh', 'Bor jatri', 'shaluk',
  'punti machh', 'Posto bata', 'tormuj', 'alu diye fulkopi',
  'ilish machher dim', 'shondhya arati', 'matir glass', 'guli khela',
  'tiger hill', 'sinduk', 'gondhoraj shorbot', 'Baba', 'tarpan', 'durba ghash',
  'murgir rezala', 'tetul', 'purnima', 'malbazar', 'probad', 'kacha holud',
  'kul', 'dinmojur', 'Churidar', 'Echorer dalna', 'itor', 'chhoto alu',
  'prarthona', 'O baba', 'tanpura', 'shantiniketan bag', 'joljeera', 'muchipara',
  'port area', 'mandirer ghonta', 'danguli khela', 'saree', 'Chhanar dalna',
  'bari bodol', 'pankouri', 'Aloo kabli', 'oviman', 'pandabeswar', 'Gajan',
  'lattoo ghurano', 'amloki', 'agun jala', 'rabindra setu', 'laf dewa',
  'Durga Pujo', 'dhundul', 'mallakhamb', 'rosh nama', 'chhau nach',
  'Alipurduar', 'Basanta Utsav Santiniketan', 'haat pakha', 'notun bhat',
  'khejur gachh', 'Majhi', 'gur er rong', 'Ki obostha', 'wipro more', 'Kankal',
  'hand pump', 'Kolkatar murgir biryani', 'taka poisha', 'thakumar jhuli',
  'telegram', 'talshash', 'akash prodip', 'Kaal ratri', 'ghum parani gaan',
  'babui', 'bori bhaja', 'gur er pitha utsab', 'Peace Pagoda', 'Baguiati',
  'Sevoke', 'ashirbad dewa', 'shibpur botanical garden', 'lyangcha',
  'Chaitra sankranti', 'ferry ride', 'gram sabha', 'kartal shona', 'upokotha',
  'Fazli aam', 'tala mara', 'Pujor ghonta', 'Dodhi mongol',
  'college square swimming pool', 'sonajhuri bon', 'anchol diye mukh muchha',
  'bor er mukut', 'dlf galleria', 'Samosa', 'mourola machh', 'gorom hawa',
  'Poila Boishakh mela', 'kirtan er taal', 'kushti', 'Pushpanjali',
  'kumortuli sarbojonin', 'Chap nei', 'gram banglar mela', 'Taal er luchi',
  'baluchari saree', 'Papri chaat', 'sheetala pujo', 'tulsi pata', 'shilpi',
  'Bardhamaner sitabhog', 'Mashi bari', 'amrapali aam', 'howrah maidan',
  'ghee phoron', 'dai', 'vip road', 'oporichito', 'nolen gur roshogolla',
  'fakir', 'Writers Building', 'Kulfi falooda', 'jharbati', 'chalk dhulo',
  'purono para', 'gondhoraj lebu jol', 'Beleghata', 'boroi gachh',
  'Norom pak sandesh', 'tala pratoy', 'muri dudh', 'sreebhumi', 'drum',
  'supari gachh', 'Alpona', 'deri kore otha', 'Teesta bazaar',
  'new barrackpore', 'boi wala', 'pitaler thala', 'dhora machh',
  'rupnarayan nodi', 'lojja', 'Kacha golla', 'kajol dani', 'Moshari',
  'nakshi kantha', 'kachhim', 'alu chokha', 'shelf', 'maya', 'norwester hawa',
  'kansari', 'joler kol', 'Aloo bora', 'dhutura phool', 'strand road', 'Sita',
  'Ki brishti', 'napit', 'kashi bose lane', 'kolmi shak bora', 'ukhra',
  'surya pronam', 'Saat paak', 'phalut', 'khoi er moa', 'rakhal chele',
  'holud bari', 'notun para', 'ada cha', 'Dour', 'Rajbanshi culture', 'domjur',
  'Bhuni khichuri', 'mishti doi bhara', 'ganne rosh', 'Begun', 'Chakdaha',
  'inkpot', 'shiter shokal', 'ekushe', 'mangal ghot', 'jatra mukhosh',
  'Ghugni chaat', 'gur er thala', 'alu chhora', 'shankh', 'mishti r thala',
  'Salwar kameez', 'puti machh', 'haat dhowa', 'brishti raat', 'nibedita setu',
  'raniganj', 'Adrak cha', 'Neel pujo', 'headmaster', 's n roy road',
  'haichai kora', 'Jamdani', 'darash', 'ukil', 'toy train ride', 'Gariahat',
  'jhalmuri badam', 'Bhoger khichuri', 'Rishop', 'madarihat',
  'kacha lonka bata', 'masala bata', 'Fulia Tant', 'bali ferry', 'Darji',
  'Kakababu', 'aparajita mala', 'kakra jhol', 'fulkopi roast',
  'bhawanipur education society', 'fita', 'line dewa', 'mug dal',
  'Laal paar sharee', 'dhadha', 'dotara bajano', 'jowarer jol',
  'aliah university', 'atiyo', 'Potol posto', 'byang', 'Ma', 'doi', 'jol',
];

export const CATALOG_USER_EXPANDED_2: readonly SeedTuple[] = toSeedTuples(RAW_USER_EXPANDED_2);

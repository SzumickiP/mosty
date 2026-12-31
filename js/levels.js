// Definicje plansz. Układ współrzędnych w metrach, oś Y w górę.
// Siatka budowy ma oczko 1 m – węzły mostu leżą zawsze na całkowitych współrzędnych.
//
// Każda plansza to krótki opis, z którego build() tworzy teren, kotwy i widok:
//   gap    – szerokość przepaści (parzysta), lewa krawędź zawsze na x = 8
//   yL, yR – wysokość lewego / prawego brzegu (domyślnie 10)
//   wallL, wallR – głębokości kotew na ścianach skał, liczone od krawędzi w dół
//   pillars – skalne filary: x (parzyste, odległość od lewej krawędzi), top – wysokość szczytu
//   vehicle – car | van | truck | tanker
//   vehicles – zamiast vehicle: konwój kilku pojazdów jadących po kolei
//   zones  – strefy zakazu budowy: x, w (od lewej krawędzi), y, h (wysokość bezwzględna), kind (Physics.ZONES)
//   hang   – skały wiszące nad przepaścią: x, w, y – kotwy na obu dolnych rogach (na liny)
//   limit  – najwyższa liczba elementów, np. { steel: 12 }; banned – niedostępne materiały, np. ['steel']
//   shells – (militarne) ostrzał: x, y, at – pocisk spada, gdy pierwszy sojusznik minie at
//   noCharge – (militarne) strefy, w których nie można założyć ładunku: x, w, y, h
//   rev    – zwiększ po zmianie układu planszy: stare mosty i wyniki graczy przestają do niej pasować
//   budget – budżet ustalony ręcznie, zamiast wyliczonego (gdy most wzorcowy z Node nie sprawdza się w przeglądarce)
// Budżety liczy narzędzie tools/budzety.js i zapisuje w js/budgets.js.
(function (global) {
  'use strict';

  const FAR_L = -60, FAR_R = 120, BOTTOM = -40, CEIL_TOP = 60, X_LEFT = 8;

  const CHAPTERS = [
    { name: 'Podstawy', count: 10, desc: 'Pierwsze przeprawy. Naucz się, że trójkąt to najlepszy przyjaciel inżyniera.' },
    { name: 'Wyzwania', count: 10, desc: 'Szersze przepaście, filary i strome zjazdy.' },
    { name: 'Ciężki transport', count: 10, desc: 'Ciężarówki i cysterny. Każda złotówka i każda belka się liczy.' },
    { name: 'Mistrz inżynierii', count: 15, desc: 'Konwoje kilku pojazdów, wysokie wieże i najdłuższe mosty w grze.' },
  ];

  const SPECS = [
    // ---------- Rozdział 1: Podstawy ----------
    { name: 'Pierwsza przepaść', gap: 6, wallL: [3], wallR: [3], vehicle: 'car',
      hint: 'Sama jezdnia się nie utrzyma. Podeprzyj ją belkami z kotew na ścianach skał.' },
    { name: 'Strumień', gap: 8, wallL: [3], wallR: [3], vehicle: 'car',
      hint: 'Belka od kotwy na ścianie do węzła jezdni tworzy sztywny trójkąt.' },
    { name: 'Bez podpór', gap: 8, vehicle: 'car',
      hint: 'Brak kotew na ścianach. Zbuduj kratownicę z trójkątów nad jezdnią.' },
    { name: 'Dwie półki', gap: 10, wallL: [4], wallR: [4], vehicle: 'car',
      hint: 'Dłuższe przęsło – przyda się więcej trójkątów.' },
    { name: 'Uskok', gap: 10, yL: 12, yR: 9, wallL: [3], wallR: [3], vehicle: 'car',
      hint: 'Brzegi są na różnych wysokościach. Jezdnia może opadać.' },
    { name: 'Skalny ząb', gap: 12, pillars: [{ x: 6, top: 6 }], vehicle: 'car',
      hint: 'Filar w przepaści to darmowa podpora. Postaw na nim słupy.' },
    { name: 'Głęboki wąwóz', gap: 12, wallL: [5], wallR: [5], vehicle: 'car',
      hint: 'Kotwy są nisko – długie zastrzały muszą mieć węzły pośrednie.' },
    { name: 'Filar', gap: 14, pillars: [{ x: 6, top: 7 }], wallL: [3], wallR: [3], vehicle: 'car',
      hint: 'Połącz kotwy na ścianach i na filarze w jedną konstrukcję.' },
    { name: 'W dół', gap: 12, yL: 13, yR: 9, wallL: [4], wallR: [3], vehicle: 'car',
      hint: 'Spory spadek. Uważaj, by jezdnia nie była zbyt stroma w jednym miejscu.' },
    { name: 'Dostawa', gap: 14, wallL: [4], wallR: [4], vehicle: 'van',
      hint: 'Dostawczak jest cięższy od auta. Sprawdź, które elementy świecą na czerwono.' },

    // ---------- Rozdział 2: Wyzwania ----------
    { name: 'Pod górę', gap: 12, yL: 9, yR: 12, wallL: [3], wallR: [4], vehicle: 'van',
      hint: 'Tym razem trzeba wjechać wyżej.' },
    { name: 'Dwa filary', rev: 2, gap: 18, pillars: [{ x: 6, top: 6 }, { x: 12, top: 6 }], vehicle: 'car', zones: [{ x: 1, w: 4, y: 1.2, h: 8.3, kind: 'tor' }, { x: 8, w: 4, y: 1.2, h: 8.3, kind: 'tor' }, { x: 14, w: 3, y: 1.2, h: 8.3, kind: 'tor' }],
      hint: 'Pod mostem pływają łodzie. Cała konstrukcja musi zmieścić się nad jezdnią.' },
    { name: 'Bez ścian', rev: 2, gap: 14, vehicle: 'van', zones: [{ x: 1, w: 12, y: 1.2, h: 8.3, kind: 'tor' }],
      hint: 'Tylko dwie kotwy, a pod spodem tor wodny. Zbuduj wysoką kratownicę nad jezdnią.' },
    { name: 'Wysoki filar', gap: 16, yL: 11, pillars: [{ x: 8, top: 3 }], vehicle: 'van',
      hint: 'Filar jest głęboko. Zbuduj na nim stalową wieżę usztywnioną przekątnymi.' },
    { name: 'Głębokie kotwy', rev: 2, gap: 14, wallL: [6], wallR: [6], vehicle: 'van', hang: [{ x: 6, w: 2, y: 15 }], limit: { steel: 4, cable: 3 },
      hint: 'Nad przepaścią wisi skała z kotwami. Stali jest mało, więc podwieś jezdnię na linach.' },
    { name: 'Szeroko', rev: 2, gap: 20, pillars: [{ x: 10, top: 6 }], wallL: [3], wallR: [3], vehicle: 'van', zones: [{ x: 0, w: 10, y: 10.5, h: 4, kind: 'linia' }, { x: 12, w: 8, y: 1.2, h: 8.3, kind: 'tor' }],
      hint: 'Nad lewym przęsłem biegnie linia energetyczna, pod prawym pływają łodzie. Każde przęsło zbuduj inaczej.' },
    { name: 'Stromizna', gap: 12, yL: 9, yR: 13, wallL: [3], wallR: [3], vehicle: 'car',
      hint: 'Stromy podjazd. Rozłóż wzniesienie równo na całą długość.' },
    { name: 'Krzywy filar', rev: 2, gap: 18, pillars: [{ x: 4, top: 7 }], wallL: [4], wallR: [4], vehicle: 'van', zones: [{ x: 6, w: 12, y: 1.2, h: 8.3, kind: 'tor' }],
      hint: 'Długie przęsło nad torem wodnym: stal tylko nad jezdnią.' },
    { name: 'Trzy przęsła', rev: 2, gap: 22, pillars: [{ x: 6, top: 6 }, { x: 14, top: 6 }], vehicle: 'van', zones: [{ x: 0, w: 7, y: 10.5, h: 4, kind: 'linia' }, { x: 8, w: 6, y: 1.2, h: 8.3, kind: 'tor' }, { x: 16, w: 6, y: 10.5, h: 4, kind: 'linia' }],
      hint: 'Trzy przęsła i trzy różne zakazy: raz pod jezdnią, raz nad nią, raz znów pod.' },
    { name: 'Ciężki ładunek', rev: 2, gap: 14, wallL: [4], wallR: [4], vehicle: 'truck', zones: [{ x: 1, w: 12, y: 11.5, h: 4, kind: 'linia' }, { x: 1, w: 12, y: 1.2, h: 6.3, kind: 'tor' }],
      hint: 'Ciężarówka, przewody nad mostem i łodzie pod nim. Zostaje wąski pas na niską, gęstą kratownicę.' },

    // ---------- Rozdział 3: Ciężki transport ----------
    { name: 'Konwój', rev: 2, gap: 12, vehicle: 'truck', zones: [{ x: 1, w: 10, y: 1.2, h: 8.3, kind: 'tor' }], hang: [{ x: 4, w: 4, y: 16 }],
      hint: 'Bez kotew na ścianach. Zawieś jezdnię na linach ze skały nad przepaścią.' },
    { name: 'Filar dla ciężarówki', rev: 2, gap: 16, vehicle: 'truck', hang: [{ x: 6, w: 4, y: 17 }],
      hint: 'Filaru nie ma, jest za to wisząca skała. Liny są tanie i mocne.' },
    { name: 'Zjazd', gap: 16, yL: 13, yR: 10, wallL: [4], wallR: [3], pillars: [{ x: 8, top: 5 }], vehicle: 'truck',
      hint: 'Ciężarówka zjeżdża w dół. Jezdnia musi wytrzymać hamowanie.' },
    { name: 'Dwa filary II', rev: 2, gap: 20, vehicle: 'truck', hang: [{ x: 4, w: 2, y: 16 }, { x: 14, w: 2, y: 16 }], limit: { cable: 2 },
      hint: 'Dwie wiszące skały, ale tylko dwie liny. Resztę musi unieść kratownica.' },
    { name: 'Nad rwącą rzeką', rev: 2, gap: 14, wallL: [5], wallR: [5], vehicle: 'truck', zones: [{ x: 1, w: 12, y: 1.2, h: 8.3, kind: 'tor' }], hang: [{ x: 1, w: 2, y: 15 }], limit: { cable: 2 },
      hint: 'Wisząca skała jest tylko przy lewym brzegu. Prawą stronę usztywnij kratownicą.' },
    { name: 'Wysoka wieża', gap: 22, yL: 11, pillars: [{ x: 10, top: 2 }], vehicle: 'truck',
      hint: 'Wieża na filarze musi mieć przekątne na każdym piętrze.' },
    { name: 'Kanion', rev: 2, gap: 24, pillars: [{ x: 4, top: 5 }], wallL: [4], wallR: [4], vehicle: 'truck', hang: [{ x: 14, w: 2, y: 17 }], limit: { cable: 2 },
      hint: 'Jeden filar, jedna wisząca skała i najwyżej dwie liny.' },
    { name: 'Cysterna', rev: 2, gap: 18, pillars: [{ x: 8, top: 6 }], wallL: [4], wallR: [4], vehicle: 'tanker', hang: [{ x: 13, w: 2, y: 16 }], zones: [{ x: 10, w: 8, y: 1.2, h: 8.3, kind: 'tor' }], limit: { cable: 1 },
      hint: 'Najcięższy pojazd w grze. Jedna lina pomoże dłuższemu przęsłu nad torem wodnym.' },
    { name: 'Wielki kanion', rev: 2, gap: 26, pillars: [{ x: 6, top: 5 }, { x: 16, top: 5 }], vehicle: 'tanker', zones: [{ x: 0, w: 7, y: 10.5, h: 4, kind: 'linia' }, { x: 18, w: 8, y: 10.5, h: 4, kind: 'linia' }, { x: 8, w: 8, y: 1.2, h: 8.3, kind: 'tor' }],
      hint: 'Skrajne przęsła pod przewodami, środkowe nad torem wodnym.' },
    { name: 'Most stulecia', gap: 30, yL: 12, yR: 12, pillars: [{ x: 6, top: 4 }, { x: 14, top: 4 }, { x: 22, top: 4 }], wallL: [4], wallR: [4], vehicle: 'tanker',
      hint: 'Ostatnie wyzwanie rozdziału. Pokaż wszystko, czego się nauczyłeś.' },

    // ---------- Rozdział 4: Mistrz inżynierii ----------
    { name: 'Konwój aut', gap: 14, wallL: [3], wallR: [3], vehicles: ['car', 'car', 'car'],
      hint: 'Trzy auta jadą jedno za drugim. Most musi unieść kilka pojazdów naraz.' },
    { name: 'Rozpadlina', rev: 2, gap: 16, wallL: [2], vehicle: 'van', hang: [{ x: 11, w: 2, y: 16 }], limit: { cable: 2 },
      hint: 'Kotwa pod krawędzią po lewej i wisząca skała po prawej. Masz tylko dwie liny.' },
    { name: 'Schody', gap: 14, yL: 14, yR: 9, wallL: [3], wallR: [3], pillars: [{ x: 6, top: 6 }], vehicle: 'truck',
      hint: 'Duży spadek. Ciężarówka nie może zjechać zbyt gwałtownie.' },
    { name: 'Pod prąd', gap: 16, yL: 9, yR: 13, pillars: [{ x: 8, top: 5 }], vehicle: 'van',
      hint: 'Długi podjazd z podporą w środku.' },
    { name: 'Trzy filary', rev: 2, gap: 26, pillars: [{ x: 6, top: 6 }, { x: 12, top: 6 }, { x: 18, top: 6 }], vehicle: 'car', zones: [{ x: 0, w: 6, y: 10.5, h: 4, kind: 'linia' }, { x: 8, w: 4, y: 1.2, h: 8.3, kind: 'tor' }, { x: 14, w: 4, y: 10.5, h: 4, kind: 'linia' }, { x: 20, w: 6, y: 1.2, h: 8.3, kind: 'tor' }],
      hint: 'Cztery przęsła, na przemian pod przewodami i nad torem wodnym.' },
    { name: 'Dostawa hurtowa', gap: 18, wallL: [4], wallR: [4], vehicles: ['van', 'van'],
      hint: 'Dwa dostawczaki naraz na długim przęśle.' },
    { name: 'Bliźniacze wieże', rev: 2, gap: 22, pillars: [{ x: 6, top: 2 }, { x: 14, top: 2 }], vehicle: 'truck', zones: [{ x: 0, w: 6, y: 10.5, h: 4, kind: 'linia' }, { x: 16, w: 6, y: 1.2, h: 8.3, kind: 'tor' }],
      hint: 'Pierwsze przęsło pod przewodami, ostatnie nad torem wodnym.' },
    { name: 'Długie przęsło', gap: 18, wallL: [5], wallR: [5], vehicle: 'van',
      hint: 'Żadnego filaru. Tylko kotwy nisko na ścianach.' },
    { name: 'Wąska półka', rev: 2, gap: 20, wallL: [2], wallR: [2], pillars: [{ x: 10, top: 7 }], vehicle: 'truck', zones: [{ x: 1, w: 8, y: 1.2, h: 8.3, kind: 'tor' }, { x: 12, w: 7, y: 1.2, h: 8.3, kind: 'tor' }],
      hint: 'Kotwy tuż pod krawędzią i łodzie pod całym mostem. Buduj w górę.' },
    { name: 'Dwie cysterny', rev: 2, gap: 16, vehicles: ['tanker', 'tanker'], hang: [{ x: 4, w: 8, y: 16 }], wallL: [3], wallR: [3], limit: { cable: 2 },
      hint: 'Dwie najcięższe maszyny, bez filaru. Dwie liny to za mało – pomóż im kratownicą.' },
    { name: 'Kręty kanion', gap: 24, yL: 13, yR: 10, wallL: [3], wallR: [3], pillars: [{ x: 6, top: 5 }, { x: 16, top: 4 }], vehicle: 'truck',
      hint: 'Filary na różnych wysokościach i opadająca jezdnia.' },
    { name: 'Nad wodospadem', rev: 2, gap: 28, pillars: [{ x: 8, top: 3 }, { x: 18, top: 3 }], vehicle: 'van', zones: [{ x: 0, w: 8, y: 10.5, h: 4, kind: 'linia' }, { x: 10, w: 8, y: 1.2, h: 8.3, kind: 'tor' }, { x: 20, w: 8, y: 10.5, h: 4, kind: 'linia' }],
      hint: 'Długie przęsła: przewody, tor wodny i znów przewody.' },
    { name: 'Ciężki konwój', rev: 2, gap: 20, wallL: [4], wallR: [4], pillars: [{ x: 10, top: 6 }], vehicles: ['truck', 'tanker'], zones: [{ x: 1, w: 9, y: 1.2, h: 8.3, kind: 'tor' }, { x: 11, w: 9, y: 10.5, h: 4, kind: 'linia' }],
      hint: 'Ciężarówka i cysterna. Lewe przęsło tylko nad jezdnią, prawe tylko pod nią.' },
    { name: 'Wysoki most', gap: 26, yL: 14, yR: 14, pillars: [{ x: 8, top: 3 }, { x: 16, top: 3 }], vehicle: 'tanker',
      hint: 'Jezdnia wysoko nad wodą, a wieże sięgają 11 metrów.' },
    { name: 'Most tysiąclecia', rev: 2, gap: 34, yL: 12, yR: 12, wallL: [4], wallR: [4], pillars: [{ x: 6, top: 4 }, { x: 14, top: 4 }, { x: 22, top: 4 }], vehicles: ['tanker', 'truck', 'tanker'], zones: [{ x: 0, w: 6, y: 12.5, h: 4, kind: 'linia' }, { x: 8, w: 6, y: 1.2, h: 10.3, kind: 'tor' }, { x: 16, w: 6, y: 12.5, h: 4, kind: 'linia' }, { x: 24, w: 10, y: 1.2, h: 10.3, kind: 'tor' }],
      hint: 'Wielki finał: 34 metry, trzy ciężkie pojazdy, przewody i tory wodne.' },
  ];

  // Numer rozdziału planszy na podstawie liczby plansz w kolejnych rozdziałach
  function chapterOf(i, chapters) {
    let end = 0;
    for (let c = 0; c < chapters.length; c++) {
      end += chapters[c].count;
      if (i < end) return c;
    }
    return chapters.length - 1;
  }

  // Lekko nieregularne ściany poniżej kotew, zależnie od numeru planszy
  const jitter = (i, k) => (((i * 37 + k * 17) % 7) - 3) / 10;

  // Reguły budowy wspólne dla mostów stałych i zwodzonych; x w opisie liczone od xL
  function addRules(level, spec, xL) {
    const rect = (z) => ({ x0: xL + z.x, x1: xL + z.x + z.w, y0: z.y, y1: z.y + z.h, kind: z.kind });
    level.rev = spec.rev || 1;
    if (spec.zones) level.zones = spec.zones.map(rect);
    if (spec.noCharge) level.noCharge = spec.noCharge.map(rect);
    if (spec.shells) level.shells = spec.shells.map(s => ({ x: xL + s.x, y: s.y, at: xL + s.at }));
    if (spec.limit) level.limit = spec.limit;
    if (spec.banned) level.banned = spec.banned;
  }

  function build(spec, i, opts) {
    const xL = X_LEFT, xR = X_LEFT + spec.gap;
    const yL = spec.yL != null ? spec.yL : 10;
    const yR = spec.yR != null ? spec.yR : 10;
    const wallL = spec.wallL || [], wallR = spec.wallR || [];
    const dL = Math.max(2, ...wallL) + 1, dR = Math.max(2, ...wallR) + 1;
    const midL = Math.min(2.5, yL - dL - 0.5), midR = Math.min(2.5, yR - dR - 0.5);

    const terrain = [
      [[FAR_L, BOTTOM], [xL - 0.4 + jitter(i, 1), BOTTOM], [xL - 0.5 + jitter(i, 2) / 2, midL], [xL, yL - dL], [xL, yL], [FAR_L, yL]],
      [[xR, yR], [xR, yR - dR], [xR + 0.5 + jitter(i, 3) / 2, midR], [xR + 0.4 + jitter(i, 4), BOTTOM], [FAR_R, BOTTOM], [FAR_R, yR]],
    ];
    const anchors = [[xL, yL], [xR, yR]];
    for (const d of wallL) anchors.push([xL, yL - d]);
    for (const d of wallR) anchors.push([xR, yR - d]);

    for (const p of spec.pillars || []) {
      const px = xL + p.x, t = p.top;
      terrain.push([[px - 0.8, BOTTOM], [px - 0.3, t - 2.5], [px, t - 1], [px, t], [px + 2, t], [px + 2, t - 1], [px + 2.3, t - 2.5], [px + 2.8, BOTTOM]]);
      anchors.push([px, t], [px + 2, t]);
    }

    for (const r of spec.hang || []) {
      const x0 = xL + r.x, x1 = x0 + r.w;
      terrain.push([[x0 - 1, CEIL_TOP], [x0 - 0.5, r.y + 2], [x0, r.y], [x1, r.y], [x1 + 0.5, r.y + 2], [x1 + 1, CEIL_TOP]]);
      anchors.push([x0, r.y], [x1, r.y]);
    }

    const top = Math.max(yL, yR) + 8;
    const budgets = opts.budgets || [];
    const level = {
      name: spec.name,
      hint: spec.hint,
      chapter: chapterOf(i, opts.chapters),
      view: { x0: 0, x1: xR + 8, y0: 0, y1: top },
      build: { x0: 1, x1: xR + 7, y0: 1, y1: top - 1 },
      terrain,
      water: spec.water != null ? spec.water : 1.2,
      anchors,
      start: { x: xL - 6, y: yL },
      finish: xR + 4,
      budget: spec.budget || budgets[i] || 99999,
      vehicle: spec.vehicle || (spec.vehicles || spec.allies || ['car'])[0],
      spec,
    };
    addRules(level, spec, xL);
    if (spec.vehicles) level.convoy = spec.vehicles.map(type => ({ type, team: 'civil' }));
    if (opts.military) {
      level.military = true;
      level.charges = spec.charges;
      level.convoy = [
        ...spec.allies.map(type => ({ type, team: 'ally' })),
        ...spec.enemies.map(type => ({ type, team: 'enemy' })),
      ];
      level.enemyTrigger = xR;      // wróg rusza, gdy ostatni sojusznik dojeżdża do końca przepaści
      level.enemyStart = xL - 9;    // wróg nadjeżdża zza lewej krawędzi ekranu
    }
    return level;
  }

  // ---------- Wersja militarna ----------
  // allies / enemies – kolejność pojazdów w kolumnie (jeep | apc | tank)
  // charges – liczba ładunków wybuchowych do rozmieszczenia na belkach i linach
  const MIL_CHAPTERS = [
    { name: 'Szkolenie saperów', count: 5, desc: 'Zbuduj, przeprowadź swoich, wysadź. W tej kolejności.' },
    { name: 'Linia frontu', count: 5, desc: 'Dłuższe kolumny, mniej ładunków, cięższy sprzęt.' },
    { name: 'Ofensywa', count: 5, desc: 'Czołgi po obu stronach. Most musi je unieść – i runąć na rozkaz.' },
    { name: 'Kampania górska', count: 15, desc: 'Uskoki, głębokie filary i wrogie pościgi w górach.' },
    { name: 'Ostatnia ofensywa', count: 15, desc: 'Najdłuższe kolumny i najdłuższe mosty. Jeden błąd i wróg przejdzie.' },
  ];

  const MIL_SPECS = [
    // ---------- Rozdział 1 ----------
    { name: 'Most saperów', gap: 8, wallL: [3], wallR: [3], allies: ['jeep'], enemies: ['jeep'], charges: 2,
      hint: 'Załóż dynamit na belkę nośną. Gdy łazik przejedzie, kliknij „Detonuj”.' },
    { name: 'Przeprawa', gap: 10, wallL: [3], wallR: [3], allies: ['jeep', 'jeep'], enemies: ['jeep'], charges: 2,
      hint: 'Poczekaj, aż oba łaziki zjadą z mostu.' },
    { name: 'Jeden ładunek', gap: 8, allies: ['jeep'], enemies: ['jeep'], charges: 1,
      hint: 'Tylko jeden ładunek. Most musi mieć słaby punkt, którego zniszczenie go zawali.' },
    { name: 'Transporter', gap: 10, wallL: [4], wallR: [4], allies: ['apc'], enemies: ['jeep', 'jeep'], charges: 2,
      hint: 'Transporter jest cięższy od łazika.' },
    { name: 'Filar', gap: 12, pillars: [{ x: 6, top: 6 }], allies: ['jeep', 'apc'], enemies: ['apc'], charges: 2,
      hint: 'Wysadzenie słupa na filarze może zawalić oba przęsła.' },

    // ---------- Rozdział 2 ----------
    { name: 'Kolumna', rev: 2, gap: 12, wallL: [3], wallR: [3], allies: ['jeep', 'apc', 'jeep'], enemies: ['apc'], charges: 2, noCharge: [{ x: 0, w: 7, y: 1, h: 18 }],
      hint: 'Wróg obserwuje lewą połowę mostu. Dynamit załóż po prawej.' },
    { name: 'Uskok', gap: 10, yL: 12, yR: 9, wallL: [3], wallR: [3], allies: ['apc'], enemies: ['apc', 'apc'], charges: 1,
      hint: 'Jeden ładunek i dwa wrogie transportery.' },
    { name: 'Wąwóz', rev: 2, gap: 14, wallL: [5], wallR: [5], allies: ['apc', 'apc'], enemies: ['jeep', 'apc'], charges: 2, noCharge: [{ x: 0, w: 9, y: 1, h: 18 }],
      hint: 'Dynamit tylko przy prawym brzegu. Wybierz belkę, bez której most się złoży.' },
    { name: 'Dwa filary', rev: 2, gap: 18, pillars: [{ x: 6, top: 6 }, { x: 12, top: 6 }], allies: ['jeep', 'apc'], enemies: ['apc'], charges: 3, noCharge: [{ x: 0, w: 13, y: 1, h: 18 }],
      hint: 'Wróg widzi dwa pierwsze przęsła. Zawal ostatnie.' },
    { name: 'Pierwszy czołg', rev: 2, gap: 12, wallL: [4], wallR: [4], allies: ['tank'], enemies: ['jeep'], charges: 2, zones: [{ x: 0, w: 12, y: 10.5, h: 4, kind: 'linia' }],
      hint: 'Czołg jest ciężki, a nad mostem biegną przewody. Buduj pod jezdnią.' },

    // ---------- Rozdział 3 ----------
    { name: 'Pancerna kolumna', rev: 2, gap: 14, wallL: [4], wallR: [4], allies: ['tank', 'apc'], enemies: ['apc', 'apc'], charges: 2, shells: [{ x: 7, y: 13, at: 5 }],
      hint: 'Pocisk trafi nad środkiem mostu. Zbuduj konstrukcję tam, gdzie nie dosięgnie.' },
    { name: 'Wysoka wieża', gap: 16, yL: 11, pillars: [{ x: 8, top: 3 }], allies: ['apc', 'tank'], enemies: ['tank'], charges: 2,
      hint: 'Wieża na filarze to dobre miejsce na ładunki.' },
    { name: 'Pościg', rev: 2, gap: 16, pillars: [{ x: 8, top: 6 }], wallL: [3], wallR: [3], allies: ['jeep', 'jeep', 'apc'], enemies: ['jeep', 'jeep'], charges: 2, zones: [{ x: 0, w: 8, y: 10.5, h: 4, kind: 'linia' }, { x: 10, w: 6, y: 1.2, h: 8.3, kind: 'tor' }],
      hint: 'Lewe przęsło pod przewodami, prawe nad torem wodnym.' },
    { name: 'Kanion', rev: 2, gap: 20, pillars: [{ x: 6, top: 5 }, { x: 12, top: 5 }], allies: ['tank', 'tank'], enemies: ['tank'], charges: 3, noCharge: [{ x: 0, w: 13, y: 1, h: 18 }], shells: [{ x: 3, y: 10, at: 3 }],
      hint: 'Ostrzał na początku mostu, a dynamit wolno założyć tylko na końcu.' },
    { name: 'Ostatni most', rev: 2, gap: 24, pillars: [{ x: 6, top: 5 }, { x: 16, top: 5 }], wallL: [4], wallR: [4], allies: ['apc', 'tank', 'apc'], enemies: ['tank', 'apc'], charges: 3, zones: [{ x: 0, w: 6, y: 10.5, h: 4, kind: 'linia' }, { x: 8, w: 8, y: 1.2, h: 8.3, kind: 'tor' }, { x: 18, w: 6, y: 10.5, h: 4, kind: 'linia' }],
      hint: 'Ostatnia misja rozdziału: trzy przęsła, każde z innym zakazem.' },

    // ---------- Rozdział 4: Kampania górska ----------
    { name: 'Zwiad', rev: 2, gap: 10, wallL: [3], wallR: [3], allies: ['jeep'], enemies: ['jeep', 'jeep', 'jeep'], charges: 1, shells: [{ x: 2, y: 8.5, at: 1 }],
      hint: 'Pocisk uderzy pod lewym brzegiem. Nie opieraj mostu na belce, którą zniszczy.' },
    { name: 'Konwój zaopatrzenia', rev: 2, gap: 12, allies: ['apc', 'apc', 'apc'], enemies: ['jeep'], charges: 2, hang: [{ x: 5, w: 2, y: 16 }],
      hint: 'Most wiszący dla trzech transporterów. Liny też można wysadzić.' },
    { name: 'Rozpadlina', rev: 2, gap: 14, wallR: [2, 6], allies: ['jeep', 'apc'], enemies: ['apc'], charges: 1, hang: [{ x: 1, w: 2, y: 15 }], limit: { cable: 2 },
      hint: 'Wisząca skała przy lewym brzegu, dwie kotwy na prawej ścianie i tylko dwie liny.' },
    { name: 'Uskok II', gap: 12, yL: 13, yR: 10, wallL: [3], wallR: [3], allies: ['apc', 'jeep'], enemies: ['jeep', 'jeep'], charges: 2,
      hint: 'Kolumna zjeżdża w dół. Wróg jest szybki.' },
    { name: 'Pod górę', gap: 12, yL: 9, yR: 12, wallL: [3], wallR: [4], allies: ['apc'], enemies: ['apc'], charges: 1,
      hint: 'Podjazd pod górę i tylko jeden ładunek.' },
    { name: 'Filar strażniczy', rev: 2, gap: 16, pillars: [{ x: 8, top: 6 }], allies: ['jeep', 'jeep', 'apc'], enemies: ['apc', 'jeep'], charges: 2, zones: [{ x: 1, w: 7, y: 1.2, h: 8.3, kind: 'tor' }, { x: 10, w: 6, y: 10.5, h: 4, kind: 'linia' }],
      hint: 'Łodzie po lewej, przewody po prawej. Zawalenie jednego przęsła wystarczy.' },
    { name: 'Głęboki filar', gap: 16, yL: 11, pillars: [{ x: 6, top: 3 }], allies: ['apc', 'apc'], enemies: ['tank'], charges: 2,
      hint: 'Wrogi czołg. Wieża na filarze to dobry cel.' },
    { name: 'Ciężka przeprawa', rev: 2, gap: 12, wallL: [4], wallR: [4], allies: ['tank', 'tank'], enemies: ['apc'], charges: 1, zones: [{ x: 1, w: 10, y: 1.2, h: 8.3, kind: 'tor' }], noCharge: [{ x: 0, w: 6, y: 1, h: 18 }],
      hint: 'Dwa czołgi, tor wodny i jeden ładunek, który można założyć tylko po prawej.' },
    { name: 'Dwa przęsła', rev: 2, gap: 18, wallL: [3], wallR: [3], pillars: [{ x: 8, top: 6 }], allies: ['tank', 'apc'], enemies: ['tank'], charges: 2, shells: [{ x: 4, y: 9, at: 4 }], noCharge: [{ x: 0, w: 9, y: 1, h: 18 }],
      hint: 'Ostrzał pod lewym przęsłem, dynamit tylko na prawym.' },
    { name: 'Pościg II', rev: 2, gap: 14, wallL: [4], wallR: [4], allies: ['jeep', 'jeep', 'jeep'], enemies: ['jeep', 'jeep', 'jeep'], charges: 1, noCharge: [{ x: 0, w: 14, y: 1, h: 8.8 }],
      hint: 'Pod jezdnią nie założysz dynamitu. Jeden ładunek musi trafić w górną część mostu.' },
    { name: 'Przełęcz', gap: 20, yL: 12, yR: 10, wallL: [3], wallR: [3], pillars: [{ x: 10, top: 5 }], allies: ['apc', 'tank'], enemies: ['apc', 'apc'], charges: 2,
      hint: 'Opadająca przełęcz z filarem pośrodku.' },
    { name: 'Wąwóz czołgów', rev: 2, gap: 14, wallL: [5], wallR: [5], allies: ['tank'], enemies: ['tank', 'tank'], charges: 1, shells: [{ x: 7, y: 7.5, at: 5 }],
      hint: 'Dwa wrogie czołgi, jeden ładunek i ostrzał pod środkiem mostu.' },
    { name: 'Trzy filary', rev: 2, gap: 24, pillars: [{ x: 6, top: 6 }, { x: 12, top: 6 }, { x: 18, top: 6 }], allies: ['jeep', 'apc', 'apc'], enemies: ['apc'], charges: 3, zones: [{ x: 1, w: 5, y: 1.2, h: 8.3, kind: 'tor' }, { x: 8, w: 4, y: 10.5, h: 4, kind: 'linia' }, { x: 14, w: 4, y: 1.2, h: 8.3, kind: 'tor' }, { x: 20, w: 4, y: 10.5, h: 4, kind: 'linia' }],
      hint: 'Trzy filary i cztery przęsła, każde z innym zakazem niż sąsiednie.' },
    { name: 'Wysoka wieża II', gap: 18, yL: 12, wallL: [4], wallR: [4], pillars: [{ x: 8, top: 3 }], allies: ['apc', 'tank'], enemies: ['tank'], charges: 2,
      hint: 'Dziewięciometrowa wieża. Wysadź jej podstawę.' },
    { name: 'Przeprawa górska', rev: 2, gap: 22, yL: 12, yR: 12, wallL: [4], wallR: [4], pillars: [{ x: 6, top: 5 }, { x: 14, top: 5 }], allies: ['tank', 'apc', 'tank'], enemies: ['tank', 'apc'], charges: 2, noCharge: [{ x: 0, w: 15, y: 1, h: 18 }], zones: [{ x: 16, w: 6, y: 12.5, h: 4, kind: 'linia' }],
      hint: 'Finał kampanii górskiej: wróg obserwuje początek mostu, a koniec leży pod przewodami.' },

    // ---------- Rozdział 5: Ostatnia ofensywa ----------
    { name: 'Długa kolumna', rev: 2, gap: 16, wallL: [3], wallR: [3], allies: ['jeep', 'apc', 'jeep', 'apc'], enemies: ['apc'], charges: 2, hang: [{ x: 3, w: 2, y: 16 }, { x: 11, w: 2, y: 16 }], limit: { cable: 4 },
      hint: 'Cztery pojazdy na czterech linach. Detonuj dopiero po ostatnim.' },
    { name: 'Jeden strzał', rev: 2, gap: 18, pillars: [{ x: 8, top: 6 }], allies: ['tank', 'tank'], enemies: ['tank'], charges: 1, shells: [{ x: 4, y: 9, at: 3 }],
      hint: 'Jeden ładunek, dwa czołgi i ostrzał pod lewym przęsłem.' },
    { name: 'Stromy zjazd', gap: 16, yL: 14, yR: 10, wallL: [4], wallR: [3], pillars: [{ x: 8, top: 5 }], allies: ['apc', 'tank'], enemies: ['apc', 'apc'], charges: 2,
      hint: 'Czterometrowy spadek i ciężki czołg.' },
    { name: 'Nad rzeką', rev: 2, gap: 20, wallL: [5], wallR: [5], pillars: [{ x: 10, top: 4 }], allies: ['tank', 'apc'], enemies: ['tank'], charges: 2, zones: [{ x: 1, w: 9, y: 1.2, h: 8.3, kind: 'tor' }, { x: 12, w: 8, y: 1.2, h: 8.3, kind: 'tor' }],
      hint: 'Pod mostem pływają łodzie, więc niskie kotwy na nic się nie zdadzą. Buduj w górę.' },
    { name: 'Most na filarach', gap: 26, pillars: [{ x: 6, top: 5 }, { x: 12, top: 5 }, { x: 18, top: 5 }], allies: ['apc', 'apc', 'tank'], enemies: ['tank', 'tank'], charges: 3,
      hint: 'Trzy filary i dwa wrogie czołgi.' },
    { name: 'Kanion II', rev: 2, gap: 22, wallL: [2, 6], wallR: [2, 6], allies: ['tank', 'tank'], enemies: ['apc', 'apc', 'apc'], charges: 2, hang: [{ x: 8, w: 6, y: 17 }], limit: { cable: 4 },
      hint: 'Trzy wrogie transportery za twoimi czołgami. Zamiast filaru masz wiszącą skałę i cztery liny.' },
    { name: 'Odwrót', gap: 18, yL: 10, yR: 12, wallL: [3], wallR: [4], pillars: [{ x: 8, top: 6 }], allies: ['jeep', 'apc', 'tank'], enemies: ['jeep', 'jeep'], charges: 2,
      hint: 'Kolumna wycofuje się pod górę.' },
    { name: 'Wysokie wieże', gap: 24, yL: 12, yR: 12, pillars: [{ x: 6, top: 2 }, { x: 16, top: 2 }], allies: ['apc', 'tank'], enemies: ['tank'], charges: 2,
      hint: 'Dwie wysokie wieże. Wystarczy obalić jedną.' },
    { name: 'Ciężki pościg', rev: 2, gap: 20, wallL: [4], wallR: [4], pillars: [{ x: 8, top: 6 }], allies: ['tank', 'tank', 'tank'], enemies: ['tank', 'tank'], charges: 2, zones: [{ x: 0, w: 8, y: 10.5, h: 4, kind: 'linia' }, { x: 10, w: 10, y: 1.2, h: 8.3, kind: 'tor' }],
      hint: 'Trzy czołgi przejeżdżają, dwa nie mogą. Lewe przęsło pod przewodami, prawe nad łodziami.' },
    { name: 'Przełom', rev: 2, gap: 28, wallL: [4], wallR: [4], pillars: [{ x: 6, top: 5 }, { x: 14, top: 5 }, { x: 20, top: 5 }], allies: ['apc', 'tank', 'apc'], enemies: ['tank', 'apc'], charges: 3, shells: [{ x: 4, y: 9, at: 3 }, { x: 17, y: 9, at: 14 }],
      hint: 'Długi most ostrzeliwany w dwóch miejscach.' },
    { name: 'Ostatnia kotwa', rev: 2, gap: 12, allies: ['tank'], enemies: ['tank', 'tank', 'tank'], charges: 1, zones: [{ x: 0, w: 12, y: 10.5, h: 4, kind: 'linia' }],
      hint: 'Tylko kotwy na krawędziach, przewody nad mostem i jeden ładunek na trzy czołgi.' },
    { name: 'Wielka przeprawa', rev: 2, gap: 30, pillars: [{ x: 6, top: 4 }, { x: 14, top: 4 }, { x: 22, top: 4 }], allies: ['apc', 'tank', 'apc', 'tank'], enemies: ['tank'], charges: 3, zones: [{ x: 0, w: 6, y: 10.5, h: 4, kind: 'linia' }, { x: 8, w: 6, y: 1.2, h: 8.3, kind: 'tor' }, { x: 16, w: 6, y: 10.5, h: 4, kind: 'linia' }, { x: 24, w: 6, y: 1.2, h: 8.3, kind: 'tor' }],
      hint: 'Cztery pojazdy i cztery przęsła, na przemian pod przewodami i nad łodziami.' },
    { name: 'Zjazd do doliny', gap: 24, yL: 14, yR: 10, wallL: [4], wallR: [3], pillars: [{ x: 8, top: 4 }, { x: 16, top: 4 }], allies: ['tank', 'apc'], enemies: ['tank', 'apc'], charges: 2,
      hint: 'Długi zjazd przez dwa filary.' },
    { name: 'Twierdza', gap: 32, yL: 12, yR: 12, wallL: [4], wallR: [4], pillars: [{ x: 6, top: 3 }, { x: 14, top: 3 }, { x: 22, top: 3 }],
      allies: ['tank', 'tank', 'apc', 'apc'], enemies: ['tank', 'tank'], charges: 3,
      hint: 'Ciężka kolumna i ciężki pościg nad szeroką doliną.' },
    { name: 'Most zwycięstwa', rev: 2, gap: 34, yL: 12, yR: 12, wallL: [4], wallR: [4], pillars: [{ x: 6, top: 4 }, { x: 14, top: 4 }, { x: 22, top: 4 }, { x: 28, top: 4 }], allies: ['jeep', 'apc', 'tank', 'apc', 'tank'], enemies: ['tank', 'tank', 'apc'], charges: 3, zones: [{ x: 0, w: 6, y: 12.5, h: 4, kind: 'linia' }], noCharge: [{ x: 0, w: 20, y: 1, h: 18 }], shells: [{ x: 26, y: 11, at: 20 }],
      hint: 'Ostatnia misja: przewody, ostrzał i dynamit tylko na końcu mostu. Pięć pojazdów musi przejść – trzy nie mogą.' },
  ];

  // ---------- Wersja z mostami zwodzonymi ----------
  // sides    – 1: skrzydło z lewego zawiasu, 2: dwa skrzydła spotykające się na środku
  // gap      – odległość między zawiasami (przy dwóch skrzydłach nieparzysta: między końcami zostaje 1 m)
  // yL, yR   – wysokość lewego i prawego nabrzeża (domyślnie yB lub 6)
  // ship     – statek (Physics.SHIPS); before / after – pojazdy przed statkiem i jeden po nim
  // torque   – moment napędu zawiasu [kN·m] (domyślnie 600); słaby napęd wymaga przeciwwagi
  // pit      – studnia przeciwwagi za zawiasem na brzegu: w – szerokość, d – głębokość
  // pylon    – pylon za zawiasem z kotwą na szczycie (do lin): dx – odległość od zawiasu, h – wysokość
  // approach – długość przęsła dojazdowego do filaru, na którym stoi zawias (0 – zawias na brzegu)
  const DRAW_CHAPTERS = [
    { name: 'Pierwsze skrzydła', count: 5, desc: 'Przepuść pojazd, podnieś most dla statku i opuść go dla kolejnego pojazdu.' },
    { name: 'Przeciwwagi', count: 5, desc: 'Słabe napędy. Zbuduj ogon skrzydła nad studnią i obciąż go przeciwwagą.' },
    { name: 'Pylony i liny', count: 5, desc: 'Ciężkie pojazdy na długich skrzydłach. Liny z pylonu luzują się przy podnoszeniu.' },
    { name: 'Filary i skarpy', count: 15, desc: 'Zawiasy na filarach w nurcie, mosty dojazdowe i brzegi na różnych wysokościach.' },
    { name: 'Wielki port', count: 15, desc: 'Wszystko naraz: przeciwwagi, pylony, filary i najcięższe statki.' },
  ];

  const DRAW_SPECS = [
    // ---------- Rozdział 1: Pierwsze skrzydła ----------
    { name: 'Kładka nad kanałem', sides: 1, gap: 6, ship: 'jacht', before: ['car'], after: ['car'],
      hint: 'Skrzydło mocuj tylko do zawiasu z napędem. Gdy auto przejedzie, podnieś most.' },
    { name: 'Przystań', sides: 1, gap: 7, ship: 'barka', before: ['car'], after: ['car'],
      hint: 'Skrzydło trzyma się tylko zawiasu – zbuduj je z trójkątów, by się nie ugięło.' },
    { name: 'Dwa skrzydła', sides: 2, gap: 11, ship: 'jacht', before: ['car'], after: ['car'],
      hint: 'Dwa skrzydła, każde na własnym zawiasie. Nie łącz ich ze sobą.' },
    { name: 'Barka węglowa', sides: 2, gap: 11, ship: 'barka', before: ['van'], after: ['van'],
      hint: 'Dostawczak jest cięższy – skrzydła potrzebują głębszej kratownicy.' },
    { name: 'Tam i z powrotem', rev: 2, sides: 1, gap: 8, ship: 'jacht', before: ['car'], after: ['car'], yR: 7,
      hint: 'Drugi brzeg jest wyżej, a po statku nadjedzie auto z lewej albo z prawej. Pamiętaj, by opuścić most.' },

    // ---------- Rozdział 2: Przeciwwagi ----------
    { name: 'Pierwsza przeciwwaga', sides: 1, gap: 6, ship: 'jacht', torque: 30, pit: { w: 3, d: 4 }, before: ['car'], after: ['car'],
      hint: 'Napęd jest za słaby. Przedłuż skrzydło nad studnię za zawiasem i obciąż ogon przeciwwagą.' },
    { name: 'Słaby silnik', sides: 2, gap: 11, ship: 'barka', torque: 30, pit: { w: 3, d: 4 }, before: ['car'], after: ['car'],
      hint: 'Oba skrzydła potrzebują przeciwwag – jezdnia nad studnią też musi utrzymać auto.' },
    { name: 'Ciężkie skrzydło', sides: 1, gap: 7, yB: 7, ship: 'zaglowiec', torque: 75, pit: { w: 4, d: 5 }, before: ['car'], after: ['car'],
      hint: 'Długie skrzydło i wysoki maszt. Równowaga jest ważniejsza niż siła napędu.' },
    { name: 'Wywrotka', sides: 2, gap: 11, ship: 'statek', torque: 30, pit: { w: 3, d: 4 }, before: ['van'], after: ['car'],
      hint: 'Za ciężka przeciwwaga szarpnie skrzydłem w górę, za lekka – nie pozwoli go podnieść.' },
    { name: 'Równowaga', sides: 2, gap: 13, ship: 'prom', torque: 75, pit: { w: 4, d: 5 }, before: ['van', 'car'], after: ['van'],
      hint: 'Długie skrzydła – rozłóż przeciwwagę na całym ogonie.' },

    // ---------- Rozdział 3: Pylony i liny ----------
    { name: 'Liny', sides: 1, gap: 10, ship: 'holownik', pylon: { dx: 2, h: 6 }, before: ['truck'], after: ['van'],
      hint: 'Ciężarówka na długim skrzydle. Podwieś skrzydło liną do pylonu – przy podnoszeniu lina się poluzuje.' },
    { name: 'Most wantowy', sides: 2, gap: 15, ship: 'statek', pylon: { dx: 2, h: 7 }, before: ['truck'], after: ['truck'],
      hint: 'Liny z obu pylonów odciążają skrzydła.' },
    { name: 'Wysoki pylon', sides: 1, gap: 9, yB: 7, ship: 'zaglowiec', pylon: { dx: 2, h: 8 }, before: ['van'], after: ['van'],
      hint: 'Jedno długie skrzydło i wysoki maszt.' },
    { name: 'Ciężki port', sides: 2, gap: 17, ship: 'kontenerowiec', pylon: { dx: 2, h: 8 }, before: ['tanker'], after: ['truck'],
      hint: 'Cysterna na ośmiometrowych skrzydłach. Bez lin się nie obejdzie.' },
    { name: 'Wanty i przeciwwagi', sides: 2, gap: 13, ship: 'prom', torque: 60, pit: { w: 3, d: 4 }, pylon: { dx: 5, h: 7 }, before: ['van'], after: ['van'],
      hint: 'Słaby napęd i ciężarówka: połącz liny z przeciwwagą.' },

    // ---------- Rozdział 4: Filary i skarpy ----------
    { name: 'Filar zwodzony', sides: 1, approach: 6, gap: 7, ship: 'jacht', before: ['car'], after: ['car'],
      hint: 'Zawias stoi na filarze. Od brzegu do filaru zbuduj zwykły, nieruchomy most.' },
    { name: 'Dwa filary', sides: 2, approach: 6, gap: 11, ship: 'barka', before: ['van'], after: ['car'],
      hint: 'Dwa mosty dojazdowe i dwa skrzydła.' },
    { name: 'Różne brzegi', rev: 2, sides: 2, gap: 13, yL: 6, yR: 8, ship: 'statek', before: ['car', 'van'], after: ['car'], zones: [{ x: 1, w: 11, y: 1.2, h: 4.3, kind: 'tor' }],
      hint: 'Brzegi mają różną wysokość, a pod mostem pływają łodzie. Kratownicę zbuduj nad jezdnią.' },
    { name: 'Most na filarze', sides: 1, approach: 8, gap: 9, ship: 'holownik', before: ['truck'], after: ['car'],
      hint: 'Długi most dojazdowy dla ciężarówki i skrzydło na filarze.' },
    { name: 'Pod górę', rev: 2, sides: 1, gap: 9, yL: 6, yR: 8, ship: 'jacht', before: ['van'], after: ['van'], zones: [{ x: 1, w: 7, y: 1.2, h: 4.3, kind: 'tor' }],
      hint: 'Skrzydło wznosi się do wyższego brzegu. Pod nim pływają łodzie, więc buduj w górę.' },
    { name: 'Długi dojazd', sides: 2, approach: 10, gap: 11, ship: 'prom', before: ['car'], after: ['van'],
      hint: 'Dziesięciometrowe mosty dojazdowe potrzebują solidnych kratownic.' },
    { name: 'Schodki', rev: 2, sides: 2, gap: 11, yL: 7, yR: 5, ship: 'barka', before: ['van'], after: ['van'], torque: 45, pit: { w: 3, d: 4 },
      hint: 'Prawy brzeg niżej i słaby napęd. Oba skrzydła potrzebują przeciwwag.' },
    { name: 'Ciężarówki na filarach', rev: 2, sides: 2, approach: 6, gap: 11, ship: 'jacht', before: ['truck', 'truck'], after: ['truck'], zones: [{ x: 1, w: 9, y: 6.5, h: 3, kind: 'suwnica' }],
      hint: 'Trzy ciężarówki. Podczas budowy nad skrzydłami stoi suwnica, więc schowaj kratownicę pod jezdnią.' },
    { name: 'Wanty na skarpie', sides: 1, gap: 10, yL: 6, yR: 7, ship: 'zaglowiec', pylon: { dx: 2, h: 6 }, before: ['van'], after: ['van'],
      hint: 'Wznoszące się skrzydło podwieszone do pylonu.' },
    { name: 'Przeciwwaga pod górę', sides: 1, gap: 7, yL: 6, yR: 7, ship: 'jacht', torque: 35, pit: { w: 3, d: 4 }, before: ['car'], after: ['car'],
      hint: 'Słaby napęd i skrzydło wznoszące się do wyższego brzegu.' },
    { name: 'Szeroki dojazd', sides: 1, approach: 10, gap: 8, ship: 'statek', before: ['van'], after: ['van'],
      hint: 'Długi most dojazdowy i krótkie, mocne skrzydło.' },
    { name: 'Wieczorny ruch', sides: 2, gap: 15, yB: 7, ship: 'prom', pylon: { dx: 2, h: 7 }, before: ['car', 'car', 'van'], after: ['van'],
      hint: 'Trzy pojazdy na skrzydłach podwieszonych do pylonów.' },
    { name: 'Most nad zatoką', sides: 2, approach: 8, gap: 13, yB: 8, ship: 'zaglowiec', before: ['van'], after: ['car'],
      hint: 'Wysokie filary i długie mosty dojazdowe.' },
    { name: 'Ciężki most', rev: 2, sides: 2, gap: 11, ship: 'statek', torque: 60, pit: { w: 3, d: 4 }, before: ['van'], after: ['van'], yL: 7, yR: 6,
      hint: 'Różne brzegi i słaby napęd – przeciwwagi po obu stronach dobierz osobno.' },
    { name: 'Festiwal', sides: 2, approach: 6, gap: 15, yL: 6, yR: 7, ship: 'zaglowiec', before: ['car', 'van'], after: ['car'],
      hint: 'Finał rozdziału: filary, różne brzegi i wysoki maszt.' },

    // ---------- Rozdział 5: Wielki port ----------
    { name: 'Port przeładunkowy', rev: 2, sides: 2, gap: 17, ship: 'kontenerowiec', pylon: { dx: 2, h: 8 }, before: ['truck'], after: ['truck'], yL: 7, yR: 5,
      hint: 'Ciężarówki na ośmiometrowych skrzydłach, które opadają ku niższemu brzegowi.' },
    { name: 'Jedno długie skrzydło', sides: 1, gap: 10, ship: 'statek', pylon: { dx: 2, h: 9 }, before: ['van'], after: ['van'],
      hint: 'Dziewięciometrowe skrzydło – liny są niezbędne.' },
    { name: 'Godzina zero', rev: 2, sides: 2, approach: 6, gap: 15, ship: 'prom', before: ['car', 'van', 'truck'], after: ['car'], zones: [{ x: 1, w: 13, y: 1.2, h: 4.3, kind: 'tor' }],
      hint: 'Trzy różne pojazdy na filarach. Pod skrzydłami pływają łodzie.' },
    { name: 'Nocny transport', sides: 2, gap: 19, ship: 'statek', pylon: { dx: 2, h: 9 }, before: ['truck'], after: ['van'],
      hint: 'Dziewięciometrowe skrzydła podwieszone do pylonów.' },
    { name: 'Cysterna', sides: 2, gap: 11, ship: 'barka', torque: 80, pit: { w: 4, d: 5 }, before: ['tanker'], after: ['car'],
      hint: 'Najcięższy pojazd, słaby napęd i krótkie skrzydła.' },
    { name: 'Rzeka w mieście', sides: 1, gap: 8, yL: 7, yR: 8, ship: 'zaglowiec', torque: 70, pit: { w: 3, d: 4 }, before: ['car'], after: ['car'],
      hint: 'Wznoszące się skrzydło z przeciwwagą.' },
    { name: 'Pod prąd', sides: 2, approach: 8, gap: 13, yL: 6, yR: 8, ship: 'holownik', before: ['van', 'van'], after: ['van'],
      hint: 'Filary i różne wysokości brzegów.' },
    { name: 'Szeroki kanał', sides: 2, gap: 21, ship: 'kontenerowiec', pylon: { dx: 2, h: 10 }, before: ['car'], after: ['car'],
      hint: 'Dziesięciometrowe skrzydła z każdej strony.' },
    { name: 'Ciężki ruch', sides: 2, gap: 13, ship: 'prom', torque: 80, pit: { w: 4, d: 5 }, before: ['truck'], after: ['truck'],
      hint: 'Trzy ciężarówki i przeciwwagi.' },
    { name: 'Latarnia', sides: 1, approach: 8, gap: 8, ship: 'holownik', before: ['van'], after: ['van'],
      hint: 'Długi most dojazdowy i siedmiometrowe skrzydło na filarze.' },
    { name: 'Regaty', sides: 2, gap: 19, yB: 8, ship: 'zaglowiec', pylon: { dx: 3, h: 9 }, before: ['van', 'car', 'van'], after: ['car'],
      hint: 'Długie skrzydła, wysokie pylony i wysoki maszt.' },
    { name: 'Paliwo', rev: 2, sides: 2, gap: 15, ship: 'barka', pylon: { dx: 2, h: 7 }, before: ['tanker'], after: ['tanker'], zones: [{ x: 1, w: 13, y: 1.2, h: 4.3, kind: 'tor' }],
      hint: 'Dwie cysterny: przed barką i po niej. Pod skrzydłami jest tor wodny dla łodzi.' },
    { name: 'Wielki prom', sides: 2, approach: 8, gap: 17, ship: 'prom', before: ['van', 'van'], after: ['truck'],
      hint: 'Najszerszy kanał z filarami.' },
    { name: 'Nabrzeże portowe', sides: 2, gap: 17, ship: 'kontenerowiec', torque: 130, pit: { w: 3, d: 4 }, pylon: { dx: 4, h: 9 }, before: ['truck', 'van'], after: ['truck'],
      hint: 'Słaby napęd, długie skrzydła i ciężarówki – wszystko naraz.' },
    { name: 'Wielki port', sides: 2, approach: 6, gap: 17, yL: 8, yR: 9, ship: 'zaglowiec', before: ['car', 'van', 'truck', 'van'], after: ['truck'],
      hint: 'Wielki finał: filary, różne brzegi, cztery pojazdy i żaglowiec.' },
  ];

  function buildDraw(spec, i, opts) {
    const two = spec.sides === 2;
    const yL = spec.yL != null ? spec.yL : spec.yB != null ? spec.yB : 6;
    const yR = spec.yR != null ? spec.yR : spec.yB != null ? spec.yB : 6;
    const water = 1.2;
    const aL = spec.approach || 0;
    const aR = two ? aL : 0;
    const pit = spec.pit && !aL ? spec.pit : null;
    const bankL = X_LEFT + (pit ? pit.w : 0);
    const hL = bankL + (aL ? aL + 2 : 0);        // lewy zawias (na brzegu albo na filarze)
    const hR = hL + spec.gap;                    // prawy zawias albo krawędź prawego brzegu
    const bankR = hR + (aR ? aR + 2 : 0);        // krawędź prawego brzegu

    const terrain = [];
    const notchBank = (edge, y, dir, p) => {
      // brzeg ze studnią przeciwwagi tuż za zawiasem; ściana pod zawiasem kończy się 2,6 m niżej,
      // żeby zmieściła się kratownica ogona
      const far = dir > 0 ? FAR_L : FAR_R;
      if (!p) return dir > 0 ? [[far, BOTTOM], [edge, BOTTOM], [edge, y], [far, y]] : [[edge, y], [edge, BOTTOM], [far, BOTTOM], [far, y]];
      const t = edge - dir * 0.6, b = edge - dir * p.w, wy = y - 2.6;
      return dir > 0
        ? [[far, BOTTOM], [edge, BOTTOM], [edge, wy], [t, wy], [t, y - p.d], [b, y - p.d], [b, y], [far, y]]
        : [[edge, wy], [edge, BOTTOM], [far, BOTTOM], [far, y], [b, y], [b, y - p.d], [t, y - p.d], [t, wy]];
    };
    terrain.push(notchBank(bankL, yL, 1, pit));
    terrain.push(notchBank(bankR, yR, -1, two && pit ? pit : null));
    const pier = (x0, y) => [[x0, BOTTOM], [x0, y], [x0 + 2, y], [x0 + 2, BOTTOM]];
    if (aL) terrain.push(pier(bankL + aL, yL));
    if (aR) terrain.push(pier(hR, yR));

    const motors = [{ x: hL, y: yL, dir: 1 }];
    if (two) motors.push({ x: hR, y: yR, dir: -1 });
    const anchors = motors.map(m => [m.x, m.y]);
    const spans = [];
    if (aL) { anchors.push([bankL, yL], [bankL + aL, yL]); spans.push({ a: [bankL, yL], b: [bankL + aL, yL] }); }
    if (aR) { anchors.push([hR + 2, yR], [bankR, yR]); spans.push({ a: [hR + 2, yR], b: [bankR, yR] }); }
    const pylons = [];
    if (spec.pylon) {
      for (const m of motors) {
        const px = m.x - m.dir * spec.pylon.dx, top = m.y + spec.pylon.h;
        pylons.push({ x: px, y0: m.y, y1: top });
        anchors.push([px, top]);
      }
    }
    const tipY = two ? Math.round((yL + yR) / 2) : yR;
    const leaves = two
      ? [{ m: 0, tipX: hL + (spec.gap - 1) / 2, tipY }, { m: 1, tipX: hR - (spec.gap - 1) / 2, tipY }]
      : [{ m: 0, tipX: hR - 1, tipY }];
    for (const lf of leaves) {
      const m = motors[lf.m];
      if (pit && (lf.m === 0 || two)) lf.pit = pit;
      if (spec.pylon) lf.pylon = [m.x - m.dir * spec.pylon.dx, m.y + spec.pylon.h];
    }
    const seamPoints = [];
    if (!two) seamPoints.push([hR, yR]);
    if (pit) {
      seamPoints.push([bankL - pit.w, yL]);
      if (two) seamPoints.push([bankR + pit.w, yR]);
    }

    const ship = global.Physics.SHIPS[spec.ship];
    const shipTop = Math.max(...ship.parts.map(pt => pt[1]));
    const leafLen = two ? (spec.gap - 1) / 2 : spec.gap - 1;
    const yMax = Math.max(yL, yR);
    const top = Math.ceil(Math.max(yMax + 8, water + shipTop + 2, yMax + leafLen + 2, spec.pylon ? yMax + spec.pylon.h + 2 : 0));
    const leftEnd = X_LEFT, rightEnd = bankR + (two && pit ? pit.w : 0);
    const budgets = opts.budgets || [];
    const level = {
      name: spec.name,
      hint: spec.hint,
      chapter: chapterOf(i, opts.chapters),
      view: { x0: 0, x1: rightEnd + 8, y0: 0, y1: top },
      build: { x0: 1, x1: rightEnd + 7, y0: 1, y1: top - 1 },
      terrain,
      water,
      anchors,
      motors,
      leaves,
      spans,
      pylons,
      torque: spec.torque || 600,
      seamPoints,
      ship: spec.ship,
      shipX: two ? (hL + hR) / 2 : (hL + hR) / 2 + 1,
      start: { x: leftEnd - 6, y: yL },
      finish: rightEnd + 4,
      startR: { x: rightEnd + 6, y: yR },
      finishL: leftEnd - 4,
      budget: spec.budget || budgets[i] || 99999,
      vehicle: spec.before[0],
      convoy: [
        ...spec.before.map(type => ({ type, team: 'civil' })),
        ...(spec.after || []).map(type => ({ type, team: 'civil', after: true })),
      ],
      drawbridge: true,
      spec,
    };
    addRules(level, spec, hL);
    return level;
  }

  // ---------- Wersja ze skocznią ----------
  // gap      – szerokość przepaści, lewa krawędź na x = 16 (przed nią rozbieg)
  // yL, yR   – wysokość brzegu startowego i brzegu lądowania
  // speed    – prędkość motocyklisty [m/s]
  // anchorsL – kotwy po stronie startu: [dx, dy] względem krawędzi (dx ≤ 0 to podłoże, [0, -d] to ściana)
  // anchorsR – kotwy po stronie lądowania: [dx, dy] względem krawędzi drugiego brzegu
  // ditch    – rów na rozbiegu: x0, x1 (względem krawędzi, ujemne), d – głębokość
  // rocks    – skały w przepaści: x, w, top; anchors: true – kotwy na szczycie skały
  const JUMP_CHAPTERS = [
    { name: 'Pierwsze skoki', count: 7, desc: 'Rampa na kilku kotwach, rozpęd i przelot nad przepaścią.' },
    { name: 'Kaskaderzy', count: 9, desc: 'Jeden skok nie wystarczy: wyląduj na skalnej wyspie i wybij się jeszcze raz.' },
    { name: 'Mistrzowie przestworzy', count: 10, desc: 'Skalne stropy, stalaktyty i płonące obręcze. Liczy się nie tylko długość, ale i wysokość lotu.' },
    { name: 'Akrobaci', count: 9, desc: 'Motocross, quad i auto kaskaderskie. Każdy pojazd inaczej lata, ląduje i obciąża rampę.' },
    { name: 'Legendy', count: 10, desc: 'Wiatr, który skraca, wydłuża i podnosi skoki – oraz wszystko, czego nauczyły poprzednie rozdziały.' },
  ];

  // Odległości x liczone są od lewej krawędzi przepaści, wysokości (top, y) bezwzględnie.
  // islands – wyspy do lądowania, ceilings – skalne stropy, rings – płonące obręcze,
  // winds – strefy wiatru (ax w prawo, ay w górę), vehicle – pojazd (domyślnie motocykl),
  // rev – zwiększ po zmianie układu planszy: stare rampy i wyniki graczy przestają do niej pasować.
  const JUMP_SPECS = [
    // ---------- Rozdział 1: Pierwsze skoki ----------
    { name: 'Pierwszy skok', gap: 8, speed: 14, anchorsL: [[-6, 0], [-3, 0], [0, 0]],
      hint: 'Rampa zaczyna się na ziemi i wznosi do krawędzi. Oprzyj ją na trzech kotwach.' },
    { name: 'Daleko od krawędzi', gap: 12, speed: 15, anchorsL: [[-9, 0], [-5, 0], [0, -3]],
      hint: 'Kotwy są daleko od krawędzi – ostatni fragment rampy podeprzyj z kotwy na ścianie.' },
    { name: 'W dół', gap: 12, yL: 9, yR: 6, speed: 15, anchorsL: [[-6, 0], [0, 0]], anchorsR: [[0, 0], [4, 0], [8, 0]],
      hint: 'Drugi brzeg jest niżej. Rampa do lądowania pozwoli uniknąć wywrotki.' },
    { name: 'Rów', rev: 2, gap: 10, speed: 17, ditch: { x0: -6, x1: -1, d: 3 }, anchorsL: [[-9, 0], [-6, 0], [-4, -3], [-1, 0], [0, -2]],
      hint: 'Rów sięga prawie do krawędzi. Rampa musi zacząć się przed nim i go przekryć.' },
    { name: 'Skała w przepaści', rev: 2, gap: 10, yR: 10, speed: 15, rocks: [{ x: 4, w: 2, top: 11.5 }], anchorsL: [[-6, 0], [-4, 0], [-2, 0], [0, 0]], anchorsR: [[0, 0], [4, 0]],
      hint: 'Przeskocz nad skałą. Jeśli kierowca jej dotknie, będzie wywrotka.' },
    { name: 'Wyższy brzeg', rev: 2, gap: 13, yR: 11, speed: 15, anchorsL: [[-7, 0], [-4, 0], [0, -2], [0, -5]], anchorsR: [[0, 0]],
      hint: 'Brzeg lądowania jest 3 metry wyżej. Rampa musi być stroma.' },
    { name: 'Miękkie lądowanie', gap: 14, yL: 10, yR: 6, speed: 15, anchorsL: [[-6, 0], [-2, 0]], anchorsR: [[2, 0], [6, 0], [0, -3]],
      hint: 'Duży spadek. Bez rampy lądowania kierowca się wywróci.' },

    // ---------- Rozdział 2: Kaskaderzy (podwójne skoki) ----------
    { name: 'Wyspa', rev: 2, gap: 34, speed: 15, islands: [{ x: 11, w: 12, top: 8 }], anchorsL: [[-6, 0], [-3, 0], [0, 0]],
      hint: 'Za daleko na jeden skok. Wyląduj na wyspie i wybij się z drugiej rampy.' },
    { name: 'Schody w dół', rev: 2, gap: 36, yL: 12, yR: 7, speed: 13, islands: [{ x: 11, w: 13, top: 10 }], anchorsL: [[-6, 0], [-3, 0], [0, 0]], anchorsR: [[0, 0], [4, 0], [8, 0]],
      hint: 'Każde lądowanie jest niżej od poprzedniego. Na końcu przyda się rampa lądowania.' },
    { name: 'Schody w górę', rev: 2, gap: 34, yL: 7, yR: 13, speed: 16, islands: [{ x: 11, w: 12, top: 10 }], anchorsL: [[-7, 0], [-4, 0], [0, 0]], anchorsR: [[0, 0]],
      hint: 'Dwa razy trzy metry w górę. Obie rampy muszą być strome.' },
    { name: 'Ciasna wyspa', rev: 2, gap: 27, speed: 12, islands: [{ x: 9, w: 9, top: 9, anchors: [-3, 0] }], anchorsL: [[-6, 0], [-3, 0], [0, 0]],
      hint: 'Mało miejsca na wyspie: wyląduj tuż za krawędzią, żeby zmieściła się druga rampa.' },
    { name: 'Długi drugi skok', rev: 2, gap: 42, speed: 16, islands: [{ x: 10, w: 13, top: 8, anchors: [-7, -4, 0] }], anchorsL: [[-6, 0], [-3, 0], [0, 0]], anchorsR: [[0, -2], [0, 0], [4, 0]],
      hint: 'Pierwszy skok jest krótki, drugi – bardzo długi. Każda rampa ma inne zadanie.' },
    { name: 'Skała za wyspą', rev: 2, gap: 37, speed: 16, islands: [{ x: 10, w: 13, top: 8 }], rocks: [{ x: 29, w: 2, top: 13 }], anchorsL: [[-6, 0], [-3, 0], [0, 0]], anchorsR: [[0, 0], [4, 0]],
      hint: 'Za wyspą stoi wysoka skała. Drugi skok musi iść nad nią.' },
    { name: 'Głęboka wyspa', rev: 2, gap: 39, yL: 12, yR: 12, speed: 14, islands: [{ x: 14, w: 14, top: 10, anchors: [-7, -4, -2, 0] }], anchorsL: [[-6, 0], [-3, 0], [0, 0]], anchorsR: [[0, 0]],
      hint: 'Wyspa leży w dole. Skocz w dół łagodnie, a potem wydostań się na górę.' },
    { name: 'Dwie wyspy', rev: 2, gap: 46, speed: 14, islands: [{ x: 9, w: 10, top: 8 }, { x: 27, w: 9, top: 8 }], anchorsL: [[-6, 0], [-3, 0], [0, 0]],
      hint: 'Trzy skoki z rzędu. Budżet musi wystarczyć na trzy rampy.' },
    { name: 'Góra i dół', rev: 2, gap: 57, yL: 8, yR: 9, speed: 14, islands: [{ x: 7, w: 14, top: 11 }, { x: 35, w: 16, top: 8 }], anchorsL: [[-6, 0], [-3, 0], [0, 0]], anchorsR: [[0, 0], [4, 0]],
      hint: 'Najpierw wysoko, potem głęboko w dół. Każda z trzech ramp będzie inna.' },

    // ---------- Rozdział 3: Mistrzowie przestworzy (stropy i obręcze) ----------
    { name: 'Niski strop', rev: 2, gap: 15, speed: 17, ceilings: [{ x: 2, w: 10, y: 12.2 }], anchorsL: [[-6, 0], [-3, 0], [0, -2]], anchorsR: [[0, -2], [0, 0], [4, 0]],
      hint: 'Nad przepaścią wisi skała. Leć płasko – wysoki skok skończy się uderzeniem w strop.' },
    { name: 'Płonąca obręcz', rev: 2, gap: 9, yR: 10, speed: 15, rings: [{ x: 5, y: 14 }], anchorsL: [[-6, 0], [-4, 0], [-2, 0], [0, 0]], anchorsR: [[0, 0], [4, 0]],
      hint: 'Przeleć przez środek obręczy. Od kształtu rampy zależy, jak wysoko poleci motocykl.' },
    { name: 'Stalaktyt', rev: 2, gap: 22, speed: 16, ceilings: [{ x: 9, w: 2, y: 13 }], anchorsL: [[-7, 0], [-3, 0], [0, -2]], anchorsR: [[0, -2], [0, -5], [0, 0], [4, 0]],
      hint: 'Stalaktyt wisi w najwyższym punkcie zwykłego skoku. Leć nisko i wyjdź po motocykl rampą lądowania.' },
    { name: 'Okno skalne', rev: 2, gap: 16, speed: 15, rocks: [{ x: 7, w: 2, top: 9 }], ceilings: [{ x: 8, w: 2, y: 16 }], anchorsL: [[-7, 0], [-4, 0], [0, 0]], anchorsR: [[0, 0], [4, 0]],
      hint: 'Skała z dołu, stalaktyt z góry. Traf w okno między nimi.' },
    { name: 'Wysoka obręcz', rev: 2, gap: 16, speed: 17, rings: [{ x: 7, y: 17 }], anchorsL: [[-6, 0], [-3, 0], [0, 0]], anchorsR: [[0, 0], [4, 0], [8, 0]],
      hint: 'Obręcz wisi bardzo wysoko. Wybij się stromo i przygotuj miękkie lądowanie.' },
    { name: 'Tunel', rev: 2, gap: 20, yL: 11, yR: 8, speed: 15, ceilings: [{ x: -4, w: 20, y: 15 }], anchorsL: [[-6, 0], [-3, 0], [0, -2]], anchorsR: [[0, -2], [0, 0], [4, 0], [8, 0]],
      hint: 'Strop zaczyna się już nad rampą, a drugi brzeg leży niżej.' },
    { name: 'Dwie obręcze', rev: 2, gap: 18, yR: 10, speed: 15, rings: [{ x: 4, y: 13.5 }, { x: 13, y: 13.8 }], anchorsL: [[-7, 0], [-4, 0], [0, 0]], anchorsR: [[0, 0], [4, 0]],
      hint: 'Dwie obręcze na jednym łuku. Musi się zgadzać i kąt, i wysokość.' },
    { name: 'Obręcz za wyspą', rev: 2, gap: 36, speed: 15, islands: [{ x: 10, w: 12, top: 8 }], rings: [{ x: 29, y: 13.2 }], anchorsL: [[-6, 0], [-3, 0], [0, 0]], anchorsR: [[0, 0], [4, 0]],
      hint: 'Pierwszy skok na wyspę, drugi przez ogień.' },
    { name: 'Wyspa pod stropem', rev: 2, gap: 36, speed: 15, islands: [{ x: 10, w: 13, top: 8 }], rocks: [{ x: 28, w: 2, top: 11.5 }], ceilings: [{ x: 1, w: 8, y: 12.4 }], anchorsL: [[-6, 0], [-3, 0], [0, 0]], anchorsR: [[0, 0], [4, 0]],
      hint: 'Pierwszy skok nisko pod stropem, drugi wysoko nad skałą.' },
    { name: 'Ucho igielne', rev: 2, gap: 18, yL: 9, yR: 11, speed: 15, rocks: [{ x: 5, w: 2, top: 12 }], ceilings: [{ x: 14, w: 2, y: 15.8 }], rings: [{ x: 10, y: 14.3 }], anchorsL: [[-7, 0], [-4, 0], [0, 0], [0, -3]], anchorsR: [[0, 0], [4, 0]],
      hint: 'Nad skałą, przez obręcz i pod stalaktytem – w jednym skoku.' },

    // ---------- Rozdział 4: Akrobaci (inne pojazdy) ----------
    { name: 'Motocross', rev: 2, vehicle: 'cross', gap: 16, yL: 11, yR: 7, speed: 14, anchorsL: [[-6, 0], [-3, 0], [0, 0]],
      hint: 'Skok w dół i żadnej kotwy po drugiej stronie. Motocross ma miękkie zawieszenie, ale wyląduje tylko z dobrego kąta.' },
    { name: 'Ciężki quad', rev: 2, vehicle: 'quad', gap: 13, yL: 9, yR: 7, speed: 15, anchorsL: [[-6, 0], [-3, 0], [0, 0]], anchorsR: [[0, 0], [4, 0], [8, 0]],
      hint: 'Quad źle znosi twarde lądowania. Rampa lądowania musi przejąć uderzenie.' },
    { name: 'Auto kaskaderskie', rev: 2, vehicle: 'stunt', gap: 14, yR: 10, speed: 16, anchorsL: [[-7, 0], [-4, 0], [0, -3], [0, 0]], anchorsR: [[0, 0], [4, 0]],
      hint: 'Auto waży trzy razy więcej niż motocykl. Podeprzyj rampę solidnie.' },
    { name: 'Skok przez skały', rev: 2, vehicle: 'cross', gap: 16, yR: 11, speed: 15, rocks: [{ x: 4, w: 2, top: 12.5 }, { x: 9, w: 2, top: 13.5 }], anchorsL: [[-6, 0], [-3, 0], [0, 0]],
      hint: 'Bardzo wysokie skały i brak kotew do lądowania. Motocross zniesie twarde przyziemienie.' },
    { name: 'Auto na nawisie', rev: 2, vehicle: 'stunt', gap: 19, speed: 16, anchorsL: [[-6, 0], [-3, 0], [0, -2], [0, -4]], anchorsR: [[0, -2], [0, -4], [0, 0], [4, 0]],
      hint: 'Ciężkie auto na rampie wysuniętej nad przepaść. Wspornik musi wytrzymać.' },
    { name: 'Quad na wyspie', rev: 2, vehicle: 'quad', gap: 36, yL: 9, speed: 15, islands: [{ x: 11, w: 13, top: 8, anchors: [-9, -6, -3, 0] }], anchorsL: [[-6, 0], [-3, 0], [0, 0]], anchorsR: [[0, 0], [4, 0]],
      hint: 'Dwa skoki i dwa łagodne lądowania ciężkim quadem.' },
    { name: 'Auto przez ogień', rev: 2, vehicle: 'stunt', gap: 16, speed: 17, rings: [{ x: 8, y: 13.6, r: 2 }], anchorsL: [[-7, 0], [-4, 0], [0, 0]], anchorsR: [[0, 0], [4, 0], [8, 0]],
      hint: 'Auto jest długie i wolno obraca się w locie. Celuj środkiem w obręcz.' },
    { name: 'Crossowe schody', rev: 2, vehicle: 'cross', gap: 64, yL: 14, yR: 7, speed: 13, islands: [{ x: 11, w: 14, top: 10 }, { x: 35, w: 16, top: 8, anchors: [-6, -3, 0] }], anchorsL: [[-6, 0], [-3, 0], [0, 0]],
      hint: 'Trzy zeskoki po skalnych stopniach, łącznie siedem metrów w dół.' },
    { name: 'Quad pod stropem', rev: 2, vehicle: 'quad', gap: 17, yR: 7, speed: 17, ceilings: [{ x: 2, w: 9, y: 12.6 }], anchorsL: [[-6, 0], [-3, 0], [0, -2]], anchorsR: [[0, -2], [0, 0], [4, 0], [8, 0]],
      hint: 'Leć nisko pod skałą i wyląduj miękko.' },

    // ---------- Rozdział 5: Legendy (wiatr i wszystko naraz) ----------
    { name: 'Pod wiatr', rev: 2, gap: 14, yR: 10, speed: 16, winds: [{ ax: -6 }], anchorsL: [[-4, 0], [0, 0], [0, -3]], anchorsR: [[0, 0], [4, 0]],
      hint: 'Wiatr w twarz skraca skok. Im dłużej w powietrzu, tym więcej tracisz.' },
    { name: 'Z wiatrem', rev: 2, gap: 28, speed: 17, winds: [{ ax: 7 }], anchorsL: [[-7, 0], [-4, 0], [0, 0]], anchorsR: [[0, 0], [4, 0], [8, 0]],
      hint: 'Wiatr w plecy niesie daleko, ale tylko tych, którzy są długo w powietrzu.' },
    { name: 'Komin powietrzny', rev: 2, gap: 18, yR: 10, speed: 15, winds: [{ x: 4, w: 10, ay: 8 }], anchorsL: [[-6, 0], [-4, 0], [0, 0]], anchorsR: [[0, 0], [4, 0]],
      hint: 'W środku przepaści wiatr wieje w górę. Wleć w niego i daj się unieść.' },
    { name: 'Zdradliwy podmuch', rev: 2, gap: 17, speed: 18, rocks: [{ x: 13, w: 2, top: 10 }], winds: [{ x: 7, w: 6, ay: -14 }], anchorsL: [[-7, 0], [-4, 0], [0, 0]], anchorsR: [[0, 0], [4, 0], [8, 0]],
      hint: 'Nad przepaścią wiatr spycha w dół, wprost na skałę.' },
    { name: 'Ogień i wiatr', rev: 2, gap: 11, yR: 11, speed: 17, rings: [{ x: 6, y: 14.8 }], winds: [{ x: 0, w: 9, ax: -4 }], anchorsL: [[-6, 0], [-4, 0], [-2, 0], [0, 0]], anchorsR: [[0, 0], [4, 0], [8, 0]],
      hint: 'Wiatr hamuje przed obręczą. Weź na niego poprawkę.' },
    { name: 'Auto pod wiatr', rev: 2, vehicle: 'stunt', gap: 16, yL: 10, yR: 8, speed: 18, winds: [{ ax: -6 }], anchorsL: [[-7, 0], [-4, 0], [0, -3], [0, 0]], anchorsR: [[0, 0], [4, 0], [8, 0]],
      hint: 'Ciężkie auto, wiatr w twarz i twarde lądowanie do złagodzenia.' },
    { name: 'Wietrzna wyspa', budget: 4500, rev: 2, gap: 48, yR: 10, speed: 16, islands: [{ x: 13, w: 14, top: 7 }], winds: [{ x: 0, w: 13, ax: -6 }, { x: 27, w: 19, ax: 5 }], anchorsL: [[-6, 0], [-3, 0], [0, 0]], anchorsR: [[0, 0], [4, 0]],
      hint: 'Do wyspy pod wiatr, za wyspą z wiatrem.' },
    { name: 'Skalny las', gap: 24, speed: 19, rocks: [{ x: 4, w: 2, top: 10 }, { x: 9, w: 2, top: 11.5 }, { x: 14, w: 2, top: 11 }, { x: 19, w: 2, top: 10 }], anchorsL: [[-8, 0], [-4, 0], [0, 0]], anchorsR: [[0, 0], [4, 0], [8, 0]],
      hint: 'Cztery skały. Lot musi być wysoki przez całą drogę.' },
    { name: 'Tor przeszkód', rev: 2, gap: 54, speed: 13, islands: [{ x: 8, w: 11, top: 8 }, { x: 31, w: 12, top: 8 }], ceilings: [{ x: 1, w: 8, y: 11.9 }], rings: [{ x: 23, y: 12.2 }], anchorsL: [[-6, 0], [-3, 0], [0, 0]], anchorsR: [[0, 0], [4, 0]],
      hint: 'Trzy skoki: pod stropem, przez ogień i na drugi brzeg.' },
    { name: 'Skok stulecia', rev: 2, gap: 51, yL: 11, yR: 12, speed: 18, ditch: { x0: -9, x1: -6, d: 3 }, islands: [{ x: 13, w: 20, top: 11 }], rings: [{ x: 42, y: 14.5 }], winds: [{ x: 0, w: 13, ax: -4 }, { x: 35, w: 8, ay: 7 }], anchorsL: [[-10, 0], [-9, 0], [-6, 0], [-3, 0], [0, 0]], anchorsR: [[0, 0], [4, 0], [8, 0]],
      hint: 'Wielki finał: rów, wiatr w twarz, wyspa, komin powietrzny i płonąca obręcz.' },
  ];

  function buildJump(spec, i, opts) {
    const xL = 16, gap = spec.gap, xR = xL + gap;
    const yL = spec.yL != null ? spec.yL : 8;
    const yR = spec.yR != null ? spec.yR : 8;
    const aL = spec.anchorsL || [], aR = spec.anchorsR || [];
    const depthL = Math.max(3, ...aL.filter(a => a[1] < 0).map(a => -a[1])) + 1;
    const depthR = Math.max(3, ...aR.filter(a => a[1] < 0).map(a => -a[1])) + 1;
    const left = [[FAR_L, BOTTOM], [xL - 0.3, BOTTOM], [xL - 0.4, 2.5], [xL, yL - depthL], [xL, yL]];
    if (spec.ditch) {
      const dt = spec.ditch;
      left.push([xL + dt.x1, yL], [xL + dt.x1, yL - dt.d], [xL + dt.x0, yL - dt.d], [xL + dt.x0, yL]);
    }
    left.push([FAR_L, yL]);
    const terrain = [left, [[xR, yR], [xR, yR - depthR], [xR + 0.4, 2.5], [xR + 0.3, BOTTOM], [FAR_R, BOTTOM], [FAR_R, yR]]];
    const anchors = [...aL.map(a => [xL + a[0], yL + a[1]]), ...aR.map(a => [xR + a[0], yR + a[1]])];
    for (const r of spec.rocks || []) {
      const x0 = xL + r.x, x1 = x0 + r.w, t = r.top;
      if (r.anchors) {
        terrain.push([[x0 - 0.5, BOTTOM], [x0, t - 1], [x0, t], [x1, t], [x1, t - 1], [x1 + 0.5, BOTTOM]]);
        anchors.push([x0, t], [x1, t]);
      } else {
        terrain.push([[x0 - 0.6, BOTTOM], [x0 - 0.2, t - 2], [x0 + 0.3, t], [x1 - 0.3, t], [x1 + 0.2, t - 2], [x1 + 0.6, BOTTOM]]);
      }
    }
    // wyspy: płaskie skały, na których trzeba wylądować i wybić się ponownie
    const islands = (spec.islands || []).map((s) => {
      const x0 = xL + s.x, x1 = x0 + s.w, t = s.top;
      terrain.push([[x0 + 0.6, BOTTOM], [x0 + 0.4, t - 3], [x0, t - 1], [x0, t], [x1, t], [x1, t - 1], [x1 - 0.4, t - 3], [x1 - 0.6, BOTTOM]]);
      for (const a of s.anchors || [-6, -3, 0]) anchors.push([x1 + a, t]);
      return { x0, x1, y: t };
    });
    // skalne stropy zwisające z góry; y to najniższy punkt
    for (const c of spec.ceilings || []) {
      const x0 = xL + c.x, x1 = x0 + c.w;
      terrain.push([[x0 - 0.8, CEIL_TOP], [x0 - 0.3, c.y + 1.5], [x0 + 0.3, c.y], [x1 - 0.3, c.y], [x1 + 0.3, c.y + 1.5], [x1 + 0.8, CEIL_TOP]]);
    }
    const top = Math.max(yL, yR, ...islands.map(s => s.y), ...(spec.rings || []).map(r => r.y - 5)) + 10;
    const budgets = opts.budgets || [];
    return {
      name: spec.name,
      hint: spec.hint,
      rev: spec.rev || 1,
      islands,
      rings: (spec.rings || []).map(r => ({ x: xL + r.x, y: r.y, r: r.r || 1.7 })),
      winds: (spec.winds || []).map(z => ({ x0: xL + (z.x || 0), x1: xL + (z.x || 0) + (z.w || gap), ax: z.ax || 0, ay: z.ay || 0 })),
      chapter: chapterOf(i, opts.chapters),
      view: { x0: 0, x1: xR + 16, y0: 0, y1: top },
      build: { x0: 1, x1: xR + 15, y0: 1, y1: top - 1 },
      terrain,
      water: 1.2,
      anchors,
      edgeL: [xL, yL],
      edgeR: [xR, yR],
      start: { x: 2, y: yL },
      finish: xR + 13,
      landX: xR,
      budget: spec.budget || budgets[i] || 99999,
      vehicle: spec.vehicle || 'moto',
      motoSpeed: spec.speed || 15,
      jump: true,
      spec,
    };
  }

  global.LEVELS = SPECS.map((s, i) => build(s, i, { budgets: global.LEVEL_BUDGETS, chapters: CHAPTERS }));
  global.CHAPTERS = CHAPTERS;
  global.MIL_LEVELS = MIL_SPECS.map((s, i) => build(s, i, { budgets: global.MIL_BUDGETS, chapters: MIL_CHAPTERS, military: true }));
  global.MIL_CHAPTERS = MIL_CHAPTERS;
  global.DRAW_LEVELS = DRAW_SPECS.map((s, i) => buildDraw(s, i, { budgets: global.DRAW_BUDGETS, chapters: DRAW_CHAPTERS }));
  global.DRAW_CHAPTERS = DRAW_CHAPTERS;
  global.JUMP_LEVELS = JUMP_SPECS.map((s, i) => buildJump(s, i, { budgets: global.JUMP_BUDGETS, chapters: JUMP_CHAPTERS }));
  global.JUMP_CHAPTERS = JUMP_CHAPTERS;

  // Osobne progi trzech gwiazdek (koszt w zł) dla plansz, na których zwykły próg – 70% budżetu,
  // w skoczni 75% – jest za ostry: ok. 3–4% powyżej najtańszego znalezionego mostu.
  // Klucz to numer planszy. Po przebudowie planszy albo zmianie jej budżetu próg trzeba ustalić od nowa.
  const STAR3 = [
    [global.LEVELS, { 3: 2400, 15: 3650, 21: 3350, 22: 4900 }],
    [global.MIL_LEVELS, { 3: 2400, 6: 3750, 17: 3350, 23: 5300, 31: 4700 }],
    [global.JUMP_LEVELS, { 8: 2300, 11: 2450, 14: 3250, 15: 3250, 23: 2250, 27: 4050, 34: 3750, 42: 4000, 44: 4150 }],
  ];
  for (const [levels, costs] of STAR3) {
    for (const [n, cost] of Object.entries(costs)) levels[n - 1].star3 = cost;
  }
})(typeof window !== 'undefined' ? window : globalThis);

/* ============================================================
   KORAI HIBAJELZŐ  (a fájl legelső végrehajtott kódja)
   ------------------------------------------------------------
   MIÉRT VAN ITT: ha a betöltés során BÁRHOL hiba keletkezik a
   top-level kódban, a böngésző megállítja a script futását. Minden
   hiba UTÁNI let/const inicializálatlan marad, és a felhasználó
   csak érthetetlen tüneteket lát (pl. "Cannot access 'X' before
   initialization"), amikor később rákattint valamire.

   Mobilon nem lehet fejlesztői konzolt nyitni, ezért ez a kezelő a
   képernyőn látható #geoStatus dobozba írja ki a VALÓDI hibát és a
   PONTOS SORSZÁMOT. Így egy képernyőkép elég a hibakereséshez.
   ============================================================ */
window.addEventListener('error', function (esemeny) {
    try {
        var doboz = document.getElementById('geoStatus');
        if (!doboz) return;
        var hol = (esemeny.lineno ? (' [sor ' + esemeny.lineno + ':' + (esemeny.colno || 0) + ']') : '');
        doboz.textContent = 'BETÖLTÉSI HIBA: ' + (esemeny.message || 'ismeretlen') + hol;
        doboz.style.display = 'block';
        doboz.style.color = '#fca5a5';
        doboz.style.borderColor = '#ef4444';
        doboz.style.zIndex = '950';
    } catch (e) { /* a hibajelző soha ne okozzon újabb hibát */ }
});

/* A felület nyelve. SZÁNDÉKOSAN a fájl tetején van deklarálva:
   korábban lentebb állt, és ha felette bárhol hiba keletkezett, ez a
   változó inicializálatlan (TDZ) állapotban maradt - ilyenkor a
   Pályák menü megnyitása "Cannot access 'aktualisNyelv' before
   initialization" hibával elszállt. Itt fent ez nem fordulhat elő. */
let aktualisNyelv = 'hu';

/* ==========================================================
   Racecourse360 – MOTOR (adat + alkalmazáslogika)
   ==========================================================
   Két jól elkülönített szakasz:

     1. SZAKASZ – ADAT
        trackDatabase : a versenypályák országonként
        countryMeta   : országos metaadatok és szervezeti linkek
        Itt módosíts, ha pályát javítasz vagy újat veszel fel.

     2. SZAKASZ – LOGIKA
        3D földgömb (Globe.gl), 2D térkép (Leaflet), menük,
        nyelvváltás, cookie-kezelés, adatlapok.
        Itt módosíts, ha a működésen változtatsz.

   A két szakasz között NINCS átfedés: a logika csak OLVASSA
   az adatot. A szakaszhatárt a "2. SZAKASZ" fejléc jelöli.

   Egy pálya mezői:
     name, city, lat, lng          alapadatok (kötelező)
     status                        "active" | "periodic" | "inactive" | "unknown" | "closed" | "historical"
     founded, length               szám vagy null
     org                           üzemeltető/szervezet neve
     ownSite                       a pálya saját honlapja vagy null
     operatorSite, operatorName    üzemeltetői/szervezeti oldal vagy null
     note                          történet és megjegyzések
     historyVerified: true         ha ellenőrzött, a "Történet" fül aktív lesz
     trotSince                     mióta rendeznek ott ÜGETŐVERSENYT, ha ez
                                    ELTÉR a pálya alapításától. Sok pálya
                                    galoppra épült, és később kapott ügetőt:
                                      Menangle:  1914 galopp → 1953 ügető
                                      Belgrád:   1914 pálya  → 1930 ügető
                                      Kincsem:   1925 pálya  → 2004 ügető
                                    Ha megegyezik az alapítással, marad null.
     surface                       "homok" | "fű" | "zúzalék" | "salak" | null
     width                         a pálya szélessége méterben, vagy null
     openStretch                   true, ha van külön előzősáv a célegyenesben
                                    ("open stretch"). Skandináv sajátosság,
                                    ami érdemben megváltoztatja a taktikát.
     turnRadius                    a kanyar sugara méterben. Sehol máshol nem
                                    szerepel, pedig sokat elárul: a kis sugár
                                    éles kanyart jelent, ami más taktikát kíván.
                                    Forrás: Harness Racing Australia adatlapok.
     finalStraight                 a célegyenes hossza méterben, vagy null.
                                    A szerb UKSS és a svájci szövetség közli;
                                    a pálya jellegét sokat elárulja (a rövid
                                    célegyenes élesebb versenyt jelent).
     image                         { url, license, attribution, verified } vagy null
                                    - url: Wikimedia Commons fájloldal (sosem a nyers
                                      fájl-URL, mindig a leírólap, ami a licencet mutatja)
                                    - license: pontosan a Commons oldalon feltüntetett
                                      licenc-szöveg (pl. "CC BY-SA 3.0", "Public domain (PD-self)")
                                    - attribution: fotós/feltöltő neve, vagy null, ha
                                      még nem azonosított (SOHA nem találgatjuk)
                                    - verified: true, ha vizuálisan megerősítve, hogy a
                                      kép kizárólag épületet/pályát mutat, felismerhető
                                      emberek vagy 1-2 ló nélkül; egyébként false
   ========================================================== */


/* ==========================================================
   1. SZAKASZ – ADAT
   ========================================================== */

const trackDatabase = {
    SWE: [
        {"name":"Jägersro","slug":"jagersro","city":"Malmö","lat":55.5699,"lng":13.0697,"founded":1907,"status":"active","length":1000,"direction":"left","org":"Skånska Travsällskapet / Svensk Travsport","ownSite":"https://www.travsport.se/travbanor/jagersro/","operatorSite":null,"operatorName":null,"note":"Svédország legrégebbi pályája; egyetlen kombinált ügető-galopp aréna","nagyversenyek":["Svenskt Travderby"]},
        {"name":"Solvalla","slug":"solvalla","city":"Stockholm","lat":59.3666,"lng":17.9397,"founded":1927,"status":"active","length":1000,"direction":"left","org":"Stockholms Travsällskap / Svensk Travsport","ownSite":"https://www.solvalla.se/","operatorSite":null,"operatorName":null,"note":"Skandinávia legnagyobb pályája; az Elitloppet otthona","image":{"url":"https://commons.wikimedia.org/wiki/File:Solvalla_1.JPG","license":"CC BY-SA 3.0","attribution":"Jan Ainali","verified":true},"nagyversenyek":["Elitloppet","Svenskt Trav-Kriterium"]},
        {"name":"Åbytravet","slug":"abytravet","city":"Mölndal","lat":57.65,"lng":12.0017,"founded":1936,"status":"active","length":1000,"direction":"left","org":"Svensk Travsport","ownSite":null,"operatorSite":"https://www.travsport.se/","operatorName":"Svensk Travsport","note":"Svédország 2. legnagyobb pályája"},
        {"name":"Färjestad","slug":"farjestad","city":"Karlstad","lat":59.4085,"lng":13.5006,"founded":1936,"status":"active","length":1000,"direction":"left","org":"Svensk Travsport","ownSite":null,"operatorSite":"https://www.travsport.se/","operatorName":"Svensk Travsport","note":"Unionstravet – közös svéd-norvég futam","image":{"url":"https://commons.wikimedia.org/wiki/File:Färjestad_Travbana.JPG","license":"CC BY-SA 3.0","attribution":"Janee","verified":true}},
        {"name":"Bergsåkers travbana","slug":"bergsakers-travbana","city":"Sundsvall","lat":62.4151,"lng":17.2269,"founded":1932,"status":"active","length":1000,"direction":"left","org":"Norrlands Travsällskap / Svensk Travsport","ownSite":null,"operatorSite":"https://www.travsport.se/","operatorName":"Svensk Travsport","finalStraight":200,"width":21.5,"openStretch":false,"note":"Svédország 3. legrégebbi pályája. Svensk Travsport adatai: 1000 m, 200 m célegyenes (az ország egyik leghosszabbja), 21,5 m szélesség, nincs open stretch. Az ország harmadik legrégebbi pályája, 1932. június 24-én avatták; a Norrlands Travsällskap egy évvel korábban alakult. Solvalla, Åby és Jägersro után a negyedik legnagyobb svéd pálya."},
        {"name":"Axevalla travbana","slug":"axevalla-travbana","city":"Axvall","lat":58.4006,"lng":13.5642,"founded":1956,"status":"active","length":1000,"direction":"left","org":"Svensk Travsport","ownSite":null,"operatorSite":"https://www.travsport.se/","operatorName":"Svensk Travsport","note":"Az ország leghosszabb célegyenese"},
        {"name":"Sundbyholms travbana","slug":"sundbyholms-travbana","city":"Eskilstuna","lat":59.4388,"lng":16.6138,"founded":1955,"status":"active","length":1000,"direction":"left","org":"Sörmlands Travsällskap","ownSite":"https://www.sundbyholm.com/","operatorSite":null,"operatorName":null,"note":"A Breeders' Crown döntőinek helyszíne 2008 óta"},
        {"name":"Bodentravet","slug":"bodentravet","city":"Boden","lat":65.8133,"lng":21.7057,"founded":1944,"status":"active","length":1000,"direction":"left","org":"Norrbottens Travsällskap","ownSite":null,"operatorSite":"https://www.travsport.se/","operatorName":"Svensk Travsport","note":"Svédország legészakibb travbanája"},
        {"name":"Gävletravet","slug":"gavletravet","city":"Gävle","lat":60.6885,"lng":17.1384,"founded":1938,"status":"active","length":1000,"direction":"left","org":"Gefle-Dala Travsällskap","ownSite":null,"operatorSite":"https://www.travsport.se/","operatorName":"Svensk Travsport","note":"\"Sveriges snabbaste bana\" – az ország leggyorsabb pályája"},
        {"name":"Hagmyren","slug":"hagmyren","city":"Hudiksvall","lat":61.7729,"lng":17.1145,"founded":1956,"status":"active","length":1000,"direction":"left","org":"Norra Hälsinglands Travsällskap","ownSite":null,"operatorSite":"https://www.travsport.se/","operatorName":"Svensk Travsport","note":"A legendás Nordin fivérek szülőföldje"},
        {"name":"Halmstadtravet","slug":"halmstadtravet","city":"Halmstad","lat":56.6905,"lng":12.9277,"founded":1969,"status":"active","length":1000,"direction":"left","org":"Hallands Travsällskap","ownSite":null,"operatorSite":"https://www.travsport.se/","operatorName":"Svensk Travsport","note":"Sprintermästaren futam helyszíne"},
        {"name":"Hotingtravet","slug":"hotingtravet","city":"Hoting","lat":64.0875,"lng":16.2358,"founded":1967,"status":"active","length":800,"direction":"left","org":"Västra Ångermanlands Travsällskap","ownSite":null,"operatorSite":"https://www.travsport.se/","operatorName":"Svensk Travsport","note":"Évi mindössze 3 versenynap"},
        {"name":"Kalmartravet","slug":"kalmartravet","city":"Kalmar","lat":56.668,"lng":16.2717,"founded":1965,"status":"active","length":1000,"direction":"left","org":"Sydöstra Sveriges Travsällskap","ownSite":null,"operatorSite":"https://www.travsport.se/","operatorName":"Svensk Travsport","note":"Sibylla svéd hercegnő nyitotta meg"},
        {"name":"Karlshamnstravet","slug":"karlshamnstravet","city":"Asarum","lat":56.2228,"lng":14.8313,"founded":1993,"status":"active","length":800,"direction":"left","org":"Blekinge Travsällskap","ownSite":null,"operatorSite":"https://www.travsport.se/","operatorName":"Svensk Travsport","note":"A nézők a pálya belső terében állnak"},
        {"name":"Fornaboda travbana","slug":"fornaboda-travbana","city":"Lindesberg","lat":59.6295,"lng":15.1741,"founded":1951,"status":"active","length":1000,"direction":"left","org":"Lindes Travklubb","ownSite":null,"operatorSite":"https://www.travsport.se/","operatorName":"Svensk Travsport","note":"Korábban a befagyott Lindessjön tavon versenyeztek"},
        {"name":"Lyckseletravet","slug":"lyckseletravet","city":"Lycksele","lat":64.5521,"lng":18.716,"founded":1955,"status":"active","length":1000,"direction":"left","org":"Lycksele Travsällskap","ownSite":null,"operatorSite":"https://www.travsport.se/","operatorName":"Svensk Travsport","note":"Nyári lóhét a helyi közösségi élet csúcspontja"},
        {"name":"Mantorp Hästsportarena","slug":"mantorp-hastsportarena","city":"Mantorp","lat":58.3695,"lng":15.2837,"founded":1965,"status":"active","length":1000,"direction":"left","org":"Östergötlands Travsällskap","ownSite":null,"operatorSite":"https://www.travsport.se/","operatorName":"Svensk Travsport","note":"A legendás Ina Scot nevű ló itt van eltemetve"},
        {"name":"Ovallatravet","slug":"ovallatravet","city":"Oviken","lat":62.9978,"lng":14.3773,"founded":1971,"status":"active","length":800,"direction":"left","org":"Ovikens Travklubb","ownSite":null,"operatorSite":"https://www.travsport.se/","operatorName":"Svensk Travsport","note":"800 m-es kispálya"},
        {"name":"Romme travbana","slug":"romme-travbana","city":"Borlänge","lat":60.4529,"lng":15.5005,"founded":1955,"status":"active","length":1000,"direction":"left","org":"Svensk Travsport","ownSite":null,"operatorSite":"https://www.travsport.se/","operatorName":"Svensk Travsport","note":"Rommeheatet – melegvérűek futama"},
        {"name":"Rättviks travbana","slug":"rattviks-travbana","city":"Rättvik","lat":60.9021,"lng":15.1156,"founded":1955,"status":"active","length":1000,"direction":"left","org":"Siljans Travsällskap","ownSite":null,"operatorSite":"https://www.travsport.se/","operatorName":"Svensk Travsport","note":"Itt indult Olle Goop, Svédország legsikeresebb hajtójának pályafutása"},
        {"name":"Skellefteåtravet","slug":"skellefteatravet","city":"Skellefteå","lat":64.7325,"lng":20.9492,"founded":1952,"status":"active","length":1000,"direction":"left","org":"Skellefteortens Travsällskap","ownSite":null,"operatorSite":"https://www.travsport.se/","operatorName":"Svensk Travsport","note":"Az egyik két svéd pálya \"open stretch\" előzősávval"},
        {"name":"Solänget","slug":"solanget","city":"Örnsköldsvik","lat":63.2861,"lng":18.6352,"founded":1952,"status":"active","length":1004,"direction":"left","org":"Svensk Travsport","ownSite":null,"operatorSite":"https://www.travsport.se/","operatorName":"Svensk Travsport","note":"Mellanbana kategóriájú pálya"},
        {"name":"Tingsrydtravet","slug":"tingsrydtravet","city":"Tingsryd","lat":56.5118,"lng":14.996,"founded":2003,"status":"active","length":1609,"direction":"left","org":"Svensk Travsport","ownSite":null,"operatorSite":"https://www.travsport.se/","operatorName":"Svensk Travsport","note":"Svédország egyetlen \"mile\" (1609 m) pályája","image":{"url":"https://commons.wikimedia.org/wiki/File:Tingsryd_Travbana.JPG","license":"Public domain (PD-self)","attribution":"CHG","verified":true}},
        {"name":"Umåkers travbana","slug":"umakers-travbana","city":"Umeå","lat":63.8209,"lng":20.1779,"founded":1944,"status":"active","length":1000,"direction":"left","org":"Svensk Travsport","ownSite":null,"operatorSite":"https://www.travsport.se/","operatorName":"Svensk Travsport","note":"Egész évben rendeznek itt versenyt"},
        {"name":"Vaggerydstravet","slug":"vaggerydstravet","city":"Vaggeryd","lat":57.5226,"lng":14.1117,"founded":1995,"status":"active","length":1000,"direction":"left","org":"Jönköping-Vaggeryds Travsällskap","ownSite":null,"operatorSite":"https://www.travsport.se/","operatorName":"Svensk Travsport","note":"SmålandsMästaren futam helyszíne"},
        {"name":"Visbytravet","slug":"visbytravet","city":"Gotland","lat":57.6175,"lng":18.3288,"founded":1948,"status":"active","length":1000,"direction":"left","org":"Gotlands Travsällskap","ownSite":null,"operatorSite":"https://www.travsport.se/","operatorName":"Svensk Travsport","note":"Szigeti pálya, csak nyáron üzemel"},
        {"name":"Åmålstravet","slug":"amalstravet","city":"Åmål","lat":59.0335,"lng":12.7051,"founded":1953,"status":"active","length":800,"direction":"right","org":"Dalslands Travsällskap","ownSite":null,"operatorSite":"https://www.travsport.se/","operatorName":"Svensk Travsport","note":"Az egyetlen pálya, ahol jobbkéz irányban versenyeznek"},
        {"name":"Årjängstravet","slug":"arjangstravet","city":"Årjäng","lat":59.39,"lng":12.1557,"founded":1936,"status":"active","length":1000,"direction":"left","org":"Nordmarkens Travsällskap","ownSite":null,"operatorSite":"https://www.travsport.se/","operatorName":"Svensk Travsport","note":"Sokak szerint Svédország legszebb ügetőpályája"},
        {"name":"Örebrotravet","slug":"orebrotravet","city":"Örebro","lat":59.2191,"lng":15.1611,"founded":1954,"status":"active","length":1000,"direction":"left","org":"Örebro Travsällskap","ownSite":null,"operatorSite":"https://www.travsport.se/","operatorName":"Svensk Travsport","note":"Örebro Int'l – 3140 m-es stayer-futam"},
        {"name":"Östersundstravet","slug":"ostersundstravet","city":"Östersund","lat":63.1643,"lng":14.673,"founded":1936,"status":"active","length":1000,"direction":"left","org":"Jämtlands Travsällskap","ownSite":null,"operatorSite":"https://www.travsport.se/","operatorName":"Svensk Travsport","note":"Az ország 2. leghosszabb célegyenese"},
        {"name":"Bollnästravet","slug":"bollnastravet","city":"Bollnäs","lat":61.3403,"lng":16.3356,"founded":1955,"status":"active","length":1000,"direction":"left","org":"Svensk Travsport","ownSite":null,"operatorSite":"https://www.travsport.se/","operatorName":"Svensk Travsport","note":"Hälsingland régió egyik pályája"},
        {"name":"Dannero travbana","slug":"dannero-travbana","city":"Kramfors","lat":63.0207,"lng":17.8045,"founded":1958,"status":"active","length":1000,"direction":"left","org":"Ådalens Travsällskap","ownSite":null,"operatorSite":"https://www.travsport.se/","operatorName":"Svensk Travsport","note":"2005-ös tűz után teljesen megújult"},
        {"name":"Arvika travbana","slug":"arvika-travbana","city":"Arvika","lat":59.6574,"lng":12.6221,"founded":1954,"status":"active","length":800,"direction":"left","org":"Wermlands Trafvarsällskap (1882)","ownSite":null,"operatorSite":"https://www.travsport.se/","operatorName":"Svensk Travsport","note":"A Wermlands Trafvarsällskap (1882) Svédország legrégebbi ügető-egyesülete"},
    ],
    FRA: [
        {"name":"Hippodrome de la Prairie Malicorne","slug":"hippodrome-de-la-prairie-malicorne","city":"Abbeville","region":"Nord","lat":50.094916,"lng":1.815045,"founded":1880,"status":"active","length":1400,"width":17,"direction":"left","surface":"fű","ownSite":"https://www.hippodrome-abbeville.fr","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome d'Agen","slug":"hippodrome-d-agen","city":"Agen-La Garenne","region":"Sud-Ouest","lat":44.175247,"lng":0.600713,"founded":1973,"status":"active","length":1180,"width":20,"direction":"right","surface":"homok","ownSite":"https://www.hippodrome-agen.fr","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome du Martinet","slug":"hippodrome-du-martinet","city":"Agon-Coutainville","region":"Basse-Normandie","lat":49.050693,"lng":-1.595755,"founded":null,"status":"active","length":1250,"width":20,"direction":"left","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Marlioz","slug":"hippodrome-de-marlioz","city":"Aix-Les-Bains","region":"Centre-Est","lat":45.671099,"lng":5.906337,"founded":null,"status":"active","length":1540,"width":24,"direction":"right","surface":"fű","ownSite":"https://www.hippodrome-aixlesbains.com/","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Vignetta","slug":"hippodrome-de-vignetta","city":"Ajaccio","region":"Corse","lat":41.928231,"lng":8.786992,"founded":null,"status":"active","length":1070,"width":null,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome d'Alençon","slug":"hippodrome-d-alencon","city":"Alencon","region":"Basse-Normandie","lat":48.440671,"lng":0.090082,"founded":null,"status":"active","length":1200,"width":23,"direction":"left","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome du Petit Saint-Jean","slug":"hippodrome-du-petit-saint-jean","city":"Amiens","region":"Nord","lat":49.895135,"lng":2.269663,"founded":null,"status":"active","length":1100,"width":24,"direction":"right","surface":"puccolan","ownSite":"https://www.hippodrome-amiens.fr","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome d'Eventard","slug":"hippodrome-d-eventard","city":"Angers","region":"Anjou-Maine","lat":47.497334,"lng":-0.508141,"founded":null,"status":"active","length":1427,"width":null,"direction":"right","surface":"homok","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de la Tourette","slug":"hippodrome-de-la-tourette","city":"Angouleme","region":"Sud-Ouest","lat":45.620939,"lng":0.132268,"founded":null,"status":"active","length":1000,"width":null,"direction":"right","surface":"homok","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome du Pays d'Argentan","slug":"hippodrome-du-pays-d-argentan","city":"Argentan","region":"Basse-Normandie","lat":48.753961,"lng":-0.001225,"founded":null,"status":"active","length":1325,"width":null,"direction":"right","surface":"homok","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome des Hauts Blancs-Monts","slug":"hippodrome-des-hauts-blancs-monts","city":"Arras","region":"Nord","lat":50.29377,"lng":2.737119,"founded":1884,"status":"active","length":1050,"width":20,"direction":"right","surface":"fű","ownSite":"https://www.hippodrome-arras.com","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome La Ribère","slug":"hippodrome-la-ribere","city":"Auch","region":"Sud-Ouest","lat":43.666353,"lng":0.597943,"founded":null,"status":"active","length":1050,"width":null,"direction":"right","surface":"homok","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome Georges du Breil","slug":"hippodrome-georges-du-breil","city":"Aurillac","region":"Sud-Ouest","lat":44.908632,"lng":2.428859,"founded":null,"status":"active","length":1950,"width":16,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Roberty","slug":"hippodrome-de-roberty","city":"Avignon - Le Pontet","region":"Sud-Est","lat":43.970647,"lng":4.869281,"founded":null,"status":"active","length":1460,"width":18,"direction":"left","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome des Grèves","slug":"hippodrome-des-greves","city":"Avranches","region":"Basse-Normandie","lat":48.678051,"lng":-1.391948,"founded":null,"status":"active","length":1200,"width":12,"direction":"left","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Pierreville","slug":"hippodrome-de-pierreville","city":"Bacqueville-En-Caux","region":"Île-de-France – Haute-Normandie","lat":49.789584,"lng":1.005068,"founded":null,"status":"active","length":950,"width":17,"direction":"left","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Luchon","slug":"hippodrome-de-luchon","city":"Bagneres-De-Luchon","region":"Sud-Ouest","lat":42.79976,"lng":0.600391,"founded":null,"status":"active","length":1850,"width":19,"direction":"left","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Bagnoles-de-l'Orne","slug":"hippodrome-de-bagnoles-de-l-orne","city":"Bagnoles De L'Orne","region":"Basse-Normandie","lat":48.561406,"lng":-0.417441,"founded":null,"status":"active","length":1075,"width":20,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Borde-Vieille","slug":"hippodrome-de-borde-vieille","city":"Beaumont De Lomagne","region":"Sud-Ouest","lat":43.888587,"lng":1.008931,"founded":null,"status":"active","length":1115,"width":null,"direction":"right","surface":"homok","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de la Prée","slug":"hippodrome-de-la-pree","city":"Beaupreau","region":"Anjou-Maine","lat":47.19524,"lng":-0.996101,"founded":null,"status":"active","length":1050,"width":null,"direction":"left","surface":"fű","ownSite":"https://www.hippodrome-beaupreau.fr/","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de la Molière","slug":"hippodrome-de-la-moliere","city":"Berck-Sur-Mer","region":"Nord","lat":50.402376,"lng":1.586595,"founded":null,"status":"active","note":"KOORDINÁTA JAVÍTVA (2026-11-27, teljes adatbázis-ellenőrzés): a tárolt pont 50.523915 / 1.606323 volt, ami LE TOUQUET pályájának a koordinátája – a két rekord 200 méterre állt egymástól, pedig Berck-sur-Mer és Le Touquet kb. 14 km-re van egymástól. A helyes pont a berck-i pálya (62600 Berck). Évente két augusztusi versenynap; korábban akadály- és síkversenyeket is rendeztek itt.","length":1200,"width":null,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome Victor Lebrun","slug":"hippodrome-victor-lebrun","city":"Bernay","region":"Île-de-France – Haute-Normandie","lat":49.085909,"lng":0.612064,"founded":null,"status":"active","length":1310,"width":null,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome des Fleurs","slug":"hippodrome-des-fleurs","city":"Biarritz","region":"Sud-Ouest","lat":43.471591,"lng":-1.552804,"founded":null,"status":"active","length":803,"width":20,"direction":"right","surface":"homok","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Casatorra","slug":"hippodrome-de-casatorra","city":"Biguglia","region":"Corse","lat":42.618216,"lng":9.44037,"founded":null,"status":"active","length":1060,"width":null,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome des Trois Pipes","slug":"hippodrome-des-trois-pipes","city":"Bihorel-Les-Rouen","region":"Île-de-France – Haute-Normandie","lat":49.459575,"lng":1.118567,"founded":null,"status":"active","length":1075,"width":null,"direction":"right","surface":"homok","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Bouvron","slug":"hippodrome-de-bouvron","city":"Blain-Bouvron-Le Gavre","region":"Ouest","lat":47.505535,"lng":-1.766098,"founded":null,"status":"active","note":"KOORDINÁTA JAVÍTVA (2026-11-27, teljes adatbázis-ellenőrzés): ez volt a legnagyobb elvetés. A tárolt pont 48.200745 / -0.136541 volt, ami SILLE-LE-GUILLAUME (Sarthe) pályájának, a Hippodrome de la Foret-nak a koordinátája – a két rekord pontosan ugyanazon a ponton állt, pedig Bouvron Loire-Atlantique-ban van, kb. 130 KILOMÉTERRE. A helyes pont a Societe de Courses de Bouvron, Mespras, 44130 Le Gavre. Vidéki pálya saját terepversenypályával (cross-country), akadálymentes megközelítéssel.","length":1550,"width":null,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de la Levade","slug":"hippodrome-de-la-levade","city":"Bollene","region":"Sud-Est","lat":44.287996,"lng":4.76203,"founded":null,"status":"active","length":1050,"width":24,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome du Bouscat","slug":"hippodrome-du-bouscat","city":"Bordeaux - Le Bouscat","region":"Sud-Ouest","lat":44.872921,"lng":-0.628094,"founded":1836,"status":"active","length":1525,"width":null,"direction":"right","surface":"homok","ownSite":"https://www.hippodromebordeauxlebouscat.com","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Bourigny","slug":"hippodrome-de-bourigny","city":"Bourigny","region":"Basse-Normandie","lat":48.79832,"lng":-1.151135,"founded":null,"status":"active","length":1010,"width":13,"direction":"left","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome Gabriel Lefranc","slug":"hippodrome-gabriel-lefranc","city":"Brehal","region":"Basse-Normandie","lat":48.899992,"lng":-1.561075,"founded":null,"status":"active","length":1065,"width":18,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Cabourg","slug":"hippodrome-de-cabourg","city":"Cabourg","region":"Basse-Normandie","lat":49.279187,"lng":-0.120021,"founded":null,"status":"active","length":1275,"width":null,"direction":"right","surface":"homok","ownSite":"https://www.hippodrome-cabourg.com/","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de la Prairie","slug":"hippodrome-de-la-prairie","city":"Caen","region":"Basse-Normandie","lat":49.177817,"lng":-0.363918,"founded":1845,"status":"active","length":1954,"width":20,"direction":"right","surface":"homok","ownSite":"https://www.hippodrome-caen.com/","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de la Côte d'Azur","slug":"hippodrome-de-la-cote-d-azur","city":"Cagnes-Sur-Mer","region":"Sud-Est","lat":43.649276,"lng":7.145364,"founded":1952,"status":"active","length":1288,"width":35,"direction":"left","surface":"homok","ownSite":"https://www.hippodrome-cotedazur.com","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de la Fajeole","slug":"hippodrome-de-la-fajeole","city":"Carcassonne","region":"Sud-Ouest","lat":43.223424,"lng":2.373823,"founded":null,"status":"active","length":1200,"width":16,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de la Russie","slug":"hippodrome-de-la-russie","city":"Carentan","region":"Basse-Normandie","lat":49.312169,"lng":-1.238405,"founded":null,"status":"active","length":1300,"width":15,"direction":"left","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Penalan","slug":"hippodrome-de-penalan","city":"Carhaix","region":"Ouest","lat":48.313918,"lng":-3.588134,"founded":null,"status":"active","length":1200,"width":null,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Saint-Ponchon","slug":"hippodrome-de-saint-ponchon","city":"Carpentras","region":"Sud-Est","lat":44.037248,"lng":5.064368,"founded":null,"status":"active","length":1240,"width":22,"direction":"right","surface":"fű","ownSite":"https://www.hippodrome-carpentras.com/","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Marchès","slug":"hippodrome-de-marches","city":"Castelsarrasin","region":"Sud-Ouest","lat":44.059337,"lng":1.095466,"founded":null,"status":"active","length":1060,"width":16,"direction":"right","surface":"homok","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Baron","slug":"hippodrome-de-baron","city":"Castera-Verduzan","region":"Sud-Ouest","lat":43.829061,"lng":0.433545,"founded":null,"status":"active","length":1280,"width":null,"direction":"right","surface":"salak","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Sarlande","slug":"hippodrome-de-sarlande","city":"Castillonnes","region":"Sud-Ouest","lat":44.658608,"lng":0.604051,"founded":null,"status":"active","length":1050,"width":16,"direction":"right","surface":"puccolane","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Cavaillon","slug":"hippodrome-de-cavaillon","city":"Cavaillon","region":"Sud-Est","lat":43.821064,"lng":5.042098,"founded":null,"status":"active","length":1200,"width":20,"direction":"right","surface":"puccolane","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de la Douze","slug":"hippodrome-de-la-douze","city":"Cazaubon","region":"Sud-Ouest","lat":43.938156,"lng":-0.088992,"founded":null,"status":"active","length":1165,"width":20,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome des Noues","slug":"hippodrome-des-noues","city":"Challans","region":"Ouest","lat":46.830352,"lng":-1.888899,"founded":null,"status":"active","length":1000,"width":null,"direction":"right","surface":"homok","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome du Mont-Choisy","slug":"hippodrome-du-mont-choisy","city":"Chalons-En-Champagne","region":"Est","lat":48.921598,"lng":4.300329,"founded":null,"status":"active","length":1210,"width":null,"direction":"left","surface":"fű","ownSite":"https://www.hippodromedereims.com/revivez-leur-histoire","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Chartres","slug":"hippodrome-de-chartres","city":"Chartres","region":"Île-de-France – Haute-Normandie","lat":48.451802,"lng":1.509502,"founded":null,"status":"active","length":1003,"width":20,"direction":"left","surface":"homok","ownSite":"https://www.hippodrome-chartres.com/","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Bonlieu","slug":"hippodrome-de-bonlieu","city":"Chateau-Du-Loir","region":"Anjou-Maine","lat":47.679975,"lng":0.452478,"founded":null,"status":"active","length":1175,"width":null,"direction":"left","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome La Maroutière - St-Fort","slug":"hippodrome-la-maroutiere-st-fort","city":"Chateau-Gontier","region":"Anjou-Maine","lat":47.805864,"lng":-0.700852,"founded":null,"status":"active","length":null,"width":null,"direction":null,"surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de la Métairie Neuve","slug":"hippodrome-de-la-metairie-neuve","city":"Chateaubriant","region":"Ouest","lat":47.738455,"lng":-1.390218,"founded":1980,"status":"active","length":1400,"width":24,"direction":"right","surface":"homok","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome du Petit Valençay","slug":"hippodrome-du-petit-valencay","city":"Chateauroux","region":"Centre-Est","lat":46.812579,"lng":1.668608,"founded":1883,"status":"active","length":1750,"width":20,"direction":"right","surface":"fű","ownSite":"https://www.hippodrome-chateauroux.com","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome du Haut-Rillon","slug":"hippodrome-du-haut-rillon","city":"Chatelaillon-La Rochelle","region":"Sud-Ouest","lat":46.075086,"lng":-1.076619,"founded":1928,"status":"active","length":1144,"width":18,"direction":"left","surface":"homok","ownSite":"https://www.hippodrome-chatelaillonplage.fr/","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Bel Air","slug":"hippodrome-de-bel-air","city":"Chatillon-Sur-Chalaronne","region":"Centre-Est","lat":46.125614,"lng":4.963957,"founded":null,"status":"active","length":1000,"width":20,"direction":"left","surface":"salak","ownSite":"https://www.hippodromebelair.fr","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de la Glacerie","slug":"hippodrome-de-la-glacerie","city":"Cherbourg","region":"Basse-Normandie","lat":49.606344,"lng":-1.602997,"founded":null,"status":"active","length":1200,"width":24,"direction":"left","surface":"homok","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Grigny","slug":"hippodrome-de-grigny","city":"Chinon - Richelieu","region":"Anjou-Maine","lat":47.15589,"lng":0.221315,"founded":null,"status":"active","length":1400,"width":null,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Clenet","slug":"hippodrome-de-clenet","city":"Cholet","region":"Anjou-Maine","lat":47.019791,"lng":-0.888763,"founded":null,"status":"active","length":1255,"width":null,"direction":"right","surface":"homok","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Bellecroix","slug":"hippodrome-de-bellecroix","city":"Cluny","region":"Centre-Est","lat":46.437589,"lng":4.669053,"founded":1880,"status":"active","length":1250,"width":18,"direction":"left","surface":"fű","ownSite":"https://www.hippodrome-cluny.com","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome du Putois","slug":"hippodrome-du-putois","city":"Compiegne","region":"Nord","lat":49.411304,"lng":2.843395,"founded":1876,"status":"active","length":2200,"width":null,"direction":"left","surface":"fű","ownSite":"https://www.hippodrome-compiegne.fr","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de la Loire","slug":"hippodrome-de-la-loire","city":"Cordemais","region":"Ouest","lat":47.283637,"lng":-1.879949,"founded":null,"status":"active","length":1240,"width":null,"direction":"left","surface":"homok","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de la Touche","slug":"hippodrome-de-la-touche","city":"Craon","region":"Anjou-Maine","lat":47.836907,"lng":-0.933833,"founded":1848,"status":"active","length":1281,"width":null,"direction":"right","surface":"fű","ownSite":"https://www.courses-craon.com","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Clairefontaine","slug":"hippodrome-de-clairefontaine","city":"Deauville-Clairefontaine","region":"Basse-Normandie","lat":49.346143,"lng":0.057118,"founded":null,"status":"active","length":1350,"width":null,"direction":"right","surface":"fű","ownSite":"https://www.hippodrome-deauville-clairefontaine.com","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Rouxmesnil-Bouteilles","slug":"hippodrome-de-rouxmesnil-bouteilles","city":"Dieppe","region":"Île-de-France – Haute-Normandie","lat":49.909078,"lng":1.095721,"founded":1852,"status":"active","length":2000,"width":null,"direction":"right","surface":"fű","ownSite":"https://www.hippodrome-dieppe.com","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de l'Aublette","slug":"hippodrome-de-l-aublette","city":"Dinan","region":"Ouest","lat":48.445792,"lng":-2.084554,"founded":null,"status":"active","length":1300,"width":null,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome du Grand Genève-Divonne","slug":"hippodrome-du-grand-geneve-divonne","city":"Divonne-Les-Bains","region":"Centre-Est","lat":46.350457,"lng":6.153543,"founded":1965,"status":"active","length":1212,"width":16,"direction":"left","surface":"puccolane","ownSite":"https://www.hippodromedivonnelesbains.com/","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de la Croix des Landes","slug":"hippodrome-de-la-croix-des-landes","city":"Domfront","region":"Basse-Normandie","lat":48.59143,"lng":-0.620465,"founded":null,"status":"unknown","length":950,"width":15,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome d'Angerville","slug":"hippodrome-d-angerville","city":"Dozule","region":"Basse-Normandie","lat":49.242783,"lng":-0.036865,"founded":null,"status":"active","length":1075,"width":20,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Flonville","slug":"hippodrome-de-flonville","city":"Dreux","region":"Île-de-France – Haute-Normandie","lat":48.765731,"lng":1.363292,"founded":null,"status":"closed","length":null,"width":null,"direction":null,"surface":null,"ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de la Carrière","slug":"hippodrome-de-la-carriere","city":"Durtal","region":"Anjou-Maine","lat":47.662505,"lng":-0.224857,"founded":null,"status":"active","length":1745,"width":null,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de la Bergeyre","slug":"hippodrome-de-la-bergeyre","city":"Eauze","region":"Sud-Ouest","lat":43.81505,"lng":0.128544,"founded":null,"status":"active","length":1100,"width":22,"direction":"left","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome Pierre Provost","slug":"hippodrome-pierre-provost","city":"Ecommoy","region":"Anjou-Maine","lat":47.821328,"lng":0.283736,"founded":null,"status":"active","length":1209,"width":null,"direction":"right","surface":"fű","ownSite":"https://hippodromeecommoy.wixsite.com/hippodromeecommoy","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome d'Enghien-Soisy","slug":"hippodrome-d-enghien-soisy","city":"Enghien","region":"Île-de-France – Haute-Normandie","lat":48.984181,"lng":2.289003,"founded":null,"status":"active","length":1300,"width":25,"direction":"left","surface":"homok","ownSite":"https://www.hippodrome-enghien.com/","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot","nagyversenyek":["Prix d'Amérique","Prix de Cornulier","Prix de Paris"],"note":"A VINCENNES-I TÉLI MEETING KLASSZIKUSAINAK HÁBORÚ UTÁNI HELYSZÍNE: a Prix d'Amérique, a Prix de Cornulier és a Prix de Paris is itt futott azokban az években, amikor Vincennes nem volt használható. A Prix de Paris 4000 méteren."},
        {"name":"Hippodrome Les Bigodières","slug":"hippodrome-les-bigodieres","city":"Erbray","region":"Ouest","lat":47.66424,"lng":-1.309498,"founded":null,"status":"active","length":1220,"width":null,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome d'Evreux-Navarre","slug":"hippodrome-d-evreux-navarre","city":"Evreux-Navarre","region":"Île-de-France – Haute-Normandie","lat":49.009657,"lng":1.113206,"founded":null,"status":"active","length":1645,"width":null,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome du Parc","slug":"hippodrome-du-parc","city":"Feurs","region":"Centre-Est","lat":45.738845,"lng":4.221529,"founded":1925,"status":"active","length":1300,"width":20,"direction":"left","surface":"homok","ownSite":"https://www.hippodromedefeurs.com","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome du Réchou","slug":"hippodrome-du-rechou","city":"Fleurance","region":"Sud-Ouest","lat":43.842949,"lng":0.675705,"founded":null,"status":"active","length":1000,"width":18,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de la Solle","slug":"hippodrome-de-la-solle","city":"Fontainebleau","region":"Île-de-France – Haute-Normandie","lat":48.434474,"lng":2.681594,"founded":null,"status":"active","length":1420,"width":null,"direction":"right","surface":"fű","ownSite":"https://www.hippodrome-fontainebleau.com","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de la Grande Marche","slug":"hippodrome-de-la-grande-marche","city":"Fougeres","region":"Ouest","lat":48.328839,"lng":-1.197142,"founded":null,"status":"active","length":1525,"width":null,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome Georges Pinsard","slug":"hippodrome-georges-pinsard","city":"Francheville-La Barre","region":"Île-de-France – Haute-Normandie","lat":48.742236,"lng":0.823033,"founded":null,"status":"active","note":"KOORDINÁTA JAVÍTVA (2026-11-27, teljes adatbázis-ellenőrzés): a tárolt pont 44.908632 / 2.428859 volt, ami AURILLAC (Cantal) pályájának, a Georges du Breil-nek a koordinátája – a két rekord pontosan ugyanazon a ponton állt, pedig Francheville Normandiában van, kb. 450 KILOMÉTERRE Aurillactól. A helyes pont a Societe des Courses de Francheville, Chemin de la Lande, 27130 Mandres (Eure). A helyszíni visszajelzések ügetőversenyeket (courses de trot) és augusztusi családi versenynapokat írnak le.","length":1125,"width":null,"direction":"left","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome du Marais","slug":"hippodrome-du-marais","city":"Gabarret","region":"Sud-Ouest","lat":43.965325,"lng":-0.010332,"founded":null,"status":"active","length":1400,"width":15,"direction":"left","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de la Pérauderie","slug":"hippodrome-de-la-perauderie","city":"Gemozac","region":"Sud-Ouest","lat":45.570926,"lng":-0.680749,"founded":null,"status":"active","length":1000,"width":16,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Genêts","slug":"hippodrome-de-genets","city":"Genets","region":"Basse-Normandie","lat":48.68541,"lng":-1.489388,"founded":null,"status":"active","note":"KOORDINÁTA JAVÍTVA (2026-11-27, teljes adatbázis-ellenőrzés): a tárolt pont 48.678051 / -1.391948 volt, ami AVRANCHES pályájának (Hippodrome des Greves) a koordinátája – a két rekord ugyanazon a ponton állt, pedig Genets kb. 7 km-re van. KÜLÖNLEGESSÉG: ez egy IDEIGLENES TENGERPARTI PÁLYA. A korlátokat és a kiszolgáló építményeket a versenyt megelőző napokban építik fel a tengerparti közterületen, majd közvetlenül utána elbontják; évente EGYETLEN versenynap van, a Mont Saint-Michel panorámájával.","length":null,"width":null,"direction":null,"surface":null,"ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome du Mont Louvet","slug":"hippodrome-du-mont-louvet","city":"Gournay-En-Bray","region":"Île-de-France – Haute-Normandie","lat":49.502901,"lng":1.670299,"founded":1888,"status":"active","length":1115,"width":null,"direction":"right","surface":"homok","ownSite":"https://hippodrome-mauquenchy.fr/hippodrome-de-gournay-en-bray/","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome \"le Vieux Château\"","slug":"hippodrome-le-vieux-chateau","city":"Graignes","region":"Basse-Normandie","lat":49.240664,"lng":-1.208339,"founded":null,"status":"active","length":1034,"width":22,"direction":"left","surface":"homok","ownSite":"https://www.hippodromedegraignes.fr","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome du Tumulus","slug":"hippodrome-du-tumulus","city":"Gramat","region":"Sud-Ouest","lat":44.781624,"lng":1.758189,"founded":null,"status":"active","length":1200,"width":16,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de la Belle Etoile","slug":"hippodrome-de-la-belle-etoile","city":"Grand Fougeray","region":"Ouest","lat":47.722792,"lng":-1.716728,"founded":null,"status":"active","length":1222,"width":null,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Longueville-Bréville","slug":"hippodrome-de-longueville-breville","city":"Granville","region":"Basse-Normandie","lat":48.862593,"lng":-1.573018,"founded":null,"status":"active","length":1400,"width":20,"direction":"right","surface":"fű","ownSite":"https://hippodrome-de-granville.jimdosite.com/","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Marianne","slug":"hippodrome-de-marianne","city":"Grenade-Sur-Garonne","region":"Sud-Ouest","lat":43.752736,"lng":1.282154,"founded":1964,"status":"active","length":1175,"width":20,"direction":"left","surface":"salak","ownSite":"https://hippodromegrenade.com/","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de la Hattaie-Guer","slug":"hippodrome-de-la-hattaie-guer","city":"Guer-Coetquidan","region":"Ouest","lat":47.902361,"lng":-2.131149,"founded":null,"status":"active","length":null,"width":null,"direction":null,"surface":null,"ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome Ar Plijadur","slug":"hippodrome-ar-plijadur","city":"Guerlesquin","region":"Ouest","lat":48.508002,"lng":-3.584087,"founded":null,"status":"active","length":1125,"width":null,"direction":"right","surface":null,"ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome du Bel Orme","slug":"hippodrome-du-bel-orme","city":"Guingamp","region":"Ouest","lat":48.548519,"lng":-3.096756,"founded":null,"status":"active","length":1200,"width":null,"direction":"right","surface":null,"ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de la Plage","slug":"hippodrome-de-la-plage","city":"Hyeres","region":"Sud-Est","lat":43.078508,"lng":6.151373,"founded":1890,"status":"active","length":1200,"width":20,"direction":"right","surface":"puccolane","ownSite":"https://www.hippodromedehyeres.fr/","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de la Rochardière","slug":"hippodrome-de-la-rochardiere","city":"Jallais","region":"Anjou-Maine","lat":47.177306,"lng":-0.868897,"founded":null,"status":"active","length":1350,"width":null,"direction":"left","surface":"fű","ownSite":"https://www.lescourseshippiquesdejallais.sitew.com/","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome du Quint","slug":"hippodrome-du-quint","city":"Jarnac","region":"Sud-Ouest","lat":45.679302,"lng":-0.181491,"founded":null,"status":"active","length":1100,"width":15,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Saint-Jean-des-Près","slug":"hippodrome-de-saint-jean-des-pres","city":"Josselin","region":"Ouest","lat":47.94059,"lng":-2.537145,"founded":null,"status":"active","length":1200,"width":null,"direction":"left","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Lachamps","slug":"hippodrome-de-lachamps","city":"Jullianges","region":"Centre-Est","lat":45.300115,"lng":3.792819,"founded":null,"status":"active","length":900,"width":17,"direction":"right","surface":"salak","ownSite":"https://www.hippodrome-jullianges.com","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de la Cale","slug":"hippodrome-de-la-cale","city":"Jullouville-Les-Pins","region":"Basse-Normandie","lat":48.778488,"lng":-1.57068,"founded":null,"status":"active","length":1250,"width":null,"direction":"right","surface":"homok","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome Régional de Guadeloupe","slug":"hippodrome-regional-de-guadeloupe","city":"Karukera (Guadeloupe)","region":"DROM-COM","lat":16.483179,"lng":-61.464943,"founded":null,"status":"active","length":1200,"width":null,"direction":"left","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Saint-Gervais","slug":"hippodrome-de-saint-gervais","city":"L'Isle Sur La Sorgue","region":"Sud-Est","lat":43.899578,"lng":5.064469,"founded":null,"status":"active","length":null,"width":null,"direction":null,"surface":null,"ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de la Thiérache","slug":"hippodrome-de-la-thierache","city":"La Capelle","region":"Nord","lat":49.967507,"lng":3.92139,"founded":null,"status":"active","length":1609,"width":20,"direction":"left","surface":"homok","ownSite":"https://www.hippodromelacapelle.com","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome \"les Glerches\"","slug":"hippodrome-les-glerches","city":"La Chartre-Sur-Le-Loir","region":"Anjou-Maine","lat":47.736605,"lng":0.569299,"founded":null,"status":"active","length":1100,"width":null,"direction":"left","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Montgelly","slug":"hippodrome-de-montgelly","city":"La Clayette","region":"Centre-Est","lat":46.301959,"lng":4.296649,"founded":1876,"status":"active","length":1200,"width":16,"direction":"right","surface":"fű","ownSite":"https://www.hippodrome-laclayette.com/","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Pipe-Souris","slug":"hippodrome-de-pipe-souris","city":"La Ferte-Vidame","region":"Île-de-France – Haute-Normandie","lat":48.621817,"lng":0.894225,"founded":null,"status":"active","length":1025,"width":18,"direction":"left","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Pré-Naval","slug":"hippodrome-de-pre-naval","city":"La Gacilly","region":"Ouest","lat":47.747124,"lng":-2.118963,"founded":null,"status":"active","length":1400,"width":null,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Montboury","slug":"hippodrome-de-montboury","city":"La Guerche De Bretagne","region":"Ouest","lat":47.931471,"lng":-1.219967,"founded":null,"status":"active","length":1050,"width":null,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Mijéma","slug":"hippodrome-de-mijema","city":"La Reole","region":"Sud-Ouest","lat":44.575324,"lng":-0.019424,"founded":null,"status":"active","length":null,"width":null,"direction":null,"surface":null,"ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de la Gâtinière","slug":"hippodrome-de-la-gatiniere","city":"La Roche-Posay","region":"Anjou-Maine","lat":46.80384,"lng":0.811814,"founded":null,"status":"active","length":1140,"width":null,"direction":"left","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome des Terres-Noires","slug":"hippodrome-des-terres-noires","city":"La Roche-Sur-Yon","region":"Ouest","lat":46.690548,"lng":-1.443563,"founded":null,"status":"active","length":1420,"width":null,"direction":"left","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome du Béquet","slug":"hippodrome-du-bequet","city":"La Teste","region":"Sud-Ouest","lat":44.594327,"lng":-1.125572,"founded":null,"status":"active","length":1500,"width":null,"direction":"right","surface":"homok","ownSite":"https://www.hippodrome-lateste.com","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Croas-al-Leurion","slug":"hippodrome-de-croas-al-leurion","city":"Landivisiau","region":"Ouest","lat":48.537383,"lng":-4.052013,"founded":null,"status":"active","length":1215,"width":null,"direction":"right","surface":"fű","ownSite":"https://www.hippodrome-landivisiau.com","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de la Bidane","slug":"hippodrome-de-la-bidane","city":"Langon-Libourne","region":"Sud-Ouest","lat":44.518865,"lng":-0.230844,"founded":1980,"status":"active","length":1280,"width":24,"direction":"left","surface":"homok","ownSite":"https://www.hippodromelangon.com","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de la Demi-Lune","slug":"hippodrome-de-la-demi-lune","city":"Lannemezan-Vic Bigorre","region":"Sud-Ouest","lat":43.109865,"lng":0.410415,"founded":null,"status":"active","length":1312,"width":16,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Laon","slug":"hippodrome-de-laon","city":"Laon","region":"Nord","lat":49.548457,"lng":3.650864,"founded":null,"status":"active","length":1300,"width":17,"direction":"left","surface":"salak","ownSite":"https://www.hippodrome-laon.fr","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Bellevue-la-Forêt","slug":"hippodrome-de-bellevue-la-foret","city":"Laval","region":"Anjou-Maine","lat":48.036607,"lng":-0.794112,"founded":1985,"status":"active","length":1250,"width":null,"direction":"left","surface":"homok","ownSite":"https://www.hippodrome-laval.fr","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome Serge Charles","slug":"hippodrome-serge-charles","city":"Le Croise-Laroche","region":"Nord","lat":50.667102,"lng":3.093132,"founded":1931,"status":"active","length":1662,"width":22,"direction":"left","surface":"salak","ownSite":"https://www.croise-laroche.fr","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de la Sagne","slug":"hippodrome-de-la-sagne","city":"Le Dorat","region":"Sud-Ouest","lat":46.186387,"lng":1.054649,"founded":null,"status":"active","length":1500,"width":14,"direction":"right","surface":"fű","ownSite":"https://www.hippodromedorat.com","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de l'Isle-Briand","slug":"hippodrome-de-l-isle-briand","city":"Le Lion D'Angers","region":"Anjou-Maine","lat":47.629004,"lng":-0.706881,"founded":1946,"status":"active","length":1625,"width":null,"direction":"left","surface":"fű","ownSite":"https://www.coursesdulion.com/","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome des Hunaudières","slug":"hippodrome-des-hunaudieres","city":"Le Mans","region":"Anjou-Maine","lat":47.948056,"lng":0.222717,"founded":null,"status":"active","length":1350,"width":25,"direction":"left","surface":"homok","ownSite":"https://www.hippodumans.fr.st","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de l'Anse de Moidrey","slug":"hippodrome-de-l-anse-de-moidrey","city":"Le Mont-Saint-Michel-Pontorson","region":"Basse-Normandie","lat":48.585226,"lng":-1.514326,"founded":null,"status":"active","length":1200,"width":null,"direction":"right","surface":"homok","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome Henri Bonnel","slug":"hippodrome-henri-bonnel","city":"Le Neubourg","region":"Île-de-France – Haute-Normandie","lat":49.138148,"lng":0.901918,"founded":null,"status":"active","length":804,"width":null,"direction":"left","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de la Chaussée","slug":"hippodrome-de-la-chaussee","city":"Le Pertre","region":"Ouest","lat":48.042686,"lng":-1.030783,"founded":null,"status":"active","length":1300,"width":null,"direction":"left","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de la Bergerie","slug":"hippodrome-de-la-bergerie","city":"Le Pin-Au-Haras","region":"Basse-Normandie","lat":48.735189,"lng":0.191467,"founded":null,"status":"active","length":2000,"width":null,"direction":"right","surface":"fű","ownSite":"https://www.www.coursesdupin.com","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de la Fontaine","slug":"hippodrome-de-la-fontaine","city":"Le Sap","region":"Basse-Normandie","lat":48.877311,"lng":0.350926,"founded":null,"status":"active","length":1195,"width":null,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome du Touquet","slug":"hippodrome-du-touquet","city":"Le Touquet","region":"Nord","lat":50.524363,"lng":1.608118,"founded":1925,"status":"active","length":1600,"width":null,"direction":"right","surface":"fű","ownSite":"https://www.hippodrome-letouquet.com","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome René Tomasini","slug":"hippodrome-rene-tomasini","city":"Les Andelys","region":"Île-de-France – Haute-Normandie","lat":49.237897,"lng":1.414459,"founded":null,"status":"unknown","length":1450,"width":17,"direction":"left","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de La Malbrande","slug":"hippodrome-de-la-malbrande","city":"Les Sables D'Olonne","region":"Ouest","lat":46.474253,"lng":-1.686664,"founded":null,"status":"active","length":1260,"width":null,"direction":"left","surface":"homok","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Lignières-en-Berry","slug":"hippodrome-de-lignieres-en-berry","city":"Lignieres En Berry","region":"Centre-Est","lat":46.765105,"lng":2.16951,"founded":1879,"status":"active","length":1300,"width":null,"direction":"left","surface":"puccolane","ownSite":"https://www.hippodrome-lignieres.com","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Limoges - Texonniéras","slug":"hippodrome-de-limoges-texonnieras","city":"Limoges","region":"Sud-Ouest","lat":45.870396,"lng":1.215811,"founded":null,"status":"active","length":null,"width":null,"direction":null,"surface":null,"ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Lisieux Normandie","slug":"hippodrome-de-lisieux-normandie","city":"Lisieux","region":"Basse-Normandie","lat":49.150374,"lng":0.271228,"founded":1975,"status":"active","length":1248,"width":null,"direction":"right","surface":"homok","ownSite":"https://www.hippodromedelisieux.fr","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Calouet","slug":"hippodrome-de-calouet","city":"Loudeac","region":"Ouest","lat":48.159076,"lng":-2.759044,"founded":null,"status":"active","length":1250,"width":null,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de La Chataîgneraie","slug":"hippodrome-de-la-chataigneraie","city":"Luxe","region":"Sud-Ouest","lat":45.886402,"lng":0.135779,"founded":null,"status":"active","length":880,"width":25,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Lyon-La Soie","slug":"hippodrome-de-lyon-la-soie","city":"Lyon (A La Soie)","region":"Centre-Est","lat":45.766715,"lng":4.922665,"founded":null,"status":"active","length":1200,"width":20,"direction":"right","surface":"puccolane","ownSite":"https://www.leshippodromesdelyon.fr","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Parilly","slug":"hippodrome-de-parilly","city":"Lyon (A Parilly)","region":"Centre-Est","lat":45.720429,"lng":4.906231,"founded":1965,"status":"active","length":1204,"width":15,"direction":"left","surface":"puccolane","ownSite":"https://www.leshippodromesdelyon.fr","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome des Chaumes","slug":"hippodrome-des-chaumes","city":"Machecoul","region":"Ouest","lat":46.996545,"lng":-1.837225,"founded":null,"status":"active","length":1211,"width":24,"direction":"left","surface":"homok","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome Départemental de Carrère","slug":"hippodrome-departemental-de-carrere","city":"Madinina (Martinique)","region":"DROM-COM","lat":14.587718,"lng":-60.991729,"founded":null,"status":"active","length":1200,"width":18,"direction":"left","surface":"fű","ownSite":"http://hippodromedecarrere.fr","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome du Champion","slug":"hippodrome-du-champion","city":"Mansle","region":"Sud-Ouest","lat":45.879034,"lng":0.18412,"founded":null,"status":"active","length":800,"width":16,"direction":"left","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome du Parc Borély","slug":"hippodrome-du-parc-borely","city":"Marseille (A Borely)","region":"Sud-Est","lat":43.25562,"lng":5.377792,"founded":null,"status":"active","note":"KOORDINÁTA JAVÍTVA (2026-11-27, LeTrot-összevetés): a tárolt pont 45.808185 / 4.719222 volt, ami LYON KÖZELÉBE esik – kb. 292 KILOMÉTERRE Marseille-től. A helyes pont a Hippodrome Marseille Borely, 159 Avenue Pierre Mendes France, 13008 Marseille (Google Places, race_course). EZT AZ INTEGRITÁS-ELLENŐRZÉS NEM FOGTA MEG, két okból: a francia befoglaló téglalapot a tengerentúli megyék miatt szándékosan nagyon bővre vettem, így a lyoni pont is beleesett, és a legközelebbi francia rekord (Lyon-La Soie) 17 km-re volt, vagyis a 6 km-es közelségi szűrőn is átment. A tanulság: a befoglaló téglalap és a közelségi szűrő együtt sem fogja meg azt, ha egy pont egy MÁS, távoli NAGYVÁROS mellé esik.","length":1375,"width":24,"direction":"left","surface":"puccolane","ownSite":"https://www.hippodromesmarseille.fr","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome du Pont de Vivaux","slug":"hippodrome-du-pont-de-vivaux","city":"Marseille (A Vivaux)","region":"Sud-Est","lat":43.28142,"lng":5.417221,"founded":1927,"status":"active","length":1000,"width":18,"direction":"left","surface":"homok","ownSite":"https://www.hippodromesmarseille.fr","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Mauquenchy","slug":"hippodrome-de-mauquenchy","city":"Mauquenchy","region":"Île-de-France – Haute-Normandie","lat":49.589456,"lng":1.452263,"founded":null,"status":"active","length":1300,"width":null,"direction":"left","surface":"puccolane","ownSite":"https://hippodrome-mauquenchy.fr","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"L'hippodrome Maure De Bretagne","slug":"l-hippodrome-maure-de-bretagne","city":"Maure De Bretagne","region":"Ouest","lat":47.890871,"lng":-2.022924,"founded":1973,"status":"active","length":1300,"width":null,"direction":"left","surface":"homok","ownSite":"https://lhippodrome-maure.com/","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome \"les Vélizes\"","slug":"hippodrome-les-velizes","city":"Mauron","region":"Ouest","lat":48.09127,"lng":-2.285585,"founded":null,"status":"active","length":1200,"width":null,"direction":"left","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome des Feux","slug":"hippodrome-des-feux","city":"Meral","region":"Anjou-Maine","lat":47.948318,"lng":-0.978764,"founded":null,"status":"active","length":1350,"width":null,"direction":"left","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de la Bretonnière","slug":"hippodrome-de-la-bretonniere","city":"Meslay-Du-Maine","region":"Anjou-Maine","lat":47.950062,"lng":-0.533229,"founded":null,"status":"active","length":1614,"width":null,"direction":"right","surface":"salak","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Bouilhaguet","slug":"hippodrome-de-bouilhaguet","city":"Miramont De Guyenne","region":"Sud-Ouest","lat":44.597789,"lng":0.351919,"founded":null,"status":"active","length":1000,"width":null,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome du Château","slug":"hippodrome-du-chateau","city":"Molieres","region":"Anjou-Maine","lat":47.75163,"lng":-0.744779,"founded":null,"status":"active","length":1175,"width":null,"direction":"right","surface":"fű","ownSite":"https://hippodrome-molieres.com/","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome des Collines du Perche","slug":"hippodrome-des-collines-du-perche","city":"Mondoubleau","region":"Anjou-Maine","lat":47.97164,"lng":0.91293,"founded":null,"status":"active","note":"KOORDINÁTA JAVÍTVA (2026-11-27, teljes adatbázis-ellenőrzés): a tárolt pont 48.103586 / 0.77831 volt, ami MONTMIRAIL pályájának (Hippodrome du Perche Sarthois) a koordinátája – a két rekord 69 méterre állt egymástól, pedig kb. 18 km-re vannak. A helyes pont a pálya tényleges helye, 41170 Choue (Loir-et-Cher), a mondoubleau-i rekordváros mellett. FENNTARTÁS: a Google Places ezt a pontot nem race_course, hanem playground típussal hozza, de a név szó szerint egyezik, és a település a tárolt városhoz illeszkedik.","length":1060,"width":null,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Coulon","slug":"hippodrome-de-coulon","city":"Monflanquin","region":"Sud-Ouest","lat":44.527559,"lng":0.752939,"founded":null,"status":"active","length":950,"width":14,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome Lucien Pradié Marsalès","slug":"hippodrome-lucien-pradie-marsales","city":"Monpazier","region":"Sud-Ouest","lat":44.690418,"lng":0.888863,"founded":null,"status":"active","length":830,"width":18,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de la Brune","slug":"hippodrome-de-la-brune","city":"Mont-de-Marsan","region":"Sud-Ouest","lat":43.919738,"lng":-0.508344,"founded":null,"status":"active","length":1200,"width":null,"direction":"left","surface":"fű","ownSite":"https://www.hippodrome-montdemarsan.fr","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome \"les Allègres\"","slug":"hippodrome-les-allegres","city":"Montauban","region":"Sud-Ouest","lat":44.039991,"lng":1.339577,"founded":null,"status":"active","length":1120,"width":25,"direction":"right","surface":"homok","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de la Crouée","slug":"hippodrome-de-la-crouee","city":"Montier-En-Der","region":"Est","lat":48.478375,"lng":4.764082,"founded":null,"status":"active","length":1350,"width":null,"direction":"right","surface":"fű","ownSite":"https://www.hippodrome-est.fr/hippodrome-Montier","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome René Gounin","slug":"hippodrome-rene-gounin","city":"Montignac-Charente","region":"Sud-Ouest","lat":45.785901,"lng":0.110327,"founded":null,"status":"active","length":1220,"width":20,"direction":"left","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome Montluçon-Communauté","slug":"hippodrome-montlucon-communaute","city":"Montlucon-Neris Les Bains","region":"Centre-Est","lat":46.323443,"lng":2.602043,"founded":null,"status":"active","length":1327,"width":15,"direction":"right","surface":"fű","ownSite":"https://www.hippodrome-montlucon.com/","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome du Perche Sarthois","slug":"hippodrome-du-perche-sarthois","city":"Montmirail","region":"Anjou-Maine","lat":48.103962,"lng":0.777567,"founded":null,"status":"active","length":1012,"width":null,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Langolvas","slug":"hippodrome-de-langolvas","city":"Morlaix","region":"Ouest","lat":48.584181,"lng":-3.795454,"founded":null,"status":"active","length":1450,"width":null,"direction":"left","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome des Gâteaux","slug":"hippodrome-des-gateaux","city":"Moulins","region":"Centre-Est","lat":46.575663,"lng":3.314126,"founded":null,"status":"active","length":2000,"width":null,"direction":"right","surface":"fű","ownSite":"https://www.allier-auvergne-tourisme.com/equipement/moulins/hippodrome/3947495","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome Jean Gabin","slug":"hippodrome-jean-gabin","city":"Moulins-La-Marche","region":"Basse-Normandie","lat":48.657476,"lng":0.483043,"founded":null,"status":"active","length":1050,"width":null,"direction":"left","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Nancy-Brabois","slug":"hippodrome-de-nancy-brabois","city":"Nancy","region":"Est","lat":48.653795,"lng":6.141935,"founded":1933,"status":"active","length":1180,"width":null,"direction":"right","surface":"salak","ownSite":"https://www.hippodromenancy.fr","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome du Petit Port","slug":"hippodrome-du-petit-port","city":"Nantes","region":"Ouest","lat":47.248542,"lng":-1.563471,"founded":1875,"status":"active","length":1411,"width":null,"direction":"left","surface":"homok","ownSite":"https://www.hippodrome-nantes.fr","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Poillé","slug":"hippodrome-de-poille","city":"Neuille-Pont-Pierre","region":"Anjou-Maine","lat":47.542816,"lng":0.535979,"founded":1894,"status":"active","length":1059,"width":null,"direction":"left","surface":"homok","ownSite":"https://ste-hippique.wixsite.com/hippodrome-npp","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome des Courbiers","slug":"hippodrome-des-courbiers","city":"Nimes","region":"Sud-Est","lat":43.829953,"lng":4.40288,"founded":null,"status":"active","length":1200,"width":18,"direction":"right","surface":"fű","ownSite":"https://www.hippodrome-nimes.fr","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Romague","slug":"hippodrome-de-romague","city":"Niort","region":"Ouest","lat":46.299429,"lng":-0.454094,"founded":null,"status":"active","length":1100,"width":18,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Beaumont","slug":"hippodrome-de-beaumont","city":"Nort-Sur-Erdre","region":"Ouest","lat":47.423232,"lng":-1.503365,"founded":null,"status":"active","length":1400,"width":null,"direction":"left","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de la Ligonnière","slug":"hippodrome-de-la-ligonniere","city":"Nuille-Sur-Vicoin","region":"Anjou-Maine","lat":47.989887,"lng":-0.78964,"founded":null,"status":"active","length":1050,"width":null,"direction":"left","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome d'Oraison","slug":"hippodrome-d-oraison","city":"Oraison","region":"Sud-Est","lat":43.922491,"lng":5.902665,"founded":null,"status":"active","length":1000,"width":null,"direction":"right","surface":"fű","ownSite":"https://www.hippodrome-d-oraison.com","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de l'Ile Arrault","slug":"hippodrome-de-l-ile-arrault","city":"Orleans","region":"Île-de-France – Haute-Normandie","lat":47.893298,"lng":1.884914,"founded":null,"status":"active","length":1220,"width":null,"direction":"left","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de la Varenne","slug":"hippodrome-de-la-varenne","city":"Paray-Le-Monial","region":"Centre-Est","lat":46.465317,"lng":4.09635,"founded":null,"status":"active","length":1147,"width":18,"direction":"right","surface":"puccolane","ownSite":"https://www.hippodrome-paraylemonial.com/","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome du Parc de Fresnay","slug":"hippodrome-du-parc-de-fresnay","city":"Plesse","region":"Ouest","lat":47.558073,"lng":-1.894408,"founded":null,"status":"active","length":1400,"width":null,"direction":"left","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome Saint-Efflam","slug":"hippodrome-saint-efflam","city":"Plestin-Les-Greves","region":"Ouest","lat":48.669834,"lng":-3.603201,"founded":1901,"status":"active","length":1200,"width":null,"direction":"right","surface":"homok","ownSite":"https://hippodromeplestin.com/","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Malleville","slug":"hippodrome-de-malleville","city":"Ploermel","region":"Ouest","lat":47.924157,"lng":-2.381326,"founded":null,"status":"active","length":1300,"width":null,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de la plage Saint-Sieu","slug":"hippodrome-de-la-plage-saint-sieu","city":"Ploubalay","region":"Ouest","lat":48.60826,"lng":-2.156681,"founded":null,"status":"active","length":1150,"width":null,"direction":"left","surface":"homok","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de la Baie de Kernic","slug":"hippodrome-de-la-baie-de-kernic","city":"Plouescat","region":"Ouest","lat":48.656322,"lng":-4.207398,"founded":null,"status":"active","length":1000,"width":null,"direction":"right","surface":"homok","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome du Calvaire - Magdeleine","slug":"hippodrome-du-calvaire-magdeleine","city":"Pontchateau","region":"Ouest","lat":47.445481,"lng":-2.131213,"founded":null,"status":"active","length":1225,"width":null,"direction":"left","surface":"homok","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Kernivinen","slug":"hippodrome-de-kernivinen","city":"Pontivy","region":"Ouest","lat":48.054464,"lng":-2.927512,"founded":1930,"status":"active","length":1200,"width":null,"direction":"right","surface":"fű","ownSite":"https://www.hippodromepontivy.com","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de la Côte d'Amour","slug":"hippodrome-de-la-cote-d-amour","city":"Pornichet","region":"Ouest","lat":47.261563,"lng":-2.330452,"founded":1907,"status":"active","length":1250,"width":28,"direction":"left","surface":"homok","ownSite":"https://www.hippodrome-pornichet.fr","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome des Pins","slug":"hippodrome-des-pins","city":"Portbail","region":"Basse-Normandie","lat":49.334493,"lng":-1.715579,"founded":null,"status":"active","length":1200,"width":null,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Calzarello","slug":"hippodrome-de-calzarello","city":"Prunelli Di Fium'Orbo","region":"Corse","lat":41.992913,"lng":9.433782,"founded":null,"status":"active","length":1400,"width":null,"direction":"left","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome du Resto","slug":"hippodrome-du-resto","city":"Questembert","region":"Ouest","lat":47.691501,"lng":-2.443654,"founded":null,"status":"active","length":1380,"width":null,"direction":"right","surface":"homok","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de la Villeneuve","slug":"hippodrome-de-la-villeneuve","city":"Rambouillet","region":"Île-de-France – Haute-Normandie","lat":48.637685,"lng":1.854093,"founded":null,"status":"active","length":1700,"width":null,"direction":"left","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Rânes","slug":"hippodrome-de-ranes","city":"Ranes","region":"Basse-Normandie","lat":48.641937,"lng":-0.216116,"founded":null,"status":"active","length":975,"width":null,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de la Rive","slug":"hippodrome-de-la-rive","city":"Redon","region":"Ouest","lat":47.646966,"lng":-2.10518,"founded":null,"status":"active","length":1300,"width":null,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de la Champagne","slug":"hippodrome-de-la-champagne","city":"Reims","region":"Est","lat":49.233765,"lng":4.005436,"founded":1952,"status":"active","length":1156,"width":18,"direction":"right","surface":"homok","ownSite":"https://www.hippodromedereims.com","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome Fleuri du Val de Loire","slug":"hippodrome-fleuri-du-val-de-loire","city":"Rochefort-Sur-Loire","region":"Anjou-Maine","lat":47.366736,"lng":-0.648856,"founded":null,"status":"active","length":1330,"width":null,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Quenropers","slug":"hippodrome-de-quenropers","city":"Rostrenen","region":"Ouest","lat":48.250925,"lng":-3.33433,"founded":null,"status":"active","length":1310,"width":null,"direction":"right","surface":"fű","ownSite":"https://hippodrome-rostrenen.fr/","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de La Palmyre","slug":"hippodrome-de-la-palmyre","city":"Royan-Atlantique","region":"Sud-Ouest","lat":45.690568,"lng":-1.168885,"founded":1960,"status":"active","length":1425,"width":18,"direction":"right","surface":"fű","ownSite":"https://www.hippodromeroyan.fr/","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de la Prairie du Château","slug":"hippodrome-de-la-prairie-du-chateau","city":"Sable-Sur-Sarthe","region":"Anjou-Maine","lat":47.833158,"lng":-0.329526,"founded":null,"status":"active","length":1260,"width":null,"direction":"left","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome des Brûlins","slug":"hippodrome-des-brulins","city":"Saint-Aubin-Les-Elbeuf","region":"Île-de-France – Haute-Normandie","lat":49.304254,"lng":1.018658,"founded":null,"status":"active","length":1160,"width":20,"direction":"left","surface":"homok","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de la Baie","slug":"hippodrome-de-la-baie","city":"Saint-Brieuc","region":"Ouest","lat":48.458117,"lng":-2.71507,"founded":null,"status":"active","length":1164,"width":20,"direction":"right","surface":"homok","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome Joseph Desjoyaux","slug":"hippodrome-joseph-desjoyaux","city":"Saint-Galmier","region":"Centre-Est","lat":45.59906,"lng":4.297187,"founded":1899,"status":"active","length":1200,"width":25,"direction":"right","surface":"puccolane","ownSite":"https://www.hippodrome-saint-galmier.fr","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de l'Atlantique","slug":"hippodrome-de-l-atlantique","city":"Saint-Jean-De-Monts","region":"Ouest","lat":46.814321,"lng":-2.131628,"founded":null,"status":"active","length":1200,"width":null,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Marville","slug":"hippodrome-de-marville","city":"Saint-Malo","region":"Ouest","lat":48.642426,"lng":-1.998635,"founded":null,"status":"active","length":1360,"width":20,"direction":"right","surface":"homok","ownSite":"https://www.hippodrome-saintmalo.com","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome des Bruyères","slug":"hippodrome-des-bruyeres","city":"Saint-Omer","region":"Nord","lat":50.72703,"lng":2.240345,"founded":null,"status":"active","length":1000,"width":25,"direction":"left","surface":"salak","ownSite":"https://www.hippodromedesaintomer.fr","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome le Tilleul","slug":"hippodrome-le-tilleul","city":"Saint-Pierre-La-Cour","region":"Anjou-Maine","lat":48.113819,"lng":-1.014326,"founded":null,"status":"active","length":1000,"width":null,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de la Madeleine","slug":"hippodrome-de-la-madeleine","city":"Sainte-Marie-Du-Mont","region":"Basse-Normandie","lat":49.411079,"lng":-1.182302,"founded":null,"status":"active","length":null,"width":null,"direction":null,"surface":null,"ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de la Crau","slug":"hippodrome-de-la-crau","city":"Salon De Provence","region":"Sud-Est","lat":43.638948,"lng":5.032511,"founded":null,"status":"active","length":1326,"width":20,"direction":"right","surface":"puccolane","ownSite":"https://www.hippodrome-salon-de-provence.fr","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Sault","slug":"hippodrome-de-sault","city":"Sault","region":"Sud-Est","lat":44.10412,"lng":5.423269,"founded":null,"status":"active","length":850,"width":10,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Verrie","slug":"hippodrome-de-verrie","city":"Saumur","region":"Anjou-Maine","lat":47.251444,"lng":-0.17355,"founded":null,"status":"active","length":1500,"width":20,"direction":"left","surface":"fű","ownSite":"https://www.hippodromedesaumur.fr/","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de la Touchelais","slug":"hippodrome-de-la-touchelais","city":"Savenay","region":"Ouest","lat":47.367429,"lng":-1.932404,"founded":null,"status":"active","length":1150,"width":null,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome des Patis","slug":"hippodrome-des-patis","city":"Savigny-Sur-Braye","region":"Anjou-Maine","lat":47.874483,"lng":0.805275,"founded":null,"status":"active","length":1060,"width":null,"direction":"left","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de la Lorie","slug":"hippodrome-de-la-lorie","city":"Segre","region":"Anjou-Maine","lat":47.675764,"lng":-0.843645,"founded":null,"status":"active","length":1225,"width":null,"direction":"left","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Boudré","slug":"hippodrome-de-boudre","city":"Seiches-Sur-Le-Loir","region":"Anjou-Maine","lat":47.614989,"lng":-0.381336,"founded":null,"status":"active","length":null,"width":null,"direction":null,"surface":null,"ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Senonnes-Pouancé","slug":"hippodrome-de-senonnes-pouance","city":"Senonnes","region":"Anjou-Maine","lat":47.796798,"lng":-1.200926,"founded":null,"status":"active","length":1600,"width":null,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de la Forêt","slug":"hippodrome-de-la-foret","city":"Sille-Le-Guillaume","region":"Anjou-Maine","lat":48.200745,"lng":-0.136541,"founded":null,"status":"active","length":1370,"width":null,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Hoerdt","slug":"hippodrome-de-hoerdt","city":"Strasbourg","region":"Est","lat":48.684149,"lng":7.787907,"founded":null,"status":"active","length":1280,"width":20,"direction":"right","surface":"salak","ownSite":"https://www.hippodrome-strasbourg.fr","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Villeneuve","slug":"hippodrome-de-villeneuve","city":"Thouars","region":"Ouest","lat":47.016701,"lng":-0.203871,"founded":null,"status":"active","length":1213,"width":null,"direction":"left","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de La Cépière","slug":"hippodrome-de-la-cepiere","city":"Toulouse","region":"Sud-Ouest","lat":43.589808,"lng":1.405756,"founded":1856,"status":"active","length":1275,"width":null,"direction":"right","surface":"homok","ownSite":"https://www.hippodrome-toulouse.com","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome les Genets","slug":"hippodrome-les-genets","city":"Tours-Chambray","region":"Anjou-Maine","lat":47.331435,"lng":0.713407,"founded":1845,"status":"active","length":1300,"width":20,"direction":"right","surface":"fű","ownSite":"https://hippodrome-chambray-les-tours.fr","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Soulancerre","slug":"hippodrome-de-soulancerre","city":"Trie-Sur-Baise","region":"Sud-Ouest","lat":43.325558,"lng":0.368856,"founded":null,"status":"active","length":1025,"width":20,"direction":"left","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Flaran","slug":"hippodrome-de-flaran","city":"Valence-Sur-Baise","region":"Sud-Ouest","lat":43.891332,"lng":0.371955,"founded":null,"status":"active","length":null,"width":null,"direction":null,"surface":null,"ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome Claire Fontaine","slug":"hippodrome-claire-fontaine","city":"Valognes","region":"Basse-Normandie","lat":49.490757,"lng":-1.461977,"founded":null,"status":"active","length":1000,"width":null,"direction":"left","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome André Cadoret","slug":"hippodrome-andre-cadoret","city":"Vannes","region":"Ouest","lat":47.63701,"lng":-2.725592,"founded":null,"status":"active","length":1840,"width":null,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome du Portillon","slug":"hippodrome-du-portillon","city":"Vertou","region":"Ouest","lat":47.15348,"lng":-1.469972,"founded":null,"status":"active","length":1200,"width":null,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de la Forêt de Vibraye","slug":"hippodrome-de-la-foret-de-vibraye","city":"Vibraye","region":"Anjou-Maine","lat":48.058984,"lng":0.688517,"founded":null,"status":"active","length":1175,"width":null,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome des Acacias","slug":"hippodrome-des-acacias","city":"Vic-Bigorre","region":"Sud-Ouest","lat":43.377991,"lng":0.047367,"founded":null,"status":"unknown","length":null,"width":null,"direction":null,"surface":null,"ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Gimat","slug":"hippodrome-de-gimat","city":"Vic-Fezensac","region":"Sud-Ouest","lat":43.774226,"lng":0.303409,"founded":null,"status":"active","length":1100,"width":16,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Vichy-Bellerive","slug":"hippodrome-de-vichy-bellerive","city":"Vichy","region":"Centre-Est","lat":46.130112,"lng":3.407116,"founded":1875,"status":"active","length":1319,"width":null,"direction":"right","surface":"homok","ownSite":"https://www.coursesvichy.fr","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Saultchevreuil","slug":"hippodrome-de-saultchevreuil","city":"Villedieu-Les-Poeles","region":"Basse-Normandie","lat":48.836485,"lng":-1.227582,"founded":null,"status":"active","length":800,"width":null,"direction":"right","surface":"homok","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Sangruère","slug":"hippodrome-de-sangruere","city":"Villeneuve-Sur-Lot","region":"Sud-Ouest","lat":44.407548,"lng":0.761227,"founded":null,"status":"active","length":1150,"width":16,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome du Pesquié-Bas","slug":"hippodrome-du-pesquie-bas","city":"Villereal","region":"Sud-Ouest","lat":44.64191,"lng":0.745882,"founded":null,"status":"active","length":869,"width":20,"direction":"right","surface":"homok","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Vincennes Hippodrome de Paris","slug":"vincennes-hippodrome-de-paris","city":"Vincennes","region":"Île-de-France – Haute-Normandie","lat":48.820485,"lng":2.450281,"founded":1863,"status":"active","length":null,"width":30,"direction":"right","surface":null,"ownSite":"https://www.vincennes-hippodrome.com/","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot","nagyversenyek":["Prix d'Amérique","Prix de France","Prix de Cornulier","Prix de Paris"]},
        {"name":"Hippodrome Robert Auvray","slug":"hippodrome-robert-auvray","city":"Vire Normandie","region":"Basse-Normandie","lat":48.850478,"lng":-0.900002,"founded":1974,"status":"active","length":1275,"width":null,"direction":"right","surface":"homok","ownSite":"http://www.hippodrome-vire-normandie.fr","operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome Saint-Etienne","slug":"hippodrome-saint-etienne","city":"Vitre","region":"Ouest","lat":48.11015,"lng":-1.194134,"founded":null,"status":"active","length":1250,"width":null,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Marcilly","slug":"hippodrome-de-marcilly","city":"Vitteaux","region":"Centre-Est","lat":47.400377,"lng":4.511511,"founded":null,"status":"active","length":null,"width":null,"direction":null,"surface":null,"ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Vittel","slug":"hippodrome-de-vittel","city":"Vittel","region":"Est","lat":48.214505,"lng":5.94222,"founded":null,"status":"active","length":1600,"width":null,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de la hardt","slug":"hippodrome-de-la-hardt","city":"Wissembourg","region":null,"lat":49.0173,"lng":7.987234,"founded":null,"status":"active","length":null,"width":null,"direction":null,"surface":null,"ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
        {"name":"Hippodrome de Viseo","slug":"hippodrome-de-viseo","city":"Zonza","region":"Corse","lat":41.76394,"lng":9.201055,"founded":null,"status":"active","length":950,"width":null,"direction":"right","surface":"fű","ownSite":null,"operatorSite":"https://www.letrot.com/","operatorName":"LeTrot"},
    ],
    ITA: [
        {"name":"Ippodromo di Tor di Valle","slug":"ippodromo-di-tor-di-valle","city":"Roma","region":"Lazio","lat":41.82,"lng":12.43,"founded":1959,"status":"closed","length":1000,"width":23,"finalStraight":null,"direction":"left","surface":null,"org":null,"ownSite":null,"operatorSite":null,"operatorName":null,"nagyversenyek":["Derby Italiano del Trotto"],"note":"AZ OLASZ ÜGETŐSPORT KÖZPONTJA FÉL ÉVSZÁZADON ÁT. Megnyitás: 1959. december 26. A lelátó- és szolgáltatásegyüttest Julio Lafuente tervezte Gaetano Rebecchini mérnökkel; a censimento szerint a 20. századi olasz építészet jegyzett alkotása. PÁLYA: a versenypálya 1000 m, 23–25 m széles, többrétegű alapozással – homokréteg, 45 cm-es durva kavicságy (breccione) és tömör tufaborítás. A SURFACE MEZŐ ÜRES MARADT: a tufa nincs a megjelenítő talajszótárában, és kitalált értéket nem írok be; a rétegrend itt a jegyzetben pontosan szerepel. DERBY ITALIANO DEL TROTTO: 1960–2012, ötvenhárom kiíráson át. MEGSZŰNÉS: minden lóverseny-tevékenység 2013. január 30-án megszűnt. A területre az AS Roma új stadionját és egy Daniel Libeskind tervezte irodaparkot terveztek; a projektet 2021. február 26-án határozatlan időre leállították. KOORDINÁTA – DURVA, ELLENŐRZÉSRE VÁR: az angol Wikipédia kétértékes pontosságú adata (41,82 / 12,43), ami kb. egy kilométeres hibát enged. Az olasz szócikk csak a \"Z. XXXIX Tor di Valle\" városrészt adja meg. Műholdas megerősítés kell. Forrás: Wikipédia (it: Ippodromo Tor di Valle; en: Tor di Valle Racecourse) + az olasz országtörténet Derby-helyszínlistája, 2026-11 | STÁTUSZ ÁTSOROLVA historical -> closed (2026-11-27, tulajdonosi szabály): minden lóverseny-tevékenység 2013. JANUÁR 30-án szűnt meg itt, vagyis 2010 UTÁN, ezért a rekord a piros, bezárt kategóriába tartozik. A korábbi indoklás – a tervezett AS Roma-stadion és a Libeskind-irodapark – az új szabályban nem számít: kizárólag a dátum dönt. (A projektet egyébként 2021. február 26-án határozatlan időre leállították, tehát a terület ma is beépítetlen.)"},
        {"name":"Ippodromo di Agnano","slug":"ippodromo-di-agnano","city":"Napoli","lat":40.8371,"lng":14.1671,"founded":1935,"status":"active","length":1000,"direction":"left","org":"New Agnano Arena & Races Srl","ownSite":"https://www.ippodromoagnano.it/","operatorSite":null,"operatorName":null,"note":"A LOTTERIÁN TÚL HÁROM TOVÁBBI KLASSZIKUS EGYKORI HELYSZÍNE: a Derby Italiano 2013-ban, 2018-ban és 2019-ben, az Oaks del Trotto 2018-ban és 2019-ben, a Gran Premio delle Nazioni 2014-ben futott itt. Nápoly az 1946-os Derbyt is rendezte. | Dél-Olaszország ügetősportjának központja; 1947 óta itt rendezik a Gran Premio Lotteria di Agnano-t; itt futotta 2002-ben Varenne, minden idők legjobb olasz ügetője, a máig megdöntetlen pályarekordot. FIGYELEM, A HIVATALOS ADATLAP A GALOPP-PÁLYÁT MÉRI: a versenypálya ott 2436 m, füves, a célegyenes végén 19,45 m széles – ez NEM az ügetőpálya. Az adatlap az edzőpályákat is felsorolja (füves 2350 m, két homokos 1100 és 500 m), de az ügetőpálya hosszát külön nem adja meg, ezért a korábbi 1000 m-es adatunkat NEM írtam át és nem is erősítettem meg. Vegyes profil: trotto, galoppo, sella. Üzemeltető: Ippodromo & Città, Via Raffaele Ruggiero 1, Napoli. Forrás: ASSI/UNIRE hivatalos ippodromo-adatlap + Regolamento Corse al Trotto 43. cikk (irány), 2026-10","nagyversenyek":["Gran Premio Lotteria","Derby Italiano del Trotto","Oaks del Trotto","Gran Premio delle Nazioni"]},
        {"name":"Ippodromo Snai San Siro (trotto)","slug":"ippodromo-snai-san-siro-trotto","city":"Milánó","lat":45.481,"lng":9.1373,"founded":null,"width":19,"surface":"homok","status":"active","length":999,"direction":"left","org":"Snaitech S.p.A.","ownSite":null,"operatorSite":"https://www.ippodromisnai.it/","operatorName":"Snaitech (Ippodromi Snai hálózat)","note":"Az 1920-as években épült nagy milánói lósport-komplexum ügetőrésze; koncertek és nagyrendezvények helyszíneként is ismert. HIVATALOS ADATLAP: a pálya 999,19 m a belső szegélytől 1 m-re mérve, a célegyenes legnagyobb szélessége 19,44 m. Talaj: salakalap (vespaio), magnéziás anyag és stabilizált zúzott mészkő, rajta 1,8 cm homok – nyáron szitált homok, télen zúzott anyag. Lejtés: egyenes 3%, kanyar max. 9%. Edzőpálya 900 m, fedett passzírozó körrel. 560 box, két lelátó kb. 16 000 nézőnek (5 200 ülőhely), éjszakai versenyekre is alkalmas, 10 kamera, fotofinish, 2 autostart. Üzemeltető: TRENNO (SNAI-csoport). Cím: Via Ippodromo 100, Milano. Forrás: ASSI/UNIRE hivatalos ippodromo-adatlap + Regolamento Corse al Trotto 43. cikk (irány), 2026-10","nagyversenyek":["Gran Premio delle Nazioni","Gran Premio Orsi Mangelli"]},
        {"name":"Ippodromo dell'Arcoveggio","slug":"ippodromo-dell-arcoveggio","city":"Bologna","lat":44.5179,"lng":11.3451,"founded":null,"width":26,"surface":"homok","status":"active","length":800,"direction":"left","org":"HippoGroup Cesenate S.p.A.","ownSite":null,"operatorSite":"https://www.hippogroup.it/","operatorName":"HippoGroup Cesenate S.p.A.","note":"Ugyanaz a társaság (HippoGroup Cesenate) üzemelteti, mint a cesenai Savio-t; nyáron szabadtéri moziként is funkcionál a pálya belső területén. HIVATALOS ADATLAP: 800,00 m a belső szegélytől 1 m-re; szélesség a célegyenes végén 26,14 m, a kanyarban 22,07 m. Talaj: homokos-kavicsos alap, stabilizált réteg, Reno-homok és riminii őrlemény keveréke, legfelül kb. 1,5 cm mosott homok. A pálya saját közlése szerint a célegyenesben VIA LIBERA (open stretch) van, ami az utolsó méterekig engedi a belső oldali előzést, és 1600, illetve 2000 m-en racchette segíti a szalagos rajtot. Edzőpálya 720 m, 438 box, 10 000 néző (2 500 ülőhely). 2014 és 2018 között négy világrekord született itt. Üzemeltető: Cesenate Corse al Trotto S.p.a. Forrás: ASSI/UNIRE hivatalos ippodromo-adatlap + Regolamento Corse al Trotto 43. cikk (irány), 2026-10 | LINK JAVÍTVA: a korábbi hippogroupcesenate.it ÉL ugyan (HTTP 200), de ma már nem az üzemeltetőé – \"Magazine Sportivo Italiano\" néven futball-, tenisz- és Forma-1-cikkeket közöl. Egy puszta kódellenőrzés rendben találta volna; a tartalom buktatta le. Az üzemeltető valódi oldala a hippogroup.it, amely a cégnevet is hozza (HippoGroup Cesenate S.p.A.) és felsorolja Cesenát, Bolognát és Rómát. Ellenőrizve 2026-12-06, GitHub Actions linkteszttel (HTTP-kód, végső cím, title és a látható szöveg)."},
        {"name":"Ippodromo delle Capannelle","slug":"ippodromo-delle-capannelle","city":"Róma","lat":41.8256,"lng":12.563,"founded":1881,"status":"active","length":null,"direction":"left","org":"Roma Capitale (tulajdonos) / HippoGroup Roma Capannelle Srl (üzemeltető)","ownSite":"https://ippodromocapannelle.roma.it/","operatorSite":null,"operatorName":"Zètema Progetto Cultura (Roma Capitale)","note":"KÉT OLASZ KLASSZIKUS HELYSZÍNE: a Derby Italiano del Trotto 2014–2017 és 2020–2025 között futott itt (2026-ban Vinovóban), az Oaks del Trotto hivatalos albója szerint pedig 1991 és 2015 között. Az olasz klasszikusok helyszíne évtizedek óta vándorol Róma, Nápoly, Milánó és Torinó között. | Olaszország legrégebbi versenypályája (1881); 1926-ig kizárólag galopp, 2014 óta a galopppálya belsejében kialakított külön pályán ügetőversenyeket is rendeznek a bezárt Tor di Valle pálya öröksége nyomán. FIGYELEM, A HIVATALOS ADATLAP CSAK A GALOPP-PÁLYÁKAT MÉRI: síkpálya füves 2654,61 m (kis ív 2150,75 m, Derby 2441,36 m, 28,05 m széles), homokpálya 1986,50 m (21,17 m), akadálypálya 1856,80 m (24,05 m). Az ügetőpálya adatait az adatlap nem közli. Vegyes profil: trotto, galoppo, sella. Üzemeltető: Gestione Capannelle S.p.A., Via Appia Nuova 1255, Roma. Forrás: ASSI/UNIRE hivatalos ippodromo-adatlap + Regolamento Corse al Trotto 43. cikk (irány), 2026-10 | ÜZEMELTETŐ JAVÍTVA 2026-12-06: NEM a HippoGroup. A céget 20 millió eurót meghaladó tartozás után kitették, az Államtanács megerősítette az elutasítást, a Marsicana Srl-lel kötött átmeneti szerződés pedig nem lépett hatályba. Roma Capitale végül a saját in-house cégére, a Zètema Progetto Culturára bízta a pályát; a versenyek 2026-09-04-én indultak újra. A hippogroup.it még listázza a Capannellét, de az oldal lábléce 2019-es – elavult állítás. SAJÁT HONLAP FELVÉVE: ippodromocapannelle.roma.it (Roma Capitale hivatalos aldomainje). FIGYELEM, egy hasonló nevű domain NEM a pályáé: az ippodromocapannelle.it 200-at ad, de 27 kB tiszta reklám-JavaScript, cím nélkül – nem vettük fel. Ellenőrizve 2026-12-06, GitHub Actions linkteszttel (HTTP-kód, végső cím, title és a látható szöveg).","nagyversenyek":["Derby Italiano del Trotto","Oaks del Trotto"]},
        {"name":"Ippodromo del Mediterraneo","slug":"ippodromo-del-mediterraneo","city":"Siracusa","lat":37.0014,"lng":15.1922,"founded":null,"status":"active","length":null,"direction":"left","org":"Masaf – Direzione Generale Ippica","ownSite":null,"operatorSite":"https://trottoweb.it/","operatorName":"TrottoWeb","note":"Szicília egyetlen jelentős versenypályája, festői környezetben. FIGYELEM, A HIVATALOS ADATLAP A GALOPP-PÁLYÁKAT MÉRI: két füves pálya kb. 2100 és 1800 m, 30 m-nél szélesebbek; egy homokos kb. 1600 m, 20 m széles. Az ügetőpálya adatait nem közli, de említi a trottatoi-kat az istállók közelében. Vegyes profil: trotto és galoppo. Üzemeltető: Marconi Italia S.p.a., Contrada Spinagallo 50, Siracusa. Forrás: ASSI/UNIRE hivatalos ippodromo-adatlap + Regolamento Corse al Trotto 43. cikk (irány), 2026-10"},
        {"name":"Ippodromo di Vinovo (Stupinigi)","slug":"ippodromo-di-vinovo-stupinigi","city":"Vinovo (Torino)","lat":44.9785,"lng":7.6121,"founded":null,"width":20,"surface":"homok","status":"active","length":1004,"direction":"left","org":"HippoGroup Torinese S.p.A.","ownSite":"http://www.ippodromovinovo.it/","operatorSite":null,"operatorName":null,"note":"A DERBYN ÉS AZ OAKSON TÚL: a Gran Premio delle Nazioni 2013-ban és 2018-ban, a Gran Premio Orsi Mangelli 2018-ban, 2022-ben és 2023-ban futott itt. | Piemont vezető ügetőpályája, a Stupinigi-i vadászkastély közelében. HIVATALOS ADATLAP: 1004,22 m a belső szegélytől 1 m-re; szélesség a célegyenes végső szakaszán 20,31 m. Talaj: stabilizált alap, rajta kb. 2 cm folyami homok és granulátum; teljes csere 200 m³. Üzemeltető: Torinese Corse di Cavalli S.p.a., Via Stupinigi 167, Vinovo. Forrás: ASSI/UNIRE hivatalos ippodromo-adatlap + Regolamento Corse al Trotto 43. cikk (irány), 2026-10 | ÜZEMELTETŐ KIVÉVE 2026-12-06: korábban HippoGroup szerepelt itt, de a hippogroup.it saját felsorolása csak Cesenát, Bolognát és Rómát tartalmazza – Vinovót nem. Más forrás sem köti a pályát a HippoGrouphoz. Az üres mező itt pontosabb, mint egy tippelt név; a pálya saját honlapja megmarad, így az adatlapon marad link. Ellenőrizve 2026-12-06, GitHub Actions linkteszttel (HTTP-kód, végső cím, title és a látható szöveg).","nagyversenyek":["Derby Italiano del Trotto","Oaks del Trotto","Gran Premio delle Nazioni","Gran Premio Orsi Mangelli"]},
        {"name":"Ippodromo San Paolo","slug":"ippodromo-san-paolo","city":"Montegiorgio","lat":43.1168,"lng":13.5743,"founded":null,"width":21,"surface":"homok","status":"active","length":806,"direction":"left","org":"Masaf – Direzione Generale Ippica","ownSite":"http://www.sanpaolo.ippodromo.it/","operatorSite":null,"operatorName":null,"note":"Márche régió referenciapályája, itt rendezik a Palio dei Comuni versenyt. HIVATALOS ADATLAP: 806,406 m a belső szegélytől 1 m-re; szélesség max. 20,898 m a célegyenes végén. GEOMETRIA: két 187 m-es egyenes és két 213 m-es ív, négy 60 m-es átmeneti klotoiddal. Talaj: egyrétegű meszes zúzottkő alap 20-60 cm vastagságban, változtatható homokréteggel. Keresztlejtés: egyenes 5%, kanyar max. 12%. Belső edzőpálya kb. 700 m / 11 m, és két párhuzamos 750 m-es egyenes edzőpálya. Üzemeltető: U.M.A.S. S.r.l., Montegiorgio. A TrottoWeb szerint 2026-ban kb. 45 versenynap – az ország egyik legaktívabb pályája. Forrás: ASSI/UNIRE hivatalos ippodromo-adatlap + Regolamento Corse al Trotto 43. cikk (irány), 2026-10"},
        {"name":"Ippodromo dei Sauri","slug":"ippodromo-dei-sauri","city":"Castelluccio dei Sauri (Foggia)","lat":41.3075,"lng":15.4548,"founded":null,"width":22,"surface":"homok","status":"active","length":1000,"direction":"left","org":"Masaf – Direzione Generale Ippica","ownSite":null,"operatorSite":"https://trottoweb.it/","operatorName":"TrottoWeb – versenynaptár","note":"Dél-olasz vidéki pálya, karácsonyi rendezvényekről és családbarát programjairól ismert. HIVATALOS ADATLAP: 1000 m a belső szegélytől 1 m-re; szélesség max. 22 m az egyenesben, min. 16 m az első kanyarnál. Talaj: magnéziás anyag és stabilizált zúzott mészkő, rajta 2 cm homok – nyáron szitált homok, télen zúzott anyag. Üzemeltető: Capitanata Corse S.r.l., Castelluccio dei Sauri (FG). Forrás: ASSI/UNIRE hivatalos ippodromo-adatlap + Regolamento Corse al Trotto 43. cikk (irány), 2026-10"},
        {"name":"Ippodromo del Savio","slug":"ippodromo-del-savio","city":"Cesena","lat":44.1434,"lng":12.2297,"founded":1922,"width":24,"surface":"homok","status":"active","length":800,"direction":"left","org":"HippoGroup Cesenate S.p.A.","ownSite":null,"operatorSite":"https://www.hippogroup.it/","operatorName":"HippoGroup Cesenate S.p.A.","note":"1927 óta itt rendezik a Campionato Europeo di Trotto-t (Európa-bajnokság), amelynek egyedülálló formátuma van: két azonos versenyszámmal induló prova, majd egy közvetlen párbaj (race-off) a végső győztesért. HIVATALOS ADATLAP: 800,00 m a belső szegélytől 1 m-re; szélesség a célegyenes végén 23,62 m, a kanyar csúcsán 16,64 m. Lejtés: célegyenes 5,11%, kanyar 11,45%, 80 m-es átmeneti ívekkel. Talaj felülről lefelé: 1,5 cm finom mosott homok, 10 cm őrleménypor homokkal (coppa), 20 cm szénsalak és habkő, alatta homokos kavicságy; a két réteg között vízátengedő szűrőszövet. Teljes felszíncsere: 200 m³. Üzemeltető: Cesenate Corse al Trotto S.p.a., Cesena. Forrás: ASSI/UNIRE hivatalos ippodromo-adatlap + Regolamento Corse al Trotto 43. cikk (irány), 2026-10 | LINK JAVÍTVA: a korábbi hippogroupcesenate.it ÉL ugyan (HTTP 200), de ma már nem az üzemeltetőé – \"Magazine Sportivo Italiano\" néven futball-, tenisz- és Forma-1-cikkeket közöl. Egy puszta kódellenőrzés rendben találta volna; a tartalom buktatta le. Az üzemeltető valódi oldala a hippogroup.it, amely a cégnevet is hozza (HippoGroup Cesenate S.p.A.) és felsorolja Cesenát, Bolognát és Rómát. Ellenőrizve 2026-12-06, GitHub Actions linkteszttel (HTTP-kód, végső cím, title és a látható szöveg)."},
        {"name":"Ippodromo Paolo VI","slug":"ippodromo-paolo-vi","city":"Taranto","lat":40.5376,"lng":17.3052,"founded":null,"width":25,"surface":"homok","status":"inactive","length":1000,"direction":"left","org":"Masaf – Direzione Generale Ippica","ownSite":"https://ippodromopaolosesto.com/","operatorSite":null,"operatorName":null,"note":"Puglia régió ügetőpályája. STÁTUSZ (2026 nyara): jogi bizonytalanság – a Masaf 2026-ban visszavonta az üzemeltető társaság elismerését, miután a létesítményt végrehajtási árverésen adták el; a helyzet rendeződésétől függően újraindulhat. HIVATALOS ADATLAP: 1000 m a belső szegélytől 1 m-re; szélesség 25,32 m a célegyenes végső szakaszán; lejtés 3,9%. Talaj: drenázsanyag, tufaszerű réteg és homok, 3 cm homokborítással; teljes csere 1250 m³. Üzemeltető: S.I.F.J. S.p.A., Taranto. STÁTUSZ-FIGYELMEZTETÉS: a TrottoWeb 2026-os pályajegyzékében (20 aktív pálya) Taranto NEM szerepel – a pálya aktivitása ellenőrzésre vár. Forrás: ASSI/UNIRE hivatalos ippodromo-adatlap + Regolamento Corse al Trotto 43. cikk (irány), 2026-10 | STÁTUSZ FELÜLVIZSGÁLVA 2026-12-06: MARAD inactive (FELFÜGGESZTVE). Az új szabály szerint ez a címke dokumentációt kíván, és itt megvan: a Masaf 2026-ban VISSZAVONTA az üzemeltető elismerését, a létesítményt végrehajtási árverésen adták el."},
        {"name":"Ippodromo della Favorita","slug":"ippodromo-della-favorita","city":"Palermo","lat":38.152,"lng":13.3453,"founded":null,"width":25,"surface":"homok","status":"active","length":1000,"direction":"left","org":"Masaf – Direzione Generale Ippica","ownSite":null,"operatorSite":"https://trottoweb.it/","operatorName":"TrottoWeb – versenynaptár","note":"A Favorita történelmi park belsejében, a várost övező hegyek lábánál; nemrég újították fel TÉVES RIASZTÁS-VÉDELEM (2026-08): a havi ellenőrzés szerint a Wikidata Q3801699 megszűntként jelöli (P576 kitöltve) – ez ELAVULT. A pálya 2017-ben valóban bezárt (maffiaügy miatti antimafia-tiltás), de 2021 májusában a Sipet üzemeltetésében ÚJRANYITOTT. A 2026-os naptár 40 versenynapot tartalmaz szeptembertől májusig, épül az esti világítás is. Az \"active\" státusz HELYES, ne módosítsd.. HIVATALOS ADATLAP: 999,853 m a belső szegélytől 1 m-re; szélesség 24,82 m a célegyenes végén. Talaj: tufakő alap, rajta 2,5 cm tengeri homok. Üzemeltető: I.R.E.S. S.p.a., Via Del Fante 9, Palermo. Forrás: ASSI/UNIRE hivatalos ippodromo-adatlap + Regolamento Corse al Trotto 43. cikk (irány), 2026-10"},
        {"name":"Ippodromo dei Pini","slug":"ippodromo-dei-pini","city":"Follonica","lat":42.9429,"lng":10.7745,"founded":null,"width":27,"status":"inactive","length":1400,"direction":"left","org":"Masaf – Direzione Generale Ippica","ownSite":"http://www.ippodromodeipini.it/","operatorSite":null,"operatorName":null,"note":"Toszkán tengerparti pálya. STÁTUSZ (2026 nyara): egész 2026-ban zárva tart; az önkormányzat új pályázatot tervez 2027-re, de egy módosított településrendezési terv más célú hasznosítást is megenged a területnek. HIVATALOS ADATLAP: 1400 m, 27 m széles – ezzel OLASZORSZÁG LEGHOSSZABB ÜGETŐPÁLYÁJA a nyilvántartásban. Az edzőpálya 720 m-es egyenes szakasszal. Teljes terület 34 hektár, 330 box, kb. 10 000 néző (1000 fedett ülőhely). Talaj: az adatlap nem közli. Üzemeltető: F.C.C. Follonica Corse Cavalli S.p.A. STÁTUSZ-FIGYELMEZTETÉS: Follonica NEM szerepel a TrottoWeb 2026-os 20 aktív pályája között – ellenőrzésre vár. Forrás: ASSI/UNIRE hivatalos ippodromo-adatlap + Regolamento Corse al Trotto 43. cikk (irány), 2026-10 | STÁTUSZ FELÜLVIZSGÁLVA 2026-12-06: MARAD inactive (FELFÜGGESZTVE). Az új szabály szerint ez a címke dokumentációt kíván, és itt megvan: egész 2026-ban ZÁRVA tart, az önkormányzat 2027-re tervez új pályázatot."},
        {"name":"Ippodromo della Ghirlandina","slug":"ippodromo-della-ghirlandina","city":"Modena","lat":44.6077,"lng":10.9179,"founded":null,"width":24,"surface":"homok","status":"active","length":1001,"direction":"left","org":"Masaf – Direzione Generale Ippica","ownSite":"https://ippodromoghirlandina.it/","operatorSite":"https://trottoweb.it/","operatorName":"TrottoWeb – versenynaptár","note":"Teljes felújításon esett át, ma luxus éttermet (Antica Moka) is magába foglaló, Olaszország egyik legszebb pályájának tartott létesítmény. HIVATALOS ADATLAP: 1000,67 m a belső szegélytől 1 m-re; szélesség max. 23,89 m a célegyenes végi falánál. Lejtés: egyenes 4%, kanyar max. 10%. Talaj: az első 8 m calbana, felette laziói tufa, 2 cm homokborítás; teljes csere 400 m³. Üzemeltető: Modenese per Esposizioni – Fiere e Corse di Cavalli S.p.A. A nyilvános bejárat a Via Argiolas felől. Forrás: ASSI/UNIRE hivatalos ippodromo-adatlap + Regolamento Corse al Trotto 43. cikk (irány), 2026-10 | SAJÁT HONLAP FELVÉVE 2026-12-06: https://ippodromoghirlandina.it/. A www-változat ide irányít át. Korábban az adatlapon csak a szövetségi versenynaptár linkje szerepelt. Ellenőrizve 2026-12-06, GitHub Actions linkteszttel (HTTP-kód, végső cím, title és a látható szöveg)."},
        {"name":"Ippodromo Euroitalia","slug":"ippodromo-euroitalia","city":"Casarano (Lecce)","lat":40.0375,"lng":18.1665,"founded":null,"status":"active","length":1000,"direction":"left","org":"Masaf – Direzione Generale Ippica","ownSite":"https://www.ippodromoeuroitalia.it/","operatorSite":"https://trottoweb.it/","operatorName":"TrottoWeb – versenynaptár","note":"Salento régió pályája, korábban az 1990-es években nagyobb jelentőséggel bírt. HIVATALOS ADATLAP: 1000 m. Két bekötőág (racchette di innesto) teszi lehetővé az egyenesből való rajtot. Ügetésre és galoppra egyaránt engedélyezett. A komplexum kb. 50 hektár. Szélességet és talajt az adatlap nem közöl. Casarano (LE). Forrás: ASSI/UNIRE hivatalos ippodromo-adatlap + Regolamento Corse al Trotto 43. cikk (irány), 2026-10 | SAJÁT HONLAP FELVÉVE 2026-12-06: https://www.ippodromoeuroitalia.it/. Korábban az adatlapon csak a szövetségi versenynaptár linkje szerepelt. Ellenőrizve 2026-12-06, GitHub Actions linkteszttel (HTTP-kód, végső cím, title és a látható szöveg)."},
        {"name":"Ippodromo Snai Sesana","slug":"ippodromo-snai-sesana","city":"Montecatini Terme","lat":43.8819,"lng":10.7644,"founded":1916,"width":20,"surface":"homok","status":"active","length":805,"direction":"left","org":"Masaf – Direzione Generale Ippica","ownSite":null,"operatorSite":"https://trottoweb.it/","operatorName":"TrottoWeb – versenynaptár","note":"Olaszország egyik mindössze három pályája (Trieszt, Padova mellett), amely 1922-ben már létezett és azóta is az eredeti helyén működik. HIVATALOS ADATLAP: 805,30 m a belső szegélytől 1 m-re (edzőpálya 629,44 m); szélesség max. 20,35 m a célegyenes végén, a célegyenes végén 5,03%-os lejtővel. Talaj: tufa, pozzolana és lapilli alap 50 cm-rel megemelve, rajta 2 cm duplán mosott folyami homok; teljes csere 240 m³. Üzemeltető: TRENNO S.p.A., Montecatini Terme. Forrás: ASSI/UNIRE hivatalos ippodromo-adatlap + Regolamento Corse al Trotto 43. cikk (irány), 2026-10"},
        {"name":"Ippodromo Sant'Artemio","slug":"ippodromo-sant-artemio","city":"Treviso","lat":45.6936,"lng":12.2558,"founded":null,"width":22,"surface":"homok","status":"active","length":1014,"direction":"left","org":"Nordest Ippodromi S.p.A.","ownSite":null,"operatorSite":"http://www.nordestippodromi.com/","operatorName":"Nordest Ippodromi S.p.A.","note":"Veneto régió pályája, galopp és ügető versenyeknek egyaránt otthont ad; 2026-tól ide (és Padovába) helyezték át a bezárt trieszti Montebello versenynapjait is. HIVATALOS ADATLAP: az ügetőpálya 1014,00 m a belső szegélytől 1 m-re; szélesség 22,25 m a célegyenes végső szakaszán. Talaj: misto és misto vagliato alap, 30 cm vagliato fine, legfelül 3,5 cm mosott gránithomok; teljes csere 350 m³. Vegyes profil: trotto, galoppo és sella – a galopp-pálya méreteit az adatlap nem közli. Üzemeltető: Nordest Ippodromi S.p.a., Treviso. Forrás: ASSI/UNIRE hivatalos ippodromo-adatlap + Regolamento Corse al Trotto 43. cikk (irány), 2026-10"},
        {"name":"Ippodromo del Garigliano","slug":"ippodromo-del-garigliano","city":"Santi Cosma e Damiano (Latina)","lat":41.2502,"lng":13.8067,"founded":null,"width":23,"surface":"homok","status":"active","length":1000,"direction":"left","org":"Masaf – Direzione Generale Ippica","ownSite":"https://www.ippodromodelgarigliano.it/","operatorSite":"https://trottoweb.it/","operatorName":"TrottoWeb – versenynaptár","note":"Csak nyáron üzemelő, családbarát vidéki pálya a Garigliano folyó mentén. HIVATALOS ADATLAP: 1000,43 m; szélesség az egyenesekben átlagosan 22,84 m, a két kanyar felezőpontjánál 17,30 és 17,50 m. Talaj: homok, ügetéshez és galopphoz egyaránt. Vegyes profil: trotto, galoppo, sella. Üzemeltető: Ippodromi Meridionali S.r.l., Tenuta Vattaglia, Santi Cosma e Damiano (LT). Forrás: ASSI/UNIRE hivatalos ippodromo-adatlap + Regolamento Corse al Trotto 43. cikk (irány), 2026-10 | SAJÁT HONLAP FELVÉVE 2026-12-06: https://www.ippodromodelgarigliano.it/. Élő versenyközvetítést, programot és eredményeket közöl. Korábban az adatlapon csak a szövetségi versenynaptár linkje szerepelt. Ellenőrizve 2026-12-06, GitHub Actions linkteszttel (HTTP-kód, végső cím, title és a látható szöveg)."},
        {"name":"Ippodromo del Visarno Cesare Meli","slug":"ippodromo-del-visarno-cesare-meli","city":"Firenze","lat":43.7806,"lng":11.2239,"founded":null,"status":"active","length":null,"direction":"left","org":"Masaf – Direzione Generale Ippica","ownSite":"https://www.visarno.it/","operatorSite":null,"operatorName":null,"note":"A Cascine parkban található; koncertek (pl. Guns N' Roses, Imagine Dragons) kedvelt helyszíne is"},
        {"name":"Ippodromo dei Fiori","slug":"ippodromo-dei-fiori","city":"Villanova d'Albenga (Savona)","lat":44.0425,"lng":8.1233,"founded":null,"width":24,"surface":"homok","status":"active","length":1000,"direction":"left","org":"Masaf – Direzione Generale Ippica","ownSite":"https://www.ippodromodeifiori.com/","operatorSite":"https://trottoweb.it/","operatorName":"TrottoWeb – versenynaptár","note":"Ligur riviéra pályája, esti versenyekkel és látványos tengerparti panorámával. HIVATALOS ADATLAP: 1000 m a belső szegélytől 1 m-re (edzőpálya kb. 600 m); szélesség a célegyenesben max. 24 m, a kanyarban min. 18 m. Lejtés: célegyenes kb. 2%, kanyar max. 7%. Talaj: stabilizált alap, kb. 4 cm homokborítással – a homokot MÁRCIUSBAN ÉS OKTÓBERBEN kicserélik, mert a pályát átállítják galoppra: a pálya évi kb. 8 hónap ügetés és 4 hónap galopp között váltakozik. Teljes terület kb. 200 000 m² (ebből 6 000 m² a pálya), 230 box 11 pavilonban. Üzemeltető: IPPODROMO dei FIORI S.p.A., Villanova d'Albenga (SV). Forrás: ASSI/UNIRE hivatalos ippodromo-adatlap + Regolamento Corse al Trotto 43. cikk (irány), 2026-10 | SAJÁT HONLAP FELVÉVE 2026-12-06: https://www.ippodromodeifiori.com/. FIGYELEM, .com és nem .it – az ippodromodeifiori.it nem létezik. Az oldal telefonszámot és e-mailt is közöl. Korábban az adatlapon csak a szövetségi versenynaptár linkje szerepelt. Ellenőrizve 2026-12-06, GitHub Actions linkteszttel (HTTP-kód, végső cím, title és a látható szöveg)."},
        {"name":"Ippodromo delle Padovanelle (V.S. Breda)","slug":"ippodromo-delle-padovanelle-v-s-breda","city":"Padova","lat":45.4248,"lng":11.9337,"founded":1901,"status":"active","length":804,"direction":"left","org":"Gruppo Coppiello snc","ownSite":"https://padovanelle.it/","operatorSite":"https://trottoweb.it/","operatorName":"TrottoWeb – versenynaptár","note":"Olaszország egyik mindössze három pályája (Trieszt, Montecatini mellett), amely 1922-ben már létezett és azóta is az eredeti helyén működik; 2011-ben pénzügyi okokból ideiglenesen felfüggesztették a versenyeket, 2013 óta újra aktív. A PÁLYA SAJÁT KÖZLÉSE: 804,5 m. Szélességet és talajt nem közöl. A lelátón 88 fenntartott és 877 fix ülőhely, 1 236 állóhely a lelátón és 3 951 hely a lelátó előtti területen. A pálya 2026-ban megújult, és visszatért hozzá a Gran Premio Città di Padova. Forrás: ASSI/UNIRE hivatalos ippodromo-adatlap + Regolamento Corse al Trotto 43. cikk (irány), 2026-10 | SAJÁT HONLAP FELVÉVE 2026-12-06: https://padovanelle.it/. A www-változat ide irányít át. Korábban az adatlapon csak a szövetségi versenynaptár linkje szerepelt. Ellenőrizve 2026-12-06, GitHub Actions linkteszttel (HTTP-kód, végső cím, title és a látható szöveg)."},
        {"name":"Ippodromo Valentinia","slug":"ippodromo-valentinia","city":"Pontecagnano Faiano (Salerno)","lat":40.6015,"lng":14.9018,"founded":null,"width":26,"surface":"homok","status":"active","length":1001,"direction":"left","org":"Valentinia S.r.l.","ownSite":"http://www.ippodromovalentinia.it/","operatorSite":"https://trottoweb.it/","operatorName":"TrottoWeb – versenynaptár","note":"Dél-olasz pálya Salerno közelében. HIVATALOS ADATLAP: 1000,90 m (edzőpálya 629,00 m); szélesség átlagosan 25,87 m az egyenesekben. Talaj: homok, megfelelő lejtésekkel. 120 box, kb. 1000 fős lelátó, kb. 3100 parkolóhely. Üzemeltető: VALENTINIA S.r.l., Pontecagnano Faiano (SA). Forrás: ASSI/UNIRE hivatalos ippodromo-adatlap + Regolamento Corse al Trotto 43. cikk (irány), 2026-10 | SAJÁT HONLAP FELVÉVE 2026-12-06: http://www.ippodromovalentinia.it/. A TULAJDONOS JELEZTE. Csak HTTP-n él: a https-változat nem felel. Drupal-alapú oldal, címe \"Ippodromo Valentinia\". Korábban az adatlapon csak a szövetségi versenynaptár linkje szerepelt. Ellenőrizve 2026-12-06, GitHub Actions linkteszttel (HTTP-kód, végső cím, title és a látható szöveg)."},
        {"name":"Ippodromo Montebello","slug":"ippodromo-montebello","city":"Trieste","lat":45.6386,"lng":13.7943,"founded":1892,"width":17,"surface":"homok","status":"inactive","length":805,"direction":"left","org":"Nordest Ippodromi S.p.A. (korábbi üzemeltető)","ownSite":null,"operatorSite":"http://www.nordestippodromi.com/","operatorName":"Nordest Ippodromi S.p.A. (korábbi üzemeltető)","note":"Olaszország legrégebbi, folyamatosan az eredeti helyén működő versenypályája volt (1892 óta). STÁTUSZ (2026 nyara): a Nordest Ippodromi Spa 2026 elején végleg lemondott az üzemeltetésről, a Masaf visszavonta az engedélyt, a versenyeket Trevisóba és Padovába helyezték át; a régió 30 millió eurót különített el a terület más célú (sportcitadella) átalakítására – a visszatérés lóversenyzéshez valószínűtlen. HIVATALOS ADATLAP: 805,25 m a belső szegélytől 1 m-re (edzőpálya 680 m); szélesség max. 17 m a célegyenes végén – ezzel a nyilvántartás egyik LEGSZŰKEBB ügetőpályája. Lejtés 4,30-6,20%. Talaj: stabilizált kőanyag (stabilizzato carsico), rajta 1,5 cm homok – nyáron finom, télen durvább szemcsés; teljes csere 230 m³. Teljes terület 85 000 m², 237 box, 8 000 néző, 2 autostart. Üzemeltető: Nordest Ippodromi S.p.a., Trieste. STÁTUSZ-FIGYELMEZTETÉS: Trieszt NEM szerepel a TrottoWeb 2026-os 20 aktív pályája között – ellenőrzésre vár. Forrás: ASSI/UNIRE hivatalos ippodromo-adatlap + Regolamento Corse al Trotto 43. cikk (irány), 2026-10 | STÁTUSZ JAVÍTVA 2026-12-06: closed -> inactive (FELFÜGGESZTVE). A \"bezárt\" túl erős volt. Az Il Piccolo így fogalmaz: \"certamente per tutto il 2026 e forse per sempre\" – 2026-ra biztosan, TALÁN véglegesen. A felfüggesztés dokumentált (a Masaf visszavonta a 2026-os elismerést, a trieszti ügetőnapok Trevisóba és egy-két nap Padovába került a 2026-02-04-i naptármódosítással), a végleges megszűnés viszont NINCS dokumentálva. A pálya 2025 márciusában még Gruppo III-as nagydíjat rendezett (Gran Premio Giorgio Jegher, 35 200 euró)."},
        {"name":"Ippodromo Cirigliano","slug":"ippodromo-cirigliano","city":"Aversa (Caserta)","lat":40.9587,"lng":14.2039,"founded":null,"width":22,"surface":"homok","status":"active","length":805,"direction":"left","org":"Masaf – Direzione Generale Ippica","ownSite":"https://www.ippodromocirigliano.it/","operatorSite":"https://trottoweb.it/","operatorName":"TrottoWeb – versenynaptár","note":"Campania régió pályája, egykor Aversa városának fontos központja volt. HIVATALOS ADATLAP: 804,61 m a belső szegélytől 1 m-re (edzőpálya 763 m); szélesség a célegyenes végén 21,7 m, a kanyarban 18,5 m. Lejtés: célegyenes 5,00%, kanyar 8,00%. Talaj: tufaszerű anyag, rajta 1,5 cm folyami homok; teljes csere 350 m³. Teljes terület 118 000 m², 324 box, 15 000 néző, 650 parkolóhely, 5 kút süllyesztett pumpával, 2 autostart. Üzemeltető: S.A.I.T.A. S.p.A., Viale Olimpico 39, Aversa (CE). Forrás: ASSI/UNIRE hivatalos ippodromo-adatlap + Regolamento Corse al Trotto 43. cikk (irány), 2026-10 | SAJÁT HONLAP FELVÉVE 2026-12-06: https://www.ippodromocirigliano.it/. Az üzemeltető S.A.I.T.A. oldala. Korábban az adatlapon csak a szövetségi versenynaptár linkje szerepelt. Ellenőrizve 2026-12-06, GitHub Actions linkteszttel (HTTP-kód, végső cím, title és a látható szöveg)."},
        {"name":"Ippodromo San Marone","slug":"ippodromo-san-marone","city":"Civitanova Marche (Macerata)","lat":43.3374,"lng":13.6775,"founded":null,"status":"inactive","length":1000,"direction":"left","org":"Masaf – Direzione Generale Ippica","ownSite":null,"operatorSite":"https://trottoweb.it/","operatorName":"TrottoWeb – versenynaptár","note":"Dombtetőn fekvő pálya, panorámás kilátással a tengerre és a hegyekre. HIVATALOS ADATLAP: elliptikus versenypálya 1000 m, elliptikus edzőpálya 800 m, és egy 1200 m-es EGYENES pálya. Szélességet és talajt az adatlap nem közöl. Üzemeltető: AGR. MARCHIGIANA, Civitanova Marche (MC). STÁTUSZ-FIGYELMEZTETÉS: Civitanova NEM szerepel a TrottoWeb 2026-os 20 aktív pályája között – ellenőrzésre vár. Forrás: ASSI/UNIRE hivatalos ippodromo-adatlap + Regolamento Corse al Trotto 43. cikk (irány), 2026-10 | A STÁTUSZ-FIGYELMEZTETÉS FELOLDVA (2026-11-26): A PÁLYA NEM AKTÍV, ezért inaktívra állítva. 2025-ben és 2026-ban sem volt ügetőverseny: a tulajdonos Paolo Mori mindkét évben úgy döntött, hogy nem kéri a versenyrendezéshez szükséges elismerést, mert a MASAF április végéig sem hivatalosította a szerződéseket és a forrásokat, és ez a periferiális pályáknak túl nagy kockázat. A helyi sajtó 2026 áprilisában a pálya megszűnéséről írt: versenyek többé nem lesznek, a területen már csak a tenyésztelep csikói járnak. A LÓTENYÉSZTŐ KÖZPONT TOVÁBB MŰKÖDIK, ezért inactive és nem closed. Megerősíti a MASAF 2026-os besorolási dekrétuma és a hivatalos 2026-os versenynaptár is: egyikben sem szerepel Civitanova Marche. UGYANEZ A PÁLYA szerepelt nálunk korábban másodszor is, \"Ippodromo Mori\" néven, hibás trentinói várossal – az a duplikátum kikerült a gyűjtőlistára. | STÁTUSZ FELÜLVIZSGÁLVA 2026-12-06: MARAD inactive (FELFÜGGESZTVE). Az új szabály szerint ez a címke dokumentációt kíván, és itt megvan: sem 2025-ben, sem 2026-ban nem volt verseny, és a tulajdonos egyik évben sem kérte a versenyrendezési elismerést."},
        {"name":"Ippodromo Cesare Fiaschi","slug":"ippodromo-cesare-fiaschi","city":"Ferrara","lat":44.826,"lng":11.6142,"founded":null,"status":"active","length":null,"direction":"left","org":"Nordest Ippodromi S.p.A.","ownSite":null,"operatorSite":"http://www.nordestippodromi.com/","operatorName":"Nordest Ippodromi S.p.A.","note":"Emilia-Romagna régió pályája; a Nordest Ippodromi Spa több mint 20 éve kezeli (egy rövid, üzemeltető-váltás miatti szünettől eltekintve), Trieszttel és Trevisóval közös hálózatban. AMATŐR SZINT (ellenőrzés 2026-11-26): Ferrara NEM szerepel sem a MASAF 2026-os ippodromo-besorolási dekrétumában, sem a hivatalos 2026-os ügető versenynaptárban – vagyis a profi, állami támogatású körön kívül van. ÜGETŐVERSENY AZONBAN VAN: 2026 szeptemberében a Ferrara Sport Festival keretében amatőr ügető (trotto amatoriale) futott a pályán, és évente megy a Tradizione Equestre – Trofeo Città di Ferrara két versenynapja. Ezért marad aktív, de amatőr minősítéssel. Ez más eset, mint a civitanovai San Marone, ahol egyáltalán nincs verseny."},
        {"name":"Ippodromo del Candiano","slug":"ippodromo-del-candiano","city":"Ravenna","lat":44.4692,"lng":12.2192,"founded":null,"status":"unknown","length":805,"width":19,"direction":"left","surface":"homok","org":"A.S.I.R.","ownSite":null,"operatorSite":"https://trottoweb.it/","operatorName":"TrottoWeb – versenynaptár","note":"HIVATALOS ADATLAPRÓL VETTÜK FEL: 805,21 m, átlagos szélesség 19,39 m, talaj homok, specialitás trotto. 180 box, kb. 800 fős lelátó, 2 autostart. Üzemeltető: A.S.I.R., Via Timavo 22/d, Ravenna. STÁTUSZ UNKNOWN: a pálya szerepel az ASSI/UNIRE hivatalos ippodromo-nyilvántartásában, de a TrottoWeb 2026-os jegyzékében (20 aktív ügetőpálya) NEM – ezért nem jelöltem aktívnak. KOORDINÁTA BECSLÉS: Ravenna kikötői negyede a Via Timavo mentén; ELLENŐRZÉSRE VÁR. Forrás: ASSI/UNIRE hivatalos ippodromo-adatlap + Regolamento Corse al Trotto 43. cikk (irány), 2026-10"},
    ],
    FIN: [
        {"name":"Haapajärven ravirata","slug":"haapajarven-ravirata","city":"Haapajärvi","lat":63.7442409,"lng":25.3501997,"founded":1949,"status":"active","length":null,"direction":"left","org":"Haapajärven Ravi ry","ownSite":null,"operatorSite":null,"operatorName":null,"note":"Kesärata (nyári pálya) – szezonális működés, évi 1-6 versenynap.. Koordináta forrása: Nominatim (postai cím) + GeoNames (13231750). Pálya forrása: Suomen Hippos ry (hippos.fi) kesäradat-lista, 2026-07"},
        {"name":"Halsuan ravirata","slug":"halsuan-ravirata","city":"Halsua","lat":63.4701104,"lng":24.1621995,"founded":null,"status":"active","length":null,"direction":"left","org":"Halsuan Hevosjalostusyhdistys ry","ownSite":null,"operatorSite":null,"operatorName":null,"note":"Kesärata (nyári pálya) – szezonális működés, évi 1-6 versenynap.. Koordináta forrása: Nominatim (postai cím) + OpenStreetMap (Nominatim) + GeoNames (12941901). Pálya forrása: Suomen Hippos ry (hippos.fi) kesäradat-lista, 2026-07"},
        {"name":"Härmän ravirata","slug":"harman-ravirata","city":"Härmä","lat":63.25277778,"lng":22.84694444,"founded":1934,"status":"active","length":null,"direction":"left","org":"Härmän Ravirata Oy","ownSite":"https://harman-ravirata.webnode.fi","operatorSite":null,"operatorName":null,"note":"Kesärata (nyári pálya) – szezonális működés, évi 1-6 versenynap.. Koordináta forrása: Nominatim (postai cím) + Wikidata Q18659263 + Wikipédia (fi) – Härmän ravirata + GeoNames (12937441). Pálya forrása: Suomen Hippos ry (hippos.fi) kesäradat-lista, 2026-07"},
        {"name":"Kannuksen ravirata","slug":"kannuksen-ravirata","city":"Kannus","lat":63.8917157,"lng":23.9206896,"founded":null,"status":"active","length":null,"direction":"left","org":"Kannuksen keskusravirata Oy","ownSite":null,"operatorSite":null,"operatorName":null,"note":"Kesärata (nyári pálya) – szezonális működés, évi 1-6 versenynap.. Koordináta forrása: Nominatim (postai cím) + GeoNames (13187417). Pálya forrása: Suomen Hippos ry (hippos.fi) kesäradat-lista, 2026-07"},
        {"name":"Kokkolan ravirata","slug":"kokkolan-ravirata","city":"Kokkola","lat":63.8245106,"lng":23.0593203,"founded":null,"status":"active","length":null,"direction":"left","org":"Kokkolanseudun Hippos ry","ownSite":"https://kokkolanravit.fi/","operatorSite":null,"operatorName":null,"note":"Kesärata (nyári pálya) – szezonális működés, évi 1-6 versenynap.. Koordináta forrása: OpenStreetMap (Nominatim) + GeoNames (13184703). Pálya forrása: Suomen Hippos ry (hippos.fi) kesäradat-lista, 2026-07"},
        {"name":"Suonenjoen ravirata","slug":"suonenjoen-ravirata","city":"Suonenjoki","lat":62.6410142,"lng":27.0873064,"founded":null,"status":"active","length":null,"direction":"left","org":"Suonenjoen Hevosystäväinseura ry","ownSite":"https://www.suonenjoenravirata.fi","operatorSite":null,"operatorName":null,"note":"Kesärata (nyári pálya) – szezonális működés, évi 1-6 versenynap.. Koordináta forrása: OpenStreetMap (Nominatim) + GeoNames (13174791). Pálya forrása: Suomen Hippos ry (hippos.fi) kesäradat-lista, 2026-07"},
        {"name":"PowerParkin ravirata","slug":"powerparkin-ravirata","city":"Kauhava","lat":63.232667,"lng":22.8343533,"founded":2016,"status":"active","length":null,"direction":"left","org":"Powerparkin ravirata","ownSite":"https://nordicking.fi","operatorSite":null,"operatorName":null,"note":"Kesärata (nyári pálya) – szezonális működés, évi 1-6 versenynap.. Koordináta forrása: Nominatim (postai cím) + OpenStreetMap (Nominatim). Pálya forrása: Suomen Hippos ry (hippos.fi) kesäradat-lista, 2026-07"},
        {"name":"Kaukosen ravirata","slug":"kaukosen-ravirata","city":"Kaukonen","lat":67.4896893,"lng":24.9103611,"founded":null,"status":"active","length":800,"direction":"left","org":"Kittilän Hevosystävät ry","ownSite":null,"operatorSite":null,"operatorName":null,"note":"Kesärata (nyári pálya) – szezonális működés, évi 1-6 versenynap. Finnország legészakibb pályája, kb. 150 m célegyenessel.. Koordináta forrása: Nominatim (postai cím) + Wikidata Q132366082. Pálya forrása: Suomen Hippos ry (hippos.fi) kesäradat-lista, 2026-07"},
        {"name":"Kausalan ravirata","slug":"kausalan-ravirata","city":"Kausala","lat":60.8892041,"lng":26.3579558,"founded":1924,"status":"active","length":null,"direction":"left","org":"Iitin Hevosystäväinseura ry","ownSite":"https://www.iitinhys.fi/","operatorSite":null,"operatorName":null,"note":"Kesärata (nyári pálya) – szezonális működés, évi 1-6 versenynap.. Koordináta forrása: Nominatim (postai cím) + Wikidata Q18680758. Pálya forrása: Suomen Hippos ry (hippos.fi) kesäradat-lista, 2026-07"},
        {"name":"Kokemäen ravirata","slug":"kokemaen-ravirata","city":"Kokemäki","lat":61.2020569,"lng":22.2749421,"founded":null,"status":"active","length":null,"direction":"left","org":"Sataravi Oy","ownSite":"https://www.sataravi.fi/","operatorSite":null,"operatorName":null,"note":"Kesärata (nyári pálya) – szezonális működés, évi 1-6 versenynap.. Koordináta forrása: Nominatim (postai cím) + Wikidata Q11872139 + OpenStreetMap (Nominatim). Pálya forrása: Suomen Hippos ry (hippos.fi) kesäradat-lista, 2026-07"},
        {"name":"Kurtakon ravirata","slug":"kurtakon-ravirata","city":"Kolari","lat":67.4115326,"lng":24.1099989,"founded":1966,"status":"active","length":null,"direction":"left","org":"Ylläksen Ravi ry","ownSite":null,"operatorSite":null,"operatorName":null,"note":"Kesärata (nyári pálya) – szezonális működés, évi 1-6 versenynap.. Koordináta forrása: Nominatim (postai cím) + Wikidata Q132366131 + OpenStreetMap (Nominatim). Pálya forrása: Suomen Hippos ry (hippos.fi) kesäradat-lista, 2026-07"},
        {"name":"Lieksan ravirata","slug":"lieksan-ravirata","city":"Lieksa","lat":63.300204,"lng":30.0791641,"founded":null,"status":"active","length":null,"direction":"left","org":"Pielisjärven Hevosystäväinseura ry","ownSite":"https://www.lieksanravirata.fi","operatorSite":null,"operatorName":null,"note":"Kesärata (nyári pálya) – szezonális működés, évi 1-6 versenynap.. Koordináta forrása: Nominatim (postai cím) + OpenStreetMap (Nominatim). Pálya forrása: Suomen Hippos ry (hippos.fi) kesäradat-lista, 2026-07"},
        {"name":"Loviisan ravirata","slug":"loviisan-ravirata","city":"Loviisa","lat":60.4601486,"lng":26.2233908,"founded":null,"status":"active","length":null,"direction":"left","org":"Itä-Uudenmaan Oriyhdistys ry","ownSite":"https://www.loviisanravit.fi/","operatorSite":null,"operatorName":null,"note":"Kesärata (nyári pálya) – szezonális működés, évi 1-6 versenynap. Finnország legdélibb pályája.. Koordináta forrása: Nominatim (postai cím) + Wikidata Q18660623 + OpenStreetMap (Nominatim). Pálya forrása: Suomen Hippos ry (hippos.fi) kesäradat-lista, 2026-07"},
        {"name":"Ålandstravet","slug":"alandstravet","city":"Mariehamn","lat":60.13,"lng":19.94777778,"founded":null,"status":"active","length":null,"direction":"left","org":"Ålands Hästsportförening r.f.","ownSite":"https://alandstravet.com/","operatorSite":null,"operatorName":null,"note":"Kesärata (nyári pálya) – szezonális működés, évi 1-6 versenynap.. Koordináta forrása: Wikidata Q18660708 + OpenStreetMap (Nominatim). Pálya forrása: Suomen Hippos ry (hippos.fi) kesäradat-lista, 2026-07"},
        {"name":"Riihimäen ravirata","slug":"riihimaen-ravirata","city":"Riihimäki","lat":60.7548493,"lng":24.7726123,"founded":null,"status":"active","length":null,"direction":"left","org":"Riihimäen Raviseura ry","ownSite":"https://www.riihimaenravit.fi/","operatorSite":null,"operatorName":null,"note":"Kesärata (nyári pálya) – szezonális működés, évi 1-6 versenynap.. Koordináta forrása: Nominatim (postai cím) + Wikidata Q18661713 + OpenStreetMap (Nominatim). Pálya forrása: Suomen Hippos ry (hippos.fi) kesäradat-lista, 2026-07"},
        {"name":"Sodankylän ravirata","slug":"sodankylan-ravirata","city":"Sodankylä","lat":67.401525,"lng":26.6731729,"founded":null,"status":"active","length":null,"direction":"left","org":"Lapin Ravi ry","ownSite":null,"operatorSite":null,"operatorName":null,"note":"Kesärata (nyári pálya) – szezonális működés, évi 1-6 versenynap.. Koordináta forrása: Nominatim (postai cím) + Wikidata Q132365965 + OpenStreetMap (Nominatim). Pálya forrása: Suomen Hippos ry (hippos.fi) kesäradat-lista, 2026-07"},
        {"name":"Vieremän ravirata","slug":"viereman-ravirata","city":"Vieremä","lat":63.684472,"lng":27.0731695,"founded":null,"status":"active","length":null,"direction":"left","org":"Ylä-Savon Hippos ry","ownSite":"https://www.vieremanravirata.fi/","operatorSite":null,"operatorName":null,"note":"Kesärata (nyári pálya) – szezonális működés, évi 1-6 versenynap.. Koordináta forrása: Nominatim (postai cím) + Wikidata Q11901185 + OpenStreetMap (Nominatim). Pálya forrása: Suomen Hippos ry (hippos.fi) kesäradat-lista, 2026-07"},
        {"name":"Vermo Areena","slug":"vermo-areena","city":"Espoo (Helsinki)","lat":60.2152,"lng":24.8392,"founded":null,"status":"active","length":null,"direction":"left","org":"Vermon Ravirata Oy","ownSite":"http://www.vermo.fi","operatorSite":null,"operatorName":null,"note":"Finnország központi (nemzeti) versenypályája; évi kb. 40 szerdai versenynap. Kiemelt futamok: Finlandia-Ajo, Suuri Suomalainen Derby, Käpylä Grand Prix","nagyversenyek":["Suomen Derby","Finlandia-ajo"]},
        {"name":"Pilvenmäki","slug":"pilvenmaki","city":"Forssa","lat":60.8069,"lng":23.5833,"founded":null,"status":"active","length":null,"direction":"left","org":"Forssan Seudun Hippos ry","ownSite":"http://www.pilvenmaki.fi","operatorSite":null,"operatorName":null,"note":"Kanta-Häme régió edzőközpontja és versenypályája. Kiemelt futamok: Pilvenmäki Special, Tammavaltikka, Pilvenmäki Maraton"},
        {"name":"Joensuun ravirata (Linnunlahti)","slug":"joensuun-ravirata-linnunlahti","city":"Joensuu","lat":62.5982,"lng":29.7307,"founded":null,"status":"active","length":null,"direction":"left","org":"Joensuun Ravirata Oy","ownSite":"http://www.joensuunravirata.fi","operatorSite":null,"operatorName":null,"note":"Több mint 100 éves történelmű pálya, híres izgalmas hajrá-versenyeiről. Kiemelt futam: Joensuu-Ajo"},
        {"name":"Killeri","slug":"killeri","city":"Jyväskylä","lat":62.245,"lng":25.6729,"founded":null,"status":"active","length":null,"direction":"left","org":"Keski-Suomen Ravirata Oy","ownSite":"http://www.killeri.fi","operatorSite":null,"operatorName":null,"note":"Festői tóparti fekvés (Killerjärvi mellett); évi 20+ versenynap. Kiemelt futamok: Killerin Eliitti, Keskisuomalainen Derby"},
        {"name":"Kainuun ravirata","slug":"kainuun-ravirata","city":"Kajaani","lat":64.2788,"lng":27.8473,"founded":null,"status":"active","length":null,"direction":"left","org":"Racetrack Kainuu Oy","ownSite":"http://www.kainuunravirata.fi","operatorSite":null,"operatorName":null,"note":"Egyedi vöröses borítású pálya, amit sokan Finnország legszebb versenypályájának tartanak; önkéntes munkával üzemeltetve"},
        {"name":"Kaustinen (Nikula)","slug":"kaustinen-nikula","city":"Kaustinen","lat":63.5816,"lng":23.579,"founded":null,"status":"active","length":null,"direction":"left","org":"Kaustisen Seudun Raviseura ry","ownSite":"https://kaustisenravit.fi","operatorSite":null,"operatorName":null,"note":"A híres Kaustinen Folk Music Festival régiójában; kiemelt futamok: Pelimanni-ravit, Festivaaliravit"},
        {"name":"Kouvolan ravirata","slug":"kouvolan-ravirata","city":"Kouvola","lat":60.8848,"lng":26.7033,"founded":1910,"status":"active","length":null,"direction":"left","org":"Valkealan hevosystäväinseura ry","ownSite":"http://www.kouvolanravirata.com/","operatorSite":null,"operatorName":null,"note":"Az 1910-es évek eleje óta ugyanazon a helyen működik – Finnország 2. legrégebbi, folyamatosan azonos helyszínű pályája. 2026-ban itt rendezték a UET Elite Circuit Kymi Grand Prix-t"},
        {"name":"Kuopion ravirata (Sorsasalo)","slug":"kuopion-ravirata-sorsasalo","city":"Kuopio","lat":62.967,"lng":27.6805,"founded":null,"status":"active","length":null,"direction":"left","org":"Kuopion ravirata","ownSite":"http://www.kuopionravirata.fi","operatorSite":null,"operatorName":null,"note":"Évi kb. 25 versenynap. Kiemelt futam: Kuopio Stakes"},
        {"name":"Jokimaa","slug":"jokimaa","city":"Lahti","lat":60.9385,"lng":25.6089,"founded":null,"status":"active","length":null,"direction":"left","org":"Lahden hevosystäväinseura ry","ownSite":"https://www.jokimaanravit.fi/","operatorSite":null,"operatorName":null,"note":"Évi 30+ versenynap, közel 100 ló edz a területén. Fő eseménye a háromnapos Suur-Hollola-ravit"},
        {"name":"Lappeen ravirata","slug":"lappeen-ravirata","city":"Lappeenranta","lat":61.0363,"lng":28.1039,"founded":1973,"status":"active","length":null,"direction":"left","org":"Lappeenrannan Ravirata Oy","ownSite":"https://www.lappeenravit.fi/","operatorSite":null,"operatorName":null,"note":"1973 óta rendeznek itt versenyt. Kiemelt futam: Villinmiehen Tammakilpailu"},
        {"name":"Mikkelin ravirata","slug":"mikkelin-ravirata","city":"Mikkeli","lat":61.7037,"lng":27.2436,"founded":null,"status":"active","length":null,"direction":"left","org":"Mikkelin ravirata Oy","ownSite":"http://www.mikkelinravirata.fi/","operatorSite":null,"operatorName":null,"note":"Világhírű \"rekordpálya\" – számos világ-, Európa- és Finnország-rekord született itt. 1979 óta rendszeres nagyversenyek helyszíne (St Michel-ajo, 1981 óta)","nagyversenyek":["St Michel-ajo"]},
        {"name":"Äimäraution ravirata","slug":"aimaraution-ravirata","city":"Oulu","lat":64.9815,"lng":25.469,"founded":1908,"status":"active","length":null,"direction":"left","org":"Pohjolan Hevosystävät ry","ownSite":"http://oulunravit.fi","operatorSite":null,"operatorName":null,"note":"Finnország legrégebbi versenypályája (1908 óta). Kiemelt futamok: Oulu Express, Number One"},
        {"name":"Porin ravirata","slug":"porin-ravirata","city":"Pori","lat":61.467,"lng":21.8116,"founded":null,"status":"active","length":null,"direction":"left","org":"Porin Ravit Oy","ownSite":"http://porinravit.fi","operatorSite":null,"operatorName":null,"note":"Városközponthoz közeli, dinamikus rendezvényhelyszín. Kiemelt futamok: Kultaloimi, St. Leger, Satakunta-ajo TÉVES RIASZTÁS-VÉDELEM (2026-08): a havi ellenőrzés 27 km eltérést jelez a Wikidata Q11888685 alapján – a WIKIDATA hibás. A pálya Pori Impola városrészében van, a belváros közvetlen közelében (Ravintie 1, 28130 Pori), amit a porinravit.fi és a fi.wikipedia is megerősít. A Wikidata koordinátája délnyugatra, Luvia környékére mutat. A mi koordinátánk HELYES, ne módosítsd."},
        {"name":"Rovaniemen ravirata (Mäntyvaara)","slug":"rovaniemen-ravirata-mantyvaara","city":"Rovaniemi","lat":66.5113,"lng":25.6037,"founded":1976,"status":"active","length":null,"direction":"left","org":"Rovaniemen Ravirata Oy","ownSite":"https://rovaniemenravirata.fi/","operatorSite":null,"operatorName":null,"note":"1976 óta rendeznek itt versenyt; Finnország legészakibb pályája, amfiteátrum-szerű, egyedülálló lelátóval. Kiemelt futam: Arctic Horse Race"},
        {"name":"Seinäjoen ravikeskus","slug":"seinajoen-ravikeskus","city":"Seinäjoki","lat":62.8011,"lng":22.8544,"founded":null,"status":"active","length":null,"direction":"left","org":"Etelä-Pohjanmaan hevosjalostusliitto ry","ownSite":"https://www.seinajoenravikeskus.fi/","operatorSite":null,"operatorName":null,"note":"Évi közel 30 versenynap. Kiemelt nemzetközi futam: Seinäjoki Race"},
        {"name":"Teivon ravirata","slug":"teivon-ravirata","city":"Tampere (Ylöjärvi)","lat":61.5292,"lng":23.6263,"founded":null,"status":"active","length":null,"direction":"left","org":"Tampereen Ravirata Oy","ownSite":"http://www.teivo.fi","operatorSite":null,"operatorName":null,"note":"Finnország 2. legnagyobb pályája versenynapok száma szerint; 2026-ban ünnepelte 50 éves fennállását és itt rendezték a Kuninkuusravit (a finn \"királyi versenyek\", Finnország legnagyobb sportrendezvénye, kb. 50 000 nézővel)"},
        {"name":"Laivakankaan ravirata","slug":"laivakankaan-ravirata","city":"Tornio","lat":65.8196,"lng":24.3606,"founded":1974,"status":"active","length":null,"direction":"left","org":"Länsi-Lapin Hevosystävät ry","ownSite":"https://laivakangas.fi/","operatorSite":null,"operatorName":null,"note":"1974 óta rendeznek itt versenyt; a pályát felújították, ma az egyik leggyorsabb finn pálya. Kiemelt futamok: Midnight Cup, Lady Cup"},
        {"name":"Metsämäen ravirata","slug":"metsamaen-ravirata","city":"Turku","lat":60.4933,"lng":22.3496,"founded":1978,"status":"active","length":null,"direction":"left","org":"Turun Hippos ry","ownSite":"https://www.turunhippos.fi/","operatorSite":null,"operatorName":null,"note":"1978 óta működik. Kiemelt futam: Pohjoismaiden mestaruus (skandináv bajnokság)"},
        {"name":"Ylivieskan ravirata (Keskinen)","slug":"ylivieskan-ravirata-keskinen","city":"Ylivieska","lat":64.1113,"lng":24.5105,"founded":null,"status":"active","length":null,"direction":"left","org":"Pohjanmaan Ravi ry","ownSite":"http://www.ylivieskanravit.fi/","operatorSite":null,"operatorName":null,"note":"1997-ben itt rendezték a Kuninkuusravit. Kiemelt futamok: Ruunakunkkarit (hidegvérű heréltek), Malja-ajo"},
        {"name":"Varnes-Hippos","slug":"varnes-hippos","city":"Hankasalmi","lat":62.365095,"lng":26.453052,"founded":null,"status":"active","length":null,"direction":"left","org":"Hankasalmen Hevosystäväinseura","ownSite":null,"operatorSite":"https://www.hippos.fi/","operatorName":"Suomen Hippos ry","note":"Hankasalmi nyári ügetőpályája, címe Hankasalmentie 634, 41520 Hankasalmi. NYÁRI PÁLYA (kesärata) a Suomen Hippos hivatalos pályalistájáról. A finn rendszer két szintű: 19 állandó pálya (1 keskusrata és 18 maakuntarata) viszi az évi 380 versenynapot, a 25 nyári pálya pedig összevontan további 42-t – vagyis ezek nem elhagyott helyszínek, hanem a szezonális finn ügető alaphálózata, jellemzően néhány versenynappal nyáron. A helyi visszajelzések szerint a startok gyakran teljes, 16 fogatos mezővel futnak – a pálya a kis helyszínek közül a jobban szervezettek közé tartozik."},
        {"name":"Kilpakorven ravirata","slug":"kilpakorven-ravirata","city":"Jämsä","lat":61.848879,"lng":25.139332,"founded":null,"status":"active","length":null,"direction":"left","org":"Jämsän Seudun Hevosystäväinseura","ownSite":null,"operatorSite":"https://www.hippos.fi/","operatorName":"Suomen Hippos ry","note":"Jämsä nyári ügetőpályája, címe Raviradantie 20, 42100 Jämsä. NYÁRI PÁLYA (kesärata) a Suomen Hippos hivatalos pályalistájáról. A finn rendszer két szintű: 19 állandó pálya (1 keskusrata és 18 maakuntarata) viszi az évi 380 versenynapot, a 25 nyári pálya pedig összevontan további 42-t – vagyis ezek nem elhagyott helyszínek, hanem a szezonális finn ügető alaphálózata, jellemzően néhány versenynappal nyáron. A finn ügetőközönség a legjobb nyári pályák közé sorolja; a 2026-os versenynapon több ló egyéni csúcsot futott."},
        {"name":"Hiekkasärkkien ravirata","slug":"hiekkasarkkien-ravirata","city":"Kalajoki","lat":64.246039,"lng":23.835674,"founded":null,"status":"active","length":null,"direction":"left","org":"Kalajoen Hevosystäväinseura","ownSite":null,"operatorSite":"https://www.hippos.fi/","operatorName":"Suomen Hippos ry","note":"Kalajoki nyári ügetőpályája a Hiekkasärkät (Särkkä) nevű dűnés üdülőterületen, címe Matkailutie 65, 85100 Kalajoki. A Hippos-lista Särkkäin raviratana néven hozza. NYÁRI PÁLYA (kesärata) a Suomen Hippos hivatalos pályalistájáról. A finn rendszer két szintű: 19 állandó pálya (1 keskusrata és 18 maakuntarata) viszi az évi 380 versenynapot, a 25 nyári pálya pedig összevontan további 42-t – vagyis ezek nem elhagyott helyszínek, hanem a szezonális finn ügető alaphálózata, jellemzően néhány versenynappal nyáron."},
        {"name":"Kauhavan ravirata","slug":"kauhavan-ravirata","city":"Kauhava","lat":63.111448,"lng":23.078893,"founded":null,"status":"active","length":null,"direction":"left","org":"Kauhavan Hevosystäväinseura","ownSite":null,"operatorSite":"https://www.hippos.fi/","operatorName":"Suomen Hippos ry","note":"Kauhava nyári ügetőpályája. NYÁRI PÁLYA (kesärata) a Suomen Hippos hivatalos pályalistájáról. A finn rendszer két szintű: 19 állandó pálya (1 keskusrata és 18 maakuntarata) viszi az évi 380 versenynapot, a 25 nyári pálya pedig összevontan további 42-t – vagyis ezek nem elhagyott helyszínek, hanem a szezonális finn ügető alaphálózata, jellemzően néhány versenynappal nyáron. FIGYELEM, NEM AZONOS a nálunk már szereplő PowerParkin raviratával: a Hippos-lista Kauhavát és a Härmä-PowerParkot KÉT KÜLÖN nyári pályaként hozza, bár mindkettő Kauhava környékén van. Fő versenynapja a nyárközép (juhannus), amiről a helyiek a régi idők hangulatát emlegetik."},
        {"name":"Kemijärven ravirata","slug":"kemijarven-ravirata","city":"Kemijärvi","lat":66.720735,"lng":27.31965,"founded":null,"status":"active","length":null,"direction":"left","org":"Kemijärven Ravi ry","ownSite":null,"operatorSite":"https://www.hippos.fi/","operatorName":"Suomen Hippos ry","note":"Lappföld nyári ügetőpályája, címe Rovaniementie 478, 98100 Kemijärvi. Az északi sarkkörön túl fekszik. NYÁRI PÁLYA (kesärata) a Suomen Hippos hivatalos pályalistájáról. A finn rendszer két szintű: 19 állandó pálya (1 keskusrata és 18 maakuntarata) viszi az évi 380 versenynapot, a 25 nyári pálya pedig összevontan további 42-t – vagyis ezek nem elhagyott helyszínek, hanem a szezonális finn ügető alaphálózata, jellemzően néhány versenynappal nyáron."},
        {"name":"Huhdannevan ravirata","slug":"huhdannevan-ravirata","city":"Lapua","lat":62.954432,"lng":23.0285,"founded":null,"status":"active","length":null,"direction":"left","org":"Lapuan Hevosystäväinseura","ownSite":null,"operatorSite":"https://www.hippos.fi/","operatorName":"Suomen Hippos ry","note":"Lapua nyári ügetőpályája Huhdanneván. NYÁRI PÁLYA (kesärata) a Suomen Hippos hivatalos pályalistájáról. A finn rendszer két szintű: 19 állandó pálya (1 keskusrata és 18 maakuntarata) viszi az évi 380 versenynapot, a 25 nyári pálya pedig összevontan további 42-t – vagyis ezek nem elhagyott helyszínek, hanem a szezonális finn ügető alaphálózata, jellemzően néhány versenynappal nyáron."},
        {"name":"Hiekan Hippos","slug":"hiekan-hippos","city":"Pihtipudas","lat":63.377421,"lng":25.542689,"founded":null,"status":"active","length":null,"direction":"left","org":"Pihtiputaan Hevosystäväinseura","ownSite":null,"operatorSite":"https://www.hippos.fi/","operatorName":"Suomen Hippos ry","note":"Pihtipudas nyári ügetőpályája, címe Tarhantie 62, 44800 Pihtipudas. NYÁRI PÁLYA (kesärata) a Suomen Hippos hivatalos pályalistájáról. A finn rendszer két szintű: 19 állandó pálya (1 keskusrata és 18 maakuntarata) viszi az évi 380 versenynapot, a 25 nyári pálya pedig összevontan további 42-t – vagyis ezek nem elhagyott helyszínek, hanem a szezonális finn ügető alaphálózata, jellemzően néhány versenynappal nyáron. A helyi visszajelzések szerint az utóbbi években komoly fejlesztésen ment át, fedett belső terekkel és bő parkolóval."},
        {"name":"Hannolanpellon ravirata","slug":"hannolanpellon-ravirata","city":"Savonlinna","lat":61.917895,"lng":28.907623,"founded":null,"status":"active","length":null,"direction":"left","org":"Savonlinnan Seudun Hevosystäväinseura","ownSite":null,"operatorSite":"https://www.hippos.fi/","operatorName":"Suomen Hippos ry","note":"Savonlinna nyári ügetőpályája Hannolanpellón, címe Raviradantie 20, 57310 Savonlinna. NYÁRI PÁLYA (kesärata) a Suomen Hippos hivatalos pályalistájáról. A finn rendszer két szintű: 19 állandó pálya (1 keskusrata és 18 maakuntarata) viszi az évi 380 versenynapot, a 25 nyári pálya pedig összevontan további 42-t – vagyis ezek nem elhagyott helyszínek, hanem a szezonális finn ügető alaphálózata, jellemzően néhány versenynappal nyáron."},
    ],
    NOR: [
        {"name":"Bjerke Travbane","slug":"bjerke-travbane","city":"Oslo","lat":59.9409,"lng":10.8104,"founded":1928,"status":"active","length":null,"direction":"left","org":"Det Norske Travselskap (DNT)","ownSite":null,"operatorSite":"https://www.travsport.no/","operatorName":"Det Norske Travselskap (DNT)","note":"Norvégia nemzeti főpályája, évi 100+ versenynappal; itt van a DNT (Det Norske Travselskap, alapítva 1875) központja is. Koncerthelyszínként is használt (pl. AC/DC, Tons of Rock fesztivál). Oslo fő pályája, 1928 óta. A DNT (Det Norske Travselskap) 1875-ben alakult.","nagyversenyek":["Norsk Travderby","Norsk Travkriterium","Oslo Grand Prix"]},
        {"name":"Bergen Travpark","slug":"bergen-travpark","city":"Breistein (Bergen)","lat":60.4847,"lng":5.3858,"founded":1985,"status":"active","length":null,"direction":"left","org":"Bergen Travpark","ownSite":null,"operatorSite":"https://www.travsport.no/","operatorName":"Det Norske Travselskap (DNT)","note":"Nyugat-Norvégia vezető ügetőpályája. 1985-ben váltotta a korábbi, 500 m-es nesttuni pályát (1926–1985)."},
        {"name":"Biri Travbane","slug":"biri-travbane","city":"Biri","lat":60.9579,"lng":10.6254,"founded":1985,"status":"active","length":null,"direction":"left","org":"Biri Travbane","ownSite":null,"operatorSite":"https://www.travsport.no/","operatorName":"Det Norske Travselskap (DNT)","note":"Tóparti fekvésű pálya Gjøvik közelében. 1985-ben nyílt, a korábbi 550 m-es Vikodden helyett."},
        {"name":"Forus Travbane","slug":"forus-travbane","city":"Stavanger","lat":58.8911,"lng":5.7254,"founded":1920,"status":"active","length":null,"direction":"left","org":"Forus Travbane","ownSite":null,"operatorSite":"https://www.travsport.no/","operatorName":"Det Norske Travselskap (DNT)","note":"Nyugat-Norvégia (Stavanger-régió) egyetlen ügetőpályája; koncerthelyszínként is működik. 1920-ban nyílt – a Klosterskogennel és a Momarkennel egy évben."},
        {"name":"Harstad Travpark","slug":"harstad-travpark","city":"Harstad","lat":68.7883,"lng":16.4591,"founded":1995,"status":"active","length":null,"direction":"left","org":"Harstad Travpark","ownSite":null,"operatorSite":"https://www.travsport.no/","operatorName":"Det Norske Travselskap (DNT)","note":"Észak-Norvégia egyik pályája, a sarkkörön túl. 1995-ben nyílt. A világ legészakibb, egész évben üzemelő ügetőpályája."},
        {"name":"Jarlsberg Travbane","slug":"jarlsberg-travbane","city":"Sem (Tønsberg)","lat":59.2787,"lng":10.3694,"founded":1935,"status":"active","length":null,"direction":"left","org":"Jarlsberg Travbane","ownSite":null,"operatorSite":"https://www.travsport.no/","operatorName":"Det Norske Travselskap (DNT)","note":"Vestfold megye vezető ügetőpályája. 1935-ben nyílt."},
        {"name":"Klosterskogen Travbane","slug":"klosterskogen-travbane","city":"Skien","lat":59.1903,"lng":9.5992,"founded":1920,"status":"active","length":null,"direction":"left","org":"AS Klosterskogen Travbane","ownSite":null,"operatorSite":"https://www.travsport.no/","operatorName":"Det Norske Travselskap (DNT)","note":"Húsvéti versenyeiről ismert, élénk hangulatú pálya. 1920-ban nyílt."},
        {"name":"Momarken Travbane","slug":"momarken-travbane","city":"Mysen","lat":59.5691,"lng":11.334,"founded":1920,"status":"active","length":null,"direction":"left","org":"Momarken Travbane","ownSite":null,"operatorSite":"https://www.travsport.no/","operatorName":"Det Norske Travselskap (DNT)","note":"Kelet-Norvégia (Østfold megye) pályája. 1920-ban nyílt. FIGYELEM: a DNT Trav2025 stratégiája szerint a pálya eladása vagy bezárása napirenden van – státusza figyelendő."},
        {"name":"Sørlandets Travpark","slug":"sorlandets-travpark","city":"Kristiansand","lat":58.181,"lng":8.1508,"founded":1988,"status":"active","length":null,"direction":"left","org":"Sørlandets Travpark AS","ownSite":null,"operatorSite":"https://www.travsport.no/","operatorName":"Det Norske Travselskap (DNT)","note":"Dél-Norvégia vezető ügetőpályája. 1988-ban nyílt a korábbi Hortemo helyett; a nyitónapon kb. 30 000 néző volt jelen."},
        {"name":"Leangen Travbane","slug":"leangen-travbane","city":"Trondheim","lat":63.43,"lng":10.4711,"founded":1931,"status":"closed","length":null,"direction":"left","org":"Leangen Travbane","ownSite":null,"operatorSite":"https://www.travsport.no/","operatorName":"Det Norske Travselskap (DNT)","note":"Közép-Norvégia pályája volt, 1931-től. STÁTUSZ: a pályát eladták, és a 2022-es szezon után a Varig Orkla Arena váltotta fel – ez azonban NEM névváltozás, hanem MÁSIK pálya, az Orkla-völgyben, nem Trondheimben. A DNT hivatalos totalizatőrös pályalistáján a Varig Orkla Arena szerepel, a Leangen nem. JAVÍTVA (2026-07): a két pálya korábban egy rekordba volt vonva. A Varig Orkla Arena külön rekordként veendő fel, amint megbízható koordináta rendelkezésre áll – addig nem vesszük fel, mert a helyét nem találgatjuk"},
        {"name":"Drammen Travbane","slug":"drammen-travbane","city":"Drammen","lat":59.7551,"lng":10.1154,"founded":1955,"status":"closed","length":800,"direction":"left","org":"Det Norske Travselskap (korábbi üzemeltető)","ownSite":null,"operatorSite":"https://www.travsport.no/","operatorName":"Det Norske Travselskap (DNT)","note":"1955-ben nyílt, 800 m-es pálya. STÁTUSZ: 2019-ben véglegesen bezárt – az utolsó szezonja volt, miután évtizedekig motorsport-, kutyakiállítás- és ügető-helyszínként is szolgált"},
        {"name":"Varig Orkla Arena","slug":"varig-orkla-arena","city":"Fannrem (Orkland)","lat":63.263619,"lng":9.80204,"founded":2022,"status":"active","length":1100,"direction":"left","org":"Arena Midt-Norge AS","ownSite":"https://www.varigorklaarena.no/","operatorSite":"https://www.travsport.no/","operatorName":"Det Norske Travselskap (DNT)","note":"Közép-Norvégia ügetőpályája, 2022-ben nyitott, és a trondheimi Leangen Travbane helyét vette át – nálunk az szerepel megszűntként. Saját műszaki leírása szerint 1100 m-es kör, 243 m-es célegyenes, 22 m pályaszélesség, a hosszú egyenes 800 m / 12 m. Címe Orkdalsveien 622, 7320 Fannrem; üzemeltető az Arena Midt-Norge AS. A DNT saját pályalistáján szerepel, tehát a tíz norvég travbane egyike. A futás irányát a pálya nem közli, ezért az országos balkéz-alapeset érvényes rá."},
    ],
    POL: [
        {"name":"Tor Wyścigów Konnych Służewiec","slug":"tor-wyscigow-konnych-sluzewiec","city":"Varsó","lat":52.1652,"lng":21.0159,"founded":1939,"status":"active","length":2300,"direction":"left","org":"Tor Służewiec Sp. z o.o.","ownSite":null,"operatorSite":"https://pkwk.org/","operatorName":"Polski Klub Wyścigów Konnych","note":"A DERBYN TÚL: a Cheval Français 2020 és 2023 között futott itt (2024 óta ismét Partynice), a Mistrzostwa Polski V. kiadása, 2020-ban szintén. | ELLENŐRZVE (2026): AKTÍV, ügetőversennyel is. Lengyelország legnagyobb és legrégebbi lóversenypályája (1939), történelmi műemlék. Elsődlegesen galopp, de a lengyel szaksajtó szerint Varsóban, Wrocławban és Sopotban egyaránt több tucat ügetőfutamot rendeznek szezononként. MEGJEGYZÉS: Lengyelország nem UET-tagország, ezért a nemzetközi ügető-nyilvántartásokban nem szerepel – a sport mégis létezik, hazai szervezésben","nagyversenyek":["Derby Kłusaków","Cheval Français","Mistrzostwa Polski"]},
        {"name":"Wrocławski Tor Wyścigów Konnych – Partynice","slug":"wroclawski-tor-wyscigow-konnych-partynice","city":"Wrocław","lat":51.0552,"lng":17.0007,"founded":1833,"status":"active","length":null,"direction":"left","org":"Gmina Wrocław (önkormányzati fenntartású)","ownSite":"https://www.torpartynice.pl/","operatorSite":null,"operatorName":null,"note":"A DERBY KŁUSAKÓW HELYSZÍNE 2016-BAN ÉS 2018-BAN (2019 óta Służewiec). A Mistrzostwa Polski első kiadása is itt volt, 2016. október 23-án, öt 2200 méteres előfutam győztesével. | ELLENŐRZVE (2026): AKTÍV, rendszeres nemzetközi ügetőfutamokkal. 1833 óta rendeznek itt versenyt. A 2026-os szezon április 12-én indult (a látogatói rekord 21 000 fő volt 2022-ben, ingyenes belépéssel). Igazolt 2026-os ügetőfutamok: Nagroda Otwarcia Sezonu Kłusaczego (május 1., 20 000 zł), Puchar Pierwszego Maja (2400 m, francia ügetők), Puchar Światowego Dnia Krwiodawstwa (június 14.). Lengyelország három versenypályája közül az EGYETLEN, ahol akadályversenyt is rendeznek","nagyversenyek":["Cheval Français","Mistrzostwa Polski","Derby Kłusaków"]},
        {"name":"Hipodrom Sopot","slug":"hipodrom-sopot","city":"Sopot","lat":54.428,"lng":18.5706,"founded":null,"status":"active","length":null,"direction":"left","org":"Hipodrom Sopot","ownSite":null,"operatorSite":"https://pkwk.org/","operatorName":"Polski Klub Wyścigów Konnych","note":"VISSZAHELYEZVE ÖNKORREKCIÓ UTÁN: korábban tévesen kivettem a listából, mert csak lovassport-központként (Longines FEI Jumping Nations Cup) azonosítottam. A lengyel szaksajtó szerint azonban Sopot Lengyelország három versenypályájának egyike, ahol szezononként több tucat ügetőfutamot is rendeznek Varsó és Wrocław mellett. Vegyes profil: díjugratás + lóverseny"},
        {"name":"Krakowski Tor Wyścigów Konnych (Buczków)","slug":"krakowski-tor-wyscigow-konnych-buczkow","city":"Buczków (Krakkó mellett)","lat":50.0458,"lng":20.5645,"founded":null,"status":"unknown","length":null,"direction":"left","org":"Krakowski Tor Wyścigów Konnych","ownSite":null,"operatorSite":"https://pkwk.org/","operatorName":"Polski Klub Wyścigów Konnych","note":"STÁTUSZ: ELLENŐRZENDŐ – ez a listánk egyetlen megoldatlan tétele. Lengyel ügető-specifikus forráslisták kłusaki (ügető) pályaként említik, DE a lengyel szaksajtó következetesen csak HÁROM versenypályát nevez meg az országban (Varsó-Służewiec, Wrocław-Partynice, Sopot). Ez alapján Buczków legfeljebb kisebb edző- vagy alkalmi helyszín lehet, nem hivatalos versenypálya. A megerősítéshez helyi/lengyel nyelvű forrás vagy közvetlen megkeresés kellene"},
    ],
    CZE: [
        {"name":"Velká Chuchle (Chuchle Arena Praha)","slug":"velka-chuchle-chuchle-arena-praha","city":"Prága","lat":50.0092,"lng":14.3893,"founded":1906,"status":"active","length":null,"direction":"right","org":"Chuchle Arena Praha / Česká Klusácká Asociace","ownSite":"https://www.dostihy.cz/","operatorSite":"http://www.czetra.cz/","operatorName":"Česká Klusácká Asociace","note":"ELLENŐRZVE (2026, több forrás): AKTÍV ÜGETŐPÁLYA. 1906. szeptember 28-án nyílt. ITT VAN A CSEH ÜGETŐSZÖVETSÉG (Česká Klusácká Asociace) SZÉKHELYE, és a cseh ügetőfutamok túlnyomó többségét is itt rendezik. Galopp és ügető egyaránt. A pálya évi kb. 20 versenynapjának TÚLNYOMÓ TÖBBSÉGE GALOPP: a szövetség saját 2026-os terminlistája szerint ebből 6 az ÜGETŐNAP (05-09, 07-19, 08-16, 09-12, 10-24, 11-17). A korábban itt szerepelt „20 versenynap / 2026-ra 13 tervezve” a pálya ÖSSZES (galopp+ügető) napjára vonatkozott, ezért ügetőadatként félrevezető volt. A futamtávok itt 1670, 2180 és 2715 m; a körhossz nyilvánosan nincs megadva. KÜLÖNLEGESSÉG: JOBBKEZES (óramutató járása szerinti) pálya, ami az ügetőben világszerte ritka. FIGYELEM, A KORÁBBI „a világon mindössze két pálya ilyen (a másik Berlin)” ÁLLÍTÁST VISSZAVONTUK: egyetlen hivatalos forrás sem támasztja alá (sem a pálya saját oldala, sem a szövetség, sem a dostihy.cz pályaleírása nem közli egyáltalán a futásirányt), és a saját adatbázisunk is ellentmond neki – a német Gelsenkirchen szintén jobbkezes. A jobbkéz irány tehát marad, a „csak kettő a világon” kitétel nem. A legrégebbi ma is kiírt futam a Cena prezidenta republiky (1920, T. G. Masaryk tiszteletére). A České klusácké derby NEM FIX HELYSZÍNŰ: a két pálya között vándorol, 2026-ban Bravanticén megy (08-29) – ezért szerepel mindkét rekord nagyversenyei között. | TÜZETES ORSZÁGELLENŐRZÉS (2026-11-24): a cseh ügető TELJES aktív pályakészlete KÉT HELYSZÍN – ez a szövetség (Česká klusácká asociace) saját 2026-os terminlistájából következik, amely 16 versenynapot ír ki, mindet Bravanticére vagy Prágára. Harmadik aktív ügetőpálya Csehországban nincs. A korábbi országtörténetünkben felbukkanó SLUŠOVICE, LEVÍN és a prágai LETNÁ egyik hivatalos naptárban sem szerepel: ezek történelmi helyszínek, nem aktív pályák. Az Agrárminisztérium hivatalos fajtalapja is egyetlen önálló ügetőpályát ismer, az Ostrava melletti bravanticeit.","nagyversenyek":["České klusácké derby"]},
        {"name":"Hipodrom Bravantice","slug":"hipodrom-bravantice","city":"Bravantice (Ostrava mellett)","lat":49.7613,"lng":18.0921,"founded":2014,"status":"active","length":995,"direction":"left","org":"Hipodrom Central a.s. (Jiří Svoboda)","ownSite":"https://www.dostihyostrava.cz/","operatorSite":"http://www.czetra.cz/","operatorName":"Česká Klusácká Asociace","note":"ELLENŐRZVE (2026, több forrás): AKTÍV, KIZÁRÓLAG ÜGETŐPÁLYA. 2014 áprilisában nyílt, a SVÉD SOLVALLA mintájára építve – pontos kanyarívekkel, 16 ló számára elegendő szélességgel két sorban. 995 m-es pálya az első nyomvonalon (a pálya saját műszaki leírása; a beruházási dokumentáció 1100 m-t, a meta-leírás 1000 m-t ír – a 995 m a legpontosabb közölt érték). 40 hektár, 10 000 fős nézőkapacitás, ISTÁLLÓKAPACITÁS: a műszaki leírás szerint 200 lóra TERVEZVE, a pálya saját bemutatkozása viszont jelenleg 80 lovas istállóról beszél – a 200 a kiépítési terv, a 80 a ma működő kapacitás. Többfunkciós tribün kilátótoronnyal. MEGERŐSÍTVE a szövetség saját 2026-os terminlistájából: 2026-ban 10 ügetőnapot rendez (04-25, 05-23, 06-06, 06-20, 07-04, 08-01, 08-29, 09-26, 10-10, 11-07), vagyis TÖBBET, mint a prágai Velká Chuchle 6 ügetőnapja – a 16 cseh ügetőnap kétharmada itt megy. Futamtávok: 1640, 2140, 2180 és 2640 m – nemzetközi részvétellel (holland, osztrák, német, svéd, ukrán versenyzők). A pályán mért időket nemzetközileg elismerik, Franciaországot is beleértve. Kiemelt esemény: České klusácké derby (2026. augusztus 29.). Ingyenes belépés és parkolás; a futamokat YouTube-on streamelik | TÜZETES ORSZÁGELLENŐRZÉS (2026-11-24): a cseh ügető TELJES aktív pályakészlete KÉT HELYSZÍN – ez a szövetség (Česká klusácká asociace) saját 2026-os terminlistájából következik, amely 16 versenynapot ír ki, mindet Bravanticére vagy Prágára. Harmadik aktív ügetőpálya Csehországban nincs. A korábbi országtörténetünkben felbukkanó SLUŠOVICE, LEVÍN és a prágai LETNÁ egyik hivatalos naptárban sem szerepel: ezek történelmi helyszínek, nem aktív pályák. Az Agrárminisztérium hivatalos fajtalapja is egyetlen önálló ügetőpályát ismer, az Ostrava melletti bravanticeit.","nagyversenyek":["České klusácké derby"]},
    ],
    SVK: [
        {"name":"Závodisko Bratislava – Starý háj (Petržalka)","slug":"zavodisko-bratislava-stary-haj-petrzalka","city":"Pozsony","lat":48.1165,"lng":17.1216,"founded":null,"status":"active","length":2800,"direction":"left","org":"Závodisko, š.p. Bratislava","ownSite":null,"operatorSite":"https://www.harness.sk/","operatorName":"Trotting Slovakia","note":"STÁTUSZ JAVÍTVA (2026-11): korábban inaktív volt, azzal az indokkal, hogy a rendszeres ügető-üzemeltetés 2012-ben leállt. A státuszszabály viszont a VERSENYNAPRA épül, nem az üzem jellegére – és a szlovák ügetősport története szerint a Slovenské klusácke derbyt 2026-ban IS itt futották (Indigi / Mikola Volf), ahogy a Dunajský pohárt is (Top Secret J / David Dobrovolný). A pálya 1973 óta a Derby állandó helyszíne. A RITKA ÜZEM TÉNY MARAD: a Derbyt 2009 és 2021 között, valamint 2024-ben nem rendezték meg, és 2026-ban mindössze EGYETLEN regisztrált ügető volt az országban – de az évi egy-két versenynap a szabály szerint aktív pálya, nem inaktív. Szervező és lóverseny-hatóság a Závodisko, š.p. (1974. 11. 15.), amely a törzskönyvet is vezeti. A hagyomány 1953-ig nyúlik vissza (Csehszlovák Ügető Derby). Forrás: a szlovák országtörténet (Závodisko-beszámolók, trotdb.info, TASR), 2026-11 | ELSŐDLEGES FORRÁSSAL MEGERŐSÍTVE (2026-11-23): a fenti javítás eddig a saját országtörténetünkre támaszkodott, ami másodlagos forrás. Most a PÁLYA SAJÁT hivatalos oldala (zavodisko.sk) erősíti meg: 2026-ban rendszeres versenynapok voltak, letöltött programfüzettel igazolva április 11., április 26., május 9. és május 24. – az utóbbi fejlécében „Závodisko, š.p., Starohájska 29, 852 69 Bratislava”, vagyis pontosan ez a pálya. Az ügetőfutamokat a Závodisko saját Vestníkje (hivatalos közlöny) igazolja: a versenyrend általános feltételei külön szabályt tartalmaznak a klusácke dostihy-ra, és a 60. szabály kifejezetten a BRATISLAVAI ügető-rajtszámokról szól. EGY PONTOSÍTÁS AZ ŐSZINTESÉG KEDVÉÉRT: a két mintavett 2026-os programfüzet futamai galoppfutamok voltak (rovina), tehát a pálya versenynapjainak többsége galopp. Ez nem mond ellent az aktív státusznak – a pálya működik, és az ügetőfutam a programrend része –, de alátámasztja a fenti „ritka üzem” megállapítást.","nagyversenyek":["Slovenské klusácke derby","Dunajský pohár"]},
    ],
    HUN: [
        {"name":"Erzsébet királyné úti ügetőpálya","slug":"erzsebet-kiralyne-uti-ugetopalya","city":"Budapest","region":null,"lat":47.51959,"lng":19.09083,"founded":1905,"status":"historical","length":null,"width":null,"finalStraight":null,"direction":"left","surface":null,"org":"Magyar Ügetőverseny Egyesület","ownSite":null,"operatorSite":null,"operatorName":null,"nagyversenyek":["Magyar Ügető Derby"],"note":"A MÁSODIK BUDAPESTI ÜGETŐPÁLYA, a millenniumi kiállítás területén épült, miután a sport kinőtte a korábbi helyszínt. A KORÁBBI HELYSZÍN AZONOSÍTÁSA NYITOTT: a szövetségi áttekintés „Tattersall-pályát\" ír, a tulajdonosi pontosítás szerint viszont a Kerepesi úti ügetőpálya nem azonos a Tattersall-lal – vagyis az 1883–1905 közötti pálya külön tisztázást igényel, és önálló rekordként sincs felvéve. MEGNYITÁS: 1905. május 25. HELYE: az Erzsébet királyné útja és a Mexikói út sarka – a vasarnap.hu szerint a mai kisföldalatti (M1) kocsiszínjének területén. A Millenáris Sporttelep (az 1896-os velodrom, Szabó József utca) ettől KÜLÖN létesítmény, nem azonos vele. DERBY-HELYSZÍN: 1906–1932. Utána a verseny visszakerült a Kerepesi útra. KOORDINÁTA – KÖZELÍTŐ, ELLENŐRZÉSRE VÁR: az M1 Mexikói úti végállomásának koordinátája (mapcarta), mert a források a pályát csak a kocsiszín területével azonosítják, pontos körvonalat nem adnak. A hiba nagyságrendje néhány száz méter. MEGSZŰNÉS ÉVE NINCS MEGERŐSÍTVE: a Derby 1932 után a Kerepesi útra költözött, de hogy a pálya maga mikor szűnt meg, azt egyik forrás sem mondja ki – ezért a jegyzetben marad, és nem írtam be kitalált évet. Forrás: ugeto.weebly.com történelmi áttekintés + vasarnap.hu (Eltűnt épületek nyomában, 2025-07-14) + a magyar országtörténet Derby-helyszínlistája, 2026-11"},
        {"name":"Kerepesi úti ügetőpálya","slug":"kerepesi-uti-ugetopalya","city":"Budapest","region":null,"lat":47.49833,"lng":19.09159,"founded":1933,"status":"historical","length":null,"width":null,"finalStraight":null,"direction":"left","surface":null,"org":"Magyar Ügetőverseny Egyesület","ownSite":null,"operatorSite":null,"operatorName":null,"nagyversenyek":["Magyar Ügető Derby"],"note":"A MAGYAR ÜGETŐSPORT BUDAPESTI OTTHONA HÉT ÉVTIZEDEN ÁT. A pálya a Keleti pályaudvar melletti területen állt, a Fiumei úti temető szomszédságában (Kerepesi út 9.). A TATTERSALL VISZONYA (tulajdonosi pontosítás, 2026-11): a Tattersall AZ ÜGETŐPÁLYA MELLETT volt, és MA IS ÁLL – csak az ügetőpályát bontották el. A kettő tehát szomszédos létesítmény volt, nem ugyanaz. Egy korábbi jegyzetváltozat tévesen azonosította őket, és ebből következett, hogy az 1883. május 17-i első versenynap és az 1884–1891-es Derby-korszak is ehhez a rekordhoz került. Azok kikerültek. NYITOTT KÉRDÉS, AMI EBBŐL FAKAD: a founded most 1933, mert ez a pálya 1933. augusztus 31-én nyílt. Ha az 1883-as pálya UGYANEZEN a telken állt (vagyis a mostani pálya egy korábbi helyén épült újjá), akkor a founded 1883 lenne, és a Derby-korszak 1884–1891-gyel kezdődne. Ezt egyetlen forrás sem dönti el, ezért nem állítok semmit – egy sor javítása, ha megerősíted. MEGNYITÁS: 1933. augusztus 31., nemzetközi versennyel. A Magyar Ügetőverseny Egyesület építtette ifj. Paulheim Ferenc tervei szerint: ezer nézőnek páholy, húsz istálló 308 lónak, és a beszámolók szerint Európa első reflektorfénnyel megvilágított ügetőpályája és lelátója. A Keleti pályaudvart célzó szövetséges bombázások a második világháborúban megrongálták; az 1950-es években helyreállították, de a régi fényét nem nyerte vissza. MEGSZŰNÉS: a versenyzés 2003-ban/2004-ben ért véget, a telek eladásával; a sport a kőbányai Kincsem Parkba költözött. A Derby-helyszínlista szerint 2003-ig futottak itt, a szövetségi áttekintés szerint 2004-ig. A helyén 2007. november 15-én nyílt meg az Aréna Pláza; az építők a középső lelátót emlékként megtartották. DERBY-HELYSZÍN: 1933–2003. KOORDINÁTA: az Aréna Pláza (Kerepesi út 9.) hivatalos koordinátája – a mai beépítés az ügetőpálya helyén áll, a Tattersall ettől külön, ma is meglévő épületegyüttes. EGY ELTÉRÉS RÖGZÍTVE: a vasarnap.hu szerint az építkezés 1935-re fejeződött be, a szövetségi áttekintés szerint a megnyitó 1933. augusztus 31-én volt; a Derby-helyszínlista az 1933-as évet erősíti. Forrás: ugeto.weebly.com + vasarnap.hu (2025-07-14) + Wikipédia (Arena Mall) + a magyar országtörténet Derby-helyszínlistája + tulajdonosi pontosítás, 2026-11"},
        {"name":"Kincsem Park","slug":"kincsem-park","city":"Budapest","lat":47.4972,"lng":19.1218,"founded":1925,"status":"active","length":null,"direction":"left","org":"Kincsem Nemzeti Kft.","ownSite":null,"operatorSite":"https://kincsempark.hu/","operatorName":"Kincsem Park","trotSince":2004,"note":"Magyarország egyetlen aktív, kombinált galopp- és ügetőpályája; mindkét szakágban rendszeres versenynaptárral. A pálya 1925-ben nyílt; az ügetősport 2004-ben költözött ide.","nagyversenyek":["Magyar Ügető Derby","Hungária Díj","Kétévesek Nagydíja","Háromévesek Nagydíja","Négyévesek Nagydíja","Ötévesek Nagydíja"]},
    ],
    EST: [
        {"name":"Tallinna Hipodroom","slug":"tallinna-hipodroom","city":"Tallinn","lat":59.4323,"lng":24.7055,"founded":1923,"status":"closed","length":null,"direction":"left","org":"korábbi üzemeltető ismeretlen","ownSite":null,"operatorSite":null,"operatorName":null,"note":"DÁTUM JAVÍTVA 2026-10: az utolsó verseny 2023. NOVEMBER 25-én volt – pontosan 100 évvel a megnyitás után, mert a pálya 1923. november 25-én nyílt meg. Korábbi adatunk 2022-t írt; a 2022. novemberi \"utolsó versenyek\" hír az akkori szezonzárásra vonatkozott. A terület beépítése irodaházzal zajlik (a fejlesztő az Alfa Property). AZ 1923-AS KIALAKÍTÁS: 1000 m-es galopp- és 1100 m-es ÜGETŐPÁLYA. A NYITOTT KÉRDÉS LEZÁRVA: az észt ügetősport nem szűnt meg, a pálya ÁTKÖLTÖZÖTT Tuula külába (Saue vald) – ugyanaz az egyesület, az MTÜ Tallinna Hipodroom üzemelteti, első versenynap 2021. július 3-4. Lásd a Tuula Hipodroom rekordot. Litvániában továbbra is 2 aktív ügetőpálya van az UET szerint, nálunk egy – ez még nyitott. Forrás: hipodroom.ee ajalugu + Harju Elu + ERR, 2026-10"},
        {"name":"Tuula Hipodroom","slug":"tuula-hipodroom","city":"Tuula küla (Saue vald)","lat":59.26667,"lng":24.45,"founded":2021,"status":"active","length":1000,"width":18,"direction":"left","surface":"kőzúzalék","org":"MTÜ Tallinna Hipodroom","ownSite":"https://hipodroom.ee/","operatorSite":"https://hipodroom.ee/traaviliit/","operatorName":"Eesti Traaviliit MTÜ (UET-tag)","note":"ÉSZTORSZÁG EGYETLEN AKTÍV ÜGETŐPÁLYÁJA – ez a válasz arra a kérdésre, amit a tallinni rekord jegyzete nyitva hagyott. A tallinni hipodrom nem egyszerűen bezárt: ÁTKÖLTÖZÖTT, ugyanazzal az egyesülettel (MTÜ Tallinna Hipodroom). MŰSZAKI ADATOK: 1000 m hosszú, 18 m széles, KAVICSOS borítású (kruusakate) pálya, középen füves pályarész tóval. A 25 hektáros terület a falutól délre fekszik; a pályát útépítési technológiával építették, a lelátót a természetes domboldalba vágták, ami egyben elválasztja a falut a pályától. A fejlesztő az OÜ Hipodroom, ügyvezető Jüri Järv. IDŐREND: az építés 2020 tavaszán indult, a pálya 2020 őszén készült el, az ELSŐ VERSENYNAPOK 2021. július 3-4-én voltak az American Horse Show keretében. A pálya vezetése szerint élesebb a kanyar, ezért nagyobb sebességgel lehet bemenni, és az idők érezhetően jobbak a tallinniaknál. 2026-ban kb. 15 versenynap: februári szezonnyitó (Vastlapäev), Derby-döntő augusztus 8., Kriteerium-döntő augusztus 22., Baby Race-döntő október 17. Az Eesti Traaviliit 2025-ben 84 futamot rendezett – mind itt. CÍM: Vana-Tuula tee 2a, Tuula küla, 76618 Harju megye. KOORDINÁTA: Tuula falu középpontja (Wikipédia, 59,26667 / 24,45) – a pálya a falutól DÉLRE fekszik egy 25 hektáros területen, tehát a pontos pont ellenőrzésre vár; a cím Vana-Tuula tee 2a. Forrás: hipodroom.ee (kapcsolat, ajalugu, 2026-os naptár) + Harju Elu (2020-02) + ERR (2020 és 2025), 2026-10"},
    ],
    USA: [
        {"name":"Batavia Downs","slug":"batavia-downs","city":"Batavia, NY","region":"NY","lat":43.0097,"lng":-78.205,"founded":null,"status":"active","length":805,"direction":"left","org":"Western Regional OTB","ownSite":"https://www.bataviadownsgaming.com/live-racing/","operatorSite":null,"operatorName":null,"note":"Amerika egyik legrégebbi téli versenynaptáras pályája; kaszinóval egybeépítve. Pontosan fél mérföld (0,80 km). Az USA legrégebbi villanyfényes ügetőpályája, 1940.09.20-i megnyitással. USTA hivatalos besorolás: fél mérföldes pálya (805 m). Cím: 8315 Park Rd, Batavia, NY 14020."},
        {"name":"Buffalo Raceway","slug":"buffalo-raceway","city":"Hamburg, NY","region":"NY","lat":42.7359,"lng":-78.8152,"founded":null,"status":"active","length":805,"direction":"left","org":"USTA","ownSite":"http://www.buffaloraceway.com","operatorSite":null,"operatorName":null,"note":"Az Erie County Fairgrounds területén; tavaszi-nyári versenyszezon. USTA hivatalos besorolás: fél mérföldes pálya (805 m). Cím: 5600 McKinley Pkwy, Hamburg, NY 14075."},
        {"name":"The Mint Gaming Hall – Cumberland Run","slug":"the-mint-gaming-hall-cumberland-run","city":"Corbin, KY","region":"KY","lat":36.9248,"lng":-84.0565,"founded":null,"status":"active","length":1006,"direction":"left","org":"USTA","ownSite":null,"operatorSite":"https://www.ustrotting.com/track-information/","operatorName":"USTA – pályainformációk","note":"Kentucky egyik újabb, kaszinóval egybeépített ügetőpályája. USTA hivatalos besorolás: öt-nyolcad mérföldes pálya (1006 m). Cím: 777 Winners Ln, Corbin, KY 40701."},
        {"name":"First Tracks Cumberland","slug":"first-tracks-cumberland","city":"Cumberland, ME","region":"ME","lat":43.8119,"lng":-70.2888,"founded":null,"status":"active","length":805,"direction":"left","org":"USTA","ownSite":null,"operatorSite":"https://www.ustrotting.com/track-information/","operatorName":"USTA – pályainformációk","note":"Maine állam egyik két aktív pályája. USTA hivatalos besorolás: fél mérföldes pálya (805 m). Cím: 175 Blanchard Rd, Cumberland, ME 04021."},
        {"name":"Dover Downs","slug":"dover-downs","city":"Dover, DE","region":"DE","lat":39.189,"lng":-75.5306,"founded":null,"status":"active","length":1006,"direction":"left","org":"Dover Downs Gaming & Entertainment","ownSite":"https://casinos.ballys.com/dover/harness-racing.htm","operatorSite":null,"operatorName":null,"note":"A Dover Downs Hotel & Casino komplexum része, a NASCAR-pályával (Dover Motor Speedway) közös területen. USTA hivatalos besorolás: öt-nyolcad mérföldes pálya (1006 m). Cím: 1131 N DuPont Hwy, Dover, DE 19901."},
        {"name":"Harrah's Hoosier Park","slug":"harrah-s-hoosier-park","city":"Anderson, IN","region":"IN","lat":40.0694,"lng":-85.6408,"founded":null,"status":"active","length":1408,"direction":"left","org":"Caesars Entertainment","ownSite":"https://www.caesars.com/harrahs-hoosier-park/racing","operatorSite":null,"operatorName":null,"note":"Indiana állam vezető ügetőpályája, kaszinóval. Hét-nyolcad mérföldes pálya, passzoló sávval (passing lane). USTA hivatalos besorolás: hét-nyolcad mérföldes pálya (1408 m). Cím: 4500 Dan Patch Circle, Anderson, IN 46013."},
        {"name":"Harrah's Philadelphia","slug":"harrah-s-philadelphia","city":"Chester, PA","region":"PA","lat":39.8505,"lng":-75.3492,"founded":null,"status":"active","length":1006,"direction":"left","org":"Caesars Entertainment","ownSite":"https://www.caesars.com/harrahs-philly/racing","operatorSite":null,"operatorName":null,"note":"Delaware folyó partján, Philadelphiához közel. USTA hivatalos besorolás: öt-nyolcad mérföldes pálya (1006 m). Cím: 777 Harrah's Blvd, Chester, PA 19013."},
        {"name":"Harrington Raceway","slug":"harrington-raceway","city":"Harrington, DE","region":"DE","lat":38.912,"lng":-75.573,"founded":null,"status":"active","length":805,"direction":"left","org":"Harrington Raceway & Casino","ownSite":"https://harringtonraceway.com/home/","operatorSite":null,"operatorName":null,"note":"Delaware állami vásárterület része. USTA hivatalos besorolás: fél mérföldes pálya (805 m). Cím: 18500 S DuPont Hwy, Harrington, DE 19952."},
        {"name":"Hawthorne Race Course","slug":"hawthorne-race-course","city":"Cicero, IL","region":"IL","lat":41.8286,"lng":-87.7511,"founded":1891,"status":"active","length":1609,"direction":"left","org":"Hawthorne Race Course Inc.","ownSite":"http://www.hawthorneracecourse.com/","operatorSite":null,"operatorName":null,"note":"Chicago környékének történelmi pályája (1891 óta); mind galopp, mind ügető versenyeknek otthont ad. Egy mérföldes pálya; télen ügető-, egyébként galoppversenyek. USTA hivatalos besorolás: egy mérföldes pálya (1609 m). Cím: 3501 S Laramie, Stickney/Cicero, IL 60804."},
        {"name":"Historic Track – Goshen","slug":"historic-track-goshen","city":"Goshen, NY","region":"NY","lat":41.4024,"lng":-74.321,"founded":1838,"status":"active","length":805,"direction":"left","org":"Goshen Historic Track Inc.","ownSite":"http://www.goshenhistorictrack.com/","operatorSite":null,"operatorName":null,"note":"Amerika legrégebbi, folyamatosan használt ügetőpályája (1838 óta); a Harness Racing Museum & Hall of Fame otthona, évente csak pár versenynappal (jellemzően július 4. körül). USTA hivatalos besorolás: fél mérföldes pálya (805 m). Cím: Park Place, Goshen, NY 10924."},
        {"name":"Hollywood Casino at The Meadows","slug":"hollywood-casino-at-the-meadows","city":"Washington, PA","region":"PA","lat":40.2206,"lng":-80.202,"founded":null,"status":"active","length":1006,"direction":"left","org":"Penn Entertainment","ownSite":"https://www.hollywoodmeadows.com/racing","operatorSite":null,"operatorName":null,"note":"Pittsburgh közelében; élő ügetőverseny a kaszinóval egybeépítve. USTA hivatalos besorolás: öt-nyolcad mérföldes pálya (1006 m). Cím: 210 Racetrack Rd, Washington, PA 15301."},
        {"name":"Hollywood Gaming at Dayton Raceway","slug":"hollywood-gaming-at-dayton-raceway","city":"Dayton, OH","region":"OH","lat":39.8168,"lng":-84.1725,"founded":null,"status":"active","length":1006,"direction":"left","org":"Penn Entertainment","ownSite":"https://www.hollywooddaytonraceway.com/racing","operatorSite":null,"operatorName":null,"note":"Ohio állam egyik újabb, kaszinó-integrált pályája. USTA hivatalos besorolás: öt-nyolcad mérföldes pálya (1006 m). Cím: 777 Hollywood Blvd, Dayton, OH 45414."},
        {"name":"Bangor Raceway","slug":"bangor-raceway","city":"Bangor, ME","region":"ME","lat":44.7907,"lng":-68.7833,"founded":null,"status":"active","length":805,"direction":"left","org":"Hollywood Casino Bangor","ownSite":"http://www.hollywoodcasinobangor.com/Racing","operatorSite":null,"operatorName":null,"note":"Maine állam másik aktív pályája. USTA hivatalos besorolás: fél mérföldes pálya (805 m). Cím: Main St, Bangor, ME 04401."},
        {"name":"Little Brown Jug Race Track","slug":"little-brown-jug-race-track","city":"Delaware, OH","region":"OH","lat":40.3165,"lng":-83.0718,"founded":null,"status":"active","length":805,"direction":"left","org":"Delaware County Fairgrounds","ownSite":"http://www.littlebrownjug.com","operatorSite":null,"operatorName":null,"note":"A híres Little Brown Jug (3 éves ügető csődörök egyik legrangosabb amerikai futama) hivatalos helyszíne, évi néhány versenynappal a megyei vásár idején. USTA hivatalos besorolás: fél mérföldes pálya (805 m). Cím: 236 Pennsylvania Ave, Delaware, OH 43015.","nagyversenyek":["Little Brown Jug"]},
        {"name":"Meadowlands Racetrack","slug":"meadowlands-racetrack","city":"East Rutherford, NJ","region":"NJ","lat":40.82,"lng":-74.0715,"founded":1976,"status":"active","length":1609,"direction":"left","org":"Meadowlands Racing & Entertainment","ownSite":"https://playmeadowlands.com/","operatorSite":null,"operatorName":null,"note":"Az amerikai ügetősport legrangosabb, \"mile\" (1609 m) méretű pályája; itt rendezik a Hambletonian-t, az amerikai ügetősport Kentucky Derbyjének megfelelő, legrangosabb futamát","nagyversenyek":["Hambletonian","Hambletonian Oaks","Meadowlands Pace"]},
        {"name":"Miami Valley Raceway","slug":"miami-valley-raceway","city":"Lebanon, OH","region":"OH","lat":39.4433,"lng":-84.3201,"founded":null,"status":"active","length":1006,"direction":"left","org":"Miami Valley Gaming","ownSite":"https://miamivalleygaming.com/racing/","operatorSite":null,"operatorName":null,"note":"Ohio állam egyik kaszinó-integrált pályája. USTA hivatalos besorolás: öt-nyolcad mérföldes pálya (1006 m). Cím: SR 63, Lebanon, OH 45036."},
        {"name":"Mohegan Sun Pocono (Pocono Downs)","slug":"mohegan-sun-pocono-pocono-downs","city":"Wilkes-Barre, PA","region":"PA","lat":41.2695,"lng":-75.8222,"founded":null,"status":"active","length":1006,"direction":"left","org":"Mohegan Gaming & Entertainment","ownSite":"http://www.poconodowns.com","operatorSite":null,"operatorName":null,"note":"Pennsylvania északkeleti részének vezető ügetőpályája. Öt-nyolcad mérföldes, megbocsátó oválpálya – a hátulról érkező lovaknak kedvez. USTA hivatalos besorolás: öt-nyolcad mérföldes pálya (1006 m). Cím: 1280 Hwy 315, Wilkes-Barre, PA 18702."},
        {"name":"Monticello Raceway","slug":"monticello-raceway","city":"Monticello, NY","region":"NY","lat":41.6688,"lng":-74.7145,"founded":null,"status":"active","length":805,"direction":"left","org":"Monticello Raceway Management","ownSite":"https://www.monticellocasinoandraceway.com/","operatorSite":null,"operatorName":null,"note":"A Catskills régió pályája; a látogatói vélemények szerint az utóbbi években leromlott állapotban van, jövője bizonytalan. USTA hivatalos besorolás: fél mérföldes pálya (805 m). Cím: 204 Route 17B, Monticello, NY 12701."},
        {"name":"Northfield Park","slug":"northfield-park","city":"Northfield, OH","region":"OH","lat":41.3485,"lng":-81.5243,"founded":1957,"status":"active","length":805,"direction":"left","org":"MTR Gaming Group / Northfield Park Associates","ownSite":"http://www.northfieldpark.com","operatorSite":null,"operatorName":null,"note":"Cleveland közelében; egyike a legtöbb versenynapot rendező amerikai ügetőpályáknak (gyakorlatilag egész évben). Fél mérföldes bullring – itt a hajtók jellemzően korán támadnak, szemben a Yonkersben szokásos várakozó taktikával. USTA hivatalos besorolás: fél mérföldes pálya (805 m). Cím: 10777 Northfield Rd, Northfield, OH 44067."},
        {"name":"Northville Downs (Barry Expo Center)","slug":"northville-downs-barry-expo-center","city":"Hastings, MI","region":"MI","lat":42.677,"lng":-85.3953,"founded":null,"status":"active","length":805,"direction":"left","org":"Northville Downs","ownSite":"http://www.northvilledowns.com/","operatorSite":null,"operatorName":null,"note":"A hagyományos detroiti Northville Downs pálya 2024-es bezárása után ideiglenesen a Barry Expo Centerben rendezik a versenyeket. USTA hivatalos besorolás: fél mérföldes pálya (805 m). Cím: 1350 M-37 Hwy, Hastings, MI 49058."},
        {"name":"Oak Grove Racing, Gaming & Hotel","slug":"oak-grove-racing-gaming-hotel","city":"Oak Grove, KY","region":"KY","lat":36.6586,"lng":-87.4393,"founded":null,"status":"active","length":1006,"direction":"left","org":"Kentucky Downs / Oak Grove","ownSite":"https://www.oakgrovegaming.com/racing","operatorSite":null,"operatorName":null,"note":"Kentucky-Tennessee határ menti, kaszinóval egybeépített pálya. USTA hivatalos besorolás: öt-nyolcad mérföldes pálya (1006 m). Cím: 777 Winners Way, Oak Grove, KY 42262."},
        {"name":"Ocean Downs","slug":"ocean-downs","city":"Berlin, MD","region":"MD","lat":38.3522,"lng":-75.1633,"founded":null,"status":"active","length":805,"direction":"left","org":"Ocean Downs Casino","ownSite":"https://www.oceandowns.com/racing/","operatorSite":null,"operatorName":null,"note":"Maryland tengerparti régiójának (Ocean City közelében) pályája; híres a szerdai \"$1 Wednesdays\" akciós versenynapjairól. USTA hivatalos besorolás: fél mérföldes pálya (805 m). Cím: 10218 Racetrack Rd, Berlin, MD 21811."},
        {"name":"Plainridge Park","slug":"plainridge-park","city":"Plainville, MA","region":"MA","lat":42.0322,"lng":-71.3044,"founded":null,"status":"active","length":1006,"direction":"left","org":"Penn Entertainment","ownSite":"http://www.plainridgeparkcasino.com/racing","operatorSite":null,"operatorName":null,"note":"Massachusetts állam egyetlen aktív ügetőpályája. USTA hivatalos besorolás: öt-nyolcad mérföldes pálya (1006 m). Cím: 301 Washington St, Plainville, MA 02762."},
        {"name":"The Red Mile","slug":"the-red-mile","city":"Lexington, KY","region":"KY","lat":38.0426,"lng":-84.5198,"founded":1875,"status":"active","length":1609,"direction":"left","org":"Red Mile Gaming & Racing","ownSite":"http://www.redmileracing.com/","operatorSite":null,"operatorName":null,"note":"1875 óta működik; a világ egyik leggyorsabb, \"mile\" méretű pályája, számos ügető-világrekord született itt","nagyversenyek":["Kentucky Futurity"]},
        {"name":"Rosecroft Raceway","slug":"rosecroft-raceway","city":"Fort Washington, MD","region":"MD","lat":38.7969,"lng":-76.9625,"founded":1949,"status":"active","length":1006,"direction":"left","org":"Rosecroft Raceway","ownSite":"http://www.rosecroft.com","operatorSite":null,"operatorName":null,"note":"Washington D.C. közelében; 1949 óta működő pálya. USTA hivatalos besorolás: öt-nyolcad mérföldes pálya (1006 m). Cím: 6336 Rosecroft Dr, Fort Washington, MD 20744."},
        {"name":"Running Aces Casino, Hotel & Racetrack","slug":"running-aces-casino-hotel-racetrack","city":"Columbus, MN","region":"MN","lat":45.2447,"lng":-93.0339,"founded":null,"status":"active","length":1006,"direction":"left","org":"Running Aces","ownSite":"https://runaces.com/racing/","operatorSite":null,"operatorName":null,"note":"Minnesota állam egyetlen aktív ügetőpályája; élő versenyek keddenként, csütörtökönként és vasárnaponként május-szeptember között. USTA hivatalos besorolás: öt-nyolcad mérföldes pálya (1006 m). Cím: 15201 Zurich St NE, Columbus, MN 55025."},
        {"name":"Saratoga Harness Racing","slug":"saratoga-harness-racing","city":"Saratoga Springs, NY","region":"NY","lat":43.062,"lng":-73.7742,"founded":null,"status":"active","length":805,"direction":"left","org":"Saratoga Casino Hotel","ownSite":"https://saratogacasino.com/racing/","operatorSite":null,"operatorName":null,"note":"A híres Saratoga Springs galoppváros ügető-testvérpályája. USTA hivatalos besorolás: fél mérföldes pálya (805 m). Cím: 342 Jefferson St, Saratoga Springs, NY 12866."},
        {"name":"Eldorado Gaming Scioto Downs","slug":"eldorado-gaming-scioto-downs","city":"Columbus, OH","region":"OH","lat":39.8395,"lng":-82.9974,"founded":null,"status":"active","length":1006,"direction":"left","org":"Caesars Entertainment","ownSite":"https://www.caesars.com/scioto-downs/racing","operatorSite":null,"operatorName":null,"note":"Ohio állam fővárosának ügetőpályája. Öt-nyolcad mérföldes pálya, kiemelkedő minőségű futófelülettel és megdöntött kanyarokkal. USTA hivatalos besorolás: öt-nyolcad mérföldes pálya (1006 m). Cím: 6000 S High St, Columbus, OH 43207."},
        {"name":"Shenandoah Downs","slug":"shenandoah-downs","city":"Woodstock, VA","region":"VA","lat":38.8732,"lng":-78.523,"founded":null,"status":"active","length":805,"direction":"left","org":"Shenandoah County Fairgrounds","ownSite":null,"operatorSite":"https://www.ustrotting.com/track-information/","operatorName":"USTA – pályainformációk","note":"Virginia állam vidéki hangulatú, vásártéri pályája. USTA hivatalos besorolás: fél mérföldes pálya (805 m). Cím: 300 Fairground Rd, Woodstock, VA 22664. TÉVES RIASZTÁS-VÉDELEM (2026-08): a havi ellenőrzés 75,6 km eltérést jelez a Wikidata Q7494164 alapján – ez TÉVEDÉS, mert az a Q-azonosító a NYUGAT-VIRGINIAI, Charles Town melletti, 1976-ban bezárt AZONOS NEVŰ pályára vonatkozik. A miénk a virginiai Woodstockban lévő, 2016-ban indult, ma is aktív pálya (Shenandoah County Fairgrounds, 300 Fairground Rd, Woodstock, VA 22664). A mi koordinátánk HELYES, ne módosítsd."},
        {"name":"Tioga Downs","slug":"tioga-downs","city":"Nichols, NY","region":"NY","lat":42.024,"lng":-76.4131,"founded":null,"status":"active","length":1006,"direction":"left","org":"Tioga Downs Casino Resort","ownSite":"https://tiogadowns.com/racing/","operatorSite":null,"operatorName":null,"note":"New York állam déli részének kaszinó-integrált pályája. USTA hivatalos besorolás: öt-nyolcad mérföldes pálya (1006 m). Cím: 2384 West River Rd, Nichols, NY 13812."},
        {"name":"Vernon Downs","slug":"vernon-downs","city":"Vernon, NY","region":"NY","lat":43.0668,"lng":-75.528,"founded":1953,"status":"active","length":1408,"direction":"left","org":"American Racing & Entertainment LLC (Jeff Gural)","ownSite":"https://vernondowns.com/racing/","operatorSite":null,"operatorName":null,"note":"ELLENŐRZVE (2026): AKTÍV. A 2026-os szezon nyitva (péntek-szombat 17:05, július-augusztusban csütörtök is); eredmények június végéig igazolva. 1953-ban nyílt; 2004-ben csődbe ment és bezárt, 2006-ban Jeff Gural vásárolta meg és újraindította. 2025-ben a 72. szezonját zárta. 7/8 mérföldes pályája New York állam legjobb versenyfelületének tartják. Kiemelt futamok: Zweig Memorial Trot, Empire Breeders Classic. MEGJEGYZÉS: a pálya visszatérően pénzügyi nehézségekkel küzd (2023-ban WARN-bejelentés 250 fő elbocsátásáról, adókedvezmény-vitával), de a bezárás nem valósult meg. USTA hivatalos besorolás: hét-nyolcad mérföldes pálya (1408 m). Cím: 4229 Stahlman Rd, Vernon, NY 13476."},
        {"name":"Yonkers Raceway (Empire City)","slug":"yonkers-raceway-empire-city","city":"Yonkers, NY","region":"NY","lat":40.9195,"lng":-73.865,"founded":1899,"status":"active","length":805,"direction":"left","org":"MGM Resorts / Empire City Casino","ownSite":"https://empirecitycasino.mgmresorts.com/en/racing.html","operatorSite":null,"operatorName":null,"note":"Amerika legrégebbi, folyamatosan üzemelő versenypályája (1899 óta) egyes források szerint; New York City közvetlen közelében. Fél mérföldes bullring-pálya – az 1899-ben alapított Empire City Race Track utódja. A szűk kanyarok miatt a rajthely és a hajtó szerepe kiemelten fontos. USTA hivatalos besorolás: fél mérföldes pálya (805 m). Cím: 810 Yonkers Ave, Yonkers, NY 10704.","nagyversenyek":["Yonkers Trot"]},
        {"name":"Cal Expo","slug":"cal-expo","city":"Sacramento, CA","region":"CA","lat":38.595337,"lng":-121.43423,"founded":null,"status":"closed","length":null,"direction":"left","org":null,"ownSite":null,"operatorSite":null,"operatorName":null,"note":"HIBAJAVÍTÁS: korábban tévesen \"active\"-ként vettük fel egy elavult USTA-jegyzék alapján. VALÓJÁBAN: az ügetőverseny 2025. május 2-án véglegesen megszűnt itt – a Cal Expo Igazgatótanácsa felmondta a bérleti szerződést a Watch and Wager LLC üzemeltetővel (emelkedő üzemeltetési költségek, csökkenő lóállomány, az észak-kaliforniai élő versenyzés visszaszorulása miatt). Az utolsó versenynap után a helyszín California legrégebbi (54 éves) ügetőpályájaként zárt be; a terület továbbra is otthont ad a California State Fairnek és más rendezvényeknek. Az ügetőverseny Kaliforniában azóta a Big Fresno Fair helyszínére költözött. Forrás: Cal Expo hivatalos közlemény (2025.04.25.), CBS News, Harness Racing Update (2025.05.02.)"},
        {"name":"Big Fresno Fair (Fresno Fairgrounds)","slug":"big-fresno-fair-fresno-fairgrounds","city":"Fresno, CA","region":"CA","lat":36.7318,"lng":-119.7486,"founded":null,"status":"active","length":1609,"direction":"left","org":"Watch and Wager, LLC","ownSite":"https://www.fresnofair.com/","operatorSite":"https://www.harnessracing.com/","operatorName":"USTA","note":"Kalifornia jelenleg EGYETLEN engedélyezett ügetőhelyszíne – a Cal Expo (Sacramento) 2025. május 2-i bezárása után a California Horse Racing Board a Big Fresno Fairnek (Brian I. Tatarian Grandstand) ítélte oda a versenynapokat. A Watch and Wager LLC (ugyanaz az üzemeltető, mint korábban Cal Expo-nál) kétéves bérleti szerződést kötött; az első szezon 2026. november/december–2027. május között zajlik, hétvégi (szombat-vasárnap) versenynapokkal – ez az első ügetőverseny Fresnóban több mint 100 éve. Egy mérföldes pálya (galopp/negyedmérföldes lovasversenyekre épült, korábban nem rendeztek itt ügetőt). Koordináta forrása: Wikidata Q106512783 + Tripomatic (~0,2 km-en belül egyeznek). Pálya forrása: U.S. Trotting News (2025.11.19.), The Business Journal (2026.01.23.), SJV Sun (2026.01.23.)"},
        {"name":"Indiana State Fairgrounds","slug":"indiana-state-fairgrounds","city":"Indianapolis, IN","region":"IN","lat":39.8284106,"lng":-86.1335306,"founded":null,"status":"active","length":null,"direction":"left","org":null,"ownSite":null,"operatorSite":"https://www.harnessracing.com/","operatorName":"USTA","note":"Vásári pálya (fair track), szezonális működéssel. Koordináta forrása: Nominatim (postai cím) + Wikipédia (en) – Indiana State Fair. Pálya forrása: USTA hivatalos pályajegyzék (harnessracing.com/find-a-track), 2026-07"},
        {"name":"Illinois State Fairgrounds","slug":"illinois-state-fairgrounds","city":"Springfield, IL","region":"IL","lat":39.834495,"lng":-89.6425469,"founded":null,"status":"active","length":null,"direction":"left","org":null,"ownSite":null,"operatorSite":"https://www.harnessracing.com/","operatorName":"USTA","note":"Vásári pálya (fair track), szezonális működéssel. Koordináta forrása: Nominatim (postai cím) + Wikidata Q5999743. Pálya forrása: USTA hivatalos pályajegyzék (harnessracing.com/find-a-track), 2026-07"},
        {"name":"Freehold Raceway","slug":"freehold-raceway","city":"Freehold, NJ","region":"NJ","lat":40.2567711,"lng":-74.2879992,"founded":null,"status":"closed","length":805,"direction":"left","org":null,"ownSite":null,"operatorSite":null,"operatorName":null,"note":"BEZÁRT: az utolsó versenynap 2024. december 28-án volt, 170 év után. Az USA legrégebbi versenypályája volt (1854). A területre bevásárló- és lakóövezet készül. Koordináta forrása: Nominatim (postai cím) + Wikidata Q5500913 + OpenStreetMap (Nominatim) + Wikipédia (en) – Freehold Raceway + GeoNames (5098286). Pálya forrása: USTA hivatalos pályajegyzék (harnessracing.com/find-a-track), 2026-07 + sajtóbeszámolók (2024.12.)"},
    ],
    CAN: [
        {"name":"Woodbine Mohawk Park","slug":"woodbine-mohawk-park","city":"Campbellville, ON","region":"ON","lat":43.4966,"lng":-80.0006,"founded":null,"status":"active","length":1408,"direction":"left","org":"Woodbine Entertainment Group","ownSite":"https://woodbine.com/mohawk/","operatorSite":null,"operatorName":null,"note":"Kanada vezető ügetőpályája; itt rendezik a Canadian Trotting Classic-ot (1976 óta) és a Canadian Pacing Derby-t, valamint a Mohawk Million-t. Elements Casino Mohawk kaszinóval egybeépítve. USTA hivatalos besorolás: hét-nyolcad mérföldes pálya (1408 m).","nagyversenyek":["Maple Leaf Trot","Canadian Trotting Classic","North America Cup","Confederation Cup"]},
        {"name":"The Raceway at Western Fair District","slug":"the-raceway-at-western-fair-district","city":"London, ON","region":"ON","lat":42.99,"lng":-81.2187,"founded":null,"status":"active","length":805,"direction":"left","org":"Western Fair District","ownSite":"http://www.westernfairdistrict.com/gaming/raceway","operatorSite":null,"operatorName":null,"note":"Ontario délnyugati részének vezető ügetőpályája; a Camluck Classic helyszíne. USTA hivatalos besorolás: fél mérföldes pálya (805 m)."},
        {"name":"Flamboro Downs","slug":"flamboro-downs","city":"Dundas (Hamilton), ON","region":"ON","lat":43.3001,"lng":-80.0258,"founded":null,"status":"active","length":805,"direction":"left","org":"Great Canadian Entertainment","ownSite":"http://www.flamborodowns.com","operatorSite":null,"operatorName":null,"note":"Hamilton közelében, kaszinóval egybeépítve. USTA hivatalos besorolás: fél mérföldes pálya (805 m). KOORDINÁTA-JAVÍTÁS (2026-08): a korábbi 43.3101, -80.0769 érték 4,3 km-rel nyugatra mutatott. A helyes pozíció a 967 Highway 5 W, Dundas cím alapján 43.3001, -80.0258 – megerősítve Overpass/OSM + Nominatim + térképes helyadat egyezésével."},
        {"name":"Georgian Downs","slug":"georgian-downs","city":"Innisfil, ON","region":"ON","lat":44.2924,"lng":-79.6871,"founded":null,"status":"active","length":1006,"direction":"left","org":"Great Canadian Entertainment","ownSite":"http://www.georgiandowns.com/","operatorSite":null,"operatorName":null,"note":"Nyári szezonban keddi és vasárnapi versenynapokkal; a 400-as autópálya mellett. Öt-nyolcad mérföldes pálya (5/8 mile). Forrás: Standardbred Canada hivatalos pályakönyvtár, 2026-08"},
        {"name":"Grand River Raceway","slug":"grand-river-raceway","city":"Elora, ON","region":"ON","lat":43.6739,"lng":-80.4317,"founded":null,"status":"active","length":1006,"direction":"left","org":"Grand River Agricultural Society","ownSite":"https://grandriverraceway.com/","operatorSite":null,"operatorName":null,"note":"Modern, akadálymentes létesítmény kaszinóval; ingyenes belépéssel. Öt-nyolcad mérföldes pálya (5/8 mile). Forrás: Standardbred Canada hivatalos pályakönyvtár, 2026-08"},
        {"name":"Hanover Raceway","slug":"hanover-raceway","city":"Hanover, ON","region":"ON","lat":44.1458,"lng":-81.027,"founded":null,"status":"active","length":805,"direction":"left","org":"Hanover Raceway","ownSite":"http://www.hanoverraceway.com/","operatorSite":null,"operatorName":null,"note":"Kisvárosi, családias hangulatú pálya kaszinóval és étteremmel. Fél mérföldes pálya (1/2 mile). Forrás: Standardbred Canada hivatalos pályakönyvtár, 2026-08"},
        {"name":"Clinton Raceway","slug":"clinton-raceway","city":"Clinton, ON","region":"ON","lat":43.6201,"lng":-81.5366,"founded":null,"status":"active","length":805,"direction":"left","org":"Clinton Raceway","ownSite":"http://www.clintonraceway.com","operatorSite":null,"operatorName":null,"note":"2026-ban itt rendezték a Nemzeti Hajtóbajnokságot (National Driving Championship); vasárnapi versenynapok, a pálya belsejében két baseball-pálya. Fél mérföldes pálya (1/2 mile). Forrás: Standardbred Canada hivatalos pályakönyvtár, 2026-08"},
        {"name":"Dresden Raceway","slug":"dresden-raceway","city":"Dresden, ON","region":"ON","lat":42.5818,"lng":-82.183,"founded":null,"status":"active","length":805,"direction":"left","org":"Dresden Raceway","ownSite":"http://dresden-raceway.ca/","operatorSite":null,"operatorName":null,"note":"Kis, barátságos vidéki pálya vasárnapi versenynapokkal. Fél mérföldes pálya (1/2 mile). Forrás: Standardbred Canada hivatalos pályakönyvtár, 2026-08"},
        {"name":"Kawartha Downs","slug":"kawartha-downs","city":"Cavan-Monaghan (Peterborough), ON","region":"ON","lat":44.208,"lng":-78.3935,"founded":null,"status":"active","length":1006,"direction":"left","org":"Kawartha Downs","ownSite":"https://www.kawarthadowns.com/events/harness-racing","operatorSite":null,"operatorName":null,"note":"Szombat esti versenynapok nyáron; egyéb rendezvényeknek (autókiállítás, tacskóverseny) is otthont ad. Öt-nyolcad mérföldes pálya (5/8 mile). Forrás: Standardbred Canada hivatalos pályakönyvtár, 2026-08"},
        {"name":"Leamington Raceway","slug":"leamington-raceway","city":"Leamington, ON","region":"ON","lat":42.0598,"lng":-82.5961,"founded":null,"status":"active","length":805,"direction":"left","org":"Leamington Raceway","ownSite":"http://www.lakeshorehorseraceway.com/","operatorSite":null,"operatorName":null,"note":"Vasárnapi, családbarát versenynapok. USTA hivatalos besorolás: fél mérföldes pálya (805 m)."},
        {"name":"Hiawatha Horse Park","slug":"hiawatha-horse-park","city":"Sarnia, ON","region":"ON","lat":42.9874,"lng":-82.3272,"founded":null,"status":"active","length":1006,"direction":"left","org":"Hiawatha Horse Park","ownSite":"http://hiawathahorsepark.ca/","operatorSite":null,"operatorName":null,"note":"Heti egy versenynap; golf-driving range is működik a területen. USTA hivatalos besorolás: öt-nyolcad mérföldes pálya (1006 m)."},
        {"name":"Rideau Carleton Raceway","slug":"rideau-carleton-raceway","city":"Ottawa, ON","region":"ON","lat":45.2951,"lng":-75.6058,"founded":1962,"status":"closed","length":1006,"direction":"left","org":"Hard Rock International (51%) / Rideau Carleton Raceway Holdings (49%)","ownSite":"http://www.rcr.net/","operatorSite":null,"operatorName":null,"note":"1962. szeptember 1-jén nyílt, 5500 fős kapacitással; a Frank Ryan Memorial Trot és a Des Smith Classic Pace otthona volt. STÁTUSZ: 2026 márciusában véglegesen bezárt – a helyszín ma Hard Rock Hotel & Casino Ottawa néven működik tovább, lóverseny nélkül. USTA hivatalos besorolás: öt-nyolcad mérföldes pálya (1006 m)."},
        {"name":"Hippodrome 3R","slug":"hippodrome-3r","city":"Trois-Rivières, QC","region":"QC","lat":46.3453,"lng":-72.5595,"founded":null,"status":"active","length":null,"direction":"left","org":"Hippodrome 3R","ownSite":"https://hippodrome3r.ca/","operatorSite":null,"operatorName":null,"note":"Québec tartomány EGYETLEN megmaradt versenypályája, egyben a legrégebbi is; a Coupe de l'Avenir helyszíne. A montreali, gatineau-i és québec-városi hippodromok mind bezártak","nagyversenyek":["Prix d'Été"]},
        {"name":"Century Downs Racetrack and Casino","slug":"century-downs-racetrack-and-casino","city":"Rocky View County (Calgary), AB","region":"AB","lat":51.2014,"lng":-113.9806,"founded":null,"status":"active","length":1106,"direction":"left","org":"Century Casinos","ownSite":"https://www.cnty.com/centurydowns","operatorSite":null,"operatorName":null,"note":"Calgary közelében; Alberta tartomány egyik vezető pályája. 11/16 mérföldes pálya (ritka méret). Forrás: Standardbred Canada hivatalos pályakönyvtár, 2026-08"},
        {"name":"Century Mile Racetrack and Casino","slug":"century-mile-racetrack-and-casino","city":"Edmonton, AB","region":"AB","lat":53.3146,"lng":-113.5601,"founded":null,"status":"active","length":1609,"direction":"left","org":"Century Casinos","ownSite":"https://www.cnty.com/centurymile","operatorSite":null,"operatorName":null,"note":"Egy mérföldes pálya az edmontoni repülőtér mellett; a korábbi Northlands Park utódja"},
        {"name":"The Track on 2","slug":"the-track-on-2","city":"Lacombe County, AB","region":"AB","lat":52.4522,"lng":-113.7929,"founded":null,"status":"active","length":1609,"direction":"left","org":"Alberta Standardbred Horse Association (ASHA)","ownSite":"https://www.thetrackon2.com","operatorSite":null,"operatorName":null,"note":"Egy mérföldes közép-alberta-i pálya; tavaszi és nyári versenyszezonnal"},
        {"name":"Fraser Downs (Elements Casino Surrey)","slug":"fraser-downs-elements-casino-surrey","city":"Surrey, BC","region":"BC","lat":49.1123,"lng":-122.7293,"founded":1976,"status":"closed","length":null,"direction":"left","org":"Great Canadian Entertainment","ownSite":null,"operatorSite":"https://standardbredcanada.ca/content/links-racetracks.html","operatorName":"Standardbred Canada – pályalinkek","note":"British Columbia egyetlen ügetőpályája volt, 1976 óta. STÁTUSZ: 2025. augusztus 15-én a Great Canadian Entertainment azonnali hatállyal bezárta a pályát, az istállókat és a háttérlétesítményt; a versenypálya burkolatát felszedték. Az Elements Casino Surrey és a lelátó továbbra is nyitva. A terület a Cloverdale Fairgrounds átépítési tervének része. Forrás: Standardbred Canada, CBC News (2025.08.)"},
        {"name":"Marquis Downs","slug":"marquis-downs","city":"Saskatoon, SK","region":"SK","lat":52.0941,"lng":-106.6779,"founded":null,"status":"closed","length":null,"direction":"left","org":"Prairieland Park","ownSite":null,"operatorSite":"https://standardbredcanada.ca/content/links-racetracks.html","operatorName":"Standardbred Canada – pályalinkek","note":"STÁTUSZ: 2021 óta nincs lóverseny a helyszínen – a területet átalakították, ma a Saskatoon-i labdarúgó-stadion (Nutrien Park) áll rajta. A Standardbred Canada nyilvántartásában még szerepel történeti rekordok miatt"},
        {"name":"Yorkton Exhibition","slug":"yorkton-exhibition","city":"Yorkton, SK","region":"SK","lat":51.2109,"lng":-102.4902,"founded":null,"status":"active","length":null,"direction":"left","org":"Yorkton Exhibition Association","ownSite":null,"operatorSite":"https://standardbredcanada.ca/content/links-racetracks.html","operatorName":"Standardbred Canada – pályalinkek","note":"Vásártéri pálya; chuckwagon- és szekérversenyek is zajlanak itt"},
        {"name":"The Loop","slug":"the-loop","city":"Winnipeg, MB","region":"MB","lat":49.889,"lng":-97.3326,"founded":2023,"status":"active","length":805,"direction":"left","org":"Manitoba Standardbred","ownSite":null,"operatorSite":"https://standardbredcanada.ca/content/links-racetracks.html","operatorName":"Standardbred Canada – pályalinkek","note":"Manitoba tartomány egyetlen ügetőpályája; 2023-ban nyílt a winnipegi Red River Exhibition Park (3977 Portage Ave) területén. Fél mérföldes pálya a Standardbred Canada besorolása szerint. Koordináta forrása: Wikipédia (en) – Red River Exhibition (49.8861, -97.3272) + OpenStreetMap (Nominatim) (49.8919, -97.3379) – a két forrás ~1 km-en belül egyezik, a park mérete (480 acre) miatt elfogadható eltérés. Pálya forrása: Standardbred Canada pályalista, 2026-08 (postai cím: 3977 Portage Ave, Winnipeg, MB R3K 2E8)"},
        {"name":"Red Shores Racetrack & Casino","slug":"red-shores-racetrack-casino","city":"Charlottetown, PE","region":"PE","lat":46.246111,"lng":-63.115,"founded":null,"status":"active","length":805,"direction":"left","org":"Red Shores","ownSite":"http://www.redshores.ca","operatorSite":null,"operatorName":null,"note":"Prince Edward Island fő pályája; a P.E.I. Free-For-All Series és a Gold Cup & Saucer otthona. Fél mérföldes pálya (1/2 mile), hivatalos neve a szövetségi listában \"Charlottetown Driving Park\". Forrás: Standardbred Canada hivatalos pályakönyvtár, 2026-08 | ÖSSZEVONVA (2026-11-27): a \"Charlottetown Driving Park\" néven vezetett második rekord ugyanezt a helyszínt fedte, 156 méterre tárolt koordinátával – kivéve a gyűjtőlistára. Az ott tárolt, JOBBAN HIVATKOZOTT koordinátát vettük át: az OpenStreetMap (46.24615 / -63.11512) és az angol Wikipedia (46.24611 / -63.11500) néhány méteren belül egyezik. Az USTA hivatalos besorolása szerint fél mérföldes pálya (805 m), és az USTA parimutuel-jelentése tartalmazza.","nagyversenyek":["Gold Cup & Saucer"]},
        {"name":"Red Shores Summerside Raceway","slug":"red-shores-summerside-raceway","city":"Summerside, PE","region":"PE","lat":46.3998,"lng":-63.7996,"founded":null,"status":"active","length":805,"direction":"left","org":"Red Shores","ownSite":"http://www.redshores.ca","operatorSite":null,"operatorName":null,"note":"A Red Shores hálózat második pályája PEI-n, sportkomplexummal egybeépítve. Fél mérföldes pálya (1/2 mile), hivatalos neve a szövetségi listában \"Summerside Raceway\". Forrás: Standardbred Canada hivatalos pályakönyvtár, 2026-08"},
        {"name":"Truro Raceway","slug":"truro-raceway","city":"Truro, NS","region":"NS","lat":45.3764,"lng":-63.27,"founded":null,"status":"active","length":805,"direction":"left","org":"Truro Raceway","ownSite":"http://www.truroraceway.ca/","operatorSite":null,"operatorName":null,"note":"Nova Scotia vezető ügetőpályája; a lelátót és az éttermet nemrég teljesen felújították. Fél mérföldes pálya (1/2 mile). Forrás: Standardbred Canada hivatalos pályakönyvtár, 2026-08"},
        {"name":"Inverness Raceway","slug":"inverness-raceway","city":"Inverness, NS","region":"NS","lat":46.2271,"lng":-61.3007,"founded":null,"status":"active","length":805,"direction":"left","org":"Inverness Raceway","ownSite":null,"operatorSite":"https://standardbredcanada.ca/content/links-racetracks.html","operatorName":"Standardbred Canada – pályalinkek","note":"Cape Breton-szigeti pálya; az Atlantic Sires Stakes (ATSS) egyik állomása, kiváló közösségi hangulattal. USTA hivatalos besorolás: fél mérföldes pálya (805 m)."},
        {"name":"Northside Downs","slug":"northside-downs","city":"North Sydney, NS","region":"NS","lat":46.2094,"lng":-60.2692,"founded":null,"status":"active","length":805,"direction":"left","org":"Northside Downs","ownSite":null,"operatorSite":"https://standardbredcanada.ca/content/links-racetracks.html","operatorName":"Standardbred Canada – pályalinkek","note":"Cape Breton-sziget másik pályája; ingyenes belépéssel, családias hangulattal. Fél mérföldes pálya (1/2 mile). Forrás: Standardbred Canada hivatalos pályakönyvtár, 2026-08"},
        {"name":"Exhibition Park Raceway","slug":"exhibition-park-raceway","city":"Saint John, NB","region":"NB","lat":45.3134,"lng":-66.0203,"founded":null,"status":"active","length":null,"direction":"left","org":"Exhibition Park","ownSite":null,"operatorSite":"https://standardbredcanada.ca/content/links-racetracks.html","operatorName":"Standardbred Canada – pályalinkek","note":"New Brunswick tartomány pályája a Saint John-i vásártéren"},
        {"name":"Fredericton Raceway","slug":"fredericton-raceway","city":"Fredericton, NB","region":"NB","lat":45.9608,"lng":-66.6564,"founded":null,"status":"active","length":null,"direction":"left","org":"Fredericton Raceway","ownSite":null,"operatorSite":"https://standardbredcanada.ca/content/links-racetracks.html","operatorName":"Standardbred Canada – pályalinkek","note":"New Brunswick tartomány fővárosának ügetőpályája"},
        {"name":"Woodstock Connell Park","slug":"woodstock-connell-park","city":"Woodstock, NB","region":"NB","lat":46.162,"lng":-67.588,"founded":null,"status":"active","length":805,"direction":"left","org":null,"ownSite":null,"operatorSite":"https://standardbredcanada.ca/content/links-racetracks.html","operatorName":"Standardbred Canada – pályalinkek","note":"FIGYELEM: két Woodstock nevű pálya létezik – az ontariói inaktív/régi, ez az új-brunswicki aktív. Fél mérföldes pálya a Standardbred Canada besorolása szerint. Koordináta forrása: Wikipédia (en) – Woodstock High School, 144 Connell Park Rd (46.16267, -67.58731) + woodstocknb.ca – kemping, 120 Connell Park Rd (46.16141, -67.58864); a két cím körbeveszi a pálya 141-es címét, ~0,17 km-en belül egyeznek. Pálya forrása: Standardbred Canada pályalista, 2026-08 (postai cím: 141 Connell Park Road, Woodstock, NB, E7M 1M5)"},
        {"name":"St. John's Racing & Entertainment Centre","slug":"st-john-s-racing-entertainment-centre","city":"Goulds (St. John's), NL","region":"NL","lat":47.446,"lng":-52.7643,"founded":null,"status":"closed","length":null,"direction":"left","org":"korábbi üzemeltető: St. John's Racing & Entertainment Centre Inc.","ownSite":null,"operatorSite":"https://standardbredcanada.ca/content/links-racetracks.html","operatorName":"Standardbred Canada – pályalinkek","note":"ELLENŐRZVE (több forrás): VÉGLEGESEN BEZÁRT. Newfoundland tartomány egyetlen versenypályája volt. Kronológia: 2015. december 31-én bejelentették, hogy 2016-ban nem lesz sem élő, sem szimulcast fogadás; 2016 júniusában a lótulajdonosok kilakoltatási értesítést kaptak, az istállókat júliusban bezárták. Brett Whelan igazgató a CBC-nek: \"Az ökonómia a fő ok... be kellett zárnunk, mert a lóállomány az előző év egyötödére csökkent.\" A tartományi képviselőház ezt követően hatályon kívül helyezte az Atlantic Provinces Harness Racing Commission Actet. MEGJEGYZÉS: a Standardbred Canada pályalistájában elavult bejegyzésként még szerepel"},
        {"name":"Greenwood Raceway","slug":"greenwood-raceway","city":"Toronto, ON","region":"ON","lat":43.66627,"lng":-79.313036,"founded":1874,"status":"historical","length":1006,"direction":"left","org":null,"ownSite":null,"operatorSite":"https://standardbredcanada.ca/","operatorName":"Standardbred Canada","note":"MEGSZŰNT ÉS LEBONTOTT TORONTÓI PÁLYA. Eredeti neve Woodbine Race Course; az ügetőmeetingek idején hívták Greenwoodnak. 1874-ben nyílt a Queen Street East és a Kingston Road találkozásánál, az Ontario-tó partján, és 1993 végén zárt be. 1994-ben a galopp és az ügető is az etobicoke-i Woodbine Racetrackre költözött. PÁLYAADAT: az ügetőpálya 5 furlong (kb. 1006 m), KŐZÚZALÉK borítású, és a galopp-pályán BELÜL épült; a galopp-pálya 6 furlong (1207 m) volt. KIEMELT VERSENYEK: a felsorolt öt nagyverseny közül több ma a Woodbine Mohawk Parkban fut – ezért mindkét pálya meg van jelölve. A HELYSZÍN MA: a lelátót lebontották; a déli felén a Woodbine Park van, az északi felét 2016-ban a Live Nation vette meg koncerthelyszínnek. Ezért „historical” és nem „closed”: a pálya fizikailag megszűnt. KOORDINÁTA: két független forrás egyetért – Wikidata Q5605061 (43.66627, -79.31304) és az angol Wikipédia (43.66667, -79.31167).","nagyversenyek":["Canadian Pacing Derby","North America Cup","Fan Hanover Stakes","Maple Leaf Trot","Canadian Trotting Classic"]},
        {"name":"Thorncliffe Park Raceway","slug":"thorncliffe-park-raceway","city":"Toronto, ON","region":"ON","lat":43.703,"lng":-79.347,"founded":1917,"status":"historical","length":null,"direction":"left","org":null,"ownSite":null,"operatorSite":"https://standardbredcanada.ca/","operatorName":"Standardbred Canada","note":"MEGSZŰNT ÉS LEBONTOTT TORONTÓI PÁLYA. 1917. július 21-én nyílt, a Millwood Roadtól keletre és az Eglinton Avenue Easttől délre. A galopp 1952. június 23-án, az ÜGETŐ 1953. augusztus 12-én ért véget. SZEREPE: ez a pálya élesztette újra a torontói ügetősportot; alapítója, Robert T. Davies maga is ügetőlovakat futtatott. A HELYSZÍN MA: a kb. 400 holdas területet 1954-ben Leaside bekebelezte, a pályát lebontották, és a helyén épült fel a Thorncliffe Park városrész. Az utcanevek – Thorncliffe Park Drive, Grandstand Place, Milepost Place – máig őrzik a pálya emlékét. Ezért „historical”. EGY FORRÁSELTÉRÉS RÖGZÍTVE: az angol Wikipédia bevezetője szerint a pálya „1952-ig” működött, az infobox és a szövegtörzs viszont 1953. augusztus 12-t adja az ügető utolsó napjaként. Az utóbbit vettem, mert az ügető a mi szakágunk – a galopp valóban 1952-ben ért véget. KOORDINÁTA: két független forrás egyetért – Wikidata Q7796354 és az angol Wikipédia, mindkettő 43.70300, -79.34700."},
    ],
    AUS: [
        {"name":"Harold Park Paceway","slug":"harold-park-paceway","city":"Forest Lodge (Sydney), NSW","region":"NSW","lat":-33.87833,"lng":151.17833,"founded":1902,"status":"closed","length":805,"width":null,"finalStraight":null,"direction":"left","surface":null,"org":null,"ownSite":null,"operatorSite":"https://www.harness.org.au/","operatorName":"Harness Racing Australia","nagyversenyek":["Miracle Mile","Inter Dominion"],"note":"AZ AUSZTRÁL ÜGETŐSPORT EGYKORI KÖZPONTJA, Sydney belvárosának szélén. A pálya 1890-ben létesült, a klubot 1902. október 10-én jegyezték be, az első versenynap 1902. november 19. NEVEK: eredetileg Forest Lodge, 1904 körül Epping, majd 1929. március 21-től Harold Park – a behozott ügető, Childe Harold után, mert az Epping nevet összekeverték a sydney-i külvárossal. PÁLYA: fél mérföld (804,5 m), bár a kör a késői átépítésekig mindössze 739 m volt; 1995–96-ban a Johnstons Creek fölé bővítették. Versenytávok 1760, 2160, 2565 és alkalmanként 2965 m. Esti világítás 1949. október 1-jétől; agárverseny is futott rajta 1927 májusától 1987 decemberéig. NAGYVERSENYEK: a Miracle Mile 1967 és 2008 között itt futott – az utolsót 2008. november 28-án Divisive nyerte –, majd 2009-ben Menangle Parkba került. Inter Dominion-döntők, köztük az 1960. február 13-i (Caduceus, 50 346 néző) – a sorozat VÁNDORVERSENY, nem ehhez a pályához kötött: a 2025–2027-es döntők a brisbane-i Albion Parkban futnak, a legtöbb döntőt (15) pedig a perthi Gloucester Park rendezte. MEGSZŰNÉS: az utolsó versenynap 2010. december 17., a záró futamot Karloo Mick nyerte. A területet a Mirvac vette meg 185 millió dollárért (bejelentés 2010. december 10.) lakóparknak; a szomszédos Rozelle villamosremízben 2016 szeptemberében gasztro-központ nyílt. Az ügetősport a Club Menangle 1400 m-es pályájára költözött. STÁTUSZ: historical, mert a pálya fizikailag megszűnt – a helyén ma lakópark áll. Forrás: Wikipédia (Harold Park Paceway), 2026-11 | STÁTUSZ ÁTSOROLVA historical -> closed (2026-11-27, tulajdonosi szabály): a historical a 2010 ELŐTT megszűnt pályákat jelöli, és Harold Park UTOLSÓ VERSENYNAPJA 2010. DECEMBER 17. volt – a záró futamot Karloo Mick nyerte. Ez 2010-ben van, nem 2010 előtt, ezért a rekord a piros, bezárt kategóriába tartozik. Az, hogy a pályát lebontották és a Mirvac 185 millió dollárért lakóépítésre vásárolta meg a területet, a korábbi definíció szerint historical lett volna, de az új szabályban a lebontás nem számít, csak a dátum."},
        {"name":"Moonee Valley Racecourse (ügetőpálya)","slug":"moonee-valley-racecourse-ugeto","city":"Moonee Ponds (Melbourne), VIC","region":"VIC","lat":-37.766275,"lng":144.927945,"founded":null,"status":"closed","length":965,"width":null,"finalStraight":null,"direction":"left","surface":null,"org":null,"ownSite":null,"operatorSite":"https://www.harness.org.au/","operatorName":"Harness Racing Australia","nagyversenyek":["A.G. Hunter Cup","Victoria Trotters Derby"],"note":"KÉT KLASSZIKUS EGYKORI HELYSZÍNE: az A.G. Hunter Cup 1977 és 2010 között futott itt (onnan a meltoni Tabcorp Parkba került), a Victoria Trotters Derby pedig 1977 és 2000 között (ma Maryborough). Mindkettő korábban a Melbourne Showgroundson futott. | GALOPP-PÁLYA, AMELY ÉVTIZEDEKIG VICTORIA FŐ ÜGETŐPÁLYÁJA VOLT. A 965 m-es ügetőpálya a gyeppálya BELSEJÉBEN futott. Az esti ügetőverseny az 1970-es években került ide a Royal Melbourne Showgroundsról, és hosszú éveken át ez volt az állam nagyvárosi ügetőpályája. MEGSZŰNÉS: a szerződés 2010 februárjában járt le, és az események a meltoni Tabcorp Parkba költöztek, amely 2009 júliusában nyílt meg. STÁTUSZ: closed és nem historical – a versenypálya LÉTEZIK és működik, csak ügetőverseny nincs rajta. Ugyanaz a logika, mint a brit Musselburgh-nél vagy Wolverhamptonnál. KOORDINÁTA HIÁNYZIK: az elérhető források csak Moonee Ponds városrészt adják meg, pontos értéket nem – nem írok be kitalált koordinátát, ezért a pálya egyelőre nem jelenik meg a földgömbön. Forrás: Wikipédia (Harness racing in Australia) + Melbourne Wiki (Moonee Valley Racecourse), 2026-11 | KOORDINÁTA MEGOLDVA (2026-11-27): a 965 m-es ügetőpálya a Moonee Valley Racecourse GYEPPÁLYÁJÁNAK BELSEJÉBEN futott, ezért a versenypálya koordinátája egyben az ügetőpályáé is. A beírt pont a Moonee Valley Racing Club hivatalos helye (Gate 2/14 Feehan Avenue, Moonee Ponds VIC 3039), amit a Google Places race_course típussal hoz. Ez tehát NEM becslés: a két pálya fizikailag egy helyszín, csak az ügető a belső körön ment."},
        {"name":"Gold Coast Parklands","slug":"gold-coast-parklands","city":"Southport (Gold Coast), QLD","region":"QLD","lat":-27.9608,"lng":153.3869,"founded":1988,"status":"closed","length":null,"width":null,"finalStraight":null,"direction":"left","surface":null,"org":"Gold Coast Harness Racing Club","ownSite":null,"operatorSite":"https://www.harness.org.au/","operatorName":"Harness Racing Australia","nagyversenyek":null,"note":"A Gold Coast Harness Racing Club otthona a Smith Street és a Parklands Drive sarkán, Southportban. A komplexum 1988. december 7-én nyílt meg. MEGSZŰNÉS: 2013-ban zárt be; a Gold Coast Bulletin 2013 szeptemberében búcsúztatta az ügetőpályát. A megmaradt területet 2013. február 1-jén a 2018-as Nemzetközösségi Játékok sportolói falujának jelölték ki, és 2013 decemberében a Grocon nyerte el az építést. A Wikipédia szerint a klub 2016-ban még „in abeyance\" állapotban volt. STÁTUSZ: historical, mert a pálya helyén ma lakónegyed áll. A PONTOS ZÁRÓ DÁTUM NINCS MEG: a forrás csak az évet közli. KOORDINÁTA HIÁNYZIK: csak utcasarok ismert, pontos érték nem. Forrás: Wikipédia (Gold Coast Parklands; Harness racing in Australia), 2026-11 | KOORDINÁTA MEGOLDVA (2026-11-27): a pálya helyén ma a SMITH COLLECTIVE nevű lakónegyed áll, ami a 2018-as Nemzetközösségi Játékok sportolói falujából alakult – vagyis pontosan az a fejlesztés, amit 2013-ban a pálya területére jelöltek ki. A beírt pont ennek a fejlesztésnek a középpontja (Village Boulevard / Nexus Way / Stanley Lane, Southport QLD 4215), ami illeszkedik a jegyzetben rögzített Smith Street és Parklands Drive sarokhoz. FENNTARTÁS: a pálya LEBONTVA, pontos nyomvonala nincs meg, ezért ez a terület középpontja, nem a célegyenes pontja. Történelmi rekordnál ez elfogadható, de aktív pályánál nem lenne. | STÁTUSZ ÁTSOROLVA historical -> closed (2026-11-27, tulajdonosi szabály): a megszűnés 2013-ban történt, vagyis 2010 UTÁN, ezért a rekord a piros, bezárt kategóriába tartozik. A korábbi indoklás – hogy a pálya helyén ma lakónegyed áll – az új szabályban nem számít: kizárólag a dátum dönt."},
        {"name":"Melton Entertainment Park (Tabcorp Park)","slug":"melton-entertainment-park-tabcorp-park","city":"Melton, VIC","region":"VIC","lat":-37.6969,"lng":144.5989,"founded":2009,"status":"active","length":1000,"finalStraight":205,"direction":"left","surface":"homok","org":"Harness Racing Victoria","ownSite":"https://meltonentertainmentpark.com.au/racing-overview/","operatorSite":"https://www.harness.org.au/","operatorName":"Harness Racing Australia","note":"Victoria állam fő pályája, 2009. július 5-én nyílt meg, felváltva a korábbi Moonee Valley-i pályát. Éttermekkel, szállodával és konferenciaközponttal; az A G Hunter Cup és a Victoria Cup otthona","nagyversenyek":["A.G. Hunter Cup","Great Southern Star"]},
        {"name":"Club Menangle (Menangle Park Paceway)","slug":"club-menangle-menangle-park-paceway","city":"Menangle Park, NSW","region":"NSW","lat":-34.1032,"lng":150.7446,"founded":1914,"status":"active","length":1400,"finalStraight":350,"direction":"left","surface":"homok","org":"NSW Harness Racing Club","ownSite":"https://www.clubmenangle.com.au/","operatorSite":"https://www.harness.org.au/","operatorName":"Harness Racing Australia","note":"INTER DOMINION: a vándorsorozat egyik helyszíne – a 2015-ös évben két döntőt rendeztek, a márciusit itt, a decemberit Perthben. | Új-Dél-Wales fő pályája; a Miracle Mile Pace otthona, Ausztrália egyik legrangosabb ügetőfutamáé. Az Australian Pacing Gold (APG) három tulajdonos klubjának egyike. 1914-ben GALOPP-pályaként nyílt; a NSW Harness Racing Club 1952-ben vásárolta meg, ügetőpályaként 1953. szeptember 26-án avatták. 2008-ban Tabcorp Parkként újranyitott, 2010-ben vette át a Harold Parktól Sydney fő ügetőpályájának szerepét.","nagyversenyek":["Miracle Mile","Inter Dominion"]},
        {"name":"Albion Park Raceway","slug":"albion-park-raceway","city":"Brisbane, QLD","region":"QLD","lat":-27.4393,"lng":153.0465,"status":"active","length":1019,"finalStraight":197,"direction":"left","surface":"homok","org":"Albion Park Harness Racing Club","ownSite":"https://www.aphrc.com.au","operatorSite":"https://www.harness.org.au/","operatorName":"Harness Racing Australia","note":"Queensland fő pályája; a Blacks A Fake Queensland Championship helyszíne. Az APG három tulajdonos klubjának egyike. INTER DOMINION: a sorozat NEM egy pályához kötött – az ausztrál államok és Új-Zéland között vándorol –, a 2025 és 2027 közötti döntőket viszont itt rendezik. Ezért szerepel a kiemelt versenyek között, és ezért szerepel a megszűnt Harold Parknál is, ahol a sorozat egykori döntőit futották. A legtöbb döntőt (15) a perthi Gloucester Park rendezte. Forrás: az ausztrál országtörténet, 2026-11","nagyversenyek":["Inter Dominion"]},
        {"name":"Gloucester Park","slug":"gloucester-park","city":"East Perth, WA","region":"WA","lat":-31.958,"lng":115.8811,"status":"active","length":804,"finalStraight":143,"direction":"left","surface":"kőzúzalék","org":"Gloucester Park Harness Racing","ownSite":"https://www.gloucesterpark.com.au/","operatorSite":"https://www.harness.org.au/","operatorName":"Harness Racing Australia","note":"INTER DOMINION: a sorozat vándorverseny, és ez a pálya rendezte a LEGTÖBB nagydöntőt – tizenötöt, többet minden más pályánál. Az első sorozatot is itt futották 1936-ban (Logan Derby, Jim Agnew hajtásával, kb. 2400 m-en), J. P. Stratton, a nyugat-ausztrál szövetség elnökének ötlete alapján. A 2015-es évben két döntő volt: márciusban Menangle, decemberben Perth. | Nyugat-Ausztrália fő pályája, Perth belvárosában; a West Australian Derby otthona. Keddi és pénteki versenynapokon ingyenes belépés, családbarát hangulattal","nagyversenyek":["Inter Dominion"]},
        {"name":"Globe Derby Park","slug":"globe-derby-park","city":"Adelaide, SA","region":"SA","lat":-34.7964,"lng":138.5914,"status":"active","length":846,"finalStraight":151,"direction":"left","surface":"homok","org":"South Australian Trotting Club","ownSite":"https://www.sahrc.com.au/home","operatorSite":"https://www.harness.org.au/","operatorName":"Harness Racing Australia","note":"Dél-Ausztrália fő ügetőpályája"},
        {"name":"Redcliffe Paceway","slug":"redcliffe-paceway","city":"Redcliffe, QLD","region":"QLD","lat":-27.2311,"lng":153.1072,"status":"active","length":833,"finalStraight":170,"direction":"left","surface":"kőzúzalék","org":"Redcliffe Harness Racing Club","ownSite":"https://redcliffehrc.com.au/","operatorSite":"https://www.harness.org.au/","operatorName":"Harness Racing Australia","note":"DUPLIKÁTUM-GYANÚ ELDÖNTVE (2026-11-27): a \"Redcliffe (Redcliffe Showgrounds)\" rekordunk hibás volt és kikerült a gyűjtőlistára. A szövetség (HRA) hivatalos pályaadatlapja EGYETLEN redcliffe-i pályát ír le, és annak adata pontosan ezé a rekordé: 833,13 m kör, 170,00 m célegyenes, zúzott kő, óramutató járásával ellentétes irány, Gomersall Street, Redcliffe QLD 4020. A másik rekord 600 m-t és homokot tartott nyilván, és a redcliffeshow.com oldalra hivatkozott, ami a mezőgazdasági kiállítási terület oldala. | Queensland második legfontosabb pályája; nemrég felújítva"},
        {"name":"Bathurst Paceway","slug":"bathurst-paceway","city":"Bathurst, NSW","region":"NSW","lat":-33.4514,"lng":149.5747,"status":"active","length":1065,"finalStraight":186,"direction":"left","org":"Bathurst Harness Racing Club","operatorSite":"https://www.harness.org.au/","operatorName":"Harness Racing Australia","note":"Az éves Gold Crown sorozat otthona; ingyenes belépés a versenynapokon Műszaki adatok a Harness Racing Australia hivatalos pálya-adatlapjáról (harness.org.au), 2026-08: pályahossz 1065 m, célegyenes 186 m, kanyarsugár 109 m, előzősáv (sprint lane) van."},
        {"name":"Newcastle Paceway","slug":"newcastle-paceway","city":"New Lambton, NSW","region":"NSW","lat":-32.9189,"lng":151.7278,"status":"active","length":932,"finalStraight":188,"direction":"left","surface":"kőzúzalék","org":"Newcastle Harness Racing Club","ownSite":"https://www.newcastleharness.com.au/","operatorSite":"https://www.harness.org.au/","operatorName":"Harness Racing Australia","note":"Új-Dél-Wales egyik regionális központja"},
        {"name":"Bendigo Harness Racing Club","slug":"bendigo-harness-racing-club","city":"Junortoun, VIC","region":"VIC","lat":-36.7691,"lng":144.3345,"status":"active","length":1000,"finalStraight":185,"direction":"left","surface":"homok","org":"Bendigo Harness Racing Club","operatorSite":"https://www.harness.org.au/","operatorName":"Harness Racing Australia","note":"Victoria egyik vezető vidéki pályája; a Red Hot Summer koncertsorozat helyszíne is Műszaki adatok a Harness Racing Australia hivatalos pálya-adatlapjáról (harness.org.au), 2026-08: pályahossz 1000 m, célegyenes 185 m, kanyarsugár 110 m, előzősáv (sprint lane) van."},
        {"name":"Ballarat & District Trotting Club","slug":"ballarat-district-trotting-club","city":"Redan (Ballarat), VIC","region":"VIC","lat":-37.5765,"lng":143.8305,"founded":1861,"status":"active","length":1000,"finalStraight":248,"direction":"left","surface":"homok","org":"Ballarat & District Trotting Club","ownSite":"https://www.ballarattrottingclub.com.au/","operatorSite":"https://www.harness.org.au/","operatorName":"Harness Racing Australia","note":"A Ballarat and Creswick Trotting Club 1861-ben alakult – ez volt AUSZTRÁLIA ELSŐ, kifejezetten ügetősport népszerűsítésére létrehozott klubja Műszaki adatok a Harness Racing Australia hivatalos pálya-adatlapjáról (harness.org.au), 2026-08: pályahossz 1000 m, célegyenes 248 m, kanyarsugár 80 m, előzősáv (sprint lane) nincs."},
        {"name":"Shepparton Harness Racing Club","slug":"shepparton-harness-racing-club","city":"Kialla, VIC","region":"VIC","lat":-36.4475,"lng":145.3892,"status":"active","length":1000,"finalStraight":200,"direction":"left","surface":"kőzúzalék","org":"Shepparton Harness Racing Club","ownSite":"https://sheppartonhrc.com.au/","operatorSite":"https://www.harness.org.au/","operatorName":"Harness Racing Australia","note":"Victoria északi részének regionális pályája"},
        {"name":"Cranbourne Harness Racing Club","slug":"cranbourne-harness-racing-club","city":"Cranbourne, VIC","region":"VIC","lat":-38.118,"lng":145.2801,"status":"active","length":946,"finalStraight":221,"direction":"left","surface":"homok","org":"Cranbourne Harness Racing Club","ownSite":"https://www.trotscranbourne.com.au/","operatorSite":"https://www.harness.org.au/","operatorName":"Harness Racing Australia","note":"Melbourne délkeleti agglomerációjának pályája Műszaki adatok a Harness Racing Australia hivatalos pálya-adatlapjáról (harness.org.au), 2026-08: pályahossz 946 m, célegyenes 221 m, kanyarsugár 80 m, előzősáv (sprint lane) van."},
        {"name":"Pinjarra Paceway","slug":"pinjarra-paceway","city":"Pinjarra, WA","region":"WA","lat":-32.6438,"lng":115.8664,"status":"active","length":1008,"finalStraight":217,"direction":"left","surface":"kőzúzalék","org":"Pinjarra Harness Racing Club","ownSite":"http://www.pinjarrapaceway.com.au/","operatorSite":"https://www.harness.org.au/","operatorName":"Harness Racing Australia","note":"Nyugat-Ausztrália egyik legnépszerűbb vidéki pályája, hétfői versenynapokkal"},
        {"name":"Bunbury Trotting Club","slug":"bunbury-trotting-club","city":"Carey Park (Bunbury), WA","region":"WA","lat":-33.3557,"lng":115.6551,"status":"active","length":960,"finalStraight":205,"direction":"left","surface":"kőzúzalék","org":"Bunbury Trotting Club","ownSite":"https://donaldsonpark.com.au/","operatorSite":"https://www.harness.org.au/","operatorName":"Harness Racing Australia","note":"Donaldson Park; Nyugat-Ausztrália délnyugati régiójának pályája Műszaki adatok a Harness Racing Australia hivatalos pálya-adatlapjáról (harness.org.au), 2026-08: pályahossz 960 m, célegyenes 205 m, kanyarsugár 87 m, előzősáv (sprint lane) van."},
        {"name":"Northam Race Club","slug":"northam-race-club","city":"Northam, WA","region":"WA","lat":-31.64,"lng":116.6999,"status":"active","length":825,"finalStraight":140,"direction":"left","surface":"kőzúzalék","org":"Northam Race Club","operatorSite":"https://www.harness.org.au/","operatorName":"Harness Racing Australia","note":"A Northam Cup otthona; Perth-től kb. 1 óra 20 percre"},
        {"name":"Mowbray Racecourse","slug":"mowbray-racecourse","city":"Launceston, TAS","region":"TAS","lat":-41.4039,"lng":147.1373,"status":"active","length":1018,"finalStraight":220,"direction":"left","surface":"homok","org":"Tasracing","operatorSite":"https://www.harness.org.au/","operatorName":"Harness Racing Australia","note":"Tasmania északi részének fő versenypályája"},
        {"name":"Elwick Racecourse","slug":"elwick-racecourse","city":"Glenorchy (Hobart), TAS","region":"TAS","lat":-42.8254,"lng":147.2892,"status":"active","length":970,"finalStraight":200,"direction":"left","surface":"homok","org":"Tasracing","operatorSite":"https://www.harness.org.au/","operatorName":"Harness Racing Australia","note":"Tasmania déli részének fő pályája, a fővárosban"},
        {"name":"Devonport Racing Club","slug":"devonport-racing-club","city":"Spreyton, TAS","region":"TAS","lat":-41.212,"lng":146.3388,"status":"active","length":735,"finalStraight":110,"direction":"left","surface":"homok","org":"Tasracing","operatorSite":"https://www.harness.org.au/","operatorName":"Harness Racing Australia","note":"ELLENŐRZENDŐ (2026-11): a Devonport Racing Club a facebook- és klubadatai szerint a GALOPP-klub (Ladbrokes All Weather Spreyton); az ügetőnek külön Devonport Harness Racing Club a klubja. Ez a rekord azonos hosszat (735 m) tart nyilván a „Devonport\" rekordunkkal. ELDÖNTENDŐ, hogy duplikátum-e, vagy galopp-pálya. | Minden időjárásban használható pálya; a Devonport Cup otthona Műszaki adatok a Harness Racing Australia hivatalos pálya-adatlapjáról (harness.org.au), 2026-08: pályahossz 735 m, célegyenes 110 m, kanyarsugár 83 m, előzősáv (sprint lane) nincs."},
        {"name":"Cowra","slug":"cowra","city":"Cowra, NSW","region":"NSW","lat":-33.83388889,"lng":148.7,"status":"active","length":813,"finalStraight":150,"direction":"left","surface":"kőzúzalék","operatorSite":"https://harness.org.au/","operatorName":"Harness Racing Australia","note":"New South Wales állam. A HRA adatlapján elérhető: Circumference (pályahossz), Straights (célegyenes), Radius On Turns (kanyarsugár), Sprint Lane (előzősáv), pontos cím és kapcsolat. Koordináta forrása: OpenStreetMap (Nominatim) + Wikipédia (en) – Cowra. Pálya forrása: Harness Racing Australia hivatalos pályajegyzék (harness.org.au), 2026-08 Műszaki adatok a Harness Racing Australia hivatalos pálya-adatlapjáról (harness.org.au), 2026-08: pályahossz 813 m, célegyenes 150 m, előzősáv (sprint lane) nincs."},
        {"name":"Gawler","slug":"gawler","city":"Gawler, SA","region":"SA","lat":-34.59805556,"lng":138.745,"status":"active","length":960,"finalStraight":180,"direction":"left","surface":"homok","operatorSite":"https://harness.org.au/","operatorName":"Harness Racing Australia","note":"South Australia állam. A HRA adatlapján elérhető: Circumference (pályahossz), Straights (célegyenes), Radius On Turns (kanyarsugár), Sprint Lane (előzősáv), pontos cím és kapcsolat. Koordináta forrása: OpenStreetMap (Nominatim) + Wikipédia (en) – Gawler. Pálya forrása: Harness Racing Australia hivatalos pályajegyzék (harness.org.au), 2026-08"},
        {"name":"Kapunda","slug":"kapunda","city":"Kapunda, SA","region":"SA","lat":-34.33888889,"lng":138.91666667,"status":"active","length":818,"direction":"left","surface":"kőzúzalék","operatorSite":"https://harness.org.au/","operatorName":"Harness Racing Australia","note":"South Australia állam. A HRA adatlapján elérhető: Circumference (pályahossz), Straights (célegyenes), Radius On Turns (kanyarsugár), Sprint Lane (előzősáv), pontos cím és kapcsolat. Koordináta forrása: OpenStreetMap (Nominatim) + Wikipédia (en) – Kapunda. Pálya forrása: Harness Racing Australia hivatalos pályajegyzék (harness.org.au), 2026-08"},
        {"name":"Port Pirie","slug":"port-pirie","city":"Port Pirie, SA","region":"SA","lat":-33.18583333,"lng":138.01694444,"status":"active","length":950,"finalStraight":170,"direction":"left","surface":"kőzúzalék","operatorSite":"https://harness.org.au/","operatorName":"Harness Racing Australia","note":"South Australia állam. A HRA adatlapján elérhető: Circumference (pályahossz), Straights (célegyenes), Radius On Turns (kanyarsugár), Sprint Lane (előzősáv), pontos cím és kapcsolat. Koordináta forrása: OpenStreetMap (Nominatim) + Wikipédia (en) – Port Pirie. Pálya forrása: Harness Racing Australia hivatalos pályajegyzék (harness.org.au), 2026-08"},
        {"name":"Bacchus Marsh","slug":"bacchus-marsh","city":"Bacchus Marsh, VIC","region":"VIC","lat":-37.6994,"lng":144.4031,"status":"active","length":802,"finalStraight":200,"direction":"left","surface":"homok","operatorSite":"https://www.harness.org.au/","operatorName":"Harness Racing Australia","note":"Cím: Bacchus Marsh-Balliang Rd, VIC 3340. Koordináta forrása: OpenStreetMap/Mapcarta ('Bacchus Marsh Racecourse and Recreation Reserve', way 974478305) + Mypacer POI-adatbázis. Pálya és műszaki adatok forrása: Harness Racing Australia hivatalos pálya-adatlap (harness.org.au), 2026-08."},
        {"name":"Bankstown Paceway","slug":"bankstown-paceway","city":"Bankstown, NSW","region":"NSW","lat":-33.9327,"lng":151.0083,"status":"active","length":805,"finalStraight":187,"direction":"left","ownSite":"https://www.bankstownpaceway.com.au","operatorSite":"https://www.harness.org.au/","operatorName":"Harness Racing Australia","note":"Cím: 178 Eldridge Road, Bankstown NSW 2200. Koordináta forrása: Casino City geo-tag + Bing helyi POI-adatbázis (~220 m-en belül). Pálya és műszaki adatok forrása: Harness Racing Australia hivatalos pálya-adatlap (harness.org.au), 2026-08."},
        {"name":"Benalla","slug":"benalla","city":"Benalla, VIC","region":"VIC","lat":-36.526,"lng":145.9841,"status":"active","length":1084,"finalStraight":316,"direction":"left","surface":"homok","operatorSite":"https://www.harness.org.au/","operatorName":"Harness Racing Australia","note":"Cím: Midland Highway, Benalla VIC 3672. Koordináta forrása: Mypacer/OSM-objektum (5809 Midland Hwy) + Facebook-üzletlisting (5835 Midland Hwy, ugyanaz az útszakasz). Pálya és műszaki adatok forrása: Harness Racing Australia hivatalos pálya-adatlap (harness.org.au), 2026-08."},
        {"name":"Birchip","slug":"birchip","city":"Birchip, VIC","region":"VIC","lat":-35.9696,"lng":142.928,"status":"active","length":805,"direction":"left","operatorSite":"https://www.harness.org.au/","operatorName":"Harness Racing Australia","note":"Cím: Berriwillock Road, Birchip VIC 3483 (postai cím: 109 Cummings Ave). Koordináta forrása: Google Places ('Birchip Harness Track') - telefonszám (+61 3 5492 2616) pontosan egyezik a hivatalos adatlappal. A célegyenes és a kanyarsugár a HRA adatlapján N/A. Pálya és műszaki adatok forrása: Harness Racing Australia hivatalos pálya-adatlap (harness.org.au), 2026-08."},
        {"name":"Blayney","slug":"blayney","city":"Blayney, NSW","region":"NSW","lat":-33.5185,"lng":149.2605,"status":"active","length":763,"finalStraight":124,"direction":"left","operatorSite":"https://www.harness.org.au/","operatorName":"Harness Racing Australia","note":"Cím: 27-29 Adelaide Lane, Blayney NSW 2799. PIC-szám (NE045881) alapján azonosítva. KOORDINÁTA MEGERŐSÍTENDŐ: csak 'Blayney Showground' Google-találat érhető el, a cím/telefon nem igazolható vissza rá - térképen ellenőrizendő. Pálya és műszaki adatok forrása: Harness Racing Australia hivatalos pálya-adatlap (harness.org.au), 2026-08."},
        {"name":"Boort","slug":"boort","city":"Boort, VIC","region":"VIC","lat":-36.1094,"lng":143.7292,"status":"active","length":712,"finalStraight":151,"direction":"left","surface":"kőzúzalék","org":"Boort Trotting Club","operatorSite":"https://www.harness.org.au/","operatorName":"Harness Racing Australia","note":"Cím: 35 Malone Street, Boort VIC 3537. Koordináta forrása: Google Places ('Boort Trotting Club', pontos cím-egyezés) + Mypacer/OSM ('Boort Showgrounds', ~150 m-en belül). Pálya és műszaki adatok forrása: Harness Racing Australia hivatalos pálya-adatlap (harness.org.au), 2026-08."},
        {"name":"Bridgetown","slug":"bridgetown","city":"Bridgetown, WA","region":"WA","lat":-33.9384,"lng":116.1577,"status":"active","length":814,"finalStraight":164,"direction":"left","surface":"kőzúzalék","org":"Bridgetown Harness Racing Club","operatorSite":"https://www.harness.org.au/","operatorName":"Harness Racing Australia","note":"Cím: Bridgetown Greater Sports Ground, Les Woodhead Ave, Bridgetown WA 6255. Koordináta forrása: Google Places ('Bridgetown Sports Ground'). FIGYELEM: a Casino City geo-tagje ehhez a pályához gyanúsan azonos hosszúsági fokot adott, mint a Collie-pályához (mindkettő kb. 116.1587 fok), pedig a két város kb. 65 km-re van - ezt a forrást ezért NEM használtuk. Pálya és műszaki adatok forrása: Harness Racing Australia hivatalos pálya-adatlap (harness.org.au), 2026-08."},
        {"name":"Broken Hill","slug":"broken-hill","city":"Broken Hill, NSW","region":"NSW","lat":-31.9474,"lng":141.461,"status":"active","length":602,"finalStraight":85,"direction":"left","surface":"kőzúzalék","operatorSite":"https://www.harness.org.au/","operatorName":"Harness Racing Australia","note":"Cím: Corner Williams & Warnock Streets, Broken Hill NSW 2881 (Rocky Baker Memorial Oval Paceway). PIC-szám: NE050349. Koordináta forrása: Google Places ('Harness Racing In The Hill', pontos cím-egyezés). Pálya és műszaki adatok forrása: Harness Racing Australia hivatalos pálya-adatlap (harness.org.au), 2026-08."},
        {"name":"Bulli","slug":"bulli","city":"Bulli, NSW","region":"NSW","lat":-34.3303,"lng":150.9111,"status":"active","length":738,"finalStraight":145,"direction":"left","surface":"kőzúzalék","operatorSite":"https://www.harness.org.au/","operatorName":"Harness Racing Australia","note":"Cím: PO Box 104, Bulli NSW 2516. KOORDINÁTA MEGERŐSÍTENDŐ: nincs önálló Google-találat 'Bulli Trotting Club'-ra - ez a szomszédos 'Bulli Greyhounds' (Grevillea Park Rd) koordinátája, közös sporttelepet feltételezve (a telefon-előhívó egyezik: 4267). Térképen ellenőrizendő. Pálya és műszaki adatok forrása: Harness Racing Australia hivatalos pálya-adatlap (harness.org.au), 2026-08."},
        {"name":"Burnie","slug":"burnie","city":"Wivenhoe, TAS","region":"TAS","lat":-41.0679,"lng":145.9314,"status":"active","length":607,"finalStraight":95,"direction":"left","operatorSite":"https://www.harness.org.au/","operatorName":"Harness Racing Australia","note":"Cím: 1-7 Pearl Street, Wivenhoe TAS 7320 (Wivenhoe Showground). Koordináta forrása: Google Places ('Burnie Paceway - Harness Racing', pontos cím-egyezés) + második találat ('Burnie Harness Racing Club', ~180 m-en belül). A kanyarsugár a HRA adatlapján N/A. Pálya és műszaki adatok forrása: Harness Racing Australia hivatalos pálya-adatlap (harness.org.au), 2026-08."},
        {"name":"Byford","slug":"byford","city":"Byford, WA","region":"WA","lat":-32.2155,"lng":115.9949,"status":"active","length":816,"finalStraight":208,"direction":"left","surface":"kőzúzalék","org":"Byford Harness Club","operatorSite":"https://www.harness.org.au/","operatorName":"Harness Racing Australia","note":"EDZŐ- ÉS PRÓBAPÁLYA, nem hagyományos versenypálya: a hivatalos adatlap szerint 'TRIALS 50 SUNDAYS', a létesítmény elsősorban tréning célú (jog track, úszómedence lovaknak, sand track, 100 boksz). Cím: Lot 37 Binshaw Avenue, Byford WA 6122. Koordináta forrása: Google Places ('Byford Trotters Training Complex'). Pálya és műszaki adatok forrása: Harness Racing Australia hivatalos pálya-adatlap (harness.org.au), 2026-08."},
        {"name":"Canberra (EPIC)","slug":"canberra-epic","city":"Mitchell, ACT","region":"ACT","lat":-35.2306,"lng":149.1462,"status":"active","length":812,"finalStraight":173,"direction":"left","surface":"kőzúzalék","ownSite":"https://capitaltrots.com.au/","operatorSite":"https://www.harness.org.au/","operatorName":"Harness Racing Australia","note":"Cím: Exhibition Park in Canberra (EPIC), Flemington Road, Mitchell ACT 2602. PIC-szám: NG750154. Koordináta forrása: Google Places ('Harness Racing ACT', Plover Grandstand) - telefonszám (+61 2 6241 3911) pontosan egyezik a hivatalos adatlappal. Pálya és műszaki adatok forrása: Harness Racing Australia hivatalos pálya-adatlap (harness.org.au), 2026-08."},
        {"name":"Carrick Park","slug":"carrick-park","city":"Carrick, TAS","region":"TAS","lat":-41.5358,"lng":147.0121,"status":"active","length":1000,"finalStraight":180,"direction":"left","surface":"homok","org":"Carrick Park Pacing Club","operatorSite":"https://www.harness.org.au/","operatorName":"Harness Racing Australia","note":"Cím: East Street, Carrick TAS 7291. Koordináta forrása: Google Places ('Carrick Park Pacing Club', pontos cím-egyezés). A kanyarsugár a HRA adatlapján N/A. Pálya és műszaki adatok forrása: Harness Racing Australia hivatalos pálya-adatlap (harness.org.au), 2026-08."},
        {"name":"Charlton","slug":"charlton","city":"Charlton, VIC","region":"VIC","lat":-36.2626,"lng":143.3587,"status":"active","length":960,"finalStraight":200,"direction":"left","surface":"kőzúzalék","ownSite":"https://charltonpark.com.au/","operatorSite":"https://www.harness.org.au/","operatorName":"Harness Racing Australia","note":"Cím: Charlton Park, Mildura Way, Charlton VIC 3525. Koordináta forrása: Google Places ('HRV Charlton') + második találat ('Charlton Harness Racing Track', ~150 m-re) ugyanazon a telepen. Pálya és műszaki adatok forrása: Harness Racing Australia hivatalos pálya-adatlap (harness.org.au), 2026-08."},
        {"name":"Cobram","slug":"cobram","city":"Cobram, VIC","region":"VIC","lat":-35.9039,"lng":145.6347,"status":"active","length":1008,"finalStraight":200,"direction":"left","surface":"homok","org":"Cobram & District Harness Racing Club","operatorSite":"https://www.harness.org.au/","operatorName":"Harness Racing Australia","note":"Cím: Racecourse Road, Cobram VIC 3644. Koordináta forrása: Google Places ('Cobram & District Harness Racing Club') - telefonszám (+61 3 5872 1297) pontosan egyezik a hivatalos adatlappal. Pálya és műszaki adatok forrása: Harness Racing Australia hivatalos pálya-adatlap (harness.org.au), 2026-08."},
        {"name":"Collie","slug":"collie","city":"Collie, WA","region":"WA","lat":-33.357,"lng":116.1601,"status":"active","length":644,"finalStraight":135,"direction":"left","surface":"kőzúzalék","org":"Collie Harness Racing Club","ownSite":"http://www.collieharnessracingclub.com.au/","operatorSite":"https://www.harness.org.au/","operatorName":"Harness Racing Australia","note":"Cím: Bridge St, Collie WA 6225 (Wallsend Paceway). Koordináta forrása: Google Places, pontos cím-egyezés. A Casino City geo-tagje gyanús volt (lásd a Bridgetown-rekord megjegyzését), ezért NEM azt használtuk. A kanyarsugár a HRA adatlapján N/A. Pálya és műszaki adatok forrása: Harness Racing Australia hivatalos pálya-adatlap (harness.org.au), 2026-08."},
        {"name":"Coolamon","slug":"coolamon","city":"Coolamon, NSW","region":"NSW","lat":-34.8096,"lng":147.1826,"status":"active","length":1053,"finalStraight":245,"direction":"left","surface":"kőzúzalék","operatorSite":"https://www.harness.org.au/","operatorName":"Harness Racing Australia","note":"Cím: Darling Street, Coolamon NSW 2701. Koordináta forrása: Google Places ('Coolamon Harness Racing') - telefonszám (+61 427 200 873) pontosan egyezik a hivatalos adatlappal. A kanyarsugár a HRA adatlapján N/A. Pálya és műszaki adatok forrása: Harness Racing Australia hivatalos pálya-adatlap (harness.org.au), 2026-08."},
        {"name":"Donald","slug":"donald","city":"Donald, VIC","region":"VIC","lat":-36.3611,"lng":142.9963,"status":"active","length":903,"direction":"left","ownSite":"https://country.racing.com/donald","operatorSite":"https://www.harness.org.au/","operatorName":"Harness Racing Australia","note":"Cím: Racecourse Road, Donald VIC 3480. Koordináta forrása: Google Places ('Donald Racecourse', pontos cím-egyezés). A célegyenes és a kanyarsugár a HRA adatlapján N/A. Pálya és műszaki adatok forrása: Harness Racing Australia hivatalos pálya-adatlap (harness.org.au), 2026-08."},
        {"name":"Dubbo","slug":"dubbo","city":"Dubbo, NSW","region":"NSW","lat":-32.2469,"lng":148.6162,"status":"active","length":805,"finalStraight":121,"direction":"left","surface":"kőzúzalék","org":"Dubbo Harness Club","ownSite":"https://www.dubbo.nsw.gov.au/showground","operatorSite":"https://www.harness.org.au/","operatorName":"Harness Racing Australia","note":"Cím: 191 Fitzroy Street, Dubbo Showground, Dubbo NSW 2830. PIC-szám: NJ224985. Koordináta forrása: Google Places ('Dubbo Showground', pontos cím-egyezés). Pálya és műszaki adatok forrása: Harness Racing Australia hivatalos pálya-adatlap (harness.org.au), 2026-08."},
        {"name":"Kellerberrin","slug":"kellerberrin","city":"Kellerberrin, WA","region":"WA","lat":-31.6282,"lng":117.712,"status":"active","length":806,"finalStraight":144,"direction":"left","surface":"kőzúzalék","operatorSite":"https://www.harness.org.au/","operatorName":"Harness Racing Australia","note":"KÖRZETI KLUB: az adatlapon Cunderdin, Trayning és Merredin kupák is szerepelnek, ezért a pálya pontos hivatalos neve bizonytalan. Cím: Lot 260 Connelly Street, Kellerberrin WA 6410. Koordináta forrása: Google Places ('Kellerberrin & Districts Club', pontos cím-egyezés). A kanyarsugár a HRA adatlapján N/A. Pálya és műszaki adatok forrása: Harness Racing Australia hivatalos pálya-adatlap (harness.org.au), 2026-08."},
        {"name":"Albany","slug":"albany","city":"Albany, WA","region":"WA","lat":-34.987101,"lng":117.833229,"status":"active","length":857,"finalStraight":120,"direction":"left","surface":"homok","operatorSite":"https://racingwa.com.au/racing/harness-racing","operatorName":"Racing and Wagering Western Australia"},
        {"name":"Albury","slug":"albury","city":"Albury, NSW","region":"NSW","lat":-36.064979,"lng":146.935953,"status":"active","length":804,"finalStraight":180,"direction":"left","surface":"homok","operatorSite":"https://www.hrnsw.com.au/","operatorName":"Harness Racing NSW"},
        {"name":"Ararat","slug":"ararat","city":"Ararat, VIC","region":"VIC","lat":-37.272587,"lng":142.94208,"status":"active","length":811,"finalStraight":186,"direction":"left","surface":"homok","operatorSite":"https://www.thetrots.com.au/","operatorName":"Harness Racing Victoria"},
        {"name":"Armidale","slug":"armidale","city":"Armidale, NSW","region":"NSW","lat":-30.517929,"lng":151.675671,"status":"active","length":768,"finalStraight":140,"direction":"left","surface":"homok","operatorSite":"https://www.hrnsw.com.au/","operatorName":"Harness Racing NSW"},
        {"name":"Busselton","slug":"busselton","city":"Busselton, WA","region":"WA","lat":-33.646806,"lng":115.351012,"status":"active","length":656,"finalStraight":100,"direction":"left","surface":"kőzúzalék","operatorSite":"https://racingwa.com.au/racing/harness-racing","operatorName":"Racing and Wagering Western Australia"},
        {"name":"Devonport","slug":"devonport","city":"Devonport, TAS","region":"TAS","lat":-41.172442,"lng":146.356105,"status":"active","length":735,"finalStraight":110,"direction":"left","surface":"homok","operatorSite":"https://tasracing.com.au/","operatorName":"Tasracing","note":"DUPLIKÁTUM-GYANÚ (2026-11): a „Devonport Racing Club\" rekordunk azonos hosszat (735 m) tart nyilván Spreytonban. A Devonport Racing Club viszont a GALOPP-klub (Ladbrokes All Weather Spreyton), az ügetőnek külön klubja van. Vagy duplikátum, vagy a másik rekord galopp-pálya. ELDÖNTENDŐ."},
        {"name":"Echuca","slug":"echuca","city":"Echuca, VIC","region":"VIC","lat":-36.146913,"lng":144.747849,"status":"active","length":805,"finalStraight":164,"direction":"left","surface":"homok","ownSite":"https://www.echucaharnessracingclub.com/","operatorSite":"https://www.thetrots.com.au/","operatorName":"Harness Racing Victoria"},
        {"name":"Elmore","slug":"elmore","city":"Elmore, VIC","region":"VIC","lat":-36.491214,"lng":144.602778,"status":"active","length":800,"finalStraight":200,"direction":"left","surface":"homok","operatorSite":"https://www.thetrots.com.au/","operatorName":"Harness Racing Victoria"},
        {"name":"Eugowra","slug":"eugowra","city":"Eugowra, NSW","region":"NSW","lat":-33.434242,"lng":148.384184,"status":"active","length":800,"finalStraight":144,"direction":"left","surface":"kőzúzalék","operatorSite":"https://www.hrnsw.com.au/","operatorName":"Harness Racing NSW"},
        {"name":"Forbes","slug":"forbes","city":"Forbes, NSW","region":"NSW","lat":-33.387158,"lng":147.997301,"status":"active","length":792,"finalStraight":137,"direction":"left","surface":"homok","operatorSite":"https://www.hrnsw.com.au/","operatorName":"Harness Racing NSW"},
        {"name":"Geelong","slug":"geelong","city":"Geelong, VIC","region":"VIC","lat":-38.062095,"lng":144.382048,"status":"active","length":960,"finalStraight":200,"direction":"left","surface":"homok","ownSite":"https://www.geelonghrc.org.au/","operatorSite":"https://www.thetrots.com.au/","operatorName":"Harness Racing Victoria"},
        {"name":"Goulburn","slug":"goulburn","city":"Goulburn, NSW","region":"NSW","lat":-34.768498,"lng":149.716776,"status":"active","length":1050,"finalStraight":196,"direction":"left","surface":"kőzúzalék","ownSite":"https://goulburnpaceway.com.au/","operatorSite":"https://www.hrnsw.com.au/","operatorName":"Harness Racing NSW"},
        {"name":"Griffith","slug":"griffith","city":"Griffith, NSW","region":"NSW","lat":-34.261192,"lng":146.054209,"status":"active","length":800,"finalStraight":163,"direction":"left","surface":"kőzúzalék","operatorSite":"https://www.hrnsw.com.au/","operatorName":"Harness Racing NSW"},
        {"name":"Gunbower","slug":"gunbower","city":"Gunbower, VIC","region":"VIC","lat":-35.954657,"lng":144.39123,"status":"active","length":1239,"finalStraight":273,"direction":"left","surface":"homok","operatorSite":"https://www.thetrots.com.au/","operatorName":"Harness Racing Victoria"},
        {"name":"Hamilton","slug":"hamilton","city":"Hamilton, VIC","region":"VIC","lat":-37.746233,"lng":142.086803,"status":"active","length":1000,"finalStraight":185,"direction":"left","surface":"kőzúzalék","ownSite":"https://www.hamiltonharnessracing.com.au/","operatorSite":"https://www.thetrots.com.au/","operatorName":"Harness Racing Victoria"},
        {"name":"Horsham","slug":"horsham","city":"Horsham, VIC","region":"VIC","lat":-36.71463,"lng":142.189557,"status":"active","length":1000,"finalStraight":213,"direction":"left","surface":"kőzúzalék","ownSite":"https://www.westsidehorsham.com.au/","operatorSite":"https://www.thetrots.com.au/","operatorName":"Harness Racing Victoria"},
        {"name":"Junee","slug":"junee","city":"Junee, NSW","region":"NSW","lat":-34.858079,"lng":147.570971,"status":"active","length":800,"finalStraight":200,"direction":"left","surface":"kőzúzalék","operatorSite":"https://www.hrnsw.com.au/","operatorName":"Harness Racing NSW"},
        {"name":"Kilmore","slug":"kilmore","city":"Kilmore, VIC","region":"VIC","lat":-37.291379,"lng":144.961926,"status":"active","length":1000,"finalStraight":204,"direction":"left","surface":"homok","ownSite":"https://country.racing.com/kilmore","operatorSite":"https://www.thetrots.com.au/","operatorName":"Harness Racing Victoria"},
        {"name":"King Island","slug":"king-island","city":"King Island, TAS","region":"TAS","lat":-39.908423,"lng":143.855931,"status":"active","length":1570,"finalStraight":220,"direction":"left","surface":"fű","operatorSite":"https://tasracing.com.au/","operatorName":"Tasracing"},
        {"name":"Kyabram","slug":"kyabram","city":"Kyabram, VIC","region":"VIC","lat":-36.321784,"lng":145.041016,"status":"active","length":790,"finalStraight":195,"direction":"left","surface":"homok","operatorSite":"https://www.thetrots.com.au/","operatorName":"Harness Racing Victoria"},
        {"name":"Leeton","slug":"leeton","city":"Leeton, NSW","region":"NSW","lat":-34.559944,"lng":146.403842,"status":"active","length":804,"finalStraight":120,"direction":"left","surface":"kőzúzalék","operatorSite":"https://www.hrnsw.com.au/","operatorName":"Harness Racing NSW"},
        {"name":"Maitland","slug":"maitland","city":"Maitland, NSW","region":"NSW","lat":-32.745579,"lng":151.561582,"status":"active","length":776,"finalStraight":140,"direction":"left","surface":"kőzúzalék","ownSite":"https://maitlandshowground.com.au/msevents/harness-racing/","operatorSite":"https://www.hrnsw.com.au/","operatorName":"Harness Racing NSW"},
        {"name":"Marburg","slug":"marburg","city":"Marburg, QLD","region":"QLD","lat":-27.571852,"lng":152.598559,"status":"active","length":700,"finalStraight":150,"direction":"left","surface":"kőzúzalék","ownSite":"https://www.marburgshowsociety.com.au/","operatorSite":"https://www.racingqueensland.com.au/racing","operatorName":"Racing Queensland"},
        {"name":"Maryborough","slug":"maryborough","city":"Maryborough, VIC","region":"VIC","lat":-37.039341,"lng":143.795704,"status":"active","length":1000,"finalStraight":210,"direction":"left","surface":"homok","ownSite":"https://www.maryboroughharness.com.au/","operatorSite":"https://www.thetrots.com.au/","operatorName":"Harness Racing Victoria","nagyversenyek":["Victoria Trotters Derby"]},
        {"name":"Mildura","slug":"mildura","city":"Mildura, VIC","region":"VIC","lat":-34.197141,"lng":142.164907,"status":"active","length":810,"finalStraight":183,"direction":"left","surface":"kőzúzalék","ownSite":"https://milduraharness.org.au/","operatorSite":"https://www.thetrots.com.au/","operatorName":"Harness Racing Victoria"},
        {"name":"Mount Gambier","slug":"mount-gambier","city":"Mount Gambier, SA","region":"SA","lat":-37.837986,"lng":140.802024,"status":"active","length":805,"direction":"left","surface":"homok","ownSite":"https://mountgambierhrc.com/","operatorSite":"https://satrots.com.au/","operatorName":"Harness Racing South Australia"},
        {"name":"Nanango","slug":"nanango","city":"Nanango, QLD","region":"QLD","lat":-26.671005,"lng":151.991659,"status":"active","length":400,"direction":"left","surface":"fű","operatorSite":"https://www.racingqueensland.com.au/racing","operatorName":"Racing Queensland"},
        {"name":"Narrabri","slug":"narrabri","city":"Narrabri, NSW","region":"NSW","lat":-30.336161,"lng":149.763447,"status":"active","length":805,"finalStraight":135,"direction":"left","surface":"homok","operatorSite":"https://www.hrnsw.com.au/","operatorName":"Harness Racing NSW"},
        {"name":"Narrogin","slug":"narrogin","city":"Narrogin, WA","region":"WA","lat":-32.928804,"lng":117.173426,"status":"active","length":839,"finalStraight":158,"direction":"left","surface":"kőzúzalék","ownSite":"https://www.narroginracing.com.au/","operatorSite":"https://racingwa.com.au/racing/harness-racing","operatorName":"Racing and Wagering Western Australia"},
        {"name":"Ouyen","slug":"ouyen","city":"Ouyen, VIC","region":"VIC","lat":-35.073212,"lng":142.323171,"status":"active","length":769,"finalStraight":151,"direction":"left","surface":"homok","operatorSite":"https://www.thetrots.com.au/","operatorName":"Harness Racing Victoria"},
        {"name":"Parkes","slug":"parkes","city":"Parkes, NSW","region":"NSW","lat":-33.131413,"lng":148.16591,"status":"active","length":767,"finalStraight":196,"direction":"left","surface":"kőzúzalék","ownSite":"https://www.parkesharness.org.au/","operatorSite":"https://www.hrnsw.com.au/","operatorName":"Harness Racing NSW"},
        {"name":"Penrith","slug":"penrith","city":"Penrith, NSW","region":"NSW","lat":-33.756156,"lng":150.689487,"status":"active","length":805,"finalStraight":130,"direction":"left","surface":"homok","ownSite":"https://www.clubpacewaypenrith.com/harness-racing","operatorSite":"https://www.hrnsw.com.au/","operatorName":"Harness Racing NSW"},
        {"name":"Riverina Paceway","slug":"riverina-paceway","city":"Wagga Wagga, NSW","region":"NSW","lat":-35.074671,"lng":147.383633,"status":"active","note":"MEGERŐSÍTVE ÉS ÖSSZEVONVA (2026-11-27): a klub saját oldala szerint a Wagga Harness Racing Club 1950-es évek elején alakult, az első versenyt 1953-12-18-án rendezte, és 2019-ben költözött ebbe az új létesítménybe (első versenynap 2019-02-18, hivatalos megnyitó 2019-03-10). A pálya 1071,15 m kör, 190 m célegyenes, zúzott gránit; címe 92 Cooramin Street, Cartwrights Hill NSW 2650. A korábban külön vezetett \"Wagga\" rekordunk ugyanezt a helyszínt fedte 18 méterre, de a klub RÉGI pályájának adataival (823,34 m / 165 m / bazaltpor) – azt a szövetségi adatlap még ma is így hozza. A duplikátum kikerült a gyűjtőlistára.","length":1071,"finalStraight":190,"direction":"left","surface":"zúzott gránit","ownSite":"https://www.riverinapaceway.com.au/","operatorSite":"https://www.hrnsw.com.au/","operatorName":"Harness Racing NSW"},
        {"name":"Robinvale","slug":"robinvale","city":"Robinvale, VIC","region":"VIC","lat":-34.601207,"lng":142.791222,"status":"active","length":718,"finalStraight":126,"direction":"left","surface":"homok","operatorSite":"https://www.thetrots.com.au/","operatorName":"Harness Racing Victoria"},
        {"name":"Rockhampton","slug":"rockhampton","city":"Rockhampton, QLD","region":"QLD","lat":-23.377523,"lng":150.524205,"status":"active","length":800,"finalStraight":180,"direction":"left","surface":"homok","operatorSite":"https://www.racingqueensland.com.au/racing","operatorName":"Racing Queensland"},
        {"name":"Rocklea","slug":"rocklea","city":"Rocklea, QLD","region":"QLD","lat":-27.54848,"lng":153.011988,"status":"active","length":545,"finalStraight":70,"direction":"left","surface":"homok","ownSite":"https://www.rockleashowgrounds.com/","operatorSite":"https://www.racingqueensland.com.au/racing","operatorName":"Racing Queensland"},
        {"name":"Scottsdale","slug":"scottsdale","city":"Scottsdale, TAS","region":"TAS","lat":-41.157437,"lng":147.512458,"status":"active","length":740,"finalStraight":80,"direction":"left","surface":"homok","operatorSite":"https://tasracing.com.au/","operatorName":"Tasracing"},
        {"name":"Sebastian","slug":"sebastian","city":"Sebastian, VIC","region":"VIC","lat":-36.590837,"lng":144.185764,"status":"active","direction":"left","surface":"kőzúzalék","operatorSite":"https://www.thetrots.com.au/","operatorName":"Harness Racing Victoria"},
        {"name":"St Arnaud","slug":"st-arnaud","city":"St Arnaud, VIC","region":"VIC","lat":-36.610806,"lng":143.26038,"status":"active","length":805,"finalStraight":150,"direction":"left","surface":"kőzúzalék","operatorSite":"https://www.thetrots.com.au/","operatorName":"Harness Racing Victoria"},
        {"name":"Stawell","slug":"stawell","city":"Stawell, VIC","region":"VIC","lat":-37.062979,"lng":142.787094,"status":"active","length":813,"finalStraight":189,"direction":"left","surface":"kőzúzalék","ownSite":"https://www.stawellharnessracing.com.au/","operatorSite":"https://www.thetrots.com.au/","operatorName":"Harness Racing Victoria"},
        {"name":"St Marys","slug":"st-marys","city":"St Marys, TAS","region":"TAS","lat":-41.587016,"lng":148.185241,"status":"active","length":1306,"finalStraight":250,"direction":"left","surface":"fű","operatorSite":"https://tasracing.com.au/","operatorName":"Tasracing"},
        {"name":"Strathalbyn","slug":"strathalbyn","city":"Strathalbyn, SA","region":"SA","lat":-35.266971,"lng":138.89537,"status":"active","length":805,"direction":"left","operatorSite":"https://satrots.com.au/","operatorName":"Harness Racing South Australia"},
        {"name":"Swan Hill","slug":"swan-hill","city":"Swan Hill, VIC","region":"VIC","lat":-35.351333,"lng":143.557092,"status":"active","length":1040,"finalStraight":205,"direction":"left","surface":"kőzúzalék","ownSite":"https://www.swanhilltrots.com.au/","operatorSite":"https://www.thetrots.com.au/","operatorName":"Harness Racing Victoria"},
        {"name":"Tamworth","slug":"tamworth","city":"Tamworth, NSW","region":"NSW","lat":-31.093766,"lng":150.904245,"status":"active","length":750,"finalStraight":150,"direction":"left","surface":"kőzúzalék","ownSite":"https://pacewaytamworth.com.au/","operatorSite":"https://www.hrnsw.com.au/","operatorName":"Harness Racing NSW"},
        {"name":"Taree","slug":"taree","city":"Taree, NSW","region":"NSW","lat":-31.903575,"lng":152.462303,"status":"active","length":736,"direction":"left","surface":"kőzúzalék","operatorSite":"https://www.hrnsw.com.au/","operatorName":"Harness Racing NSW"},
        {"name":"Temora","slug":"temora","city":"Temora, NSW","region":"NSW","lat":-34.439978,"lng":147.524311,"status":"active","length":747,"finalStraight":127,"direction":"left","surface":"kőzúzalék","ownSite":"https://www.temoratrottingclub.com.au/","operatorSite":"https://www.hrnsw.com.au/","operatorName":"Harness Racing NSW"},
        {"name":"Terang","slug":"terang","city":"Terang, VIC","region":"VIC","lat":-38.228504,"lng":142.945636,"status":"active","length":1000,"finalStraight":200,"direction":"left","surface":"kőzúzalék","ownSite":"https://www.teranghr.com.au/","operatorSite":"https://www.thetrots.com.au/","operatorName":"Harness Racing Victoria"},
        {"name":"Toowoomba","slug":"toowoomba","city":"Toowoomba, QLD","region":"QLD","lat":-27.558629,"lng":151.923954,"status":"active","length":804,"finalStraight":180,"direction":"left","surface":"kőzúzalék","ownSite":"https://cliffordpark.com.au/toowoomba-turf-club-to-host-harness-racing-from-2026/","operatorSite":"https://www.racingqueensland.com.au/racing","operatorName":"Racing Queensland","note":"DUPLIKÁTUM-GYANÚ (2026-11): a HRA hivatalos pályalapja szerint a toowoombai ügetőpálya a TOOWOOMBA SHOWGROUNDS (Royal Showgrounds, Glenvale Rd), 600 m kerülettel, 120 m-es célegyenessel, zúzott gránit borítással, balkezes iránnyal. Ez a rekord 804 m-t tart nyilván, és külön szerepel a „Toowoomba Showgrounds\" rekordtól. Vagy a hossz téves, vagy a kettő ugyanaz a pálya. ELDÖNTENDŐ."},
        {"name":"Toowoomba Showgrounds","slug":"toowoomba-showgrounds","city":"Toowoomba, QLD","lat":-27.561334,"lng":151.882364,"status":"active","length":600,"finalStraight":120,"direction":"left","surface":"kőzúzalék","region":"QLD","note":"DUPLIKÁTUM-GYANÚ (2026-11): a „Toowoomba\" nevű rekordunk ugyanezt a települést fedi, 804 m-rel. Ennek a rekordnak az adatai egyeznek a HRA hivatalos pályalapjával (600 m, 120 m célegyenes, zúzott gránit). ELDÖNTENDŐ, melyik marad."},
        {"name":"Townsville","slug":"townsville","city":"Townsville, QLD","region":"QLD","lat":-19.269231,"lng":146.796806,"status":"active","length":606,"finalStraight":110,"direction":"left","surface":"kőzúzalék","operatorSite":"https://www.racingqueensland.com.au/racing","operatorName":"Racing Queensland"},
        {"name":"Trayning","slug":"trayning","city":"Trayning, WA","region":"WA","lat":-31.111558,"lng":117.790633,"status":"active","direction":"left","surface":"kőzúzalék","operatorSite":"https://racingwa.com.au/racing/harness-racing","operatorName":"Racing and Wagering Western Australia"},
        {"name":"Victor Harbor","slug":"victor-harbor","city":"Victor Harbor, SA","region":"SA","lat":-35.516814,"lng":138.621254,"status":"active","length":1000,"direction":"left","surface":"kőzúzalék","ownSite":"https://www.vhhrc.com/","operatorSite":"https://satrots.com.au/","operatorName":"Harness Racing South Australia"},
        {"name":"Wagin","slug":"wagin","city":"Wagin, WA","region":"WA","lat":-33.306942,"lng":117.337467,"status":"active","length":814,"finalStraight":167,"direction":"left","surface":"kőzúzalék","operatorSite":"https://racingwa.com.au/racing/harness-racing","operatorName":"Racing and Wagering Western Australia"},
        {"name":"Wangaratta","slug":"wangaratta","city":"Wangaratta, VIC","region":"VIC","lat":-36.367883,"lng":146.307929,"status":"active","length":813,"finalStraight":202,"direction":"left","surface":"kőzúzalék","operatorSite":"https://www.thetrots.com.au/","operatorName":"Harness Racing Victoria"},
        {"name":"Wanneroo","slug":"wanneroo","city":"Wanneroo, WA","region":"WA","lat":-31.767954,"lng":115.839034,"status":"active","direction":"left","surface":"kőzúzalék","operatorSite":"https://racingwa.com.au/racing/harness-racing","operatorName":"Racing and Wagering Western Australia"},
        {"name":"Warragul","slug":"warragul","city":"Warragul, VIC","region":"VIC","lat":-38.16859,"lng":145.934698,"status":"active","length":837,"finalStraight":147,"direction":"left","surface":"kőzúzalék","operatorSite":"https://www.thetrots.com.au/","operatorName":"Harness Racing Victoria"},
        {"name":"Warrnambool","slug":"warrnambool","city":"Warrnambool, VIC","region":"VIC","lat":-38.394349,"lng":142.465717,"status":"active","length":805,"finalStraight":180,"direction":"left","surface":"kőzúzalék","operatorSite":"https://www.thetrots.com.au/","operatorName":"Harness Racing Victoria"},
        {"name":"Warwick","slug":"warwick","city":"Warwick, QLD","region":"QLD","lat":-28.209249,"lng":152.017689,"status":"active","length":1740,"direction":"left","surface":"fű","operatorSite":"https://www.racingqueensland.com.au/racing","operatorName":"Racing Queensland"},
        {"name":"Wedderburn","slug":"wedderburn","city":"Wedderburn, VIC","region":"VIC","lat":-36.41859,"lng":143.61677,"status":"active","length":805,"finalStraight":178,"direction":"left","surface":"kőzúzalék","operatorSite":"https://www.thetrots.com.au/","operatorName":"Harness Racing Victoria"},
        {"name":"West Wyalong","slug":"west-wyalong","city":"West Wyalong, NSW","region":"NSW","lat":-33.936359,"lng":147.211418,"status":"active","length":804,"finalStraight":175,"direction":"left","surface":"kőzúzalék","operatorSite":"https://www.hrnsw.com.au/","operatorName":"Harness Racing NSW"},
        {"name":"Whyalla","slug":"whyalla","city":"Whyalla, SA","region":"SA","lat":-33.037993,"lng":137.538237,"status":"active","length":876,"direction":"left","surface":"kőzúzalék","operatorSite":"https://satrots.com.au/","operatorName":"Harness Racing South Australia"},
        {"name":"Williams","slug":"williams","city":"Williams, WA","region":"WA","lat":-33.031263,"lng":116.877523,"status":"active","length":727,"finalStraight":78,"direction":"left","surface":"kőzúzalék","operatorSite":"https://racingwa.com.au/racing/harness-racing","operatorName":"Racing and Wagering Western Australia"},
        {"name":"Yarrambat","slug":"yarrambat","city":"Yarrambat, VIC","region":"VIC","lat":-37.62201,"lng":145.132705,"status":"active","direction":"left","surface":"kőzúzalék","operatorSite":"https://www.thetrots.com.au/","operatorName":"Harness Racing Victoria"},
        {"name":"Yarra Valley (Yarra Glen)","slug":"yarra-valley-yarra-glen","city":"Yarra Glen, VIC","region":"VIC","lat":-37.65527,"lng":145.384309,"status":"active","length":1000,"finalStraight":180,"direction":"left","surface":"kőzúzalék","ownSite":"https://country.racing.com/yarra-valley","operatorSite":"https://www.thetrots.com.au/","operatorName":"Harness Racing Victoria"},
        {"name":"York","slug":"york","city":"York, WA","region":"WA","lat":-31.893693,"lng":116.764453,"status":"active","length":667,"finalStraight":96,"direction":"left","surface":"kőzúzalék","operatorSite":"https://racingwa.com.au/racing/harness-racing","operatorName":"Racing and Wagering Western Australia"},
        {"name":"Young","slug":"young","city":"Young, NSW","region":"NSW","lat":-34.314441,"lng":148.315671,"status":"active","length":787,"finalStraight":184,"direction":"left","surface":"kőzúzalék","operatorSite":"https://www.hrnsw.com.au/","operatorName":"Harness Racing NSW"},
    ],
    NZL: [
        {"name":"Addington Raceway","slug":"addington-raceway","city":"Christchurch","lat":-43.544,"lng":172.6,"founded":null,"status":"active","length":null,"direction":"left","org":"New Zealand Metropolitan Trotting Club","ownSite":null,"operatorSite":"https://hrnz.co.nz/","operatorName":"Harness Racing New Zealand","note":"Új-Zéland vezető ügetőpályája; a New Zealand Trotting Cup otthona, az ország legrangosabb ügetőfutamáé. Rendezvényközponttal egybeépítve","nagyversenyek":["New Zealand Trotting Cup","Dominion Handicap"]},
        {"name":"Alexandra Park Raceway","slug":"alexandra-park-raceway","city":"Auckland","lat":-36.8923,"lng":174.7762,"founded":null,"status":"active","length":null,"direction":"left","org":"Auckland Trotting Club","ownSite":null,"operatorSite":"https://hrnz.co.nz/","operatorName":"Harness Racing New Zealand","note":"Az Északi-sziget vezető pályája, Auckland belvárosához közel; az Auckland Trotting Cup helyszíne","nagyversenyek":["Rowe Cup","Auckland Cup"]},
        {"name":"Cambridge Raceway","slug":"cambridge-raceway","city":"Cambridge","lat":-37.881,"lng":175.4571,"founded":null,"status":"active","length":null,"direction":"left","org":"Cambridge Harness Racing Club","ownSite":null,"operatorSite":"https://hrnz.co.nz/","operatorName":"Harness Racing New Zealand","note":"Waikato régió fő pályája; lakóautós parkolóhellyel és sportbárral"},
        {"name":"Ashburton Raceway","slug":"ashburton-raceway","city":"Ashburton","lat":-43.8886,"lng":171.7645,"founded":null,"status":"active","length":null,"direction":"left","org":"Ashburton Trotting Club","ownSite":null,"operatorSite":"https://hrnz.co.nz/","operatorName":"Harness Racing New Zealand","note":"Canterbury régió vidéki pályája"},
        {"name":"Ascot Park Raceway","slug":"ascot-park-raceway","city":"Invercargill","lat":-46.401,"lng":168.391,"founded":null,"status":"active","length":null,"direction":"left","org":"Southland Harness Racing Club","ownSite":null,"operatorSite":"https://hrnz.co.nz/","operatorName":"Harness Racing New Zealand","note":"Új-Zéland (és a világ) egyik legdélibb versenypályája"},
        {"name":"Methven Racecourse","slug":"methven-racecourse","city":"Methven","lat":-43.6227,"lng":171.6432,"founded":null,"status":"active","length":null,"direction":"left","org":"Methven Trotting Club","ownSite":null,"operatorSite":"https://hrnz.co.nz/","operatorName":"Harness Racing New Zealand","note":"Festői, hófödte hegyekre néző pálya a Déli-Alpok lábánál; termálfürdő közvetlenül mellette"},
        {"name":"Rangiora Racecourse","slug":"rangiora-racecourse","city":"Fernside (Rangiora)","lat":-43.2933,"lng":172.5685,"founded":null,"status":"active","length":null,"direction":"left","org":"Canterbury Park Trotting Club","ownSite":null,"operatorSite":"https://hrnz.co.nz/","operatorName":"Harness Racing New Zealand","note":"A Rangiora karácsonyi versenynapjairól ismert, ingyenes belépéssel"},
        {"name":"Central Southland Raceway","slug":"central-southland-raceway","city":"Winton","lat":-46.115,"lng":168.3176,"founded":null,"status":"active","length":null,"direction":"left","org":"Central Southland Harness Racing Club","ownSite":null,"operatorSite":"https://hrnz.co.nz/","operatorName":"Harness Racing New Zealand","note":"Vidéki pálya, évente már csak néhány versenynappal"},
        {"name":"Forbury Park Raceway","slug":"forbury-park-raceway","city":"Dunedin","lat":-45.9051,"lng":170.4876,"founded":1900,"status":"closed","length":null,"direction":"left","org":"Forbury Park Trotting Club (korábbi)","ownSite":null,"operatorSite":"https://hrnz.co.nz/","operatorName":"Harness Racing New Zealand","note":"Otago régió történelmi ügetőpályája volt. STÁTUSZ: 2021-ben véglegesen bezárt pénzügyi okokból, a területet lakóövezetté alakítják"},
    ],
    DNK: [
        {"name":"Charlottenlund Travbane (Lunden)","slug":"charlottenlund-travbane-lunden","city":"Charlottenlund (Koppenhága)","lat":55.7545,"lng":12.5868,"founded":1891,"status":"active","length":950,"direction":"left","org":"Det Danske Travselskab","ownSite":"https://www.travbanen.dk/","operatorSite":null,"operatorName":null,"note":"ÉSZAK-EURÓPA LEGRÉGEBBI ÜGETŐPÁLYÁJA (1891). A Copenhagen Cup (1928 óta) és a Dansk Trav Derby otthona. 950 m, 22 m széles, 200 m célegyenes, balkéz. Ikonikus történelmi tornyaival, a Charlottenlundi erdő mellett","nagyversenyek":["Dansk Trav Derby","Kriterium","Hoppe Derby","Copenhagen Cup"]},
        {"name":"Jydsk Væddeløbsbane","slug":"jydsk-vaeddelobsbane","city":"Aarhus","lat":56.1279,"lng":10.196,"founded":null,"status":"active","length":null,"direction":"left","org":"Jydsk Væddeløbsbane","ownSite":"https://www.jvb-aarhus.dk/","operatorSite":null,"operatorName":null,"note":"Aarhus déli részén, a Marselisborg-erdők mellett; egész évben ügető, áprilistól októberig galopp is"},
        {"name":"Billund Trav","slug":"billund-trav","city":"Billund","lat":55.7289,"lng":9.132,"founded":1971,"status":"closed","length":1200,"direction":"left","org":"Billund Trav A/S","ownSite":null,"operatorSite":"https://www.trav.dk/","operatorName":"Dansk Travsports Centralforbund","note":"Korábban Sydjysk Væddeløbsbane néven; a megnyitó versenynapon kb. 15 000 néző volt jelen. 1200 m, 250 m célegyenes. STÁTUSZ: az utolsó versenynap 2021. október 23-án volt; a területet a Kirkbi A/S vásárolta meg, ma lakónegyed épül rajta. Ezzel Dániában 7 ügetőpálya maradt. Forrás: Dansk Hestevæddeløb (2021)"},
        {"name":"Fyens Væddeløbsbane","slug":"fyens-vaeddelobsbane","city":"Odense","lat":55.3756,"lng":10.3493,"founded":null,"status":"active","length":1000,"direction":"left","org":"Fyens Væddeløbsbane","ownSite":"https://www.fvb-odense.dk/","operatorSite":null,"operatorName":null,"note":"Odense nyugati részén; galopp és ügető egyaránt. 1000 m, 19,5 m széles, 250 m célegyenes"},
        {"name":"Skive Trav","slug":"skive-trav","city":"Skive","lat":56.5316,"lng":9.0333,"founded":null,"status":"active","length":null,"direction":"left","org":"Skive Trav","ownSite":"https://www.skive-trav.dk/","operatorSite":null,"operatorName":null,"note":"Itt versenyzett a legendás dán ügető, Tarok"},
        {"name":"Racing Arena Aalborg","slug":"racing-arena-aalborg","city":"Aalborg","lat":57.0532,"lng":9.8766,"founded":null,"status":"active","length":null,"direction":"left","org":"Aalborg Væddeløbsbane","ownSite":"https://www.aav.dk/","operatorSite":null,"operatorName":null,"note":"Észak-Jylland pályája, Spar Nord Arena néven is ismert"},
        {"name":"Nykøbing F. Travbane","slug":"nykobing-f-travbane","city":"Nykøbing Falster","lat":54.7274,"lng":11.9171,"founded":null,"status":"active","length":null,"direction":"left","org":"Nykøbing F. Travbane","ownSite":"https://www.nyktrav.dk/","operatorSite":null,"operatorName":null,"note":"Falster szigetének pályája, Dánia déli részén"},
        {"name":"Bornholms Brand Park","slug":"bornholms-brand-park","city":"Aakirkeby (Bornholm)","lat":55.1261,"lng":14.9208,"founded":null,"status":"active","length":null,"direction":"left","org":"Bornholms Brand Park","ownSite":"https://www.bornholmsbrandpark.dk/","operatorSite":null,"operatorName":null,"note":"Bornholm szigetének ügetőpályája a Balti-tengeren"},
    ],
    DEU: [
        {"name":"Trabrennbahn Pfarrkirchen","slug":"trabrennbahn-pfarrkirchen","city":"Pfarrkirchen","lat":48.43251667,"lng":12.938,"founded":1895,"surface":"homok","status":"active","length":1000,"direction":null,"org":null,"ownSite":null,"operatorSite":"https://www.hvtonline.de/","operatorName":"Hauptverband für Traberzucht (HVT)","note":"Koordináta forrása: OpenStreetMap (Nominatim) + Wikipédia (de) – Pfarrkirchen. Pálya forrása: Hauptverband für Traberzucht (hvtonline.de) 2026-os versenynaptár. 1000 m homokpálya. BAJORORSZÁG ELSŐ ÜGETŐPÁLYÁJA: a város saját közlése szerint 1895-ben épült – a képaláírás viszont 1896-os megnyitást ír, a kettő eltér. A hagyományos versenyeket pünkösd hétvégéjén rendezik, csúcspontjuk a pünkösdi keddi Bayerisches Zuchtrennen. A pálya homokpályás MOTORVERSENYEKNEK is otthont ad, és többször rendezett Sandbahn-világbajnokságot. Két egyesület: Trabrennverein Pfarrkirchen e.V. és Rennsportclub Pfarrkirchen e.V. Koordináta a város térképlinkjéből: 48°25'40,8\"N, 12°55'54,7\"E. Forrás: Pfarrkirchen város hivatalos oldala + WETTSTAR, 2026-10"},
        {"name":"Trabrennbahn Berlin-Mariendorf","slug":"trabrennbahn-berlin-mariendorf","city":"Berlin","lat":52.4273,"lng":13.3906,"founded":1913,"surface":"homok","status":"active","length":1200,"direction":null,"org":"Berliner Trabrenn-Verein e.V.","ownSite":null,"operatorSite":"https://www.hvtonline.de/","operatorName":"HVT – Hauptverband für Traberzucht","note":"Németország legrangosabb ügetőpályája, a Deutsches Traber-Derby otthona; a HVT (szövetség) központi elszámolóhelye is itt működik. HOSSZ ÉS TALAJ MÁSODLAGOS FORRÁSBÓL: egy német fogadási portál szerint a kör 1200 m és homokpálya. Szövetségi megerősítés egyelőre nincs – a HVT pályánkénti aloldala (hvtonline.de/tracks/bm) a lekérés idején szerverhibát adott, ezért az adat MEGERŐSÍTÉSRE VÁR. Forrás: pferdewettendeutschland.com pályaáttekintés, 2026-10. MEGEMELT ÍVŰ OVÁLIS, 1200 m, homokpálya, 1913-ban nyílt, 8 000 néző. A NÉMET ÜGETŐSPORT KÖZPONTJA: itt fut a Deutsches Traber-Derby, az Adbell Toddington- és a Buddenbrock-Rennen, 2013 óta pedig a Breeders Crown. Pályarekord: 1:09,5 az 1609 m-es távon (Jimmy Ferro BR, 2025). Cím: Mariendorfer Damm 222-298, Berlin. Üzemeltető: MTG Mariendorfer Trabrenn GmbH & Co. Verwaltungs-KG. IRÁNY: egyetlen forrás sem közli. Forrás: WETTSTAR pályaadatlap (a német totalizátor üzemeltetője), 2026-10","nagyversenyek":["Deutsches Traber-Derby","Deutsches Stuten-Derby","Buddenbrock-Rennen"]},
        {"name":"Trabrennbahn Berlin-Karlshorst","slug":"trabrennbahn-berlin-karlshorst","city":"Berlin","lat":52.476,"lng":13.5267,"founded":1894,"surface":"homok","status":"active","length":1200,"direction":null,"org":"Trabrennbahn Karlshorst","ownSite":null,"operatorSite":"https://www.hvtonline.de/","operatorName":"HVT – Hauptverband für Traberzucht","note":"Berlin második pályája, 1609 m-es (mile) távokkal; havi bolhapiacnak is otthont ad. HOSSZ-ELLENTMONDÁS: az adatbázisunkban 1609 m (egy mérföld) szerepel, egy német pályaáttekintés viszont 1000 m-t ír. A kettő nem egyeztethető össze, és egyik sem szövetségi forrás, ezért a meglévő értéket NEM írtam át – DÖNTÉSRE VÁR. A HVT saját aloldala (hvtonline.de/tracks/bk) a lekérés idején szerverhibát adott. Forrás: pferdewettendeutschland.com pályaáttekintés, 2026-10. HOSSZ JAVÍTVA: korábbi adatunk 1609 m (egy mérföld) volt, ami TÉVES – a WETTSTAR szerint a körpálya 1200 m. FIGYELEM, HÁROM ELTÉRŐ SZÁM VOLT FORGALOMBAN: a mi 1609 m-ünk, egy fogadási portál 1000 m-e és a WETTSTAR 1200 m-e; a totalizátor-üzemeltető adatát vettem alapul. Homokpálya. TÖRTÉNET: 1894-ben GALOPP-pályaként nyílt, a második világháború után építették át ügetőpályává, mai formáját 1985-ben kapta. A 37 hektáros területet 2004 óta a Pferdesportpark Berlin-Karlshorst e.V. üzemelteti. Cím: Treskowallee 159, Berlin. Helyi trénerek: Zwiener, Oikarinen, Buley, Hönemann, Scholaen. IRÁNY: nincs rá forrás. Forrás: WETTSTAR pályaadatlap (a német totalizátor üzemeltetője), 2026-10"},
        {"name":"Trabrennbahn Gelsenkirchen","slug":"trabrennbahn-gelsenkirchen","city":"Gelsenkirchen","lat":51.5049,"lng":7.0559,"founded":1912,"surface":"homok","status":"active","length":1200,"direction":"right","org":"Gelsentrab","ownSite":null,"operatorSite":"https://www.hvtonline.de/","operatorName":"HVT – Hauptverband für Traberzucht","note":"Németország egyik legnagyobb ügetőpályája, a Ruhr-vidék központjában; a versenynaptár egyik legaktívabb helyszíne. FIGYELEM, JOBBKEZES PÁLYA (right-handed course) – ez a német pályákon NEM egységes: a müncheni Daglfing balkezes. Országos irányszabályt ezért nem alkalmazunk Németországra. 1200 m, 1912-ben nyílt, GelsenTrabPark néven is ismert, a Feldmark városrészben. Kapacitás kb. 30 000 néző; az 1965-ben épült, 1979-ben kibővített és 2002-ben felújított lelátó 112 m hosszú, négy szinten 9 600 üléssel, VIP-lounge-dzsal. Koordináta: 51°30'21\"N, 7°3'30\"E. A talajról a forrás nem ír. Forrás: Wikipédia (en) – Trabrennbahn Gelsenkirchen, 2026-10. FIGYELEM, JOBBKEZES PÁLYA – és ez a német pályákon NEM egységes: Daglfing és Straubing balkezes. Országos irányszabályt ezért Németországra nem alkalmazunk. 1200 m homokpálya, 1912-ben nyílt, GelsenTrabPark néven is fut, a Feldmark városrészben. Kapacitás akár 30 000 néző; az 1965-ben épült, 1979-ben kibővített és 2002-ben felújított lelátó 112 m hosszú, négy szinten 9 600 üléssel, VIP-lounge-dzsal. Cím: Nienhausenstraße 42, Gelsenkirchen. Egyesület: Trabrennverein Gelsenkirchen e.V. / GelsenTrabPark e.V. Helyi tréner: Ralf Oppoli. Koordináta: 51°30'21\"N, 7°3'30\"E. Forrás: WETTSTAR pályaadatlap (a német totalizátor üzemeltetője), 2026-10 + Wikipédia (en)"},
        {"name":"Trabrennbahn München-Daglfing","slug":"trabrennbahn-munchen-daglfing","city":"München","lat":48.1421,"lng":11.6576,"founded":1902,"surface":"homok","finalStraight":250,"status":"active","length":1000,"direction":"left","org":"Münchener Traber-Zucht- und Rennverein","ownSite":null,"operatorSite":"https://www.hvtonline.de/","operatorName":"HVT – Hauptverband für Traberzucht","note":"Bajorország fő ügetőpályája; havonta kétszer versenynap, nőknek és gyerekeknek ingyenes belépéssel. HÁROM EGYMÁSBA ILLESZTETT OVÁLIS: a külső versenypálya 1000 m és BALKEZES (Linkskurs), a középső edzőpálya 800 m, a belső lassúpálya 600 m. 1902 OKTÓBERÉBEN nyílt, Ludwig koronaherceg (a későbbi III. Lajos bajor király) jelenlétében. Két lelátó: egy háromszintes 660 üléssel és egy kétszintes 450 üléssel, mindkettőben fogadóterem és étterem. Koordináta: 48°8'36\"N, 11°39'27\"E. A talajról a forrás nem ír. Forrás: Wikipédia (de) – Trabrennbahn Daglfing, 2026-10. HÁROM EGYMÁSBA ILLESZTETT OVÁLIS: külső versenypálya 1000 m, középső edzőpálya 800 m, belső lassúpálya 600 m. BALKEZES (Linkskurs), homokpálya, 250 m-es célegyenes. 1902 OKTÓBERÉBEN nyílt, Ludwig koronaherceg (a későbbi III. Lajos bajor király) jelenlétében. Pályarekord: 1:12,1 az 1609 m-en (Robert Bi, 2013, Bayern-Pokal). Kapacitás 4 000-5 000 néző; két lelátó (háromszintes 660, kétszintes 450 üléssel), mindkettőben fogadóterem és étterem. Cím: Rennbahnstr. 35, München. Egyesület: Münchner Trabrenn- und Zuchtverein e.V. Koordináta: 48°8'36\"N, 11°39'27\"E. Forrás: WETTSTAR pályaadatlap (a német totalizátor üzemeltetője), 2026-10 + Wikipédia (de)"},
        {"name":"Trabrennbahn Mönchengladbach","slug":"trabrennbahn-monchengladbach","city":"Mönchengladbach","lat":51.2325,"lng":6.4911,"founded":1892,"surface":"homok","status":"active","length":1000,"direction":null,"org":"Verein zur Förderung des Rheinischen Trabrennsportes e.V.","ownSite":"http://www.mgtrab.de/","operatorSite":null,"operatorName":null,"note":"ELLENŐRZVE (2026): AKTÍV, DE VESZÉLYEZTETETT. 2026-ra 13 versenynapot terveztek (a január 25-i és március 15-i elmaradt); kiemelt futamok: Großer Preis der Stadt Mönchengladbach (július 19.), Großer Preis des Rheinischen Karnevals (november 15.). A pálya a Niers folyó mellett, a repülőtér szomszédságában fekszik. FENYEGETÉS: a város 2027-től ipari-kereskedelmi övezetté alakítaná a 232 hektáros területet; a \"Go4Gewerbe\" tartományi programból 2,3 millió eurós állami garanciát kapott erre. A bérleti szerződést a város évente csak egy évre hosszabbítja, így nincs tervezési biztonság. A HVT (német ügetőszövetség) elnöke levélben kérte NRW miniszterelnökét a pálya megőrzésére. 1000 m homokpálya, 10 000 néző. Évente kb. 140 futam, több mint 1 000 induló lóval. A fenntartó Verein für Förderung der Traberzucht des Niers-Nordkanal-Bezirks 1892-ben alakult; az első ügetőversenyeket 1893-ban rendezték a Niersbrücke mellett. Első közönséghelyek 1919, főlelátó 1975. Cím: Am Flughafen 5, Mönchengladbach. Helyi trénerek: Wolfgang és Michael Nimczyk. FIGYELMEZTETÉS A JÖVŐRE: a WETTSTAR szerint 2029-TŐL a terület kereskedelmi átstrukturálását tervezik – a pálya jövője ezért nyitott. IRÁNY: nincs rá forrás. Forrás: WETTSTAR pályaadatlap (a német totalizátor üzemeltetője), 2026-10"},
        {"name":"Trabrennbahn Bahrenfeld","slug":"trabrennbahn-bahrenfeld","city":"Hamburg","lat":53.5765,"lng":9.8925,"founded":1880,"surface":"homok","status":"active","length":1040,"direction":null,"org":"Hamburger Renn-Club","ownSite":null,"operatorSite":"https://www.hvtonline.de/","operatorName":"HVT – Hauptverband für Traberzucht","note":"Észak-Németország fő pályája; nagyszabású koncerthelyszínként is ismert (Ed Sheeran, Foo Fighters, Robbie Williams). 1040 m homokpálya, 1880. JÚNIUS 20-án nyílt – ezzel a nyilvántartásban Németország legidősebb ügetőpályája. Kapacitás kb. 30 000 néző; nagy szabadtéri koncerteken akár 70 000 látogató. Saját oldal: hamburgtrab.de. IRÁNY: nincs rá forrás. Forrás: WETTSTAR pályaadatlap (a német totalizátor üzemeltetője), 2026-10","nagyversenyek":["Großer Preis von Deutschland"]},
        {"name":"Trabrennbahn Straubing","slug":"trabrennbahn-straubing","city":"Straubing","lat":48.8699,"lng":12.5626,"founded":null,"surface":"homok","status":"active","length":900,"direction":"left","org":"Straubinger Trabrennverein","ownSite":null,"operatorSite":"https://www.hvtonline.de/","operatorName":"HVT – Hauptverband für Traberzucht","note":"Alsó-bajorországi, történelmi hangulatú pálya. 900 m-es BALKEZES ovális homokpálya, a belső edzőpálya 700 m. Autostart-távok: 1925, 2400 és 2825 m; szalagos rajt (Bänderstart): 1900, 2400 és 2800 m. Cím: Ejadonstraße 45, Straubing. Egyesület: Zucht- und Trabrennverein Straubing e.V.; a területen a TG Rennbahn Straubing e.V. díjugratást és díjlovaglást is rendez. ÉVSZÁM-ELLENTMONDÁS: az egyesület 1873 óta létezik, a mai területet viszont 1901-ben adták át – a WETTSTAR mindkettőt közli, egymásnak ellentmondva. 2026. november 14-én a szezonzáró a pálya 125. évfordulóját ünnepli (ami az 1901-es dátummal egyezik). Forrás: WETTSTAR pályaadatlap (a német totalizátor üzemeltetője), 2026-10"},
        {"name":"Trabrennbahn Dieburg","slug":"trabrennbahn-dieburg","city":"Dieburg","lat":49.905,"lng":8.8133,"founded":null,"status":"active","length":1000,"width":15,"direction":"left","surface":null,"org":"Hessischer Trabersportverein e.V.","ownSite":null,"operatorSite":"https://www.hvtonline.de/","operatorName":"HVT (Hauptverband für Traberzucht)","note":"1000 m hosszú, 15 m SZÉLES pálya – a nyilvántartás egyik legszűkebb német pályája. IRÁNY: az óramutató járásával ELLENTÉTES (a forrás szó szerint: gegen den Uhrzeigersinn), tehát balkezes. B-KATEGÓRIÁS pálya (a német rendszerben az A- és B-pálya között a díjazás a fő különbség, C-pályán nincs teljes értékű verseny). A pálya a 20 hektáros Annenhof területén, Dieburg és Darmstadt között, az L3094 mellett fekszik. A fenntartó Hessischer Trabersportverein e.V. 1987-ben alakult, a Dieburger Trabrenntagot 1989 óta minden szeptemberben megrendezik. Műszaki felszerelés: célfotó, versenyfelvétel, startautó, hangosítás, totalizátor. Koordináta: 49°54'18\"N, 8°48'48\"E (a falu/pályakörnyék középpontja, pontosításra vár). TALAJ: nincs rá forrás. Forrás: Wikipédia (de) – Trabrennbahn Dieburg, 2026-10"},
        {"name":"Rennbahn im Drensteinfurter Erlfeld","slug":"rennbahn-im-drensteinfurter-erlfeld","city":"Drensteinfurt","lat":51.79444,"lng":7.73917,"founded":null,"status":"active","length":850,"direction":null,"surface":"fű","org":"Rennverein Drensteinfurt u. Umgegend e.V.","ownSite":"https://www.rennverein-drensteinfurt.de/","operatorSite":"https://www.hvtonline.de/","operatorName":"HVT (Hauptverband für Traberzucht)","note":"FÜVES ÜGETŐPÁLYA – a WETTSTAR kifejezetten kiemeli, hogy ez ritkaság az ügetősportban. Kb. 850 m. Évi EGY versenynap, jellemzően július első vasárnapján vagy röviddel az észak-rajna-vesztfáliai nyári szünet előtt; a HVT a pályát CDR kóddal tartja nyilván. Cím: Droste-Hülshoff-Str. 15, 48317 Drensteinfurt. Kísérőprogram: kalapverseny, tombola, gyerekprogramok. KOORDINÁTA: a település középpontja (Wikipédia) – a pálya pontos helye ellenőrzésre vár. IRÁNY: nincs rá forrás. Forrás: WETTSTAR pályaadatlap (a német totalizátor üzemeltetője), 2026-10"},
        {"name":"Trabrennbahn Bedburg-Hau","slug":"trabrennbahn-bedburg-hau","city":"Bedburg-Hau","lat":51.76667,"lng":6.18333,"founded":2006,"status":"active","length":997,"direction":null,"surface":"homok","org":"Rennverein Heisterfeldshof Bedburg-Hau e.V.","ownSite":null,"operatorSite":"https://www.hvtonline.de/","operatorName":"HVT (Hauptverband für Traberzucht)","note":"NÉMETORSZÁG LEGÚJABB ÜGETŐPÁLYÁJA: 997 m homokpálya, az első nyilvános próbafutamokat 2006. MÁJUS 6-án tartották. A fenntartó Rennverein Heisterfeldshof Bedburg-Hau e.V. 2004-ben alakult. Cím: Waldstr. 34 b, 47551 Bedburg-Hau. KOORDINÁTA: a település középpontja (Wikipédia) – a pálya pontos helye ellenőrzésre vár. IRÁNY: nincs rá forrás. Forrás: WETTSTAR pályaadatlap (a német totalizátor üzemeltetője), 2026-10"},
        {"name":"Jaderennbahn Hooksiel","slug":"jaderennbahn-hooksiel","city":"Hooksiel (Wangerland)","lat":53.63567,"lng":8.0404,"founded":null,"status":"active","length":800,"direction":null,"surface":"fű","org":"Hooksieler Rennverein e.V.","ownSite":null,"operatorSite":"https://www.hvtonline.de/","operatorName":"HVT (Hauptverband für Traberzucht)","note":"FÜVES PÁLYA az északi-tengeri parton, kb. 800 m. A Hooksieler Renntage jellemzően JÚLIUS több szerdáján zajlik; a WETTSTAR szerint a versenyek hosszú hagyományra tekintenek vissza, de alapítási évet nem ad. Csak ügetőversenyeket említ. Cím: Oesterdieken, 26434 Hooksiel. KOORDINÁTA HIÁNYZIK: egyik forrás sem közli, csak a címet – ezért a pálya EGYELŐRE NEM JELENIK MEG A FÖLDGÖMBÖN. Pótlása a koordinata.mjs dolga. Forrás: WETTSTAR pályaadatlap (a német totalizátor üzemeltetője), 2026-10. KOORDINÁTA MEGVAN (2026-10-25): a német utcanyilvántartás egy \"Trabrennbahn Hooksiel\" nevű utcát tart nyilván Wangerlandban, 53,6356735 / 8,0403985 – ez gyakorlatilag magának a pályának a helye, nem falu-középpont. Forrás: strassen-in-deutschland.de"},
        {"name":"Trabrennbahn Hopfenmeile","slug":"trabrennbahn-hopfenmeile","city":"Pfaffenhofen an der Ilm","lat":48.53694,"lng":11.48917,"founded":1981,"status":"unknown","length":804,"direction":null,"surface":null,"org":"Oberbayerischer Trabrennverein","ownSite":null,"operatorSite":"https://www.hvtonline.de/","operatorName":"HVT (Hauptverband für Traberzucht)","note":"804,5 m – PONTOSAN FÉL ANGOL MÉRFÖLD, innen a pálya neve is (Hopfenmeile, a komlóvidékre utalva). 1981-ben nyílt, az első versenyt Hans Eisenmann bajor mezőgazdasági miniszter indította; 1982-ben 600 fő feletti lelátó, 1983-ban rendezvényterem épült. Fénykorában ÉVI 43 VERSENYNAP volt itt, március közepétől december végéig – ez országosan kiemelkedő szám. STÁTUSZ UNKNOWN: a Wikipédia-szócikk a pályát részben múlt időben említi, és a WETTSTAR mai ügetőpálya-jegyzékében (11 tiszta ügetőpálya) NEM szerepel – a jelenlegi működés tehát kérdéses. Koordináta: 48°32'13\"N, 11°29'21\"E. Forrás: Wikipédia (de) – Hopfenmeile + WETTSTAR pályajegyzék, 2026-10"},
        {"name":"Trabrennbahn Dinslaken","slug":"trabrennbahn-dinslaken","city":"Dinslaken","lat":51.55672,"lng":6.73428,"founded":1954,"status":"closed","length":800,"direction":null,"surface":null,"org":"Niederrheinischer Trabrennverein Dinslaken e.V.","ownSite":null,"operatorSite":null,"operatorName":null,"note":"BEZÁRT: az utolsó versenynap 2022. DECEMBER 31-én volt, az épületeket 2023-2024-ben lebontották. A Trabrennbahn am Bärenkamp 1954-ben épült a Haus Bärenkamp egykori mezőgazdasági birtok körül (17 000 m², 3 600 m³ földmozgatás), a lelátó 1969-ben nyílt. TECHNIKATÖRTÉNETI JELENTŐSÉG: 1972-ben EURÓPÁBAN ELSŐKÉNT kapott MŰANYAG pályaborítást (az építéshez 2 850 m³ kazánsalakot használtak). Versenytáv-hossz 800 m, 30-nál több lóbox, vendéglátás 2 000 főre. Koordináta: 51°33'24,2\"N, 6°44'3,4\"E. Forrás: Wikipédia (de) – Trabrennbahn Dinslaken, 2026-10"},
        {"name":"Rennbahn Saarbrücken-Güdingen","slug":"rennbahn-saarbruecken-guedingen","city":"Saarbrücken-Güdingen","lat":49.1973,"lng":7.0297,"founded":1948,"status":"active","length":null,"direction":null,"surface":"fű","org":"Rennclub Saarbrücken e.V.","ownSite":null,"operatorSite":"https://www.hvtonline.de/","operatorName":"HVT (Hauptverband für Traberzucht)","note":"VEGYES PÁLYA: galoppot ÉS ügetőversenyt is rendez – a WETTSTAR a vegyes (Galopp/Trab) kategóriába sorolja, nem a tiszta ügetőpályák közé. Füves, és a forrás szerint KIFEJEZETTEN RÖVID, de számot nem ad. 1948-ban nyílt. Cím: Großblittersdorfer Straße 329, 66130 Saarbrücken. KOORDINÁTA HIÁNYZIK, ezért a pálya egyelőre nem jelenik meg a földgömbön. Forrás: WETTSTAR pályaadatlap (a német totalizátor üzemeltetője), 2026-10. KOORDINÁTA PÓTOLVA (2026-10-25): Güdingen VÁROSRÉSZ középpontja (49,1973 / 7,0297, onlinestreet) – a pálya a Großblittersdorfer Straße mentén, a Saar közelében fekszik, tehát a pontos pont még ellenőrzésre vár. Sem a Deutscher Galopp pályalapja, sem a WETTSTAR, sem a klub oldala nem közöl koordinátát."},
    ],
    AUT: [
        {"name":"Trabrennbahn Krieau","slug":"trabrennbahn-krieau","city":"Bécs","lat":48.2106,"lng":16.4143,"founded":1878,"status":"active","length":1000,"direction":"left","org":"Wiener Trabrenn-Verein","ownSite":null,"operatorSite":"https://www.krieau.at/","operatorName":"Wiener Trabrenn-Verein","note":"1878. szeptember 29-én nyílt – EURÓPA MÁSODIK LEGRÉGEBBI ÜGETŐPÁLYÁJA; csak a moszkvai Központi Hippodrom (1834) idősebb nála. Ma is eredeti helyén működik, a bécsi Leopoldstadt kerületben, a Prater park mellett. Az Osztrák Ügető Derby és a Graf Kálmán Hunyady Memorial otthona (utóbbi magyar vonatkozású névadóval). 1000 m, homokos talaj; a Traberzentrale besorolásában A-kategóriás pálya (A: min. 1000 m, B: min. 800 m). Évi 20+ versenynappal Ausztria legnagyobb versenyszervezője; a 141. osztrák derbit 2026. június 21-én rendezték","nagyversenyek":["Österreichisches Traber-Derby","Graf Kálmán Hunyady-Gedenkrennen","Österreichisches Flieger-Derby","Anton Poschacher-Gedenkrennen","Theodor Mautner-Markhof-Gedenkrennen"]},
        {"name":"Welser Trabrennbahn","slug":"welser-trabrennbahn","city":"Wels","lat":48.149663,"lng":14.014183,"founded":null,"status":"active","length":null,"direction":"left","org":null,"ownSite":null,"operatorSite":null,"operatorName":"Traberzentrale","note":"Ausztria legnagyobb B-pályás versenyszervezője, évi 10+ versenynappal. 64 000 m², fedett tribün, ingyenes belépés. Koordináta forrása: Overpass/OSM település (relation/6360136) + OpenStreetMap (Nominatim). Pálya forrása: Traberzentrale 2026-os versenynaptár. A pálya saját közlése szerint 64 000 m²-es terület a welsi Messegelände mellett, a Trabrennplatz Rosenaun; ÉVI 10-NÉL TÖBB VERSENYNAP, és a Welser Trabrennverein Ausztria legnagyobb B-PÁLYÁS versenyszervezője. A szövetség (Traberzentrale) pályajegyzékében is szerepel. HOSSZ, TALAJ, IRÁNY: a pálya saját oldala sem közli – a B-kategória a német-osztrák rendszerben legalább 800 m-t jelent, de ez nem a konkrét adat, ezért nem írtam be. Forrás: welser-trabrennbahn.at + traberzentrale.at, 2026-10"},
        {"name":"Trabrennbahn Baden","slug":"trabrennbahn-baden","city":"Baden bei Wien","lat":48.0139,"lng":16.2587,"founded":1892,"status":"active","length":1000,"direction":"left","surface":"homok","org":"Badener Trabrennverein (BTV)","ownSite":"https://traben-in-baden.at/","operatorSite":null,"operatorName":"Traberzentrale","note":"A HUNYADY-GEDENKRENNEN HELYSZÍNE 1960-BAN – egyetlen alkalommal, a bécsi Krieau helyett (a WTV történeti oldalának adata). A verseny egyébként a Krieau futama. | Ausztria harmadik ügetőpályája a Krieau és Wels mellett, évi 11 versenynappal. TELJES MŰSZAKI ADATLAP a klub saját közléséből: 1000 m, HOMOKOS talaj, BALKEZES (Linkskurs), belső pálya 800 m, szalagos rajtfülkék 1600, 2100, 2600 és 3100 m-en, egy rajtsorban hét induló. Pályarekord: 1:11,4 (Romi Mms, 2016). TÖRTÉNET: a Trabrennverein zu Baden bei Wien 1892-ben alakult (első elnöke Alexander Solms-Braunfels herceg), az első versenynap 1893. július 16-án volt kb. 15 000 nézővel. 1895-től itt rendezték a Championship von Europát, amely hamar a kontinens legfontosabb futama lett; 1913 után a világháború miatt nemzetközi bajnokság nem volt, a nemzeti versenyek 1916-ban indultak újra. 1938-ban az egyesületet feloszlatták, vagyonát a bécsi egyesület vette át, a pálya 1947-ben került vissza; 1943 és 1949 között nem volt verseny. 1950-ben bevezették a célfotót, 1967-től rendszeres csütörtök esti versenynapok. FŐ FUTAMOK: Ascot von Baden (TSK Gold Cup), Badener Meile, St. Leger, Stuten-Derby, Zukunfts-Preis, Amatőr Badener Meile, KR Hochstaffl-emlékfutam. CÍM: Wiener Straße 84, 2500 Baden – FIGYELEM, KÉT CÍM: a klub és Baden város oldala a Wiener Straße 84-et adja, Alsó-Ausztria rendezvénynaptára a Mühlgasse 69-et; valószínűleg két bejárat ugyanahhoz a komplexumhoz. KOORDINÁTA: a baden.at térképlinkjéből, EGYETLEN FORRÁS – műholdas ellenőrzésre vár. Forrás: traben-in-baden.at (klub, 2026-os naptár és pályaadatok) + baden.at + MeinBezirk pályatörténet (1892-2021), 2026-10","nagyversenyek":["Graf Kálmán Hunyady-Gedenkrennen"]},
        {"name":"Magna Racino Ebreichsdorf","slug":"magna-racino-ebreichsdorf","city":"Ebreichsdorf","lat":47.967,"lng":16.4,"founded":null,"status":"active","length":1025,"direction":"left","surface":"homok","org":"Austrian Racehorse Owner Club (AROC)","ownSite":null,"operatorSite":"https://www.traberzentrale.at/","operatorName":"Traberzentrale","note":"HÁROM KONCENTRIKUS PÁLYA: a BELSŐ az ügetőpálya, 1025 m, HOMOK – egyszerre 9 traber futhat, két sorban legfeljebb 16 ló. A középső galopp-pálya homokos 1600 m (8 furlong, 16 ló), a külső galopp füves 1760 m (9 furlong, 18 ló, startgéppel). REFLEKTOROS, tehát sötétben és rossz időben is rendezhető verseny. A versenyek TÖBBSÉGE ÜGETŐVERSENY, a galopp csak kis szerepet játszik. A több mint 200 hektáros komplexum Bécstől kb. 20 percre, Baden kerületben; Frank Stronach utolsó nagy ausztriai ingatlanjaként a Sakoyah Beteiligungsverwaltungs GmbH vásárolta meg. A versenyeket az AROC rendezi. KOORDINÁTA: Ebreichsdorf település középpontja (Wikipédia) – a pálya pontos helye ellenőrzésre vár. IRÁNY: nincs rá forrás. Forrás: traberzentrale.at pályajegyzék + WETTSTAR.news pályaleírás, 2026-10"},
        {"name":"Trabrennbahn Edelhof","slug":"trabrennbahn-edelhof","city":"Edelhof (Zwettl)","lat":48.60627,"lng":15.22311,"founded":null,"status":"active","length":null,"direction":"left","surface":null,"org":null,"ownSite":"http://trabrennbahn.edelhof.at/","operatorSite":"https://www.traberzentrale.at/","operatorName":"Traberzentrale","note":"A WALDVIERTEL ÜGETŐPÁLYÁJA, az osztrák szövetség (Traberzentrale) pályajegyzékében szerepel. A NÖN helyi lap beszámolója szerint a pálya a 30. évfordulóját ünnepelte egy nyolcfutamos versenynappal, amiből kb. 1989-es indulás következik – de ez KÖVETKEZTETÉS, nem forrásolt évszám, ezért a founded mező üres. HOSSZ, TALAJ, IRÁNY ÉS KOORDINÁTA HIÁNYZIK: a pálya saját oldala nem volt elérhető, Zwettl város oldala hibát adott – ezért a pálya egyelőre nem jelenik meg a földgömbön. Forrás: traberzentrale.at pályajegyzék + NÖN (Zwettl), 2026-10. KOORDINÁTA PÓTOLVA (2026-10-25): Zwettl város oldalának útvonaltervező-paramétereiből (Y=48606268, X=15223105 → 48,606268 / 15,223105), ami az Edelhof 1 birtokra mutat. A Wikipédia megerősíti, hogy Edelhofban van Trabrennbahn, és hogy a 2008-as zwettli futballstadion \"a Trabrennbahn közelében\" épült. A pálya pontos pontja ellenőrzésre vár."},
        {"name":"Trabrennbahn Lafferhof","slug":"trabrennbahn-lafferhof","city":"St. Johann in Tirol","lat":47.526808,"lng":12.450806,"founded":null,"status":"active","length":null,"direction":"left","org":"Tiroler Trabrenn- und Traberzuchtverband","ownSite":"http://www.trabrennbahn.at/","operatorSite":"https://www.traberzentrale.at/","operatorName":"Zentrale für Traber-Zucht und -Rennen in Österreich","note":"TIROL EGYETLEN ÜGETŐPÁLYÁJA, saját honlappal (trabrennbahn.at). Fő eseménye a minden év december 26-án futó Stefanirennen, fogadási lehetőséggel. Programjában kocsis ügető (Trabfahren), nyereg alatti ügető (Trabreiten) és pónifutam. A pályán pferdeschlittenrennen, azaz lószánverseny is megy – a tiroli szövetség ennek a dachverbandja, ezért a korábbi kutatásban bizonytalan volt, hogy van-e önálló ügetőpálya. Van."},
        {"name":"Trabrennbahn Altheim","slug":"trabrennbahn-altheim","city":"Altheim (Oberösterreich)","lat":48.259534,"lng":13.232453,"founded":null,"status":"active","length":null,"direction":"left","org":"Renn- und Reitverein Altheim","ownSite":null,"operatorSite":"https://www.traberzentrale.at/","operatorName":"Zentrale für Traber-Zucht und -Rennen in Österreich","note":"HAGYOMÁNYOS MÁJUS 1-JEI ÜGETŐNAP, a Renn- und Reitverein Altheim szervezésében; a 2026-os versenynap is lefutott. Címe Rennbahnstraße 35, 4950 Altheim, Felső-Ausztria. Egynapos, egyesületi pálya – nem totalizatőrös nagypálya, ezért nem szerepel a szövetség fő pályalistáján, de valódi, évente visszatérő ügetőnappal."},
        {"name":"Trabrennbahn Gröbming","slug":"trabrennbahn-grobming","city":"Gröbming (Steiermark)","lat":47.446217,"lng":13.892548,"founded":null,"status":"active","length":null,"direction":"left","org":"Trabrennbahn Gröbming","ownSite":null,"operatorSite":"https://www.traberzentrale.at/","operatorName":"Zentrale für Traber-Zucht und -Rennen in Österreich","note":"STÁJERORSZÁGI ÜGETŐPÁLYA a Rennbahnstraßén, 8962 Gröbming. FENNTARTÁS A FORRÁSRÓL: ezt a pályát egyelőre csak másodlagos forrás adja (a német Wikipedia pályalistája ügetőpályaként, a Google Places pedig race_course típussal). Szövetségi versenynaptárban eddig nem sikerült megerősíteni, mert a traberzentrale.at a terminlistát csak letölthető PDF-ben adja, ami nem volt olvasható. KÖVETKEZŐ LÉPÉS: a Renntermine 2026 PDF átnézése; ha abban nincs gröbmingi nap, a rekord státusza unknown-ra vagy historical-ra módosul."},
    ],
    NLD: [
        {"name":"Victoria Park Wolvega","slug":"victoria-park-wolvega","city":"Wolvega (Frízföld)","lat":52.8834,"lng":6.0097,"founded":1964,"status":"active","length":1000,"direction":"left","org":"Victoria Park Wolvega","ownSite":"https://www.victoriaparkwolvega.nl/","operatorSite":null,"operatorName":null,"note":"A GOUDEN ZWEEP HELYSZÍNE 1999-BEN ÉS 2000-BEN. A vándordíj az 1883-ban III. Vilmos és Emma királyné által adományozott aranykorbács; a verseny 1955 és 1990 között Mereveld, Groningen, Hilversum és Duindigt között váltakozott, 1991 óta Duindigt a helyszíne. | HOLLANDIA VEZETŐ ÜGETŐPÁLYÁJA, sokak szerint Európa egyik legszebbje. 1964 óta; 1000 m-es pálya. Kiemelt futamok: Prijs der Giganten, Derby der Vierjarigen, Championnat des Trotteurs Français","nagyversenyek":["Gouden Zweep"]},
        {"name":"Alkmaar ZEturf Arena","slug":"alkmaar-zeturf-arena","city":"Alkmaar (Észak-Holland)","lat":52.6212,"lng":4.7325,"founded":null,"status":"active","length":null,"direction":"left","org":"Drafbaan Alkmaar","ownSite":"https://drafbaanalkmaar.nl/","operatorSite":"https://ndr.nl/","operatorName":"Stichting Nederlandse Draf- en Rensport (NDR)","note":"ÜZEMELTETŐ ÉS HONLAP JAVÍTVA (2026-12-07). Korábban a Victoria Park Wolvega – egy MÁSIK holland pálya – szerepelt üzemeltetőként, és a kártyán annak honlapjára mutatott a link. A pályának SAJÁT honlapja van (drafbaanalkmaar.nl), az üzemeltetést pedig 2022. MÁRCIUS 9-én a De Baan Alkmaar BV vette át: a SEDA három vezetőségi tagja (Kees de Groot, Robin Goudsblom, Harm van der Jagt) és Peter Delis tanácsadó vette át az örökbérleti jogot a PSV Vooruittól, és a helyszínt „draf- en evenementencentrum De Baan Alkmaar BV” néven jegyezték be. Cím: Koning Willem Alexanderlaan 4, 1815 LV Alkmaar. Az `operatorSite` ezért az országos NDR-re mutat, mint a többi holland rekordnál. | Hollandia második legfontosabb ügetőpályája; kompakt, de élénk hangulatú. MEGJEGYZÉS: a látogatói visszajelzések szerint az utóbbi években csökkent a versenynapok száma"},
        {"name":"Draf- en Renbaan Duindigt","slug":"draf-en-renbaan-duindigt","city":"Wassenaar (Dél-Holland)","lat":52.106327,"lng":4.3402801,"founded":1906,"status":"active","length":null,"direction":"left","org":"Stichting Beheer Renbaan Duindigt","ownSite":"https://www.duindigt.nl/","operatorSite":"https://ndr.nl/","operatorName":"Nederlandse Draf- en Rensport (NDR)","note":"HOLLANDIA FŐ PÁLYÁJA, és az ország egyetlen versenypályája, amely SOHA NEM ZÁRT BE. 1906-ban nyílt. A holland Derbyt 1911 óta itt futják; a Gouden Zweep – az 1883-ban III. Vilmos és Emma királyné által adományozott aranykorbács – 1991 óta állandó helyszíne. HIVATALOS CÍM, önkormányzati hirdetményből: Waalsdorperlaan 29 és 29A, 2244 BN Wassenaar. Kataszter: Wassenaar, E szekció, 1801 (13 420 m2), 1943 (145 m2), 2053 (236 773 m2), 2119 (5740 m2) – a fő telek kb. 23,7 ha. FOLYAMATBAN LÉVŐ TULAJDONJOGI ÜGY, A REKORDOT ÉRDEMES FIGYELNI: a pályát 2024 júliusában az amszterdami Villa Betty ingatlanbefektető vette meg, ami elhárította a kényszerárverést. 2026-ban a wassenaari önkormányzat elővásárlási jogot alapított a területre – a hágai bíróság ezt 2026 szeptemberében jogszerűnek mondta ki –, a 2026 júliusi ítélet szerint viszont az adásvétel érvényben marad. A versenyzés eközben folyik, ezért a státusz active. MIÉRT NEM VOLT EDDIG BENT: a gyűjtőlistán „Drafbaan Duindigt” néven szerepelt, az NDR versenynaptárából. A geokódoló erre nem talált semmit – a hivatalos név ugyanis „Draf- en Renbaan Duindigt”. A „nincs találat” tehát a keresett névről szólt, nem a pályáról. KOORDINÁTA: a hivatalos postai cím geokódolásából. FORRÁS: NDR 2026-os versenynaptár + Wassenaar önkormányzatának hivatalos hirdetménye (cím és kataszter) + rechtspraak.nl 2026-07 és 2026-09.","nagyversenyek":["Gouden Zweep","Grote Prijs der Lage Landen","UAE President Cup","Derby Marathon"]},
        {"name":"Draf- en Renbaan Emmeloord","slug":"draf-en-renbaan-emmeloord","city":"Emmeloord (Noordoostpolder, Flevoland)","lat":52.717976,"lng":5.766078,"founded":null,"status":"active","length":null,"direction":"left","org":"Draf- en Renbaan Emmeloord","ownSite":null,"operatorSite":"https://ndr.nl/","operatorName":"Stichting Nederlandse Draf- en Rensport (NDR)","note":"FÜVES PÁLYA, az NDR hivatalos 2026-os versenynaptárában 3 versenynappal – ezzel a harmadik legtöbbet futó holland helyszín a wolvegai 39 és az alkmaari 9 nap után. Címe Sportlaan 40, 8302 AZ Emmeloord. Nyári szezonban fut, lelátója részben fedett. A hollandiai ügető súlypontja három állandó pálya (Wolvega, Alkmaar, Duindigt), e mellett négy kisebb, füves helyszín ad évi 1-3 versenynapot – ez az egyik."},
        {"name":"Drafbaan Joure","slug":"drafbaan-joure","city":"Joure (Frízföld)","lat":52.964718,"lng":5.788499,"founded":null,"status":"active","length":null,"direction":"left","org":"Drafbaan Joure","ownSite":null,"operatorSite":"https://ndr.nl/","operatorName":"Stichting Nederlandse Draf- en Rensport (NDR)","note":"FÜVES PÁLYA, az NDR hivatalos 2026-os versenynaptárában 2 versenynappal. A Harddraversweg nevű utcán fekszik – a harddraverij a holland ügető hagyományos neve, az utcanév magát a pályát jelöli. Fogadás van a versenynapokon. A pálya a versenynapokon kívül más rendezvényeket is befogad, például a jourei ballonfesztivált."},
        {"name":"Grasbaan Eenrum","slug":"grasbaan-eenrum","city":"Eenrum (Groningen)","lat":53.361786,"lng":6.454093,"founded":null,"status":"active","length":null,"direction":"left","org":"MC Eenrum","ownSite":null,"operatorSite":"https://ndr.nl/","operatorName":"Stichting Nederlandse Draf- en Rensport (NDR)","note":"FÜVES PÁLYA ÉVI EGY ÜGETŐNAPPAL, az NDR hivatalos 2026-os versenynaptárában. Címe Aagtsweg 1a, 9967 TJ Eenrum. Ugyanezen a pályán megy a Masters of Grasstrack nevű motoros füvespályás verseny is, az MC Eenrum (motorklub) szervezésében – a helyszín tehát kettős használatú. Lelátó nincs, a közönség saját székkel telepszik a pálya mellé."},
        {"name":"Grasbaan Aduard","slug":"grasbaan-aduard","city":"Aduard (Groningen)","lat":53.259341,"lng":6.457076,"founded":null,"status":"active","length":null,"direction":"left","org":"Stichting Drafsport Aduard-Zuidhorn","ownSite":null,"operatorSite":"https://ndr.nl/","operatorName":"Stichting Nederlandse Draf- en Rensport (NDR)","note":"FÜVES PÁLYA ÉVI EGY ÜGETŐNAPPAL, az NDR hivatalos 2026-os versenynaptárában. Üzemeltető a Stichting Drafsport Aduard-Zuidhorn, címe Burgemeester van Barneveldweg 21c, 9831 RD Aduard. A versenynap hétköznapra esik (2026-ban júniusi szerda)."},
    ],
    ESP: [
        {"name":"Hipódromo Son Pardo","slug":"hipodromo-son-pardo","city":"Palma de Mallorca","lat":39.5965,"lng":2.6574,"founded":null,"status":"active","length":null,"direction":"left","org":"Hipódromo Son Pardo","ownSite":null,"operatorSite":"https://www.instituthipicdemallorca.com/","operatorName":"Institut de l'Esport Hípic de Mallorca","note":"Spanyolország vezető ügetőpályája; a Baleár-szigetek ügetőhagyománya egyedülálló az országban. Nyáron jellemzően vasárnaponként, ingyenes belépéssel | ÜZEMELTETŐ (hivatalos forrás): a Baleár Hivatalos Közlöny (BOIB 2016/27) szerint a pályát az INSTITUT DE L'ESPORT HÍPIC DE MALLORCA kezeli, a Mallorcai Tanács intézménye – a Federació Balear de Trot a versenyrendszert adja, az Institut magát a létesítményt. ——— ÜZEMELTETŐ PONTOSÍTVA 2026-12-08. Ugyanaz a javítás, mint Manacornál, és azért egyszerre, hogy a két mallorcai pálya ne csússzon el egymástól: az üzemeltető az Institut de l'Esport Hípic de Mallorca (IEHM), a Mallorcai Tanács önálló intézménye, nem a Federació Balear de Trot. Az IEHM saját oldala (betöltve él) kimondja, hogy mindkét pályát ő működteti, és megadja a címet is: Carretera de Sóller km 3,5. A szövetségi link a countryMeta.ESP orgSite mezőjébe került, így továbbra is megjelenik az adatlapon. Az IEHM három nagy eseményt nevez meg: Gran Premi de Manacor, Gran Premi Nacional és FINAL DAMES DEL TROT. A harmadikat NEM írtam be a `nagyversenyek`-be, mert az oldal nem mondja meg, melyik pályán fut. 2025. október 18–19-én Son Pardo és Manacor közösen rendezte a UET segédhajtó Európa-bajnokságát.","nagyversenyek":["Gran Premi Nacional de Trot"]},
        {"name":"Hipòdrom de Manacor","slug":"hipodrom-de-manacor","city":"Manacor (Mallorca)","lat":39.5787,"lng":3.2169,"founded":1960,"status":"active","length":null,"direction":"left","org":"Hipòdrom de Manacor","ownSite":null,"operatorSite":"https://www.instituthipicdemallorca.com/","operatorName":"Institut de l'Esport Hípic de Mallorca","note":"Mallorca keleti részének pályája; a helyi közösségi élet fontos találkozóhelye, esti versenynapokkal | ÜZEMELTETŐ (hivatalos forrás): a Baleár Hivatalos Közlöny (BOIB 2016/27) szerint a pályát az INSTITUT DE L'ESPORT HÍPIC DE MALLORCA kezeli, a Mallorcai Tanács intézménye – a Federació Balear de Trot a versenyrendszert adja, az Institut magát a létesítményt. ——— UTÁNAJÁRÁS 2026-12-08. CÍM, HIVATALOS FORRÁSBÓL: Carretera de Palma a Artà km 48 (az IEHM saját oldala). A MAI PÁLYA 1960-BAN NYÍLT, ÉS HÁROM ELŐDJE VOLT. A Revista 07500 helytörténeti cikke szerint a 20. század elején az Avinguda de Baix des Cóson futottak, évi hat versennyel, amiből három volt ügető; az 1920-as évek elején a Son Mas tövében lévő „Sa Torreta d'en Bonet” nevű, kb. 400 m-es pályán; 1929-től a mai Plaça Joan March közelében álló Hipòdrom des Molín, amely már 500 m-nél hosszabb volt. A mai pálya, a HIPÒDROM DES PLA „a la primavera del 1960” nyílt meg – ez került a `founded` mezőbe. A régi pálya bezárásának oka az volt, hogy a város növekedett, és az ovális pálya túl rövid lett a gyorsabb lovaknak. A GRAN PREMI MANACOR IDŐSEBB A PÁLYÁNÁL: az elsőt 1957-ben Auberive nyerte, tehát még az előző pályán futott. TALAJ: homok. A 2024-ben elvégzett „renovación de la arena de la pista de competición” (Ultima Hora, 2025-02-23) és a Consell de Mallorca átláthatósági portálján szereplő szerződés – 225 tonna szilikahomok beszerzése és elterítése a manacori versenypályára – együtt adja ki. ÜZEMELTETŐ PONTOSÍTVA: korábban a Federació Balear de Trot állt a mezőben, pedig a jegyzet maga is azt írta, hogy a létesítményt az Institut de l'Esport Hípic de Mallorca kezeli, a szövetség a versenyrendszert adja. Az IEHM saját oldala (instituthipicdemallorca.com, betöltve él) ezt megerősíti: mindkét mallorcai pályát ő működteti, a Mallorcai Tanács (Consell de Mallorca) önálló intézményeként, a Conselleria Insular de Desenvolupament Local alá tartozva. Feladata a két pálya működtetése és a versenyek szervezése, és részt vesz a Lototurf és QuíntuplePlus fogadások szervezésében is. A szövetségi link nem veszett el: a countryMeta.ESP orgSite mezőjébe került, így minden baleár pályán megjelenik. FEJLESZTÉS: a Consell de Mallorca 2025-ben félmillió eurót szánt a létesítményre – 340 000 a terasz és a „caseta” felújítására, kb. 40 000 szépítésre és festésre, 120 000 egy értékelő tanulmányra az istállók és boxok alapozásához és csapadékvíz-elvezetéséhez, 2026-os kezdéssel. NEMZETKÖZI VERSENY: 2025. október 18–19-én Manacor és Son Pardo közösen rendezte a UET SEGÉDHAJTÓ EURÓPA-BAJNOKSÁGÁT; Manacorban egyszerre csak 8 páros indulhatott. AMI NEM LETT MEG: a pálya KÖRHOSSZA. Egyetlen betölthető forrás sem közli – a hipodromsonpardo.com/manacor/ lap hibával szakadt meg, a Federació Balear kiírása és a Consell de Mallorca pályalapja robots-tiltás alatt áll.","nagyversenyek":["Gran Premi de Manacor"],"surface":"homok"},
        {"name":"Hipòdrom Municipal de Maó","slug":"hipodrom-municipal-de-mao","city":"Maó (Menorca)","lat":39.8628,"lng":4.2567,"founded":null,"status":"active","length":null,"direction":"left","org":"Hipòdrom Municipal de Maó","ownSite":null,"operatorSite":"https://www.federaciobaleardetrot.com/","operatorName":"Federació Balear de Trot","note":"Menorca fő ügetőpályája; rendszeres vasárnapi versenynapok, minitrote (póni) futamokkal is. Erős helyi közösségi hagyomány, alacsony tétekkel és családbarát hangulattal"},
        {"name":"Hipòdrom Torre del Ram","slug":"hipodrom-torre-del-ram","city":"Ciutadella (Menorca)","lat":40.0112,"lng":3.8022,"founded":null,"status":"active","length":null,"direction":"left","org":"Hipòdrom Torre del Ram","ownSite":null,"operatorSite":"https://www.federaciobaleardetrot.com/","operatorName":"Federació Balear de Trot","note":"Menorca nyugati végén; vasárnap esti versenynapok (17:30-21:00), belépés kb. 6 euró, gyerekeknek ingyenes. A nézők a pálya körüli falon ülve követik a futamokat. JAVÍTVA (2026-07): korábban tévesen a hipodromsantrafel.com cím szerepelt itt, ami az ibizai Sant Rafel pálya honlapja – törölve, saját honlap forrás nélkül nem vehető fel"},
        {"name":"Hipòdrom de Sant Rafel","slug":"hipodrom-de-sant-rafel","city":"Sant Antoni de Portmany (Ibiza)","lat":38.98092,"lng":1.41063,"founded":null,"status":"active","length":null,"direction":"left","org":null,"ownSite":null,"operatorSite":"https://www.federaciobaleardetrot.com/","operatorName":"Federació Balear de Trot","note":"IBIZA ÜGETŐPÁLYÁJA. A Federació Balear de Trot hivatalos „Programas” menüjében önálló helyszínként szerepel, saját versenyprogrammal – ez a felvétel alapja. CÍM: Polígon 2, 278, 07816 Sant Antoni de Portmany, Illes Balears. A helyszín egész héten nyitva (keddtől vasárnapig), étteremmel; a látogatói leírások „teljesen működő hipodromként, istállókkal” említik, és a fényképeken SULKYS ügetőfutam látszik – ez független megerősítés arra, hogy ügetőpálya. KOORDINÁTA: Google Places, a hivatalos cím alapján."},
        {"name":"Hipódromo de Antela","slug":"hipodromo-de-antela","city":"Sandiás (Ourense, Galicia)","lat":42.0995727,"lng":-7.7168957,"founded":null,"status":"active","length":null,"direction":"left","org":"Jockey Club Galicia","ownSite":"https://jockeyclubgalicia.com","operatorSite":"https://www.federaciobaleardetrot.com/","operatorName":"Federació Balear de Trot","note":"GALICIAI PÁLYA – NEM BALEÁRI, mégis a baleári szövetség programjában. A Federació Balear de Trot hivatalos „Programas” menüje Antelát önálló helyszínként sorolja, a baleári pályák mellett. A pálya üzemeltetője viszont a Jockey Club Galicia (jockeyclubgalicia.com), a helyszín pedig Sandiás, Ourense tartományban van – vagyis a szárazföldön, több mint ezer kilométerre Mallorcától. A baleári szövetség tehát a versenyprogramot adja hozzá, nem a tulajdonlást; ezt a kettősséget szándékosan rögzítem. A Google versenypályaként (race_course) tartja nyilván. TELEFON: +34 630 97 01 22. KOORDINÁTA: Google Places. NYITOTT KÉRDÉS: a helyszínen galoppot és lovastornát is rendeznek – hogy az ügetőfutamok milyen arányban vannak, azt a szövetségi programból érdemes kiolvasni. ——— orgKivul VISSZAVONVA 2026-12-08, még ugyanabban a munkamenetben. Előbb kitettem, azzal az indokkal, hogy a baleár szövetség egy galiciai pályára nem érvényes. Ez felületes volt: a fenti jegyzet maga rögzíti forrással, hogy a Federació Balear de Trot HIVATALOS „Programas” menüje Antelát önálló helyszínként sorolja – vagyis a szövetség ide tényleg ad versenyprogramot, csak nem tulajdonol. A saját jegyzetemben lévő forrást írtam volna felül a földrajzi megérzésemmel. A tiltás ráadásul az MHRU-linket is elvette volna ettől a rekordtól. A `nagyversenyek`-kel ellentétben itt nem kettősség van, hanem dokumentált tény, ezért a rekord megkapja az országos linkeket."},
    ],
    BEL: [
        {"name":"Hippodrome de Wallonie","slug":"hippodrome-de-wallonie","city":"Ghlin (Mons)","lat":50.4801,"lng":3.9248,"founded":1999,"status":"active","length":null,"direction":"left","org":"Hippodrome de Wallonie / Mons SA","ownSite":"https://hippodromedewallonie.be/","operatorSite":null,"operatorName":null,"note":"Belgium vezető ügetőpályája és Vallónia egyetlen versenypályája. 1999-ben alapította a Fédération Nationale du Trot és a Vallon Régió. Évi 55 versenynap: 40 ügető (kb. 360 futam) + 15 galopp. Itt versenyzett Bold Eagle, Timoko, Ready Cash és Love You is. Kiemelt futamok: Grand Prix de Wallonie, Grand Prix de la Toussaint. Nemzetközi patkolóiskola és lóversenyszakmai képzőközpont is működik a területén","nagyversenyek":["Grand Prix de Wallonie","Grand Prix de la Toussaint","Grote Winterprijs"]},
        {"name":"Hippodroom Kuurne","slug":"hippodroom-kuurne","city":"Kuurne","lat":50.8599,"lng":3.2782,"founded":null,"status":"inactive","length":null,"direction":"left","org":"Fédération Belge des Courses Hippiques","ownSite":null,"operatorSite":"https://www.trotting.be","operatorName":"Fédération Belge des Courses Hippiques","note":"A GROTE WINTERPRIJS HELYSZÍNE 2002 ÉS 2025 KÖZÖTT. A verseny a versenyrendezés megszűnése után, 2026-ban Monsba került; előtte a második világháború utántól 2001-ig Sterrebeekben, kezdetben (1921 körül) Dilbeekben futott. | STÁTUSZ JAVÍTVA (2026-11): korábban aktív volt. A belga ügetősport története szerint Kuurne A 2025-ÖS IDÉNY UTÁN BEFEJEZTE A VERSENYRENDEZÉST. Megerősíti, hogy a Grote Winterprijs – amely 2002 és 2025 között itt futott – 2026-ban már Monsban került megrendezésre. A szabály szerint inactive és nem closed: a 2025-ös idényben még volt versenynapja, és a pálya létezik; a végleges megszűnésről nincs forrásunk. ELLENŐRZENDŐ 2027-ben: ha a 2026-os és 2027-es idényben sem lesz versenynap, a státusz unknown vagy closed lesz. Flandriai ügetőpálya Kortrijk közelében. Forrás: a belga országtörténet (UET 2025-ös adatok, Grote Winterprijs helyszínlistája), 2026-11 | ELSŐDLEGES FORRÁSSAL MEGERŐSÍTVE ÉS PONTOSÍTVA (2026-11-23): a VRT (belga közszolgálati műsorszolgáltató) 2026. május 28-i tudósítása szerint a Drafsport Kuurne vzw az ELŐZŐ ÉVBEN hagyta abba a versenyrendezést – ezzel szűnt meg a Grand Prix Talpe és a Mardi Gras téli futam is. A pályán jelenleg KIZÁRÓLAG tréning folyik; a szövetség nem támogatja ott a versenyrendezést, és az önkormányzat területfejlesztési vizsgálata 2028 VÉGÉIG tart, ami alatt ügetőverseny nem engedélyezett. AMI EBBŐL KÖVETKEZIK A STÁTUSZRA: az inactive marad a helyes érték, és NEM closed – a pálya áll, karbantartják, és lovas tréningre használják; az önkormányzat beépítését kizárta, a terület sorsáról 2028 decemberéig születik döntés. IDŐRENDI FINOMÍTÁS: 2025 szeptemberében már úgy hírlett, hogy a lovassport teljesen megszűnik, októberben viszont még találtak üzemeltetőt – 2026 márciusára a tréning is szünetelt, májusban pedig az önkormányzat ÚJ üzemeltetőt keresett 2028 végéig. A vzw megállapodása 2026. június 30-án járt le. A kép tehát átmeneti, nem végleges bezárás. | STÁTUSZ FELÜLVIZSGÁLVA 2026-12-06: MARAD inactive (FELFÜGGESZTVE). Az új szabály szerint ez a címke dokumentációt kíván, és itt megvan: a versenyrendezés a 2025-ös idény után megszűnt, és az önkormányzat vizsgálata alatt 2028 végéig nem engedélyezett ügetőverseny.","nagyversenyek":["Grote Winterprijs"]},
        {"name":"Hippodroom Waregem","slug":"hippodroom-waregem","city":"Waregem","lat":50.8853,"lng":3.4416,"founded":null,"status":"active","length":null,"direction":"left","org":"Hippodroom Waregem","ownSite":"http://www.hippodroomwaregem.be/","operatorSite":null,"operatorName":null,"note":"40 000 fős befogadóképesség; a Waregem Koerse (Great Flanders Steeple Chase) helyszíne. Vegyes profil: telivér és ügető egyaránt"},
        {"name":"Hippodroom Tongeren (Jeker)","slug":"hippodroom-tongeren-jeker","city":"Tongeren","lat":50.7687,"lng":5.4579,"founded":null,"status":"active","length":null,"direction":"left","org":"Fédération Belge des Courses Hippiques","ownSite":null,"operatorSite":"https://www.trotting.be","operatorName":"Fédération Belge des Courses Hippiques","note":"Limburg tartomány ügetőpályája, a Jeker folyó mentén"},
        {"name":"Wellington Renbaan Oostende","slug":"wellington-renbaan-oostende","city":"Oostende","lat":51.224776,"lng":2.899379,"founded":1883,"status":"active","length":null,"direction":"left","org":"Wellington Renbaan","ownSite":null,"operatorSite":"https://www.trotting.be/","operatorName":"Belgische Federatie voor Draf- en Rensport","note":"VEGYES PÁLYA: galopp és ügető egyaránt. A belga 2026-os versenynaptár szerint július-augusztusban 9 olyan versenynap van itt, amelynek programjában ügetőfutam is szerepel (napi 3-5 futam), vagyis a tényleges ügetőfutamok száma a napok számánál több. Ez a negyedik belga helyszín a ghlini, waregemi és tongereni mellett. Oostende a belga tengerparti szezon központja. A kuurnei pálya nálunk inaktívként szerepel, az a UET ötödik belga pályája."},
    ],
    GBR: [
        {"name":"York Raceway","slug":"york-raceway","city":"Nun Monkton (York)","lat":54.0077056,"lng":-1.2622455,"founded":null,"status":"active","length":805,"direction":"left","org":"York Harness Racing Club / Camden Equestrian Centre","ownSite":null,"operatorSite":"https://v2.bhrc.org.uk/","operatorName":"British Harness Racing Club (BHRC)","note":"A LEGTÖBBET FOGLALKOZTATOTT BRIT ÜGETŐPÁLYA: a 2026-os 67 versenynapból 13 itt zajlik – köztük a szezonnyitó (május 2.), a PACT hétvége (július 25-26.), a Trot Britain Finals Day és a BHRC Sire Stakes Finals Day (október 3.), valamint a Sale Day (október 10.). A szezon előtti minősítőket (qualifiers) is itt rendezik, április 18-tól. HOSSZ: fél mérföld (805 m) – a BHRC pályarekord-jegyzéke a York, Tir Prince, Amman Valley, Prestatyn és Chasewater pályákat egységesen \"h = half mile\" jelöléssel sorolja fel. Irányítószám: YO26 8EH; a York Harness Racing Club bejegyzett helye Nun Monkton. TALAJ: ALL-WEATHER KEMÉNY PÁLYA – a Welcome to Yorkshire turisztikai jegyzéke England's Premier All Weather Hard Track néven írja le; a pontos anyagot nem nevezi meg, ezért a surface mező üres. ÜZEMELTETŐ: Mickey Welling, aki 2008-ban vette meg a 28 hektáros területet és Camden Equestrian Centre néven lovasközponttá építette (Camden Stud néven standardbred-tenyésztéssel). A Yorkshire Post szerint a pálya az ország legjobb ügetőpályája; 2024-ben 12 futamos versenynapokat rendezett. CÍM: Pool Lane, Nun Monkton. FIGYELEM, KÉT IRÁNYÍTÓSZÁM: a BHRC YO26 8EH-t ad, a yorkshire.com YO1 7DT-t – az utóbbi York belvárosa, valószínűleg katalógushiba, ezért a BHRC-adat az érvényes. 2016-ban a pálya akkori tulajdonosa lemondta az egész évi versenynaptárt (Harnesslink), a pálya azóta visszaállt és ma a naptár központja. KOORDINÁTA: Nun Monkton falu középpontja (OS SE509578 átszámítva) – a pálya pontos helye ellenőrzésre vár. IRÁNY: nincs rá forrás – a BHRC szabálykönyve nem nyilvános gépi olvasásra, és egyetlen pályaleírás sem közli. Forrás: BHRC hivatalos 2026-os versenynaptár (v2.bhrc.org.uk, 67 versenynap) + BHRC pályarekord-jegyzék, 2026-10. KOORDINÁTA FRISSÍTVE 2026-10-17: a(z) YO26 8EH irányítószám ONS-koordinátája (api.postcodes.io) – pontosabb, mint a korábbi falu-/városközéppont. A pálya pontos helye továbbra is műholdképpel ellenőrizendő | NÉVÜTKÖZÉS – NE CSERÉLD LE GÉPI TALÁLATRA (2026-11-23): a „York Raceway” névre a Google Places a YORK RACECOURSE-t adja vissza, a knavesmire-i galopp-pályát (53.9408, -1.0922) – ami 13 kilométerre van innen, és egy teljesen MÁS pálya, más szakággal. A mi koordinátánk a Nun Monkton melletti ügetőpályára mutat. Aki legközelebb koordinátát frissít, ezt a kettőt ne keverje össze. | KOORDINÁTA PONTOSÍTVA (2026-11-24): a Google Places szerint a pálya a CAMDEN EQUESTRIAN CENTRE (Pool Ln, Nun Monkton, York YO26 8EH) területén van, 54.0077056 / -1.2622455. A korábbi érték Nun Monkton falu középpontja volt, 261 méterrel odébb. MEGERŐSÍTÉS: a helyszín egyik látogatói véleménye szó szerint „top quality harness racing from around the United Kingdom” élményről ír – vagyis ez tényleg az ügetőpálya, nem csak egy lovasközpont a faluban."},
        {"name":"Tir Prince Raceway","slug":"tir-prince-raceway","city":"Towyn, Wales","lat":53.3036,"lng":-3.5291,"founded":null,"status":"active","length":805,"direction":"left","org":"Tir Prince Raceway","ownSite":"https://www.tirprince.co.uk/racing/","operatorSite":"https://v2.bhrc.org.uk/","operatorName":"British Harness Racing Club (BHRC)","note":"Nagy-Britannia egyetlen ALL-WEATHER, REFLEKTOROS fél mérföldes pályája (saját közlés: \"the only all weather half mile floodlit track\") – ezt a BHRC rekordjegyzéke is fél mérföldként (h) tartja nyilván, ezért a hossz 805 m. Észak-Walesben, piaccal és vidámparkkal egybeépítve, élénk családi hangulattal. 2026-ban 8 versenynap: a Vincent Delaney Memorial (augusztus 7-8.), a Breeders Crown (július 18.), az észak-walesi bajnoki hétvége (július 3-4.) és a BHRC Derby, Oaks & Futurity (szeptember 19.). Irányítószám: LL22 9NW. TALAJ: all-weather – a pontos anyagot egyetlen forrás sem nevezi meg, ezért a surface mező üres. IRÁNY: nincs rá forrás – a BHRC szabálykönyve nem nyilvános gépi olvasásra, és egyetlen pályaleírás sem közli. Forrás: BHRC hivatalos 2026-os versenynaptár (v2.bhrc.org.uk, 67 versenynap) + BHRC pályarekord-jegyzék, 2026-10","nagyversenyek":["Crock of Gold"]},
        {"name":"Haugh Field","slug":"haugh-field","city":"Whins of Milton (Stirling), Skócia","lat":56.086754,"lng":-3.932328,"founded":null,"status":"active","length":null,"direction":"left","surface":"fű","org":"Scottish Harness Racing Club (SHRC)","ownSite":null,"operatorSite":"https://v2.bhrc.org.uk/","operatorName":"British Harness Racing Club (BHRC)","note":"A SKÓT ÜGETŐSPORT MAI OTTHONA: 2026-ban 9 versenynap, a York utáni legtöbb. Hamish Muirhead füves pályája, amelyet a Scottish Harness Racing Club 2022 óta használ – azután, hogy a Corbiewood Stadiumot lebontották. FIGYELEM, KORÁBBI ADATAINK HIBÁSAK VOLTAK: a Haugh Field NEM ugyanaz a pálya, mint a Corbiewood; a kettő két külön rekord, a Corbiewood 2022 óta zárt. A klub a szomszédos Whins of Miltonba all-weather, brit szabvány szerinti ÚJ pályát tervezett (egyszintes épület, bár, 240 parkolóhely); a Stirling Council 2024 júliusában jóváhagyta, a skót kormány azonban ELUTASÍTOTTA, mert a bannockburni csatatér jellegét és a műemlékek környezetét rontaná. Irányítószám: FK7 0LW. KOORDINÁTA: Whins of Milton (Milton Mill, OS NS801899) – a versenypálya pontos helye ellenőrzésre vár. IRÁNY: nincs rá forrás – a BHRC szabálykönyve nem nyilvános gépi olvasásra, és egyetlen pályaleírás sem közli. Forrás: BHRC hivatalos 2026-os versenynaptár (v2.bhrc.org.uk, 67 versenynap) + BHRC pályarekord-jegyzék, 2026-10. KOORDINÁTA FRISSÍTVE 2026-10-17: a(z) FK7 0LW irányítószám ONS-koordinátája (api.postcodes.io) – pontosabb, mint a korábbi falu-/városközéppont. A pálya pontos helye továbbra is műholdképpel ellenőrizendő | KOORDINÁTA KÉZZEL BEAZONOSÍTVA (2026-11-24, tulajdonosi ellenőrzés műholdképen): 56.086754 / -3.932328. A korábbi érték az FK7 0LW irányítószám ONS-középpontja volt, 375 méterrel északabbra – az egy lakóutcára esett, nem a pályára. Gépi forrásból ez nem volt megoldható: a Haugh Field farmon lévő füves magánpálya, nincs róla sem Google-, sem OSM-bejegyzés."},
        {"name":"Amman Valley","slug":"amman-valley","city":"Tairgwaith (Ammanford), Wales","lat":51.790218,"lng":-3.868445,"founded":null,"status":"active","length":805,"direction":"left","org":"Amman Valley Trotting Club","ownSite":"http://www.ammanvalleytrotting.co.uk/","operatorSite":"https://www.welsh-trotting.co.uk/","operatorName":"Wales & Border Counties Harness Racing","note":"A WALES & BORDER KÖR EGYETLEN KEMÉNY PÁLYÁJA (\"the only hard track on the Wales & Border circuit\"), reflektorokkal, amelyet a nemzeti fél mérföldes szabványra bővítettek – a BHRC rekordjegyzéke is fél mérföldesként (h) sorolja, ezért 805 m. 2026-ban 5 versenynap, köztük a BHRC British Pacing Classic Day (szeptember 6.) és a szezon előtti minősítők (április 26.). A pálya Tairgwaithben van, Ammanford mellett – nem magában Ammanfordban. Irányítószám: SA18 1UP. TALAJ: ALL-WEATHER KEMÉNY PÁLYA – két független forrás: a Wales & Border pályajegyzék (az egyetlen kemény pálya a körben) és a Cambrian News szezonnyitó-riportja (all weather track, a por ellen folyamatos locsolással). A pontos anyagot egyik sem nevezi meg, ezért a surface mező üres. AKTIVITÁS: a walesi kör legtöbbet használt pályája – az eredménylisták szerint 2024-ben 3, 2025-ben 2, 2026-ban 5 versenynap. FIGYELEM, KÉT IRÁNYÍTÓSZÁM: a BHRC SA18 1UP-ot, a walesi versenynaptár SA18 1UN-t ad. IRÁNY: nincs rá forrás – a BHRC szabálykönyve nem nyilvános gépi olvasásra, és egyetlen pályaleírás sem közli. Forrás: BHRC hivatalos 2026-os versenynaptár (v2.bhrc.org.uk, 67 versenynap) + BHRC pályarekord-jegyzék, 2026-10 + Forrás: Wales & Border Counties (Wales and Border Harness Racing Ltd, welsh-trotting.co.uk) pályajegyzéke – ez TÖRZSLISTA (26 pálya), NEM a 2026-os szezon naptára; az aktivitást a 2024-2026-os eredménylisták alapján állapítottam meg, 2026-10. KOORDINÁTA: a welsh-trotting térképlinkje a versenymezőre mutat; a két irányítószám-pont (SA18 1UP: 51,793067 / -3,864241 és SA18 1UN: 51,792926 / -3,875358, mindkettő Gwaun-Cae-Gurwen) 0,6 km-en belül van – a mostani érték marad"},
        {"name":"Appleby","slug":"appleby","city":"Appleby-in-Westmorland","lat":54.576884,"lng":-2.498373,"founded":null,"status":"active","length":null,"direction":"left","org":"BHRC – Holme Farm","ownSite":null,"operatorSite":"https://v2.bhrc.org.uk/","operatorName":"British Harness Racing Club (BHRC)","note":"A versenyek helyszíne a HOLME FARM, Appleby mellett. 2026-ban 5 versenynap, mind a cigány-lókupecvásárok ritmusához kötve: a világhírű Appleby Horse Fair (május 24-25.), a New Fair (július 19.), a Kit Bousfield Memorial (augusztus 9.) és a Brough-i vásár (augusztus 30.). A pálya századik évfordulós találkozóját is megrendezte (Irish Field). Irányítószám: CA16 6QU. KOORDINÁTA: a város középpontja (OS NY6820 átszámítva) – a Holme Farm pontos helye ellenőrzésre vár. HOSSZ és TALAJ: nincs rá forrás. IRÁNY: nincs rá forrás – a BHRC szabálykönyve nem nyilvános gépi olvasásra, és egyetlen pályaleírás sem közli. Forrás: BHRC hivatalos 2026-os versenynaptár (v2.bhrc.org.uk, 67 versenynap) + BHRC pályarekord-jegyzék, 2026-10. KOORDINÁTA FRISSÍTVE 2026-10-17: a(z) CA16 6QU irányítószám ONS-koordinátája (api.postcodes.io) – pontosabb, mint a korábbi falu-/városközéppont. A pálya pontos helye továbbra is műholdképpel ellenőrizendő | KOORDINÁTA KÉZZEL BEAZONOSÍTVA (2026-11-24, tulajdonosi ellenőrzés műholdképen): 54.576884 / -2.498373. A korábbi érték a város középpontja volt (OS NY6820 átszámítva), 313 méterrel keletebbre. A jegyzet szerint a versenyek a HOLME FARM területén futnak – az új pont ennek felel meg."},
        {"name":"Wolsingham","slug":"wolsingham","city":"Wolsingham","lat":54.7254423,"lng":-1.8535828,"founded":null,"status":"active","length":null,"direction":"left","org":"British Harness Racing Club (BHRC)","ownSite":null,"operatorSite":"https://v2.bhrc.org.uk/","operatorName":"British Harness Racing Club (BHRC)","note":"Durham megyei pálya, a brit naptár északi lábán: 2026-ban 5 versenynap (június 14., július 5., augusztus 2., szeptember 20., és a Wolsingham Show napja, szeptember 5.). Irányítószám: DL13 3JF. HOSSZ és TALAJ: nincs rá forrás. IRÁNY: nincs rá forrás – a BHRC szabálykönyve nem nyilvános gépi olvasásra, és egyetlen pályaleírás sem közli. Forrás: BHRC hivatalos 2026-os versenynaptár (v2.bhrc.org.uk, 67 versenynap) + BHRC pályarekord-jegyzék, 2026-10. KOORDINÁTA FRISSÍTVE 2026-10-17: a(z) DL13 3JF irányítószám ONS-koordinátája (api.postcodes.io) – pontosabb, mint a korábbi falu-/városközéppont. A pálya pontos helye továbbra is műholdképpel ellenőrizendő | KOORDINÁTA PONTOSÍTVA (2026-11-23): a Google Places „Wolsingham Show” nevű helyszínére (54.7254423, -1.8535828) – a korábbi érték 689 méterrel északabbra, a falunál volt. A versenyek a show területén futnak."},
        {"name":"Ivington","slug":"ivington","city":"Ivington","lat":52.2033,"lng":-2.772,"founded":null,"status":"active","length":null,"direction":"left","org":"British Harness Racing Club (BHRC)","ownSite":null,"operatorSite":"https://v2.bhrc.org.uk/","operatorName":"British Harness Racing Club (BHRC)","note":"Herefordshire-i pálya, két körhöz is tartozik: 2026-ban 5 versenynap, ebből kettő a Wales & West (július 5., szeptember 13.), három a Hereford & Borders sorozatban (július 12., július 17. 17:00, augusztus 9.). Irányítószám: HR6 0JH. HOSSZ és TALAJ: nincs rá forrás. IRÁNY: nincs rá forrás – a BHRC szabálykönyve nem nyilvános gépi olvasásra, és egyetlen pályaleírás sem közli. Forrás: BHRC hivatalos 2026-os versenynaptár (v2.bhrc.org.uk, 67 versenynap) + BHRC pályarekord-jegyzék, 2026-10"},
        {"name":"Almeley","slug":"almeley","city":"Almeley","lat":52.148753,"lng":-2.97433,"founded":null,"status":"active","length":null,"direction":"left","org":"British Harness Racing Club (BHRC)","ownSite":null,"operatorSite":"https://www.welsh-trotting.co.uk/","operatorName":"Wales & Border Counties Harness Racing","note":"Herefordshire-i pálya a Wales & West sorozatban: 2026-ban 3 versenynap (június 27-28. és július 22., szerda). A walesi pályajegyzékben szerepel, de ott sem a helyszín, sem a pálya adatai nincsenek kitöltve, a walesi naptár viszont HR3 6LD irányítószámot ad. A KÖR LEGAKTÍVABB HELYSZÍNEI KÖZÖTT: 2024-ben 2, 2025-ben 3, 2026-ban 2 versenynap az eredménylisták szerint. A koordináta a falu középpontja (Wikipédia). HOSSZ és TALAJ: nincs rá forrás. IRÁNY: nincs rá forrás – a BHRC szabálykönyve nem nyilvános gépi olvasásra, és egyetlen pályaleírás sem közli. Forrás: BHRC hivatalos 2026-os versenynaptár (v2.bhrc.org.uk, 67 versenynap) + BHRC pályarekord-jegyzék, 2026-10 + Forrás: Wales & Border Counties (Wales and Border Harness Racing Ltd, welsh-trotting.co.uk) pályajegyzéke – ez TÖRZSLISTA (26 pálya), NEM a 2026-os szezon naptára; az aktivitást a 2024-2026-os eredménylisták alapján állapítottam meg, 2026-10. KOORDINÁTA FRISSÍTVE 2026-10-17: a(z) HR3 6LD irányítószám ONS-koordinátája (api.postcodes.io) – pontosabb, mint a korábbi falu-/városközéppont. A pálya pontos helye továbbra is műholdképpel ellenőrizendő | KOORDINÁTA PONTOSÍTVA (2026-11-24): a Google Places NÉVRE PONTOSAN egyező bejegyzést ad – „Almeley Trotting Track”, HR3 6QB, 52.148753 / -2.97433. A korábbi érték a falu középpontja volt (Wikipédia), 807 méterrel északra."},
        {"name":"Presteigne","slug":"presteigne","city":"Presteigne","lat":52.2672,"lng":-2.9809,"founded":null,"status":"active","length":805,"direction":"left","org":"British Harness Racing Club (BHRC)","ownSite":null,"operatorSite":"https://www.welsh-trotting.co.uk/","operatorName":"Wales & Border Counties Harness Racing","note":"FÉL MÉRFÖLDES pálya KÖZÖS LEGELŐN (common land), Presteigne városától nem messze – az eredeti Mid Wales Classic versenynapok egyike és a szezon első nagy középidei találkozója. 2026-ban 2026-ban a BHRC-naptárban 2 versenynap (május 17. és 31.), a walesi naptárban további három (június 13., június 20. és a szeptember 19-i jótékonysági nap) – ezzel a kör második legaktívabb helyszíne. A pálya a BROADHEATH COMMON területén van: a 2023-as walesi eredmények szerint a KNIGHTON-i versenynapot is itt rendezik, tehát a törzslistában szereplő Knighton inkább versenybizottság, mint önálló pálya. Irányítószám: LD8 2HG. TALAJ: nincs rá forrás. IRÁNY: nincs rá forrás – a BHRC szabálykönyve nem nyilvános gépi olvasásra, és egyetlen pályaleírás sem közli. Forrás: Wales & Border Counties (Wales and Border Harness Racing Ltd, welsh-trotting.co.uk) pályajegyzéke – ez TÖRZSLISTA (26 pálya), NEM a 2026-os szezon naptára; az aktivitást a 2024-2026-os eredménylisták alapján állapítottam meg, 2026-10 + Forrás: BHRC hivatalos 2026-os versenynaptár (v2.bhrc.org.uk, 67 versenynap) + BHRC pályarekord-jegyzék, 2026-10. KOORDINÁTA: a welsh-trotting térképlinkje a versenymezőre mutat; az LD8 2HG irányítószám-pont (52,267502 / -2,986814) 0,4 km-re van tőle – a mostani érték marad"},
        {"name":"Boughrood","slug":"boughrood","city":"Boughrood","lat":52.045,"lng":-3.2714,"founded":null,"status":"active","length":null,"direction":"left","org":"British Harness Racing Club (BHRC)","ownSite":null,"operatorSite":"https://v2.bhrc.org.uk/","operatorName":"British Harness Racing Club (BHRC)","note":"Powys-i pálya a Wye völgyében; 2026-ban 1 versenynap (augusztus 16.). Irányítószám: LD3 0YG. HOSSZ és TALAJ: nincs rá forrás. IRÁNY: nincs rá forrás – a BHRC szabálykönyve nem nyilvános gépi olvasásra, és egyetlen pályaleírás sem közli. Forrás: BHRC hivatalos 2026-os versenynaptár (v2.bhrc.org.uk, 67 versenynap) + BHRC pályarekord-jegyzék, 2026-10"},
        {"name":"Lampeter","slug":"lampeter","city":"Lampeter","lat":52.1202,"lng":-4.0821,"founded":null,"status":"active","length":null,"direction":"left","org":"British Harness Racing Club (BHRC)","ownSite":null,"operatorSite":"https://v2.bhrc.org.uk/","operatorName":"British Harness Racing Club (BHRC)","note":"Ceredigion-i pálya; 2026-ban 1 versenynap (augusztus 2.). Lampeter a brit ügetősport igazgatási központja is: a BHRC levelezési címe itt van (C/O PJE Accountants, SA48 7DY). Irányítószám: SA48 1UP. HOSSZ és TALAJ: nincs rá forrás. IRÁNY: nincs rá forrás – a BHRC szabálykönyve nem nyilvános gépi olvasásra, és egyetlen pályaleírás sem közli. Forrás: BHRC hivatalos 2026-os versenynaptár (v2.bhrc.org.uk, 67 versenynap) + BHRC pályarekord-jegyzék, 2026-10"},
        {"name":"Kilnsey","slug":"kilnsey","city":"Kilnsey","lat":54.105162,"lng":-2.036718,"founded":null,"status":"active","length":null,"direction":"left","org":"British Harness Racing Club (BHRC)","ownSite":null,"operatorSite":"https://v2.bhrc.org.uk/","operatorName":"British Harness Racing Club (BHRC)","note":"Yorkshire-i pálya: a versenyeket a KILNSEY SHOW napján rendezik (2026: szeptember 1., kedd), évi egyetlen alkalommal. Irányítószám: BD23 5PS. HOSSZ és TALAJ: nincs rá forrás. IRÁNY: nincs rá forrás – a BHRC szabálykönyve nem nyilvános gépi olvasásra, és egyetlen pályaleírás sem közli. Forrás: BHRC hivatalos 2026-os versenynaptár (v2.bhrc.org.uk, 67 versenynap) + BHRC pályarekord-jegyzék, 2026-10. KOORDINÁTA FRISSÍTVE 2026-10-17: a(z) BD23 5PS irányítószám ONS-koordinátája (api.postcodes.io) – pontosabb, mint a korábbi falu-/városközéppont. A pálya pontos helye továbbra is műholdképpel ellenőrizendő | KOORDINÁTA PONTOSÍTVA (2026-11-23): a Google Places „Kilnsey Show” nevű rendezvényhelyszínére (54.105162, -2.036718) – a korábbi érték a falu középpontja volt, 261 méterrel odébb. A versenyek a show területén futnak."},
        {"name":"Stanhope","slug":"stanhope","city":"Stanhope (County Durham)","lat":54.7468881,"lng":-2.0107757,"founded":null,"status":"active","length":null,"direction":"left","org":"British Harness Racing Club (BHRC)","ownSite":null,"operatorSite":"https://v2.bhrc.org.uk/","operatorName":"British Harness Racing Club (BHRC)","note":"Durham megyei pálya: a versenyeket a STANHOPE AGRICULTURAL SHOW napján rendezik (2026: szeptember 12.), évi egyetlen alkalommal. A show magát 1834 óta tartják, szeptember második hétvégéjén. Irányítószám: DL13 2PQ. KOORDINÁTA: a település középpontja (OS NY995395 átszámítva). HOSSZ és TALAJ: nincs rá forrás. IRÁNY: nincs rá forrás – a BHRC szabálykönyve nem nyilvános gépi olvasásra, és egyetlen pályaleírás sem közli. Forrás: BHRC hivatalos 2026-os versenynaptár (v2.bhrc.org.uk, 67 versenynap) + BHRC pályarekord-jegyzék, 2026-10. KOORDINÁTA FRISSÍTVE 2026-10-17: a(z) DL13 2PQ irányítószám ONS-koordinátája (api.postcodes.io) – pontosabb, mint a korábbi falu-/városközéppont. A pálya pontos helye továbbra is műholdképpel ellenőrizendő | KOORDINÁTA PONTOSÍTVA (2026-11-24): a Google Places „Stanhope Showground” bejegyzésére (54.7468881 / -2.0107757), amelynek irányítószáma DL13 2PQ – PONTOSAN az, amit a rekordban is tárolunk. A korábbi érték a település középpontja volt, 287 méterrel odébb. A versenyek a vásár területén futnak."},
        {"name":"Musselburgh Racecourse","slug":"musselburgh-racecourse","city":"Musselburgh, Skócia","lat":55.947,"lng":-3.03949,"founded":1816,"status":"active","length":null,"direction":"left","org":"Musselburgh Racecourse (galopp) / BHRC","ownSite":"https://www.musselburgh-racecourse.co.uk","operatorSite":"https://v2.bhrc.org.uk/","operatorName":"British Harness Racing Club (BHRC)","note":"GALOPP-PÁLYA, NEM ÜGETŐPÁLYA – évente egyetlen ügetőversenynapot ad: a FAMOUS MUSSELBURGH PACE-t, a brit ügetősport legnagyobb presztízsű futamát (2026: június 13.). Ezt most a BHRC hivatalos 2026-os naptára erősíti meg; korábban az East Lothian Courier arról írt, hogy az ügetőversenyt megszüntették a pályán. A PONTOS TÖRTÉNET: az ügetőverseny 2022-ben szűnt meg, mert ütközött a telt házas Ladies Day-jel és a zsúfolt nyári galoppszezonnal; a pálya 2025. június 14-re hirdette meg a visszatérést egynapos rendezvényként, miután kevesebb versenynapot rendez és a Ladies Day augusztusba került. A 2026-os június 13-i nap tehát a visszatérés második éve. A Musselburgh Pace GROUP 1 futam. A jobbkezes irány a galopp-pálya ovaljából jön, az ügetőfutam ugyanazon a körön zajlik. A pálya 1816 óta működik. FIGYELEM: a racecourse360.docx korábbi adatai megerősítetlenek voltak; a versenynap ténye most forrásolt, a pálya hossza továbbra sem. Forrás: BHRC hivatalos 2026-os versenynaptár (v2.bhrc.org.uk, 67 versenynap) + BHRC pályarekord-jegyzék, 2026-10 | IRÁNY TÖRÖLVE (2026-11-24): a mezőben \"right\" állt, de az a TELIVÉRPÁLYA kezességét írta le, nem az ügetőfutamét. A Musselburgh Racecourse valóban jobbkezes és éles kanyarú (a versenypálya-leírások egyöntetűen így adják), csakhogy ez az adatbázis az ÜGETŐ irányát tárolja, és a Musselburgh Pace-ről egyetlen forrás sem mondja meg, hogy merre megy. Az is nyitott, hogy a pacerek a köríven futnak-e vagy az öt furlongos EGYENESEN – a pályának van ilyen is, és egy egyenes futamnak nincs iránya. Mivel az ügetés világszerte szinte kizárólag balkezes, egy jobbkezes ügetőfutam ritkaság lenne: épp ezért nem szabad forrás nélkül állítani. Inkább üres, mint téves.","nagyversenyek":["Musselburgh Pace"]},
        {"name":"Corbiewood Stadium","slug":"corbiewood-stadium-haugh-field","city":"Bannockburn (Stirling), Skócia","lat":56.0827,"lng":-3.9134,"founded":1966,"status":"closed","length":null,"direction":"left","org":"Scottish Harness Racing Club (SHRC)","ownSite":null,"operatorSite":null,"operatorName":null,"note":"LEBONTVA 2022-BEN: a területet a South Stirling Gateway lakófejlesztés részeként beépítették, a klub a karácsony előtti időszakban kapta meg a felmondást. Öt évtizeden át EZ VOLT a skót ügetősport otthona – az első versenynapon, 1966-ban John Menzies hármas győzelmet aratott, utolsó itteni győzelmét 2007-ben szerezte. A stadion az 1960-as években épült (James és Daniel Taylor fuvarozó vállalkozók), 1969 és 2010 között agárversenyeknek is otthont adott (1984-től Ernie De Rosa szervezésében). Cím: Pirnhall Road, FK7 8AB. KORÁBBI ADATAINK JAVÍTVA: a jegyzetünk tévesen állította, hogy a BHRC-naptárban szereplő \"Haugh Field\" ugyanez a pálya – a Haugh Field egy MÁS, füves pálya Whins of Miltonban, külön rekord. A slug (corbiewood-stadium-haugh-field) fagyasztott, ezért változatlan marad, noha a név már nem tartalmazza a Haugh Fieldet. Forrás: Wikipédia (en) – Corbiewood Stadium + The Courier (2024-2025) + The Irish Field (2022-01)"},
        {"name":"Beulah Show","slug":"beulah-show","city":"Beulah (Powys)","lat":52.1495,"lng":-3.5826,"founded":null,"status":"active","length":null,"direction":"left","surface":null,"org":"Wales & Border Counties Harness Racing","ownSite":null,"operatorSite":"https://www.welsh-trotting.co.uk/","operatorName":"Wales & Border Counties Harness Racing","note":"Kisebb pálya a Beulah-i bemutatótér külső szélén, EMELKEDŐ CÉLEGYENESSEL, a Builth Wells és Llanwrtyd Wells közötti úton. A walesi jegyzék szerint sok ló utolsó pályafutásbeli szereplése ez a versenynap. AKTIVITÁS: 2024. szeptember 14. és 2025. szeptember 13. – rendszeres szezonzáró. HOSSZ és TALAJ: nincs rá forrás. IRÁNY: nincs rá forrás – a BHRC szabálykönyve nem nyilvános gépi olvasásra, és egyetlen pályaleírás sem közli. Forrás: Wales & Border Counties (Wales and Border Harness Racing Ltd, welsh-trotting.co.uk) pályajegyzéke – ez TÖRZSLISTA (26 pálya), NEM a 2026-os szezon naptára; az aktivitást a 2024-2026-os eredménylisták alapján állapítottam meg, 2026-10"},
        {"name":"Newbridge","slug":"newbridge","city":"Newbridge-on-Wye (Powys)","lat":52.2408,"lng":-3.4582,"founded":null,"status":"active","length":null,"direction":"left","surface":null,"org":"Wales & Border Counties Harness Racing","ownSite":null,"operatorSite":"https://www.welsh-trotting.co.uk/","operatorName":"Wales & Border Counties Harness Racing","note":"A Wye folyó mellett, a Newbridge-Rhayader főút közelében. Tipikus szerda esti versenynap, laza hangulattal és helyi támogatással; a pályát a közelmúltban fejlesztették. AKTIVITÁS: 2024. augusztus 10-én volt itt versenynap; 2025-ben és 2026-ban a Newbridge-i bizottság Cilmeryben versenyzett, tehát MAGA A PÁLYA két éve nem volt használatban. HOSSZ és TALAJ: nincs rá forrás. IRÁNY: nincs rá forrás – a BHRC szabálykönyve nem nyilvános gépi olvasásra, és egyetlen pályaleírás sem közli. Forrás: Wales & Border Counties (Wales and Border Harness Racing Ltd, welsh-trotting.co.uk) pályajegyzéke – ez TÖRZSLISTA (26 pálya), NEM a 2026-os szezon naptára; az aktivitást a 2024-2026-os eredménylisták alapján állapítottam meg, 2026-10"},
        {"name":"Penybont","slug":"penybont","city":"Penybont (Powys)","lat":52.27,"lng":-3.2936,"founded":null,"status":"active","length":null,"direction":"left","surface":null,"org":"Wales & Border Counties Harness Racing","ownSite":null,"operatorSite":"https://www.welsh-trotting.co.uk/","operatorName":"Wales & Border Counties Harness Racing","note":"A KLUBBIZOTTSÁG SAJÁT TULAJDONÁBAN lévő pálya – ritkaság a walesi körben, ahol a helyszínek jellemzően bérelt mezők vagy bemutatóterek. 2005-ben új lelátót építettek. A szezon két legfontosabb versenynapját rendezik itt; a szerdai a tulajdonosok számára a legfontosabb. AKTIVITÁS: a kör egyik legstabilabb helyszíne – 2024-ben 2, 2025-ben 2, 2026-ban 1 versenynap. HOSSZ és TALAJ: nincs rá forrás. IRÁNY: nincs rá forrás – a BHRC szabálykönyve nem nyilvános gépi olvasásra, és egyetlen pályaleírás sem közli. Forrás: Wales & Border Counties (Wales and Border Harness Racing Ltd, welsh-trotting.co.uk) pályajegyzéke – ez TÖRZSLISTA (26 pálya), NEM a 2026-os szezon naptára; az aktivitást a 2024-2026-os eredménylisták alapján állapítottam meg, 2026-10. KOORDINÁTA: a welsh-trotting térképlinkje a versenymezőre mutat; az LD1 5TY irányítószám-pont (52,266738 / -3,300429) 0,6 km-re van tőle – a mostani érték marad"},
        {"name":"Synod Inn","slug":"synod-inn","city":"Synod Inn (Ceredigion)","lat":52.149,"lng":-4.2855,"founded":null,"status":"active","length":null,"direction":"left","surface":"fű","org":"Wales & Border Counties Harness Racing","ownSite":null,"operatorSite":"https://www.welsh-trotting.co.uk/","operatorName":"Wales & Border Counties Harness Racing","note":"Ceredigion legrangosabb versenynapja, a tavaszi bankholiday hétfőn, New Quay közelében – a walesi jegyzék szerint négy évtizede megszakítás nélkül megrendezik. Nyílt pálya, szoros versenyekkel; a helyi lovak hazai pályán nehezen legyőzhetők. TALAJ: FŰ – a Cambrian News a szezon első FÜVES versenyének nevezi az itteni napot. AKTIVITÁS: 2024, 2025 és 2026 – mindhárom évben volt versenynap (2026: május 23.). HOSSZ: nincs rá forrás. IRÁNY: nincs rá forrás – a BHRC szabálykönyve nem nyilvános gépi olvasásra, és egyetlen pályaleírás sem közli. Forrás: Wales & Border Counties (Wales and Border Harness Racing Ltd, welsh-trotting.co.uk) pályajegyzéke – ez TÖRZSLISTA (26 pálya), NEM a 2026-os szezon naptára; az aktivitást a 2024-2026-os eredménylisták alapján állapítottam meg, 2026-10"},
    ],
    IRL: [
        {"name":"Portmarnock Raceway","slug":"portmarnock-raceway","city":"Portmarnock (Dublin)","lat":53.4256,"lng":-6.1316,"founded":1969,"status":"active","length":null,"direction":"left","org":"Irish Harness Racing Association (IHRA)","ownSite":"http://portmarnockraceway.ie/","operatorSite":"https://www.irishharnessracing.com","operatorName":"Irish Harness Racing Association","note":"ELLENŐRZVE (2026): AKTÍV. 1969-ben nyílt, 2004-ben bezárt (a területet lakóparknak adták el, ami a 2008-as válság miatt sosem épült meg), majd 7 év szünet után 2011 júniusában újraindult. Ma évi 20+ versenynap. Létesítmények: klubház, bár, játszótér, bukmékerállások. Kiemelt események: All Ireland Series (Pace és Trot döntők), Vincent Delaney Memorial. FIGYELEM: a koordináta csak településszintű közelítés – a pálya pontos helye még ellenőrizendő"},
        {"name":"Annaghmore Raceway","slug":"annaghmore-raceway","city":"Craigavon, Észak-Írország","lat":54.4665,"lng":-6.6043,"founded":null,"status":"active","length":null,"direction":"left","org":"Irish Harness Racing Association (IHRA)","ownSite":null,"operatorSite":"https://www.irishharnessracing.com","operatorName":"Irish Harness Racing Association","note":"ÉSZAK-ÍRORSZÁG (Egyesült Királyság) EGYETLEN ÜGETŐPÁLYÁJA, de a sziget egészére kiterjedő IHRA szervezésében versenyez – ezért szerepel az ír listában, nem a britben. A 2026-os IHRA versenynaptár egyik legaktívabb helyszíne (június 27-i versenynap igazolva)"},
        {"name":"Lyre Raceway","slug":"lyre-raceway","city":"Knockskagh, Lyre (West Cork)","lat":51.668404,"lng":-8.929851,"founded":2026,"status":"active","length":800,"direction":"left","org":"Lyre Raceway","ownSite":null,"operatorSite":"https://irishharnessracing.com/","operatorName":"Irish Harness Racing Association (IHRA)","note":"ÚJ PÁLYA, 2026 JÚLIUSÁBAN NYITOTT – ez az ír ügető harmadik helyszíne. Minden időben használható félmérföldes kör (kb. 800 m), az építés 2026 áprilisában indult. A projektet az IHRA vezeti, az első szakaszt 350 000 eurós Sport Capital Programme-támogatás finanszírozta; a döntéseket kb. tízfős, többségében helyi bizottság hozza. A nyitóhétvége a Red John Memorial volt, kb. 75 000 euró összdíjazással. A következő szakaszban istállók és edzőhelyiségek épülnek. MEGJEGYZÉS: az IHRA negyedik helyszínként a Dromaleena Lawn nevű dunmanwayi pályát is kiírja, de az évi egy-két napos pázsitos helyszín, nem állandó pálya."},
    ],
    LTU: [
        {"name":"Lazdijai Hippodrome (Bukta)","slug":"lazdijai-hippodrome-bukta","city":"Bukta, Lazdijai","lat":54.2419,"lng":23.527,"founded":null,"status":"unknown","length":null,"direction":"left","org":"VsI Lazdiju sporto centras","ownSite":null,"operatorSite":"https://lazdijusc.lt/hipodromas/","operatorName":"VsI Lazdiju sporto centras","note":"A LAZDIJAI (DZŪKIJOS) HIPODROM. FIGYELEM, A KORÁBBI JEGYZET TÉVES VOLT, EZÉRT TELJESEN ÚJRAÍRTUK (2026-11-27): azt állította, hogy ez Litvánia fő ügetőpályája és a nemzeti szövetség székhelye. Egyik sem igaz. Az ország törzshelyszíne a ŠIRVINTŲ HIPODROMAS – az egyetlen hivatalos szervező, a Respublikinė lenktyninių žirgų lyga (RLŽL) 2026-os, 14 versenynapos naptárának java ott megy, a januári-februári Sartai pedig Dusetosban. Lazdijai egyik naptári napon sem szerepel. A pályát a VšĮ Lazdijų sporto centras üzemelteti, saját oldala Dzūkijos hipodromas néven hozza, és lovas oktatást, edzést, kocsikázást, bokszbérlést és rendezvényhelyszínt kínál – VERSENYT NEM. A legutóbbi meghirdetett versenyszerű esemény 2021 júliusában volt. STÁTUSZ: unknown, mert a létesítmény bizonyítottan működik, csak ügetőversenyt nem rendez. ÉRDEKES EGYEZÉS: a korábbi jegyzet maga írta, hogy Litvániában 2025-ben 65 futam volt KÉT pályán – az a kettő épp Širvintos és Dusetos. A koordináta (Bukta, Lazdijai mellett) ellenőrizetlen marad, a pálya pontos helyét a sportközpont nem közli."},
        {"name":"Širvintų hipodromas","slug":"sirvintu-hipodromas","city":"Kalnalaukis (Širvintos)","lat":55.052146,"lng":24.966471,"founded":null,"status":"active","length":null,"direction":"left","org":"Respublikine lenktyniniu zirgu lyga (RLZL)","ownSite":null,"operatorSite":"https://ristunusportas.lt/","operatorName":"Respublikine lenktyniniu zirgu lyga (RLZL)","note":"LITVÁNIA ÜGETŐSPORTJÁNAK TÖRZSHELYSZÍNE: az RLŽL 2026-os, 14 versenynapos naptárának java itt megy. A versenynapok 12:00 és 16:00 között futnak, félóránként induló futamokkal, a főprogram után kvalifikációs futamokkal. Címe Kalnalaukis, 19104 Širvintų rajon. A szervező RLŽL kb. 70 tagot és mintegy 300 lovat fog össze. A pálya hosszát és a futás irányát nem közlik, ezért az országos balkéz-alapeset érvényes."},
        {"name":"Dusetų hipodromas","slug":"dusetu-hipodromas","city":"Dusetos (Zarasai rajon)","lat":55.751965,"lng":25.824857,"founded":null,"status":"active","length":null,"direction":"left","org":"Respublikine lenktyniniu zirgu lyga (RLZL)","ownSite":null,"operatorSite":"https://ristunusportas.lt/","operatorName":"Respublikine lenktyniniu zirgu lyga (RLZL)","note":"JÉGPÁLYA – itt megy a Sartai, Litvánia legendás téli ügetőversenye, minden év januárjában vagy februárjában. A verseny eredetileg a SARTAI-TÓ BEFAGYOTT JEGÉN futott, később a tópartra, erre a célra épített hipodromra került; a jégpályát ma a hipodrom területén készítik, a Sartai-tó vizével. A felöntözés hetekig tart, naponta legalább 14 darab tíz köbméteres ciszternával, évente több mint 1500 köbméter vízzel; hideg időben kb. tíz nap kell egy versenyre kész jéghez. A 2024-es program 7 futamot írt ki: hatot 1609 m-en, egyet 2400 m-en. Amerikai, svéd melegvérű, orosz és litván ügetők futnak. Szervező az RLŽL a Zarasai rajoni önkormányzattal. MEGJEGYZÉS A KOORDINÁTÁRÓL: a Google Places két bejegyzést ad kb. 900 méterre egymástól, \"Dusetų hipodromas\" (Užtiltė, 55.751965/25.824857) és \"Sartų hipodromas\" (Kavoliai, 55.759122/25.818541) néven. A hivatalos program és a sajtó egyetlen helyszínről beszél, ezért EGY rekordot vezetünk; a tárolt pont a hipodrom nevét viselő bejegyzés. A FENNTARTÁS FELOLDVA (2026-11-27): az RLŽL saját eseményoldala a februári versenynél a rendezési feltételek közt a Sartų hipodromas nevet használja, a helyszínnél a Dusetų hipodromas nevet, a címet pedig Užtiltė 32301-ként adja meg – ami pontosan a mi tárolt pontunk. A két Places-bejegyzés tehát UGYANAZ A HELYSZÍN két néven, a tó és a település után. Egy rekord a helyes."},
    ],
    LVA: [
        {"name":"Pušmucovas skrejceļš","slug":"pusmucovas-skrejcels","city":"Pušmucova (Ludzas novads)","lat":56.6448,"lng":27.7237,"founded":2006,"status":"active","length":900,"direction":"left","surface":"homok","org":"\"Pegazs\" rikšotāju braucēju sporta klubs","ownSite":null,"operatorSite":"https://lzb.lv/","operatorName":"Latvijas Zirgaudzētāju biedrība (LZB)","note":"A LETT ÜGETŐSPORT KÖZPONTJA: a 2026-os hat versenynapból HÁROM itt van – a pálya 20. évfordulós versenye (július 12.), a Ludzas novada kauss (augusztus 9.) és a Latgales kauss (október 4.). Az utóbbin csak latgalei versenyzők indulhatnak. MŰSZAKI ADATOK: 900 m-es kör, HOMOKOS borítás, egyszerre négy-öt ló futhat. ELŐZMÉNY: az első pályát 2005 márciusában Ciblánál építették, de a földhasználati megállapodás hiányosságai miatt fel kellett adni; 2006 végén készült el a tanúsított pušmucovai pálya, önkormányzati és LZB-támogatással. A rendező a 2007-ben alapított \"Pegazs\" rikšotāju braucēju sporta klubs. ORSZÁGOS HÁTTÉR: 2016-ban országosan hat hivatalos teljesítményvizsga volt 33 ügetőlóval – amerikai, orosz, francia és latgalei fajtákkal; a lett versenyzők Észtországban és Litvániában is indulnak. IRÁNY: nincs rá forrás. KOORDINÁTA: a pagasts középpontja (Wikipédia) – a pálya pontos pontja ellenőrzésre vár. ORSZÁGOS KERET: a versenyeket a LŠZAA tenyésztési programja szabályozza – kétkerekű sulky (divriteņu ratiņi), engedélyezett monte is 3 éves kortól, elliptikus pálya, a kör legalább 800 m, az egyenesek legalább 15 m szélesek, standard táv 1600 m (2 éveseknél legfeljebb 2100 m). A pálya hosszát a szövetség meghatalmazott képviselője méri be és jegyzőkönyvezi. Forrás: LZB 2026-os versenynaptár + LZB-interjú (Latvijas Lopkopis, 2017) + LŠZAA tenyésztési program, 2026-10"},
        {"name":"Robežnieku skrejceļš","slug":"robeznieku-skrejcels","city":"Robežnieki (Krāslavas novads)","lat":55.9628,"lng":27.5859,"founded":2013,"status":"active","length":800,"direction":"left","surface":"homok","org":null,"ownSite":null,"operatorSite":"https://lzb.lv/","operatorName":"Latvijas Zirgaudzētāju biedrība (LZB)","note":"A pályát 2013 AUGUSZTUSÁBAN adták át, és ugyanazon a szombat délutánon rendezték az első versenyt a Krāslavas kausa keretében; a 2026-os naptárban a Krāslavas novada kauss (június 20.) az első versenynap az évben. 800 m-es kör, a megnyitáskor sima, egyenletes felülettel; a 2018-as versenybeszámoló szerint viszont a mélyen fekvő homok és a sok kő miatt a talaj helyenként NEHÉZ (pasmags) volt – a surface mező ezért homok, de a minőség változó. A versenyeket 1600 m-en futják; 2018-ban hét főfutam volt plusz egy döntő a nap négy legerősebb lovával, hat lett közigazgatási egység versenyzőivel, amerikai, orosz, francia, orlovi és latgalei ügetőlovakkal. A pálya egy nagy, nyitott területen fekszik Robežnieki falu mellett; a megnyitást a Krāslavas dome és helyi gazdaságok támogatták. IRÁNY: nincs rá forrás. KOORDINÁTA: a pagasts középpontja (Wikipédia) – a pálya pontos pontja ellenőrzésre vár. ORSZÁGOS KERET: a versenyeket a LŠZAA tenyésztési programja szabályozza – kétkerekű sulky (divriteņu ratiņi), engedélyezett monte is 3 éves kortól, elliptikus pálya, a kör legalább 800 m, az egyenesek legalább 15 m szélesek, standard táv 1600 m (2 éveseknél legfeljebb 2100 m). A pálya hosszát a szövetség meghatalmazott képviselője méri be és jegyzőkönyvezi. Forrás: Ezerzeme (Krāslavas novada laikraksts, 2013) + LZB versenybeszámoló (2018) + LZB 2026-os versenynaptár, 2026-10"},
        {"name":"Beķeru skrejceļš","slug":"bekeru-skrejcels","city":"Velēna (Lizuma pagasts, Gulbenes novads)","lat":57.1978,"lng":26.3511,"founded":2016,"status":"active","length":null,"direction":"left","surface":null,"org":"z/s \"Augstkalni\" un biedrība \"Beķeru rikšotājs\"","ownSite":null,"operatorSite":"https://lzb.lv/","operatorName":"Latvijas Zirgaudzētāju biedrība (LZB)","note":"AZ EGYETLEN PÁLYA LATGALÉN KÍVÜL – a másik három a keleti határvidéken van, ez viszont Vidzemében, Gulbene mellett. 2016 óta minden nyár végén versenynap; a LZB szerint a Beķeru skrejceļš 2026-ban 10 éves. A 2026-os naptárban a Beķeru kauss szeptember 20. RENDEZŐK: a z/s \"Augstkalni\" gazdaság és a \"Beķeru rikšotājs\" egyesület; a versenyt Inese Berga, az Augstkalni vezetője szervezi. A 2025-es versenynapon hat futam volt, egyenként két-három lóval, Gulbene, Ludza, Balvi és Krāslava járásából – és a TÁV MINDENKINEK 2640 m volt, ami jóval több a lett standard 1600 m-nél. A beszámoló szerint a pálya akkor LÁGY volt, ami biztonsági aggályt vetett fel. HOSSZ: a kör hosszát egyetlen forrás sem közli – a 2640 m VERSENYTÁV, nem körhossz, ezért a length mező üres. TALAJ ÉS IRÁNY: nincs rá forrás. KOORDINÁTA: a pagasts középpontja (Wikipédia); a pálya Velēna faluban van, tehát a pontos pont ellenőrzésre vár. ORSZÁGOS KERET: a versenyeket a LŠZAA tenyésztési programja szabályozza – kétkerekű sulky (divriteņu ratiņi), engedélyezett monte is 3 éves kortól, elliptikus pálya, a kör legalább 800 m, az egyenesek legalább 15 m szélesek, standard táv 1600 m (2 éveseknél legfeljebb 2100 m). A pálya hosszát a szövetség meghatalmazott képviselője méri be és jegyzőkönyvezi. Forrás: Dzirkstele (2025) + LZB 2026-os versenynaptár + LŠZAA tenyésztési program, 2026-10"},
        {"name":"Dubļovas skrejceļš","slug":"dublovas-skrejcels","city":"Dubļova (Baltinavas pagasts, Balvu novads)","lat":56.94519,"lng":27.64604,"founded":null,"status":"active","length":null,"direction":"left","surface":null,"org":null,"ownSite":null,"operatorSite":"https://lzb.lv/","operatorName":"Latvijas Zirgaudzētāju biedrība (LZB)","note":"A 2026-os naptárban a Kotiņu kauss (szeptember 6.) helyszíne. FIGYELEM, A NÉVNEK NINCS HIVATALOS ALAKJA: a LZB versenynaptára a helyszínt DUBĻOVA, Balvu novads alakban írja, a Balvi önkormányzat rendezvényoldala viszont \"pie Valču dzirnavām, DUĻBOVA, Baltinavas pagastā\" – tehát a Valči malom mellett, Duļbova faluban, Baltinava járásban (ami 2021 óta Balvu novads része). Saját pályanevet egyik forrás sem közöl, ezért a rekord neve a szövetségi naptár helyesírását követi. A versenynapon a z/s \"Kotiņi\" termékei is kaphatók – a kupa neve innen jön –, de hogy a gazdaság a pálya üzemeltetője-e, arra nincs forrás. HOSSZ, TALAJ ÉS IRÁNY: egyik forrás sem közli. KOORDINÁTA: Baltinava középpontja (Wikipédia) – a Valči malom és a pálya ettől eltér, ezért ELLENŐRZÉSRE VÁR. ORSZÁGOS KERET: a versenyeket a LŠZAA tenyésztési programja szabályozza – kétkerekű sulky (divriteņu ratiņi), engedélyezett monte is 3 éves kortól, elliptikus pálya, a kör legalább 800 m, az egyenesek legalább 15 m szélesek, standard táv 1600 m (2 éveseknél legfeljebb 2100 m). A pálya hosszát a szövetség meghatalmazott képviselője méri be és jegyzőkönyvezi. Forrás: LZB 2026-os versenynaptár + Balvu novada pašvaldība rendezvényoldal, 2026-10"},
    ],
    MLT: [
        {"name":"Ta' Xħajma Racetrack","slug":"ta-xhajma-racetrack","city":"Xewkija (Gozo)","lat":36.03778,"lng":14.26667,"founded":null,"status":"active","length":1000,"direction":"left","org":"Gozo Horse Racing Association","ownSite":null,"operatorSite":null,"operatorName":null,"note":"Gozo szigetének egyetlen versenypályája, kb. 1 km hosszú. A Gozo Horse Racing Association kéthetente rendez itt hétvégi versenyeket, valamint különleges eseményeket (Arka Races, Bailey's Heats). A gozói versenyzés a római kocsiversenyre emlékeztet: a hajtó kétkerekű gigen ül. FELVÉVE (2026-07): a máltai ellenőrzés során derült ki, hogy az adatbázisból hiányzott"},
        {"name":"Marsa Racetrack (Malta Equidrome)","slug":"marsa-racetrack-malta-equidrome","city":"Marsa","lat":35.8779,"lng":14.4873,"founded":1868,"status":"active","length":null,"direction":"left","org":"Malta Racing Club","ownSite":"https://www.maltaracingclub.com","operatorSite":null,"operatorName":null,"note":"Málta egyetlen versenypályája, szinte kizárólag ügetőprofillal: 2025-ben 350 futam, 728 versenyző lóval – kiemelkedően intenzív használat egyetlen pályán. A Malta Racing Club UET-tagszövetség. A klub 1868-ban alakult, a pályát 1981-ben építették újjá 2000 férőhelyes tribünnel. 2019 júliusában a parlament 65 éves koncessziót adott a terület fejlesztésére – azóta a helyszín Malta Equidrome néven is fut, a versenynaptárt a Malta Equidrome állítja össze a Malta Racing Clubbal egyeztetve"},
    ],
    ROU: [
        {"name":"Hipodromul Ploiești","slug":"hipodromul-ploiesti","city":"Ploiești","lat":44.9118195,"lng":26.0428042,"founded":1961,"status":"active","length":1200,"direction":"left","surface":"homok","org":"CSM Ploiești","ownSite":"https://hipodromulploiesti.ro/"},
        {"name":"Hipodromul Hergheliei Mangalia","slug":"hipodromul-hergheliei-mangalia","city":"Mangalia","lat":43.8523436,"lng":28.5910513,"founded":1973,"status":"active","length":1066,"width":16,"direction":"right","surface":"homok","org":"Romsilva – Herghelia Mangalia"},
    ],
    SRB: [
        {"name":"Beogradski hipodrom","slug":"beogradski-hipodrom","city":"Belgrád","lat":44.7857,"lng":20.4253,"founded":null,"status":"closed","length":1000,"direction":"right","org":"Srpski Kasački Savez","ownSite":null,"surface":"kőzúzalék","finalStraight":200,"width":30,"trotSince":1930,"note":"Szerbia fő versenypályája, a Careva Ćuprija városrészben. A hipodromot hivatalosan 1914. június 28-án nyitották – éppen a szarajevói merénylet napján –, ezért az első világháború kitörése miatt mindössze EGY NAPIG működött. UKSS műszaki adatok: 1000 m ellipszis, 200 m célegyenes, 30 m széles, fehér kőzúzalék burkolat (2008-ban újranasúlyozva), jobb kézre. FIGYELEM AZ ÉVSZÁMOKRA: a Wikipédia szerint ügetőversenyeket 1930 óta rendeznek itt, a pálya saját közlése szerint viszont a DEDIKÁLT ügetőpálya csak 1952-ben készült el, és az első futamokat azon abban az évben rendezték. A kettő nem zárja ki egymást: 1930-tól valószínűleg a galopp-pályán vagy ideiglenes helyszínen futottak. A trotSince ezért 1930 (a legkorábbi megerősített ügetőverseny), de a pálya építése 1952. | STÁTUSZ ÁTSOROLVA active -> closed (2026-11-28, tulajdonosi döntés). AZ ÜGETŐ MEGSZŰNT ITT, A PÁLYA NEM. Ellenőrzés: a hipodrom saját versenynaptárában a 2026-os szezon hat versenynapjából ötöt és a 2025-ös szezonból szintén ötöt néztünk végig futamról futamra – mind a 69 futam kiírása „Galopska”. Ügetőfutam egyik évben sem volt. A 2010-es szabály szerint a 2010 utáni megszűnés piros (closed), nem szürke (historical), ezért closed. FONTOS AZ OLVASATHOZ: a pálya virágzik, csak galoppra – évi hat versenynap, havonta telt házas hétvégék. A piros pötty itt azt jelenti, hogy ÜGETŐPÁLYAKÉNT szűnt meg, nem azt, hogy a hipodrom bezárt. A pálya archívumának bevezetője még említi a „kasačkih trka” rovatot, és a 2022-es sorban szerepel egy 14-es szám, ami ügetőfutam is lehet – az ügető tehát valamikor a 2020-as évek elején állt le, a pontos évet a hiányos archívumból nem lehetett megállapítani. A KORÁBBI SRPSKI KASAČKI DERBI-HIVATKOZÁS TÖRÖLVE: a derbi vándorol, és egyetlen dokumentált kiírása sem Belgrádhoz kötődik (92. és 93. Szabadka, 98. Sombor, 99. Ada). | HIVATALOS SZÖVETSÉGI ADATLAP (serbia-trot.org.rs, 2026-12-06): JP „Hipodrom Beograd”, Paštrovićeva 2. Kör 1000 m, célegyenes 200 m, talaj kőzúzalék, besorolás A-kategória, irány JOBB. | UKSS 2026-OS EREDMÉNYLISTA (lefutott versenynapok, nem tervezettek): MEGERŐSÍTVE A SZÖVETSÉG FELŐL IS: a UKSS 2026-os eredménylistájában, amely mind a 33 szerb ügető-versenynapot felsorolja, Belgrád EGYSZER SEM szerepel. Eddig ezt a pálya saját naptárából tudtuk (tíz átnézett versenynap, mind galopp); most az ügetőszövetség oldaláról is igazolt, hogy 2026-ban nem volt itt ügetőverseny. ——— ÜZEMELTETŐI LINK FELVÉVE 2026-12-07-én. Hiányzó érték volt, nem új döntés: a szervezet (Srpski Kasački Savez) már be volt írva a rekordba, és a honlapja a countryMeta-ban is szerepelt – csak az `operatorSite` maradt le erről a rekordról, ezért az adatlapon nem volt link.","rendezoKlub":"JP „Hipodrom Beograd”","operatorSite":"https://www.serbia-trot.org.rs"},
        {"name":"Hipodrom Subotica","slug":"hipodrom-subotica","city":"Szabadka (Subotica)","lat":46.0915,"lng":19.6439,"founded":null,"status":"active","length":1020,"direction":"left","org":"Srpski Kasački Savez","ownSite":null,"surface":"kőzúzalék","finalStraight":180,"note":"Vajdasági versenypálya a magyar határ közelében; galopp és ügető futamoknak egyaránt otthont ad. UKSS műszaki adatok: 1020 m, 180 m célegyenes, talaj: zúzalék. A pálya hivatalos neve Gradski hipodrom „Bačka”, a rendező klub a KK „Bačka”. Nyolc versenynap a 2026-os UKSS-naptárban – ez a legtöbb Szerbiában. ITT MENT A 92. (2019. augusztus 18.) ÉS A 93. (2020. október 11.) SRPSKI KASAČKI DERBI, ezért kap arany peremet. A derbi vándorol: 98. (2025) Sombor, 99. (2026) Ada. A Dužijanca aratóünnephez kötött nemzetközi ügetőnap kétnapos, 2025-ben tizenhét futammal és tizenkilenc klub 133 lovával. | HIVATALOS SZÖVETSÉGI ADATLAP (serbia-trot.org.rs, 2026-12-06): Konjički klub „Bačka”, Frana Supila bb. Kör 1020 m, célegyenes 180 m, talaj kőzúzalék, besorolás A-kategória, irány BAL. | UKSS 2026-OS EREDMÉNYLISTA (lefutott versenynapok, nem tervezettek): NYOLC versenynap 2026-ban (04-26, 05-24, 05-30, 06-27, 07-25, 07-26, 09-20, 10-31) – a legtöbb Szerbiában. A 2026-os szezon 2026-04-26-án nyílt és 2026-10-31-én zárult, 33 versenynappal 14 helyszínen. ——— ÜZEMELTETŐI LINK FELVÉVE 2026-12-07-én. Hiányzó érték volt, nem új döntés: a szervezet (Srpski Kasački Savez) már be volt írva a rekordba, és a honlapja a countryMeta-ban is szerepelt – csak az `operatorSite` maradt le erről a rekordról, ezért az adatlapon nem volt link.","nagyversenyek":["Dužijanca","Srpski kasački derbi"],"rendezoKlub":"Konjički klub „Bačka”","operatorSite":"https://www.serbia-trot.org.rs"},
        {"founded":null,"length":1020,"finalStraight":200,"width":null,"surface":"kőzúzalék","trotSince":null,"ownSite":null,"org":"Srpski Kasački Savez","direction":"left","name":"Hipodrom Sombor","slug":"hipodrom-sombor","city":"Zombor (Sombor)","lat":45.760383,"lng":19.129422,"status":"active","nagyversenyek":["Srpski kasački derbi"],"note":"Szerbia második legtöbbet futó ügetőpályája: a UKSS 2026-os szezonjában HÉT versenynap. Rendező a Konjički klub „Vojvođanin”, Staparski put 35/A – ezt a szövetség saját nevezési lapja közli (2026. május 31-i nap, kilenc futam). A Google Places „Racecourse Sombor” néven, race_course besorolással ugyanezt a címet adja (JUG 3, Staparski put), ezért a koordináta megerősítettnek tekinthető. ITT MENT A 98. SRPSKI KASAČKI DERBI 2025. augusztus 10-én – a derbi vándorol, lásd a jegyzetet Adánál. | HIVATALOS SZÖVETSÉGI ADATLAP (serbia-trot.org.rs, 2026-12-06): Konjički klub „Vojvođanin”, Gruje Dedića 24/20. Kör 1020 m, célegyenes 200 m, talaj kőzúzalék, besorolás A-kategória, irány BAL. | UKSS 2026-OS EREDMÉNYLISTA (lefutott versenynapok, nem tervezettek): HÉT versenynap 2026-ban (05-10, 05-31, 06-14, 08-09, 09-13, 09-27, 10-18). ——— ÜZEMELTETŐI LINK FELVÉVE 2026-12-07-én. Hiányzó érték volt, nem új döntés: a szervezet (Srpski Kasački Savez) már be volt írva a rekordba, és a honlapja a countryMeta-ban is szerepelt – csak az `operatorSite` maradt le erről a rekordról, ezért az adatlapon nem volt link.","rendezoKlub":"Konjički klub „Vojvođanin”","operatorSite":"https://www.serbia-trot.org.rs"},
        {"founded":null,"length":1460.62,"finalStraight":200,"width":null,"surface":"kőzúzalék","trotSince":null,"ownSite":null,"org":"Srpski Kasački Savez","direction":"right","name":"Gradski hipodrom Požarevac","slug":"gradski-hipodrom-pozarevac","city":"Požarevac","lat":44.619334,"lng":21.166011,"status":"active","note":"Négy versenynap a 2026-os UKSS-naptárban. FIGYELEM, KÉT KÜLÖN HELYSZÍN VAN POŽAREVACBAN, és könnyű összekeverni őket: a városi hipodrom (ez a rekord) és az Ergela Ljubičevo ménes saját pályája (44.593393 / 21.138039), kettejük között 3 km. Az ügető a VÁROSI pályán megy: a helyi sajtó következetesen „Gradski hipodrom u Požarevcu” néven írja a kasačke i galopske trke napokat, rendezőként a Konjičko društvo „Knez Mihailo”, társrendezőként a város, a Sportski centar és az Ergela Ljubičevo. A ménes tehát közreműködik, de nem ő a helyszín. A Ljubičevske konjičke igre (2026-ban a 63.) szintén a városi hipodromon zajlik. A Places-értékelések elhanyagolt állapotról írnak, és arról, hogy a pályát ma főleg futók használják. | HIVATALOS SZÖVETSÉGI ADATLAP (serbia-trot.org.rs, 2026-12-06): Konjičko društvo „Knez Mihailo”, Ilije Gojkovića bb. Kör 1460.62 m, célegyenes 200 m, talaj kőzúzalék, besorolás A-kategória, irány JOBB. Ez Szerbia LEGHOSSZABB köre, 1460,62 méter – a mezőny többi pályája 860 és 1200 méter között van. A hivatalos adatlap telefonszámot, faxot, e-mailt és saját honlapot is közöl (kdknezmihailo.org.rs). | UKSS 2026-OS EREDMÉNYLISTA (lefutott versenynapok, nem tervezettek): NÉGY versenynap 2026-ban (07-18, 08-16, 09-05, 09-06). A szeptemberi kettő EGYMÁST KÖVETŐ nap, vagyis kétnapos versenyhétvége. ——— ÜZEMELTETŐI LINK FELVÉVE 2026-12-07-én. Hiányzó érték volt, nem új döntés: a szervezet (Srpski Kasački Savez) már be volt írva a rekordba, és a honlapja a countryMeta-ban is szerepelt – csak az `operatorSite` maradt le erről a rekordról, ezért az adatlapon nem volt link.","rendezoKlub":"Konjičko društvo „Knez Mihailo”","operatorSite":"https://www.serbia-trot.org.rs"},
        {"founded":null,"length":965,"finalStraight":200,"width":null,"surface":"kőzúzalék","trotSince":null,"ownSite":null,"org":"Srpski Kasački Savez","direction":"left","name":"Hipodrom KK „Halas Jožef”","slug":"hipodrom-kk-halas-jozef","city":"Ada","lat":45.810974,"lng":20.121245,"status":"active","nagyversenyek":["Srpski kasački derbi"],"note":"Három versenynap 2026-ban, de a súlya ennél nagyobb: ITT MENT A 99. SRPSKI KASAČKI DERBI 2026. augusztus 23-án, 2600 méteren – a szövetség saját nevezési lapja szerint, amely a helyszínt szó szerint „Hipodrom KK »Halas Jožef«, Ada” néven nevezi meg. A DERBI VÁNDOROL, nincs állandó otthona: 92. (2019) és 93. (2020) Szabadkán a Gradski hipodrom „Bačka”-n, 98. (2025) Somborban, 99. (2026) Adán. Ezért kap mindhárom dokumentált rendező arany peremet, és ezért KERÜLT KI Belgrádból, ahová korábban tévesen be volt írva. A magyar név Ada, a település a Tisza mellett fekszik, többségében magyar lakossággal. | HIVATALOS SZÖVETSÉGI ADATLAP (serbia-trot.org.rs, 2026-12-06): Konjički klub „Halas Jožef”, Osmog Oktobra 14/a. Kör 965 m, célegyenes 200 m, talaj kőzúzalék, besorolás A-kategória, irány BAL. | UKSS 2026-OS EREDMÉNYLISTA (lefutott versenynapok, nem tervezettek): HÁROM versenynap 2026-ban (07-05, 08-23, 10-04). A középső a 99. Srpski kasački Derby napja. ——— ÜZEMELTETŐI LINK FELVÉVE 2026-12-07-én. Hiányzó érték volt, nem új döntés: a szervezet (Srpski Kasački Savez) már be volt írva a rekordba, és a honlapja a countryMeta-ban is szerepelt – csak az `operatorSite` maradt le erről a rekordról, ezért az adatlapon nem volt link.","rendezoKlub":"Konjički klub „Halas Jožef”","operatorSite":"https://www.serbia-trot.org.rs"},
        {"founded":null,"length":1000,"finalStraight":200,"width":null,"surface":"kőzúzalék","trotSince":null,"ownSite":null,"org":"Srpski Kasački Savez","direction":"left","name":"Hipodrom Srbobran","slug":"hipodrom-srbobran","city":"Szenttamás (Srbobran)","lat":45.558963,"lng":19.789842,"status":"active","note":"Két versenynap a 2026-os naptárban, ezzel épp eléri az aktív küszöböt. Rendező a Konjički klub „Vranac” – a szövetség 2024-es nevezési lapja „Hipodrom KK »Vranac«, Srbobran” néven hozza. A klub a szomszédos helyszínek napjain is társrendező. A Places-értékelések szerint a lelátó fedetlen. | HIVATALOS SZÖVETSÉGI ADATLAP (serbia-trot.org.rs, 2026-12-06): Konjički klub „Vranac”, Laze Kostića 23. Kör 1000 m, célegyenes 200 m, talaj kőzúzalék, besorolás A-kategória, irány BAL. | UKSS 2026-OS EREDMÉNYLISTA (lefutott versenynapok, nem tervezettek): KÉT versenynap 2026-ban (07-11, 10-24) – épp az aktív küszöb. ——— ÜZEMELTETŐI LINK FELVÉVE 2026-12-07-én. Hiányzó érték volt, nem új döntés: a szervezet (Srpski Kasački Savez) már be volt írva a rekordba, és a honlapja a countryMeta-ban is szerepelt – csak az `operatorSite` maradt le erről a rekordról, ezért az adatlapon nem volt link.","rendezoKlub":"Konjički klub „Vranac”","operatorSite":"https://www.serbia-trot.org.rs"},
        {"founded":null,"length":null,"finalStraight":null,"width":null,"surface":null,"trotSince":null,"ownSite":null,"org":"Srpski Kasački Savez","direction":"left","name":"Hipodrom Pančevo","slug":"hipodrom-pancevo","city":"Pancsova (Pančevo)","lat":44.86754,"lng":20.675907,"status":"active","note":"Egyetlen versenynap a 2026-os UKSS-naptárban, ezért a saját szabályunk szerint IDŐSZAKOS (narancs), nem aktív: az aktív küszöb évi két versenynap. Cím: Bavaništanski put bb. A Google Places race_course besorolással hozza, ami erős jel. Az értékelések szerint nincs rendes lelátó, és katonai eskütételt is tartottak itt – a pálya tehát többcélú városi létesítmény. | HIVATALOS SZÖVETSÉGI ADATLAP (serbia-trot.org.rs, 2026-12-06): Konjički klub „Pančevac 1926.”, Masarikova 1/a. besorolás B-kategória, irány BAL. A hivatalos adatlapon a körhossz, a célegyenes, a talaj ÉS az irány mezője egyaránt ÜRES – a húsz nyilvántartott pálya közül csak itt és Zobnaticán. Az irány a tulajdonosi alapszabály szerint balkéz (2026-12-06): ahol nincs kiírva, ott bal. A hossz és a talaj marad üresen, mert azt tippelni nem szabad. | UKSS 2026-OS EREDMÉNYLISTA (lefutott versenynapok, nem tervezettek): EGYETLEN versenynap 2026-ban: 06-28. | STÁTUSZ ÁTSOROLVA inactive -> periodic (IDŐSZAKOS, 2026-12-06). A tulajdonosi szabály szerint a „felfüggesztve” címke CSAK dokumentált esetben használható – ez a rekord nem az: a 2026-os UKSS-eredménylistán 06-28-án futott. A szín változatlanul narancs, csak az adatlap címkéje lett pontos. | STÁTUSZ ÁTSOROLVA periodic -> ACTIVE (ZÖLD, 2026-12-07). Tulajdonosi döntés: „ahol van naptár szerinti verseny, az legyen zöld”. A korábbi szabály évi KÉT versenynapot kívánt a zöldhöz, és az alatta lévőket narancsra tette – ez viszont olyan pályát minősített le, amely BIZONYÍTOTTAN futott. Egy lefutott versenynap is versenynap. A pálya ritka üzeme tény marad, és a jegyzetben fent is áll; a jelölő színe viszont innentől azt mutatja, hogy VAN-e naptári versenye, nem azt, hogy hány. ——— ÜZEMELTETŐI LINK FELVÉVE 2026-12-07-én. Hiányzó érték volt, nem új döntés: a szervezet (Srpski Kasački Savez) már be volt írva a rekordba, és a honlapja a countryMeta-ban is szerepelt – csak az `operatorSite` maradt le erről a rekordról, ezért az adatlapon nem volt link.","rendezoKlub":"Konjički klub „Pančevac 1926.”","operatorSite":"https://www.serbia-trot.org.rs"},
        {"founded":null,"length":914,"finalStraight":200,"width":null,"surface":"fű","trotSince":null,"ownSite":null,"org":"Srpski Kasački Savez","direction":"left","name":"Hipodrom Omoljica","slug":"hipodrom-omoljica","city":"Omoljica","lat":44.772738,"lng":20.718983,"status":"active","note":"Egyetlen versenynap 2026-ban, ezért időszakos (narancs). Omoljica Pancsovától délre fekvő falu; a két helyszín légvonalban 11 km-re van egymástól, és a UKSS naptárában külön szerepelnek, tehát nem ugyanaz a pálya. Az értékelések vegyesek: „gyönyörű versenypálya” és „szomorúság” egyaránt szerepel köztük. | HIVATALOS SZÖVETSÉGI ADATLAP (serbia-trot.org.rs, 2026-12-06): Konjički klub „Mladost”, Patrijarh Arsenije Čarnojević 1. Kör 914 m, célegyenes 200 m, talaj fű, besorolás B-kategória, irány BAL. | UKSS 2026-OS EREDMÉNYLISTA (lefutott versenynapok, nem tervezettek): EGYETLEN versenynap 2026-ban: 08-19. | STÁTUSZ ÁTSOROLVA inactive -> periodic (IDŐSZAKOS, 2026-12-06). A tulajdonosi szabály szerint a „felfüggesztve” címke CSAK dokumentált esetben használható – ez a rekord nem az: a 2026-os UKSS-eredménylistán 08-19-én futott. A szín változatlanul narancs, csak az adatlap címkéje lett pontos. | STÁTUSZ ÁTSOROLVA periodic -> ACTIVE (ZÖLD, 2026-12-07). Tulajdonosi döntés: „ahol van naptár szerinti verseny, az legyen zöld”. A korábbi szabály évi KÉT versenynapot kívánt a zöldhöz, és az alatta lévőket narancsra tette – ez viszont olyan pályát minősített le, amely BIZONYÍTOTTAN futott. Egy lefutott versenynap is versenynap. A pálya ritka üzeme tény marad, és a jegyzetben fent is áll; a jelölő színe viszont innentől azt mutatja, hogy VAN-e naptári versenye, nem azt, hogy hány. ——— ÜZEMELTETŐI LINK FELVÉVE 2026-12-07-én. Hiányzó érték volt, nem új döntés: a szervezet (Srpski Kasački Savez) már be volt írva a rekordba, és a honlapja a countryMeta-ban is szerepelt – csak az `operatorSite` maradt le erről a rekordról, ezért az adatlapon nem volt link.","rendezoKlub":"Konjički klub „Mladost”","operatorSite":"https://www.serbia-trot.org.rs"},
        {"founded":null,"length":986,"finalStraight":200,"width":null,"surface":"fű","trotSince":null,"ownSite":null,"org":"Srpski Kasački Savez","direction":"right","name":"Hipodrom „Smajac”","slug":"hipodrom-smajac","city":"Selevac","lat":44.488694,"lng":20.851976,"status":"active","note":"Egyetlen versenynap 2026-ban, ezért időszakos (narancs). A pálya saját neve „Smajac”, címe Karađorđeva 41, Selevac (Smederevska Palanka község). A Danas gazdasági rovata külön cikkben foglalkozott azzal, hogyan maradtak fenn a smajaci ügetőversenyek – a helyszín tehát a szerb vidéki ügető egyik ismert pontja, nem alkalmi rendezvényhely. | HIVATALOS SZÖVETSÉGI ADATLAP (serbia-trot.org.rs, 2026-12-06): Konjički klub „Selevac”, Selevac bb. Kör 986 m, célegyenes 200 m, talaj fű, besorolás B-kategória, irány JOBB. IRÁNY JAVÍTVA balról JOBBRA (2026-12-06, szövetségi adatlap: „desno/righ”). A hivatalos adatlap a klubot és a címet egyszerűen KK „Selevac” / Selevac bb néven hozza; a „Smajac” a pálya helyi neve, amit a Google Places és a Danas cikke is használ. | UKSS 2026-OS EREDMÉNYLISTA (lefutott versenynapok, nem tervezettek): EGYETLEN versenynap 2026-ban: 08-02. | STÁTUSZ ÁTSOROLVA inactive -> periodic (IDŐSZAKOS, 2026-12-06). A tulajdonosi szabály szerint a „felfüggesztve” címke CSAK dokumentált esetben használható – ez a rekord nem az: a 2026-os UKSS-eredménylistán 08-02-án futott. A szín változatlanul narancs, csak az adatlap címkéje lett pontos. | STÁTUSZ ÁTSOROLVA periodic -> ACTIVE (ZÖLD, 2026-12-07). Tulajdonosi döntés: „ahol van naptár szerinti verseny, az legyen zöld”. A korábbi szabály évi KÉT versenynapot kívánt a zöldhöz, és az alatta lévőket narancsra tette – ez viszont olyan pályát minősített le, amely BIZONYÍTOTTAN futott. Egy lefutott versenynap is versenynap. A pálya ritka üzeme tény marad, és a jegyzetben fent is áll; a jelölő színe viszont innentől azt mutatja, hogy VAN-e naptári versenye, nem azt, hogy hány. ——— ÜZEMELTETŐI LINK FELVÉVE 2026-12-07-én. Hiányzó érték volt, nem új döntés: a szervezet (Srpski Kasački Savez) már be volt írva a rekordba, és a honlapja a countryMeta-ban is szerepelt – csak az `operatorSite` maradt le erről a rekordról, ezért az adatlapon nem volt link.","rendezoKlub":"Konjički klub „Selevac”","operatorSite":"https://www.serbia-trot.org.rs"},
        {"founded":null,"length":999.8,"finalStraight":200,"width":null,"surface":"kőzúzalék","trotSince":null,"ownSite":null,"org":"Srpski Kasački Savez","direction":"left","name":"Hipodrom KK „Despotovo”","slug":"hipodrom-kk-despotovo","city":"Despotovo","lat":45.454156,"lng":19.52558,"status":"active","note":"Egyetlen versenynap 2026-ban (július 19.), ezért időszakos (narancs). A helyszín nevét a szövetség saját nevezési lapja adja szó szerint: „Hipodrom KK »Despotovo«, Despotovo”. A település Bácskában, Újvidéktől nyugatra fekszik. | HIVATALOS SZÖVETSÉGI ADATLAP (serbia-trot.org.rs, 2026-12-06): Konjički klub „Despotovo”, Vojvode Živojina Mišića bb. Kör 999.8 m, célegyenes 200 m, talaj kőzúzalék, besorolás A-kategória, irány BAL. | UKSS 2026-OS EREDMÉNYLISTA (lefutott versenynapok, nem tervezettek): EGYETLEN versenynap 2026-ban: 07-19 – megerősítve, ugyanaz a dátum, amit a szövetségi nevezési lapról már kiolvastunk. | STÁTUSZ ÁTSOROLVA inactive -> periodic (IDŐSZAKOS, 2026-12-06). A tulajdonosi szabály szerint a „felfüggesztve” címke CSAK dokumentált esetben használható – ez a rekord nem az: a 2026-os UKSS-eredménylistán 07-19-én futott. A szín változatlanul narancs, csak az adatlap címkéje lett pontos. | STÁTUSZ ÁTSOROLVA periodic -> ACTIVE (ZÖLD, 2026-12-07). Tulajdonosi döntés: „ahol van naptár szerinti verseny, az legyen zöld”. A korábbi szabály évi KÉT versenynapot kívánt a zöldhöz, és az alatta lévőket narancsra tette – ez viszont olyan pályát minősített le, amely BIZONYÍTOTTAN futott. Egy lefutott versenynap is versenynap. A pálya ritka üzeme tény marad, és a jegyzetben fent is áll; a jelölő színe viszont innentől azt mutatja, hogy VAN-e naptári versenye, nem azt, hogy hány. ——— ÜZEMELTETŐI LINK FELVÉVE 2026-12-07-én. Hiányzó érték volt, nem új döntés: a szervezet (Srpski Kasački Savez) már be volt írva a rekordba, és a honlapja a countryMeta-ban is szerepelt – csak az `operatorSite` maradt le erről a rekordról, ezért az adatlapon nem volt link.","rendezoKlub":"Konjički klub „Despotovo”","operatorSite":"https://www.serbia-trot.org.rs"},
        {"founded":null,"length":1200,"finalStraight":200,"width":null,"surface":"kőzúzalék","trotSince":null,"ownSite":null,"org":"Srpski Kasački Savez","direction":"left","name":"Hipodrom Leskovac","slug":"hipodrom-leskovac","city":"Leskovac","lat":43.017236,"lng":21.929281,"status":"active","note":"Egyetlen versenynap 2026-ban, ezért időszakos (narancs). EZ A LEGDÉLEBBI SZERB ÜGETŐHELYSZÍN, a többitől messze: a legközelebbi pályánk légvonalban több mint 150 km-re van. FENNTARTÁS AZ ÁLLAPOTÁRÓL: a Google Places race_course besorolással hozza, de az értékelések élesen ellentmondanak egymásnak – van, aki lovakról és szép környezetről ír, más viszont azt, hogy „a hipodrom nem is létezik, elhagyatott telek”, és hogy egy részét magánfuvarozóknak adták bérbe. Mivel a szövetség naptárában van hivatalos versenynapja, bent marad, de érdemes egy év múlva újranézni. | HIVATALOS SZÖVETSÉGI ADATLAP (serbia-trot.org.rs, 2026-12-06): Konjički klub „Dubočica 1933”, Čifluk Mira bb. Kör 1200 m, célegyenes 200 m, talaj kőzúzalék, besorolás B-kategória, irány BAL. A hivatalos adatlap A-kategóriás méretű, 1200 méteres kört közöl, B besorolással. Ez árnyalja a korábbi fenntartást: a Places-értékelések egyike szerint „a hipodrom nem is létezik, elhagyatott telek”, a szövetség viszont műszaki adatokkal tartja nyilván. | UKSS 2026-OS EREDMÉNYLISTA (lefutott versenynapok, nem tervezettek): EGYETLEN versenynap 2026-ban: 10-10. Ez egyben a szezon utolsó előtti hete, és a legdélebbi helyszín. | STÁTUSZ ÁTSOROLVA inactive -> periodic (IDŐSZAKOS, 2026-12-06). A tulajdonosi szabály szerint a „felfüggesztve” címke CSAK dokumentált esetben használható – ez a rekord nem az: a 2026-os UKSS-eredménylistán 10-10-én futott. A szín változatlanul narancs, csak az adatlap címkéje lett pontos. | STÁTUSZ ÁTSOROLVA periodic -> ACTIVE (ZÖLD, 2026-12-07). Tulajdonosi döntés: „ahol van naptár szerinti verseny, az legyen zöld”. A korábbi szabály évi KÉT versenynapot kívánt a zöldhöz, és az alatta lévőket narancsra tette – ez viszont olyan pályát minősített le, amely BIZONYÍTOTTAN futott. Egy lefutott versenynap is versenynap. A pálya ritka üzeme tény marad, és a jegyzetben fent is áll; a jelölő színe viszont innentől azt mutatja, hogy VAN-e naptári versenye, nem azt, hogy hány. ——— ÜZEMELTETŐI LINK FELVÉVE 2026-12-07-én. Hiányzó érték volt, nem új döntés: a szervezet (Srpski Kasački Savez) már be volt írva a rekordba, és a honlapja a countryMeta-ban is szerepelt – csak az `operatorSite` maradt le erről a rekordról, ezért az adatlapon nem volt link.","rendezoKlub":"Konjički klub „Dubočica 1933”","operatorSite":"https://www.serbia-trot.org.rs"},
        {"founded":null,"length":930,"finalStraight":200,"width":null,"surface":"kőzúzalék","trotSince":null,"ownSite":null,"org":"Srpski Kasački Savez","direction":"right","name":"Hipodrom Lozovik","slug":"hipodrom-lozovik","city":"Lozovik","lat":44.472388,"lng":21.082579,"status":"active","note":"Egyetlen versenynap 2026-ban, ezért időszakos (narancs). A versenyt hagyományosan PETROVDANRA, július 12-re rendezik. Cím: ЈНА 143, Lozovik (Velika Plana község). KORÁBBI HIBÁS JELÖLTET ELVETETTÜNK: a gyűjtés először a „Velika Plana Racecourse” nevű pontot (44.341563 / 21.054063) adta, de az Velika Plana VÁROSÁBAN van, 15 km-re Lozovik falutól, tehát másik helyszín. A mostani koordináta a falu saját, race_course besorolású hipodromja, értékeléssel: „szép versenyek és sok néző”. | HIVATALOS SZÖVETSÉGI ADATLAP (serbia-trot.org.rs, 2026-12-06): Konjički klub „Lozovik”, Trg Prvoboraca 1. Kör 930 m, célegyenes 200 m, talaj kőzúzalék, besorolás B-kategória, irány JOBB. IRÁNY JAVÍTVA balról JOBBRA (2026-12-06, szövetségi adatlap: „desno/rig”). | UKSS 2026-OS EREDMÉNYLISTA (lefutott versenynapok, nem tervezettek): EGYETLEN versenynap 2026-ban: 07-12 – megerősítve, ez valóban PETROVDAN, ahogy a helyi sajtó alapján feltételeztük. | STÁTUSZ ÁTSOROLVA inactive -> periodic (IDŐSZAKOS, 2026-12-06). A tulajdonosi szabály szerint a „felfüggesztve” címke CSAK dokumentált esetben használható – ez a rekord nem az: a 2026-os UKSS-eredménylistán 07-12-én futott. A szín változatlanul narancs, csak az adatlap címkéje lett pontos. | STÁTUSZ ÁTSOROLVA periodic -> ACTIVE (ZÖLD, 2026-12-07). Tulajdonosi döntés: „ahol van naptár szerinti verseny, az legyen zöld”. A korábbi szabály évi KÉT versenynapot kívánt a zöldhöz, és az alatta lévőket narancsra tette – ez viszont olyan pályát minősített le, amely BIZONYÍTOTTAN futott. Egy lefutott versenynap is versenynap. A pálya ritka üzeme tény marad, és a jegyzetben fent is áll; a jelölő színe viszont innentől azt mutatja, hogy VAN-e naptári versenye, nem azt, hogy hány. ——— ÜZEMELTETŐI LINK FELVÉVE 2026-12-07-én. Hiányzó érték volt, nem új döntés: a szervezet (Srpski Kasački Savez) már be volt írva a rekordba, és a honlapja a countryMeta-ban is szerepelt – csak az `operatorSite` maradt le erről a rekordról, ezért az adatlapon nem volt link.","rendezoKlub":"Konjički klub „Lozovik”","operatorSite":"https://www.serbia-trot.org.rs"},
        {"founded":null,"length":860,"finalStraight":150,"width":null,"surface":"kőzúzalék","trotSince":null,"ownSite":null,"org":"Srpski Kasački Savez","direction":"right","name":"Hipodrom Ruski Krstur","slug":"hipodrom-ruski-krstur","city":"Ruski Krstur","lat":45.574364,"lng":19.425707,"status":"active","note":"Egyetlen versenynap 2026-ban, ezért időszakos (narancs). A versenyeket a helyi sajtó „tradicionalne kasačke trke” néven írja, 2026 júniusában is megrendezték. Cím: Jovgena Semana, race_course besorolással. A település Szerbia ruszin központja – a lakosság többsége pannon ruszin, és az utcanevek is ruszinul vannak kiírva, ezért tér el a helynév írásmódja a szerb környezetétől. | HIVATALOS SZÖVETSÉGI ADATLAP (serbia-trot.org.rs, 2026-12-06): Konjički klub „Rusin”, Maršala Tita 80. Kör 860 m, célegyenes 150 m, talaj kőzúzalék, besorolás B-kategória, irány JOBB. IRÁNY JAVÍTVA balról JOBBRA (2026-12-06, szövetségi adatlap: „desno/righ”). EZ A LEGKISEBB SZERB PÁLYA: 860 méteres kör, 150 méteres célegyenessel – mindkettő a mezőny legrövidebbje. CÍMELTÉRÉS: a szövetség Maršala Tita 80-at ad meg, a koordináta viszont a Jovgena Semana utcai, race_course besorolású pontról származik. A kettő nem mond ellent egymásnak: a klub bejegyzett címe és a pálya fekvése gyakran különbözik (lásd a forrásszabály Vesoul-esetét). | UKSS 2026-OS EREDMÉNYLISTA (lefutott versenynapok, nem tervezettek): EGYETLEN versenynap 2026-ban: 06-21 – megerősítve, egyezik a „2026 júniusában megrendezett tradicionális ügetőversenyek” sajtóhírrel. | STÁTUSZ ÁTSOROLVA inactive -> periodic (IDŐSZAKOS, 2026-12-06). A tulajdonosi szabály szerint a „felfüggesztve” címke CSAK dokumentált esetben használható – ez a rekord nem az: a 2026-os UKSS-eredménylistán 06-21-én futott. A szín változatlanul narancs, csak az adatlap címkéje lett pontos. | STÁTUSZ ÁTSOROLVA periodic -> ACTIVE (ZÖLD, 2026-12-07). Tulajdonosi döntés: „ahol van naptár szerinti verseny, az legyen zöld”. A korábbi szabály évi KÉT versenynapot kívánt a zöldhöz, és az alatta lévőket narancsra tette – ez viszont olyan pályát minősített le, amely BIZONYÍTOTTAN futott. Egy lefutott versenynap is versenynap. A pálya ritka üzeme tény marad, és a jegyzetben fent is áll; a jelölő színe viszont innentől azt mutatja, hogy VAN-e naptári versenye, nem azt, hogy hány. ——— ÜZEMELTETŐI LINK FELVÉVE 2026-12-07-én. Hiányzó érték volt, nem új döntés: a szervezet (Srpski Kasački Savez) már be volt írva a rekordba, és a honlapja a countryMeta-ban is szerepelt – csak az `operatorSite` maradt le erről a rekordról, ezért az adatlapon nem volt link.","rendezoKlub":"Konjički klub „Rusin”","operatorSite":"https://www.serbia-trot.org.rs"},
        {"founded":null,"length":968,"finalStraight":200,"width":null,"surface":"fű","trotSince":null,"ownSite":null,"org":"Srpski Kasački Savez","direction":"left","name":"Hipodrom Bečej","slug":"hipodrom-becej","city":"Óbecse (Bečej)","lat":45.615339,"lng":20.048312,"status":"active","note":"KOORDINÁTA NÉLKÜL, SZÁNDÉKOSAN – a rekord megvan, de a térképen nem jelenik meg pötty, mert a pontos helyét nem sikerült megbízhatóan beazonosítani. Ugyanaz az eljárás, mint a beazonosíthatatlan brit helyszíneknél: inkább ne látszódjon, mint rossz helyen látsszon. AMIT BIZTOSAN TUDUNK: a Konjički klub „Potisje” 2026. augusztus 30-án rendezte 80 éves jubileumi ügetőnapját, öt futammal, 2000 méteres pályán, 550 000 dináros díjalappal. A helyi sajtó a helyszínt következetesen „hipodrom kraj Radarske stanice” – a radarállomás melletti hipodrom – néven írja. Bečejben van Radarska nevű utca (45.6322 / 20.0195), de sem a Google Places, sem a sajtó nem ad pontosabb fogódzót, és maga a pálya nem szerepel a térképadatbázisban. Egy helyszíni fotó koordinátája vagy a klub megkeresése lezárná a kérdést. | HIVATALOS SZÖVETSÉGI ADATLAP (serbia-trot.org.rs, 2026-12-06): Konjički klub „Potisje”, Zelena 11. Kör 968 m, célegyenes 200 m, talaj fű, besorolás B-kategória, irány BAL. A hivatalos adatlap FŰ borítást ad meg – a 2026. augusztus 30-i jubileumi versenyről szóló sajtóhír „2000 méteres pályát” említett, ami a versenytáv, nem a körhossz (a kör 968 m). A KOORDINÁTA TOVÁBBRA IS HIÁNYZIK: a Zelena 11 cím a klub bejegyzett címe, a pályát a sajtó a radarállomás mellé teszi, és a térképadatbázisban nem szerepel. | UKSS 2026-OS EREDMÉNYLISTA (lefutott versenynapok, nem tervezettek): EGYETLEN versenynap 2026-ban: 08-30. Ez PONTOSAN az a nap, amit a helyi sajtó a KK „Potisje” 80 éves jubileumi ügetőnapjaként írt le – a két független forrás egymást igazolja. | STÁTUSZ ÁTSOROLVA inactive -> periodic (IDŐSZAKOS, 2026-12-06). A tulajdonosi szabály szerint a „felfüggesztve” címke CSAK dokumentált esetben használható – ez a rekord nem az: a 2026-os UKSS-eredménylistán 08-30-án futott. A szín változatlanul narancs, csak az adatlap címkéje lett pontos. | KOORDINÁTA: A TELEPÜLÉS KÖZPONTJA, NEM A PÁLYA (2026-12-06, tulajdonosi döntés). A tárolt pont a(z) Óbecse városháza (Gradska kuća, Trg oslobođenja 1). A pálya tényleges helye ismeretlen; a pötty a településre mutat, nem a versenypályára, és néhány száz méteres vagy annál nagyobb eltérés várható. MIÉRT ÍGY: „ezeket a falusi pályákat nem fogjuk megtalálni, ha nincs helyismeretünk” – a korábbi eljárás szerint a rekord pötty nélkül maradt, vagyis a térképen láthatatlanul, pedig a pálya létezik, hivatalos szövetségi adatlapja van, és 2026-ban versenyt is rendezett. A szövetség szerinti klubcím, a Zelena 11, szintén a városban van, de házszámra pontos geokódolás nélkül az sem a pályát adná. A helyi sajtó a pályát a RADARÁLLOMÁS mellé teszi – Bečejben van Radarska nevű utca (45.6322 / 20.0195), a központtól mintegy 2 km-re északnyugatra –, de magát a hipodromot a térképadatbázis nem ismeri. HA VALAKI MEGADJA A PONTOS HELYET, ezt a koordinátát cserélni kell, és ezt a megjegyzést törölni. | STÁTUSZ ÁTSOROLVA periodic -> ACTIVE (ZÖLD, 2026-12-07). Tulajdonosi döntés: „ahol van naptár szerinti verseny, az legyen zöld”. A korábbi szabály évi KÉT versenynapot kívánt a zöldhöz, és az alatta lévőket narancsra tette – ez viszont olyan pályát minősített le, amely BIZONYÍTOTTAN futott. Egy lefutott versenynap is versenynap. A pálya ritka üzeme tény marad, és a jegyzetben fent is áll; a jelölő színe viszont innentől azt mutatja, hogy VAN-e naptári versenye, nem azt, hogy hány. ——— ÜZEMELTETŐI LINK FELVÉVE 2026-12-07-én. Hiányzó érték volt, nem új döntés: a szervezet (Srpski Kasački Savez) már be volt írva a rekordba, és a honlapja a countryMeta-ban is szerepelt – csak az `operatorSite` maradt le erről a rekordról, ezért az adatlapon nem volt link.","rendezoKlub":"Konjički klub „Potisje”","operatorSite":"https://www.serbia-trot.org.rs"},
        {"founded":null,"trotSince":null,"ownSite":null,"org":"Srpski Kasački Savez","name":"Hipodrom Dolovo","slug":"hipodrom-dolovo","city":"Dolovo","lat":44.914499,"lng":20.868502,"status":"active","length":1000,"finalStraight":200,"width":null,"surface":"fű","direction":"right","note":"A SAJÁT MULASZTÁSOM PÓTLÁSA. Dolovo szerepelt a UKSS 2026-os versenynaptárában egy versenynappal, és a koordinátáját is megtaláltam a 2026-11-28-i gyűjtés közben – a végleges felviteli listából mégis kimaradt, így tizenkettő helyett tizenhárom pálya járt volna. 2026-12-06-án pótolva. Egyetlen versenynap évente, ezért IDŐSZAKOS (narancs). HIVATALOS SZÖVETSÉGI ADATLAP: Konjički klub „Dolovac”, Kralja Petra bb, kör 1000 m, célegyenes 200 m, talaj fű, B-kategória, irány JOBB. A falu Pancsovától délkeletre fekszik; a Google Places „Hipodrom Dolovo” néven hozza. | UKSS 2026-OS EREDMÉNYLISTA (lefutott versenynapok, nem tervezettek): EGYETLEN versenynap 2026-ban: 06-07. | STÁTUSZ ÁTSOROLVA inactive -> periodic (IDŐSZAKOS, 2026-12-06). A tulajdonosi szabály szerint a „felfüggesztve” címke CSAK dokumentált esetben használható – ez a rekord nem az: a 2026-os UKSS-eredménylistán 06-07-én futott. A szín változatlanul narancs, csak az adatlap címkéje lett pontos. | STÁTUSZ ÁTSOROLVA periodic -> ACTIVE (ZÖLD, 2026-12-07). Tulajdonosi döntés: „ahol van naptár szerinti verseny, az legyen zöld”. A korábbi szabály évi KÉT versenynapot kívánt a zöldhöz, és az alatta lévőket narancsra tette – ez viszont olyan pályát minősített le, amely BIZONYÍTOTTAN futott. Egy lefutott versenynap is versenynap. A pálya ritka üzeme tény marad, és a jegyzetben fent is áll; a jelölő színe viszont innentől azt mutatja, hogy VAN-e naptári versenye, nem azt, hogy hány. ——— ÜZEMELTETŐI LINK FELVÉVE 2026-12-07-én. Hiányzó érték volt, nem új döntés: a szervezet (Srpski Kasački Savez) már be volt írva a rekordba, és a honlapja a countryMeta-ban is szerepelt – csak az `operatorSite` maradt le erről a rekordról, ezért az adatlapon nem volt link.","rendezoKlub":"Konjički klub „Dolovac”","operatorSite":"https://www.serbia-trot.org.rs"},
        {"founded":null,"trotSince":null,"ownSite":null,"org":"Srpski Kasački Savez","name":"Hipodrom Čantavir","slug":"hipodrom-cantavir","city":"Csantavér (Čantavir)","lat":45.917406,"lng":19.785457,"status":"periodic","length":980,"finalStraight":200,"width":null,"surface":"kőzúzalék","direction":"right","note":"Szabadkától délre fekvő, többségében magyarlakta nagyközség (magyarul Csantavér). HIVATALOS SZÖVETSÉGI ADATLAP: Konjički klub „Čantavir”, Topolska 8, kör 980 m, célegyenes 200 m, talaj kőzúzalék, B-kategória, irány JOBB. MIÉRT SÁRGA: a pálya szerepel a szövetség nyilvántartásában, de a 2026-os versenynaptárban nem. Versenyzésre van bizonyíték, csak régi: 2021. június 13-án HÉT ügetőfutam ment itt, mind 1600 méteren, autostarttal, tizenkét klub ötven lovával; a hetedik a Memorijal Ferenc Kemiveš volt, a klub egykori elnökének emlékére. Öt évnél régebbi versenynyom és friss adat hiánya – ez pontosan az `unknown` esete, nem inaktív és nem bezárt. KOORDINÁTA FENNTARTÁSSAL: a szövetség címe Topolska 8, a koordináta viszont a falu „Racecourse” nevű pontjáról származik a 6. vinogradi dűlőben, a központtól 1,5 km-re. A kettő nem mond ellent egymásnak (bejegyzett klubcím kontra pályafekvés), de a pont egyetlen értékelésen alapul. Ha kétséges, inkább vegyük ki a koordinátát. | UKSS 2026-OS EREDMÉNYLISTA (lefutott versenynapok, nem tervezettek): MEGERŐSÍTVE: a UKSS 2026-os eredménylistáján – amely mind a 33 versenynapot felsorolja – ez a helyszín nem szerepel, tehát 2026-ban NULLA versenynapja volt. Ez a sárga státusz alapja. | STÁTUSZ ÁTSOROLVA unknown -> periodic (IDŐSZAKOS, 2026-12-06). A tulajdonosi szabály szerint a „felfüggesztve” címke CSAK dokumentált esetben használható – ez a rekord nem az: tulajdonosi döntés (2026-12-06): a szerb falusi pályák IDŐSZAKOSAK, nem ismeretlenek. Itt 2021-ben hét ügetőfutam ment. A szín változatlanul narancs, csak az adatlap címkéje lett pontos. ——— ÜZEMELTETŐI LINK FELVÉVE 2026-12-07-én. Hiányzó érték volt, nem új döntés: a szervezet (Srpski Kasački Savez) már be volt írva a rekordba, és a honlapja a countryMeta-ban is szerepelt – csak az `operatorSite` maradt le erről a rekordról, ezért az adatlapon nem volt link.","rendezoKlub":"Konjički klub „Čantavir”","operatorSite":"https://www.serbia-trot.org.rs"},
        {"founded":null,"trotSince":null,"ownSite":null,"org":"Srpski Kasački Savez","name":"Hipodrom Orom","slug":"hipodrom-orom","city":"Orom","lat":45.976703,"lng":19.83261,"status":"periodic","length":1000,"finalStraight":200,"width":null,"surface":"kőzúzalék","direction":"left","note":"KOORDINÁTA NÉLKÜL, SZÁNDÉKOSAN – a rekord megvan, de a térképen nem jelenik meg pötty. Ugyanaz az eljárás, mint Bečejnél és a beazonosíthatatlan brit helyszíneknél. HIVATALOS SZÖVETSÉGI ADATLAP: Konjički klub „Orom”, Veliki put bb, kör 1000 m, célegyenes 200 m, talaj kőzúzalék, B-kategória, irány BAL. Orom Magyarkanizsa községhez tartozó, többségében magyarlakta falu. A Veliki put nevű úton a Google Places csak a Malomfesztivál rendezvényhelyszínét ismeri (45.9853 / 19.8525), hipodromot nem – ez a falu központjától 1,1 km-re északra van, de rendezvényhelyszínt versenypályaként kitenni félrevezető volna. MIÉRT SÁRGA: nyilvántartott pálya, de sem a 2026-os versenynaptárban nem szerepel, sem versenynapra nincs bizonyíték. | UKSS 2026-OS EREDMÉNYLISTA (lefutott versenynapok, nem tervezettek): MEGERŐSÍTVE: a UKSS 2026-os eredménylistáján nem szerepel, tehát 2026-ban NULLA versenynapja volt. | STÁTUSZ ÁTSOROLVA unknown -> periodic (IDŐSZAKOS, 2026-12-06). A tulajdonosi szabály szerint a „felfüggesztve” címke CSAK dokumentált esetben használható – ez a rekord nem az: tulajdonosi döntés (2026-12-06): a szerb falusi pályák IDŐSZAKOSAK, nem ismeretlenek. A szín változatlanul narancs, csak az adatlap címkéje lett pontos. | KOORDINÁTA: A TELEPÜLÉS KÖZPONTJA, NEM A PÁLYA (2026-12-06, tulajdonosi döntés). A tárolt pont a(z) Orom helyi közösségi irodája (Mesna zajednica, a vasútállomásnál). A pálya tényleges helye ismeretlen; a pötty a településre mutat, nem a versenypályára, és néhány száz méteres vagy annál nagyobb eltérés várható. MIÉRT ÍGY: „ezeket a falusi pályákat nem fogjuk megtalálni, ha nincs helyismeretünk” – a korábbi eljárás szerint a rekord pötty nélkül maradt, vagyis a térképen láthatatlanul, pedig a pálya létezik, hivatalos szövetségi adatlapja van, és 2026-ban versenyt is rendezett. A szövetség szerinti cím, a Veliki put bb, házszám nélküli dűlőcím. Ezen az úton a térképadatbázis csak a Malomfesztivál rendezvényhelyszínét ismeri (45.9853 / 19.8525), a központtól 1,1 km-re északra – rendezvényhelyszínt versenypályaként kitenni félrevezető volna, ezért inkább a községközpont. HA VALAKI MEGADJA A PONTOS HELYET, ezt a koordinátát cserélni kell, és ezt a megjegyzést törölni. ——— ÜZEMELTETŐI LINK FELVÉVE 2026-12-07-én. Hiányzó érték volt, nem új döntés: a szervezet (Srpski Kasački Savez) már be volt írva a rekordba, és a honlapja a countryMeta-ban is szerepelt – csak az `operatorSite` maradt le erről a rekordról, ezért az adatlapon nem volt link.","rendezoKlub":"Konjički klub „Orom”","operatorSite":"https://www.serbia-trot.org.rs"},
        {"founded":null,"trotSince":null,"ownSite":null,"org":"Srpski Kasački Savez","name":"Hipodrom Zobnatica","slug":"hipodrom-zobnatica","city":"Zobnatica","lat":45.847469,"lng":19.633327,"status":"periodic","length":null,"finalStraight":null,"width":null,"surface":"kőzúzalék","direction":"left","note":"A ZOBNATICAI MÉNES pályája, Bácstopolya mellett – a ménes több mint két évszázados múltú, Szerbia egyik legismertebb lótenyésztő központja. HIVATALOS SZÖVETSÉGI ADATLAP: AD „Zobnatica”, A-kategória, talaj kőzúzalék. A körhossz, a célegyenes és a CÍM mezője ÜRES, és üres az IRÁNY is – a tulajdonosi szabály szerint (2026-12-06) ilyenkor balkéz. A húsz nyilvántartott pálya közül csak itt és Pancsován hiányzik az irány. MIÉRT SÁRGA, ÉS EZ A LEGÉRDEKESEBB ESET: a pálya A-kategóriás az ÜGETŐSZÖVETSÉG nyilvántartásában, a dokumentált versenyzés viszont GALOPP. A 2025. május 4-i Zobnatičke konjičke trke öt galoppfutamból állt, ügetőfutam nem volt köztük. Ugyanaz a kettősség, mint Belgrádnál – azzal a különbséggel, hogy Belgrádnál tíz versenynapot tudtunk átnézni, itt egyet sem. Ezért nem piros, hanem sárga: nem tudjuk, megy-e ügető. A 2026. szeptember 13-i Zobnatičke konjičke igre összetétele nem volt ellenőrizhető. | UKSS 2026-OS EREDMÉNYLISTA (lefutott versenynapok, nem tervezettek): MEGERŐSÍTVE: a UKSS 2026-os eredménylistáján nem szerepel, tehát 2026-ban nem volt rajta ÜGETŐ-versenynap – miközben a ménes saját galopp-rendezvényei futottak. Ez erősíti a galopp/ügető kettősség olvasatát. | STÁTUSZ ÁTSOROLVA unknown -> periodic (IDŐSZAKOS, 2026-12-06). A tulajdonosi szabály szerint a „felfüggesztve” címke CSAK dokumentált esetben használható – ez a rekord nem az: tulajdonosi döntés (2026-12-06): a szerb falusi pályák IDŐSZAKOSAK, nem ismeretlenek. A ménes pályáján rendszeresen van lóverseny, 2025-ben galopp. A szín változatlanul narancs, csak az adatlap címkéje lett pontos. ——— ÜZEMELTETŐI LINK FELVÉVE 2026-12-07-én. Hiányzó érték volt, nem új döntés: a szervezet (Srpski Kasački Savez) már be volt írva a rekordba, és a honlapja a countryMeta-ban is szerepelt – csak az `operatorSite` maradt le erről a rekordról, ezért az adatlapon nem volt link.","rendezoKlub":"AD „Zobnatica”","operatorSite":"https://www.serbia-trot.org.rs"},
        {"founded":null,"trotSince":null,"ownSite":null,"org":"Srpski Kasački Savez","name":"Hipodrom Žabalj","slug":"hipodrom-zabalj","city":"Zsablya (Žabalj)","lat":45.377896,"lng":20.083417,"status":"periodic","length":940,"finalStraight":140,"width":null,"surface":"fű","direction":"left","note":"HIVATALOS SZÖVETSÉGI ADATLAP: Konjički klub „Žabalj”, Svetog Nikole 141, kör 940 m, célegyenes 140 m, talaj fű, B-kategória, irány BAL. A 140 méteres célegyenes a legrövidebb az egész szerb mezőnyben. A KOORDINÁTA ERŐS: a Google Places „Hipodrom” néven, a Svetog Nikole utcában hozza – pontosan azon a címen, amit a szövetség megad. A szerb pályák többségénél a klub bejegyzett címe és a pálya fekvése eltér; itt a kettő egyezik, ami megerősíti a pontot. MIÉRT SÁRGA: nyilvántartott pálya, de a 2026-os versenynaptárban nem szerepel, és friss versenynapra nincs bizonyíték. | UKSS 2026-OS EREDMÉNYLISTA (lefutott versenynapok, nem tervezettek): MEGERŐSÍTVE: a UKSS 2026-os eredménylistáján nem szerepel, tehát 2026-ban NULLA versenynapja volt. | STÁTUSZ ÁTSOROLVA unknown -> periodic (IDŐSZAKOS, 2026-12-06). A tulajdonosi szabály szerint a „felfüggesztve” címke CSAK dokumentált esetben használható – ez a rekord nem az: tulajdonosi döntés (2026-12-06): a szerb falusi pályák IDŐSZAKOSAK, nem ismeretlenek. A szín változatlanul narancs, csak az adatlap címkéje lett pontos. ——— ÜZEMELTETŐI LINK FELVÉVE 2026-12-07-én. Hiányzó érték volt, nem új döntés: a szervezet (Srpski Kasački Savez) már be volt írva a rekordba, és a honlapja a countryMeta-ban is szerepelt – csak az `operatorSite` maradt le erről a rekordról, ezért az adatlapon nem volt link.","rendezoKlub":"Konjički klub „Žabalj”","operatorSite":"https://www.serbia-trot.org.rs"},
    ],
    SVN: [
        {"name":"Hipodrom Ljutomer","slug":"hipodrom-ljutomer","city":"Ljutomer","lat":46.5216,"lng":16.1886,"founded":1954,"status":"active","length":1000,"finalStraight":null,"direction":"left","org":"Kasaški klub Ljutomer","ownSite":"https://kasaskiklub-ljutomer.si/","operatorSite":"https://kasaska-zveza.si/","operatorName":"Kasaška zveza Slovenije","note":"A SZLOVÉN ÜGETŐSPORT BÖLCSŐJE, ma az ország vezető pályája (egy klubvezető szerint \"najboljši v Sloveniji\"). HÁROM KÜLÖN ÉVSZÁM, NE KEVERD ÖSSZE: (1) az első ismert kasaška dirka 1874. szeptember 12-én zajlott a lukavcei kereszttől a ljutomeri Globetka-hídig; (2) a klub 1875. május 26-án alakult meg GRÁCBAN – Európa egyik legidősebb ügetőklubja, jelenlegi nevét 1997-ben kapta; (3) MAGA A HIPODROM CSAK 1954-BEN ÉPÜLT FEL – addig a versenyeket a szomszédos CVEN legelőin, szántott pályán rendezték. A founded ezért 1954 (a pálya), nem 1874. Kb. 1000 m-es (\"kilometer dolga proga\") pálya, fedett lelátóval. Évi 6 versenynap a kb. 20-21 szlovén versenynapból; a szezon hagyományosan húsvéthétfőn itt nyílik. Itt rendezik a Slovenski kasaški derbit (2026-ban a XXXVI.) és a 3 éves kasačok országos bajnoki kvalifikációját. A pályán működik a Ljutomerski kasač múzeum (KK Ljutomer tulajdona, 10 000+ tárgy 43 adományozótól). Klubtagság 240 fő, kb. 45 tenyésztő. TALAJ: nincs rá forrás. IRÁNY: balkezes (anticlockwise) – a pálya üzemeltetőjének döntése alapján beírva, NEM dokumentált forrásból. A szlovén szövetség Pravilnik o kasaških dirkah dokumentuma erősítheti meg; a honlap robots.txt-je tiltja a gépi olvasást","nagyversenyek":["Slovenski kasaški derbi","Šampionat Slovenije"]},
        {"name":"Hipodrom Stožice","slug":"hipodrom-stozice","city":"Ljubljana","lat":46.0856,"lng":14.5253,"founded":1957,"status":"active","length":1000,"finalStraight":null,"width":20,"direction":"left","surface":"homok","org":"Kasaški klub Stožice Ljubljana","ownSite":"https://www.kkstozice.si/","operatorSite":"https://kasaska-zveza.si/","operatorName":"Kasaška zveza Slovenije","note":"A főváros ügetőpályája a Sava mellett, Stanko Bloudek terve szerint: eredetileg 1000 m-es kasaška és 1300 m-es galopp-pálya. Első verseny 1957. szeptember 1-jén (a helyszínt 1957 áprilisában hagyták jóvá). A versenypálya ma is 1000 m, kb. 19-20 m széles, a belső részén 800 m-es sodniška pot (bírói/edzőpálya). Talaj: homok (peščena podlaga) – egy időszakban salakkal (leš) borítva; az 1985-ös nagyfelújításon 12 000 m³ anyagot építettek be. A létesítmény 2011 óta Ljubljana városának tulajdona, üzemeltető a Javni zavod Šport Ljubljana; a versenyeket a KK Stožice Ljubljana rendezi (Stožice 28). Fő futamai: Ljubljanska milja, Velika nagrada Ljubljane, Pokal mesta Ljubljane, őszi kriterij. Évi 3-4 versenynap. A pálya a sportágon kívül is ismert: 1996-ban II. János Pál pápa itt tartott szentmisét kb. 150 000 ember előtt. IRÁNY: balkezes (anticlockwise) – a pálya üzemeltetőjének döntése alapján beírva, NEM dokumentált forrásból. A szlovén szövetség Pravilnik o kasaških dirkah dokumentuma erősítheti meg; a honlap robots.txt-je tiltja a gépi olvasást","nagyversenyek":["Slovenski kasaški derbi"]},
        {"name":"Hipodrom Kamnica","slug":"hipodrom-kamnica","city":"Kamnica (Maribor)","lat":46.5726,"lng":15.6238,"founded":1882,"status":"inactive","length":800,"direction":"left","org":"Športni objekti Maribor (Šport Maribor)","ownSite":"https://www.hipodrom-kamnica.si/","operatorSite":null,"operatorName":"Mestna občina Maribor","note":"ÜGETŐVERSENY MA NINCS – EZÉRT INACTIVE. HÁROM FÜGGETLEN FORRÁS: (1) a Radio Maribor 2021 szeptemberében kifejezetten azt írta, hogy a pályán jelenleg nincs kasaška dirka, és csak \"morda tudi kasaške dirke\" (esetleg ügetőverseny is) szerepel a tervek között; (2) a Večer 2026-os riportja szerint korábban szinte minden hétvégén volt verseny, az utóbbi években viszont a hipodrom inkább a viták és a kifizetetlen számlák helye; (3) Kamnica NEM szerepel a 2026-os szlovén ügetőnaptár hat hipodromja között (Ljutomer, Ljubljana, Šentjernej, Krško, Komenda, Krim), és az UET is 7 szlovén versenypályát tart nyilván. A LÉTESÍTMÉNY MŰKÖDIK: díjugratás és díjlovaglás (CSN** Pokal Slovenije), Štajerski sejem vásár, lovasiskola, étterem, kb. 25 ló. A kasaška pálya külső köre 800 m, a komplexum 96 503 m². BÉRLŐI LÁNC: a pályát birtokló Kasaško društvo Piramida adósságok és a városi üzemeltetővel (Športni objekti Maribor / Javni holding Maribor) folytatott vita miatt kb. 2020-ban kivonult; 2021 júniusától a Konjeniški center Hipodrom Kamnica Maribor (Katja Panikvar) bérelte, majd adósságot hátrahagyva távozott; 2025 elejétől Simon Hauptman, a helyi közösség elnöke a bérlő, 4500 euró/hó bérleti díjjal. Vízvédelmi övezet miatt a tevékenység nem bővíthető. ALAPÍTÁSI ÉV – KÉT DÁTUM: a Mariborinfo 2020-ban 1882-t ír a hipodrom létesítésére, 2023-ban viszont azt, hogy az első kasaške dirkét 1883-ban a Marburger Renn-Verein rendezte; a founded 1882, de a különbség tudatos. ELŐZŐ ADATAINKBÓL TÖRÖLVE a \"Sredozemski pokal\": célzott keresés sem talált rá egyetlen forrást sem a szlovén ügetősportban. IRÁNY: balkezes (anticlockwise) – a pálya üzemeltetőjének döntése alapján beírva, NEM dokumentált forrásból. A szlovén szövetség Pravilnik o kasaških dirkah dokumentuma erősítheti meg; a honlap robots.txt-je tiltja a gépi olvasást | STÁTUSZ FELÜLVIZSGÁLVA 2026-12-06: MARAD inactive (FELFÜGGESZTVE). Az új szabály szerint ez a címke dokumentációt kíván, és itt megvan: három független forrás, és nem szerepel a 2026-os szlovén ügetőnaptár hat hipodromja között."},
        {"name":"Hipodrom Šentjernej","slug":"hipodrom-sentjernej","city":"Šentjernej","lat":45.8374,"lng":15.335,"founded":null,"status":"active","length":800,"direction":"left","surface":"homok","org":"Klub za konjski šport Šentjernej","ownSite":null,"operatorSite":"https://kasaska-zveza.si/","operatorName":"Kasaška zveza Slovenije","note":"Alsó-Krajna (Dolenjska) ügetőpályája, a Šampionat Slovenije és a községi ünnep (Jernejev dan, augusztus) visszatérő helyszíne. 800 m-es kör – két független forrás erősíti meg (a 2009-es Mikec-blog szerint \"kb. egyötöddel rövidebb, mint a stožicei\", ami az 1000 m-rel egybevág; a 2026-os Svet24-riport szerint \"proga je kar 800-metrska\"). Talaj: homok, rendszeres nedvesítéssel a porzás ellen, egyenletes rétegvastagságra törekedve (saját vizesautó). FENNTARTÓ NEVE JAVÍTVA: Klub za konjski šport Šentjernej (120+ tag), nem \"Kasaški klub Šentjernej\". A klub Szlovénia második legrégebbi ügetőklubja: 2026-ban 105 éves működést ünnepelt (tehát kb. 1921-es alapítás), a helyi kasaštvo 140 éve indult (kb. 1885). Az utóbbi években felújították a pályát, a kb. 12 boxos istállót, a klubházat és a kerítést. A pálya ELLENTÉTBEN a korábbi jegyzetünkkel nem hanyatlik – a 2009-es blogbejegyzés csökkenő látogatottságról szólt, a 2026-os riport jól gondozott, működő létesítményt mutat. IRÁNY: balkezes (anticlockwise) – a pálya üzemeltetőjének döntése alapján beírva, NEM dokumentált forrásból. A szlovén szövetség Pravilnik o kasaških dirkah dokumentuma erősítheti meg; a honlap robots.txt-je tiltja a gépi olvasást"},
        {"name":"Hipodrom Brege (Krško)","slug":"hipodrom-brege-krsko","city":"Leskovec pri Krškem","lat":45.9152,"lng":15.5042,"founded":null,"status":"active","length":1000,"direction":"left","org":"Konjeniški klub Posavje Krško","ownSite":null,"operatorSite":"https://kasaska-zveza.si/","operatorName":"Kasaška zveza Slovenije","note":"A Šampionat Slovenije (szlovén bajnokság) hagyományos helyszíne, a krškói községi ünnep keretében, jellemzően júniusban – ezért évi EGY nagy versenynap, az év többi részében más rendezvények. 1000 m-es kör (a bajnoki futamokat 1600 m-en futják). A fenntartó Konjeniški klub Posavje Krško 2014-ben ünnepelte 90. évfordulóját, tehát kb. 1924-ben alakult. 2014-ben Krško község 17 000 euróból új bírói pályát (sodniška steza) épített a versenyek biztonságáért. Pályarekord: 1.13,2 – Darja Dolinšek Trontelj / Jerca (KK Stožice Ljubljana), 2025. június 8., a Šampionat első futamában. TALAJ: nincs rá forrás. IRÁNY: balkezes (anticlockwise) – a pálya üzemeltetőjének döntése alapján beírva, NEM dokumentált forrásból. A szlovén szövetség Pravilnik o kasaških dirkah dokumentuma erősítheti meg; a honlap robots.txt-je tiltja a gépi olvasást"},
        {"name":"Hipodrom Komenda","slug":"hipodrom-komenda","city":"Komenda","lat":46.2053,"lng":14.5439,"founded":1955,"status":"active","length":700,"finalStraight":null,"width":15,"direction":"left","org":"Konjeniški klub Komenda","ownSite":"https://kk-komenda.si/","operatorSite":"https://kasaska-zveza.si/","operatorName":"Kasaška zveza Slovenije","note":"Ljubljanától északra; a szlovén szezon záróversenyének helyszíne (2026-ban november 15.), emellett Miklavževe és božično-novoletne dirke, valamint nemzetközi futamok. A PÁLYA HOSSZÁNAK TELJES TÖRTÉNETE a klub saját közlése szerint: 1955-ben hét nap alatt épült 400 m-es pálya (30 000 m³ földet hordtak be, a Pšata folyót elterelték) – 1962-ben 680 m-re hosszabbítva – 1981-ben kiszélesítve és 700 m-re átformálva, 15 m szélesre, dőlt kanyarokkal; 800 m-es pálya terve napirenden van. A 700 m FORRÁSA A PÁLYÁT ÜZEMELTETŐ KLUB SAJÁT HONLAPJA, ezért elfogadott adat (a községi ismertető csak a 400 m-t és az 1962-es 680 m-t közli – régebbi állapot, nem ellentmondás). A lóversenyek 1947. szeptember 7-én indultak a helyi tűzoltóegylet rendezésében, a Konjeniški klub Komenda alakuló közgyűlése 1956. január 15-én volt (a klub 1955-ben spontán szerveződött). FIGYELEM: 1999-ben az ügető- és a lovasszakosztály KÜLÖN KLUBBÁ vált, tehát az ügetőversenyek rendezője nem feltétlenül azonos a Konjeniški klub Komendával – ez pontosításra vár. A klubnak 280+ tagja és 30+ lova van, 1995 óta tavaszi és őszi mezőgazdasági vásárt is rendez. TALAJ: nincs rá forrás. IRÁNY: balkezes (anticlockwise) – a pálya üzemeltetőjének döntése alapján beírva, NEM dokumentált forrásból. A szlovén szövetség Pravilnik o kasaških dirkah dokumentuma erősítheti meg; a honlap robots.txt-je tiltja a gépi olvasást"},
        {"name":"Hipodrom Polena","slug":"hipodrom-polena","city":"Lenart v Slovenskih goricah","lat":46.5737,"lng":15.8244,"founded":null,"status":"active","length":null,"direction":"left","org":"Konjeniško društvo Slovenske gorice Lenart","ownSite":null,"operatorSite":"https://kasaska-zveza.si/","operatorName":"Kasaška zveza Slovenije","note":"A ŠRC Polena sportkomplexum része (futballpálya, strandröplabda, mászófal, kutyafuttató, ingyenes parkoló). Évi egy nagy versenynap, jellemzően hat futammal: Memorial Toneta Družovca, Memorial Jožeta Herzoga, Memorial Tomaža Osterca, valamint a Pokal Agate (2026-ban kasa pod sedlom, kizárólag női hajtóknak). FENNTARTÓ NEVE JAVÍTVA: KONJENIŠKO društvo Slovenske gorice Lenart – két független forrás (Maribor24, 2022; Prlekija-on.net, 2026) így nevezi, nem \"Kasaško društvo\". Pályarekord: 1:14,1 (2022-es állapot). FIGYELEM: a 2026-os szezonnyitó sajtóösszefoglaló hat hipodromot nevez meg és Lenart nincs köztük, a klub viszont 2026 szeptemberében is rendezett versenyt – az UET 7 szlovén pályája valószínűleg ezzel a heteddikkel áll össze. HOSSZ ÉS TALAJ: nincs rá forrás. IRÁNY: balkezes (anticlockwise) – a pálya üzemeltetőjének döntése alapján beírva, NEM dokumentált forrásból. A szlovén szövetség Pravilnik o kasaških dirkah dokumentuma erősítheti meg; a honlap robots.txt-je tiltja a gépi olvasást"},
        {"name":"Hipodrom Vrbljene","slug":"hipodrom-ig-iska-vas","city":"Vrbljene (Ig)","lat":45.95172,"lng":14.49007,"founded":1986,"status":"active","length":null,"direction":"left","org":"Konjerejsko društvo Krim","ownSite":null,"operatorSite":"https://kasaska-zveza.si/","operatorName":"Kasaška zveza Slovenije","note":"NÉV JAVÍTVA: a pálya hivatalos neve HIPODROM VRBLJENE, nem \"Hipodrom Ig\" és nem \"Iška vas\" – a község (Ig) rendezvénynaptára és a szövetségi hírek egyaránt Vrbljenét írják, a cím Vrbljene 57, 1292 Ig.  Fenntartó: Konjerejsko društvo KRIM (gyakran KD Krim, néhol tévesen KK Krim vagy \"Konjeniško društvo Ig\"); a klub 2026 júliusában a 40. évfordulóját ünnepelte, tehát kb. 1986-os alapítás. Évi egy versenynap a Pokal Občine Ig keretében (2025-ben július 14.), autóstartos futamokkal, SLO/EU/INT kategóriákban, kasačok, hidegvérű lovak és póni fogatok számára. HOSSZ ÉS TALAJ: nincs rá forrás. IRÁNY: balkezes (anticlockwise) – a pálya üzemeltetőjének döntése alapján beírva, NEM dokumentált forrásból. A szlovén szövetség Pravilnik o kasaških dirkah dokumentuma erősítheti meg; a honlap robots.txt-je tiltja a gépi olvasást. KOORDINÁTA JAVÍTVA (2026-10-25): Vrbljene falu középpontja (45,9517194 / 14,4900722, Wikipédia). A korábbi érték (45,9405 / 14,5101) még a TÉVES \"Iška vas\" feltevésből származott, kb. 1,9 km-rel délnyugatra. A cím Vrbljene 57, tehát a falu középpontja jó közelítés; a pálya pontos pontja műholdon ellenőrizhető."},
    ],
    CHE: [
        {"name":"Hippodrome de Saignelégier","slug":"hippodrome-de-saignelegier","city":"Saignelégier","lat":47.2533981,"lng":6.9970934,"founded":null,"status":"active","length":800,"direction":"left","org":null,"ownSite":"http://www.marcheconcours.ch","operatorSite":"https://suisse-trot.ch/","operatorName":"Suisse Trot","note":"Groupement Hippique du Jura. FIGYELEM: a francia LeTrot is nyilvántartja (azonosító 9727), mert francia versenyeket is rendez – de a pálya SVÁJCI.. Koordináta forrása: Overpass/OSM település (way/230111925) + Nominatim (postai cím). Pálya forrása: Suisse Trot (suisse-trot.ch) hivatalos hippodrom-jegyzék, 2026-07"},
        {"name":"Pferderennbahn Schachen Aarau","slug":"pferderennbahn-schachen-aarau","city":"Aarau","lat":47.391716,"lng":8.028264,"founded":null,"status":"active","length":1200,"direction":"left","org":"Aargauischer Rennverein (ARV)","ownSite":"http://www.aarauturf.ch","operatorSite":"https://suisse-trot.ch/","operatorName":"Suisse Trot","note":"Balkezes füves pálya, kb. 1200 m, 350 m célegyenessel, 16-18 m szélességgel, 4%-os kanyardőléssel. Ügetőfutamok szalagos rajttal (Bänderstart), emellett síkfutam, gátfutam, vadászverseny és cross-country. Akadályversenyeiről ismert; a pályán vizesárok és mobil Auteuil-gát is van. Évi kb. 4 versenynap. Cím: Schwimmbadstrasse 18, 5001 Aarau. Forrás: Suisse Trot hivatalos pályajegyzék + horseracing.ch (2026-07)"},
        {"name":"Parkrennbahn Zürich-Dielsdorf","slug":"parkrennbahn-zurich-dielsdorf","city":"Dielsdorf (Zürich)","lat":47.4889814,"lng":8.4714242,"founded":null,"status":"active","length":1400,"direction":"left","org":"Rennverein Zürich (RVZ)","ownSite":"http://www.pferderennen-zuerich.ch","operatorSite":"https://suisse-trot.ch/","operatorName":"Suisse Trot","note":"Balkezes füves parkpálya. Nagy pálya kb. 1400 m, kis pálya kb. 1150 m, külön vadászpályával. Ügetőfutamok szalagos és autós rajttal is, emellett síkfutam és vadászverseny. Évi 3-5 versenynap. Fő futama a Grand Prix Jockey Club. Cím: Neeracherstrasse 20, 8157 Dielsdorf. Forrás: Suisse Trot hivatalos pályajegyzék + horseracing.ch (2026-07)"},
        {"name":"Hippodrome IENA Avenches","slug":"hippodrome-iena-avenches","city":"Avenches","lat":46.8836,"lng":7.0109,"founded":null,"status":"active","length":null,"direction":"left","org":"Suisse Trot","ownSite":"https://www.iena.ch/","operatorSite":"https://suisse-trot.ch/","operatorName":"Suisse Trot","note":"SAJÁT HONLAP JAVÍTVA (2026-12-07). A `ownSite` mezőben a SUISSE TROT – vagyis az országos szövetség – címe állt, ezért a kártyán a „Pálya honlapja” sor a szövetségre mutatott, nem a pályára. A létesítmény saját honlapja az iena.ch (Institut Équestre National d’Avenches); a galopp-ág külön aloldalon fut (galop-suisse.iena.ch), a rendezvényszervezés pedig az iena-events.ch címen. A szövetségi link az `operatorSite` mezőbe került, ahogy a másik nyolc svájci rekordnál. | Svájc fő ügetőpályája és a Suisse Trot nemzeti szövetség székhelye. Az IENA (Institut équestre national) területén; póni-ügetőiskolát is működtet gyerekeknek"},
        {"name":"Pferderennbahn Frauenfeld","slug":"pferderennbahn-frauenfeld","city":"Frauenfeld","lat":47.5702,"lng":8.9035,"founded":null,"status":"active","length":null,"direction":"left","org":"Suisse Trot","ownSite":null,"operatorSite":"https://suisse-trot.ch/","operatorName":"Suisse Trot","note":"Német-svájci versenypálya Thurgau kantonban; vegyes profil"},
        {"name":"White Turf St. Moritz","slug":"white-turf-st-moritz","city":"St. Moritz (Graubünden)","lat":46.49444,"lng":9.84583,"founded":1907,"status":"active","length":1200,"direction":"left","org":null,"ownSite":"https://www.whiteturf.ch","operatorSite":"https://suisse-trot.ch/","operatorName":"Suisse Trot","note":"A VERSENYEKET A BEFAGYOTT TÓ JEGÉN RENDEZIK – ez a térkép egyik legkülönlegesebb pontja. A White Turf 1907 óta fut, február három hétvégéjén, a St. Moritz-i tavon (Lej da San Murezzan, 1768 m tengerszint felett, 0,78 km2). Három szakág egyszerre: ügető, galopp és skikjöring, ahol a ló síelőt húz maga után. A fő ügetőfutam a Grand Prix Pontresina. FIGYELEM A KOORDINÁTÁRA – EZ KÖNNYEN ELRONTHATÓ: a hivatalos cím (Via dal Bagn 20, 7500 St. Moritz) a SZERVEZŐ IRODÁJÁÉ, nem a pályáé, és a geokódoló ezért a faluba tette volna a jelölőt (46.49098, 9.83516). A tényleges versenypálya a tó jege, ezért a tó koordinátáját használjuk (46.49444, 9.84583). A kettő kb. fél kilométerre van egymástól. A pályahossz (1200 m) a Suisse Trot jegyzékéből való; a jégpályát évente újra kijelölik, tehát ez névleges érték. FORRÁS: Suisse Trot hivatalos hippodrom-jegyzék (2026-07) + whiteturf.ch + a tó koordinátája és az 1907-es kezdés az angol Wikipédiából.","nagyversenyek":["Grand Prix Pontresina"]},
        {"name":"Pferderennbahn Rossriet Maienfeld","slug":"pferderennbahn-rossriet-maienfeld","city":"Maienfeld (Graubünden)","lat":47.007744,"lng":9.530318,"founded":null,"status":"active","length":1150,"direction":"right","org":"Rennverein Maienfeld","ownSite":null,"operatorSite":"https://suisse-trot.ch/","operatorName":"Suisse Trot","note":"JOBBKEZES PÁLYA – és ez nem feltevés, hanem a svájci pályanyilvántartás kiírt adata (Rechtskurs). Füves pálya, 1150 m-es kör, 240 m-es célegyenes, 12-15 m szélesség. Programja vegyes: sík, ÜGETŐ, gát, akadály és terepverseny. FIGYELEM: a svájci irány NEM egységes – Fehraltorf és Arosa balkezes, ez a pálya jobbkezes. Országos irányszabályt Svájcra ezért nem alkalmazunk."},
        {"name":"Pferderennbahn Barmatt Fehraltorf","slug":"pferderennbahn-barmatt-fehraltorf","city":"Fehraltorf (Zürich)","lat":47.382052,"lng":8.751939,"founded":null,"status":"inactive","length":1100,"direction":"left","org":"Reitverein vom Kempttal","ownSite":null,"operatorSite":"https://suisse-trot.ch/","operatorName":"Suisse Trot","note":"JELENLEG NINCS KIÍRT VERSENYNAPJA – a svájci pályanyilvántartás szerint a hagyományos húsvéthétfői versenyt már a frauenfeldi egyesület rendezi, ezért inaktív. Füves pálya, 1100 m-es kör, balkezes. Programjában szerepelt sík, gát és ÜGETŐ szalagos rajttal (Trab, Bänderstart). Szervező a Reitverein vom Kempttal, Wermatswilerstrasse 16, 8320 Fehraltorf. | STÁTUSZ FELÜLVIZSGÁLVA 2026-12-06: MARAD inactive (FELFÜGGESZTVE). Az új szabály szerint ez a címke dokumentációt kíván, és itt megvan: a svájci pályanyilvántartás szerint a hagyományos húsvéthétfői versenyt már a frauenfeldi egyesület rendezi."},
        {"name":"Pferderennbahn Arosa Obersee","slug":"pferderennbahn-arosa-obersee","city":"Arosa (Graubünden)","lat":46.78437,"lng":9.681475,"founded":null,"status":"inactive","length":850,"direction":"left","org":"Arosa Tourismus","ownSite":null,"operatorSite":"https://suisse-trot.ch/","operatorName":"Suisse Trot","note":"HÓPÁLYA A BEFAGYOTT AROSAI OBERSEE-N, a St. Moritz-i White Turf mintájára – és mint az, ez is télen, januárban futott, évi 2 versenynappal. A svájci pályanyilvántartás szerint TOVÁBBI ÉRTESÍTÉSIG NINCS TÖBB VERSENY, ezért inaktív. 850 m-es kör, 160 m-es célegyenes (2006-os saját mérés szerint 156 m), balkezes. Programjában sík, gát és ÜGETŐ szalagos rajttal, valamint nyereg alatti skikjöring-bemutató freibergi lovakkal. | STÁTUSZ FELÜLVIZSGÁLVA 2026-12-06: MARAD inactive (FELFÜGGESZTVE). Az új szabály szerint ez a címke dokumentációt kíván, és itt megvan: a svájci pályanyilvántartás szerint TOVÁBBI ÉRTESÍTÉSIG nincs több verseny."},
    ],
    UKR: [
        {"nagyversenyek":["Pryz Barsa"],"nagyversenyekNative":["Приз Барса"],"name":"Odeskyi ipodrom","nameNative":"Одеський іподром","slug":"odeskyi-ipodrom","city":"Odessza","lat":46.4435232,"lng":30.736043,"founded":1890,"length":null,"direction":null,"surface":null,"ownSite":null,"org":null,"operatorName":"Filiia \"Odeskyi ipodrom\" DP \"Koniarstvo Ukrainy\"","operatorNameNative":"Філія «Одеський іподром» ДП «Конярство України»","operatorSite":"https://konukraine.com.ua/","status":"active","note":"ÁLLAMI FIÓKTELEP: a pálya a ДП «Конярство України» (Ukrajna Lótenyésztése állami vállalat) odesszai fióktelepeként működik – „Філія «Одеський іподром» ДП «Конярство України»”, ЄДРПОУ 37727958. Ezért NINCS rajta `orgKivul`: a négy ukrán rekord közül ez az egyetlen, amelyik tényleg az országos állami vállalathoz tartozik. ALAPÍTÁS 1890: az Ukrajna Modern Enciklopédiája (esu.com.ua) szerint a pálya több mint 120 éves, és az első lóvizsgákat 1890 SZEPTEMBERÉBEN tartották. A helyszín a Nagy Szökőkút (Великий Фонтан) 4. állomásánál van, és a lap külön kiemeli, hogy a pálya SOHA NEM KÖLTÖZÖTT – ez ritkaság a sorban, ahol Kijev, Kurszk, Szaratov és Orjol is többször helyet változtatott. Cím: Fontanszka út 6. ÜGETÉS, DOKUMENTÁLTAN. A Szuszpilne (ukrán közszolgálati média) 2025. június 6-i odesszai programajánlója szerint másnap, 2025. JÚNIUS 7-én 13:00-kor a pályán „традиційні випробування рисистих порід коней” – hagyományos ÜGETŐFAJTA-vizsgák – voltak, a szezon egyik fő versenyéhez, a BARSZ-DÍJHOZ (Приз Барса) kapcsolódva. A belépés ingyenes volt. A cikk név szerint nevezi meg az üzemeltetőt és a Fontanszka út 6. címet. STÁTUSZ ACTIVE, DE EGY FENNTARTÁSSAL, AMIT KI KELL MONDANI. A legfrissebb dokumentált versenynap 2025-06-07, vagyis a felvitelkor MÁSFÉL ÉVES – nem fér bele a tizenkét hónapos ablakba. A státusz mégis `active`, három okból: a pálya állami fióktelepként működik, a Barsz-díj a forrás szerint HAGYOMÁNYOS, évente visszatérő verseny, és a 2025-ös versenynap már a háború alatt futott le. A projekt egyik alapelve, hogy a bizonyíték hiánya nem a hiány bizonyítéka. ELLENŐRIZENDŐ: a 2026-os idény. AMIT NEM TUDTAM MEGNÉZNI: az üzemeltető saját honlapja (konukraine.com.ua) robots.txt-tiltás alatt áll, ezért sem a fióktelep-jegyzék, sem a „Випробування коней” rovat nem volt olvasható. Ugyanez a helyzet az inspections.gov.ua és a kmu.gov.ua oldalakkal – Ukrajnánál feltűnően sok a robots-tiltás. KOORDINÁTA: a Google Places pontja (Fontanszka út 6., 4,4 csillag, 727 értékelés) és az OpenStreetMap „Іподром” nevű relációja (relation/3134834, sports_centre) 35 MÉTERRE egyezik. Ez a négy új ukrán pont közül a második legpontosabb, és NÉVVEL is egyezik. AMI HIÁNYZIK: a körhossz, a szélesség, a talaj és az irány. ——— PÁLYAADATOK, 2026-12-07-I FORRÁSBEVONÁS. PONTOS MEGNYITÁS: 1890. SZEPTEMBER 16. A korábbi jegyzet csak „1890 szeptemberét” tudta; a tribuna.ee pályatörténete a napot is megadja. Az `founded` 1890 marad. ELSŐ ODESSZAI VERSENY MÉG KORÁBBAN: 1829-ben futottak Jelizaveta Voroncova díjáért – ez azonban nem ezen a pályán volt, ezért nem kerül az `founded`-be. A LELÁTÓKAT Jurij Dmitrenko építész tervezte. „REKORDGYÁR”: 1947-től a pálya a „фабрика рекордов” nevet kapta, és a forrás szerint a SZOVJET REKORDOK 92%-át a Nagy Szökőkút 4. állomásánál álló pályán futották. Az indok a talaj: „наиболее «лёгким» для рысаков” – a legkönnyebb az ügetők számára. ISTÁLLÓKAPACITÁS: az odessa-life.od.ua 2013-as riportja szerint „В его конюшнях содержится 300 голов лошадей” – 300 ló, egyenként 9 m²-es boxban. ORSZÁGOS SÚLY: az Odesszai Állami Agráregyetem közleménye (abbsl.osau.edu.ua) szerint 2023-ban a 237 ukrajnai ügetővizsga közül 94 volt ODESSZAI, azaz 39,7%. Ez a szám egyben MEGERŐSÍTI a rekord `active` státuszát: Odessza Kijev mellett a MÁSIK ügetőpálya Ukrajnában, és a két pálya adja a 237 vizsga 100%-át. KÖRHOSSZ: TOVÁBBRA IS ÜRESEN MARAD, ÉS EZT KI KELL MONDANI. Az ESU megadja a SZABVÁNYT – „рисистих — 1600 м” –, a szakcikk pedig azt, hogy „Більшість призів на іподромах України розігрується на дистанцію 1600 м”. Ebből KÖVETKEZTETNI lehetne Odessza 1600 méteres körére, de egyetlen forrás sem MÉRI meg az odesszai pályát. A szabvány nem mérés, a versenytáv nem körhossz (1600 m-t két 800-as körön is futhatnak), ezért a `length` null marad. Ugyanezért nincs szélesség, talaj és irány sem. AMIT MÉG KERESNI KELL: az odesszai pálya saját mérete; az üzemeltető fióktelepi Facebook-oldala robots-tiltás alatt áll, a konukraine.com.ua szintén. ——— LINK FELVÉVE 2026-12-07-én. Az `operatorSite` a ДП «Конярство України» honlapja (konukraine.com.ua): a pálya ennek a vállalatnak a FIÓKTELEPE, tehát ez tényleges üzemeltetői link. A honlap robots.txt-tiltás alatt áll, ezért a TARTALMÁT nem tudtam elolvasni – a LÉTEZÉSE viszont nem kérdés: a keresés a vállalat aloldalait is visszaadja (fióktelepek, „Випробування коней”), és a cím a countryMeta.UKR-ben is ez. Saját pályahonlap (`ownSite`) továbbra sincs."},
        {"nagyversenyek":[],"nagyversenyekNative":[],"name":"Kharkivskyi ipodrom","nameNative":"Харківський іподром","slug":"kharkivskyi-ipodrom","city":"Harkiv","lat":50.0150888,"lng":36.2521362,"founded":1848,"length":null,"direction":null,"surface":null,"ownSite":null,"org":null,"orgKivul":true,"operatorName":"TOV \"Kharkivskyi kinnyi zavod\"","operatorSite":null,"status":"unknown","note":"STÁTUSZ UNKNOWN, ÉS EZ TUDATOS DÖNTÉS – NEM ÍROK ZÖLDET ODA, AHOL NINCS RÁ BIZONYÍTÉK. A pálya létezik és lovak vannak rajta, de versenyzésre nem találtam forrást; megszűnésre sem. A 2026-12-07-i tulajdonosi szabály szerint zöld az, aminek VAN naptár szerinti versenye – itt ilyen nincs. AMI MA BIZONYÍTOTT: A PÁLYA MENEDÉKHELY. A Szuszpilne (ukrán közszolgálati média) 2026-04-06-i harkivi riportja szerint a Sztari Szaltiv környékéről, lövések alól evakuált, gazdájuk által hátrahagyott lovak egy részét a harkivi ipodromon és a harkivi ménesen helyezték el; a csapat 22-ről 32 lóra nőtt, és hat év alatt tíz csikó született. A harkivi MÉNEST 2026 szeptemberében kétszer is támadás érte. Háborús övezetben a versenyzés hiánya nem a pálya hibája, és nem is jelenti, hogy megszűnt volna. ALAPÍTÁS 1848: az Ukrajna Modern Enciklopédiája szerint a harkivi versenyeket 1848-ban nyitották meg; a pálya ma a HARKIVI MÉNES tulajdonában van. Az `orgKivul` ezért igaz: nem a ДП «Конярство України» fióktelepe, mint Odessza. A Google Places „Kharkiv State agricultural racetrack” néven hozza – ez a mezőgazdasági hovatartozást tükrözi –, 4,1 csillag 47 értékeléssel. KOORDINÁTA: a Places pontja és az OpenStreetMap pályaobjektuma (way/208615048, leisure=track) 19 MÉTERRE egyezik. Ez a négy új ukrán pont közül a LEGPONTOSABB. AMI HIÁNYZIK: a körhossz, a szélesség, a talaj, az irány, a nagydíjak, az üzemeltető pontos jogi neve és a mai versenystátusz. ——— PÁLYAADATOK, 2026-12-07-I FORRÁSBEVONÁS. TERÜLET: „шестнадцать гектаров” – 16 hektár (mykharkov.info helytörténeti leírása). EREDET: a pálya egy korábbi PIACTÉR helyén épült, és a forrás az alapítást „в далеком 1848 году”-ra teszi – ez EGYEZIK az Ukrajna Modern Enciklopédiájából vett 1848-cal, vagyis az alapítási év most két független forráson áll. ÜZEMELTETŐ/TULAJDONOS MEZŐ KITÖLTVE, DE OLVASNI KELL HOZZÁ EZT A MONDATOT: az ESU kimondja, hogy „Нині Харків. І. належить Харків. кінному заводу” – a pálya ma a HARKIVI MÉNES TULAJDONA. Ez TULAJDONLÁS, nem igazolt üzemeltetés: a mykharkov.info szerint a pályát 2005 óta „многочисленные частные предприниматели” – számos magánvállalkozó – bérli, vagyis a napi üzemeltető nem azonosítható egyetlen szervezettel. A mezőbe azért a ménes került, mert ez az EGYETLEN dokumentált felelős jogi személy; a bérlői szerkezet itt, a jegyzetben van rögzítve. Jogi azonosítót (ЄДРПОУ) nem találtam hozzá. A PÁLYA ÁLLAPOTA, NYÍLTAN: „Сегодня ипподром пустует” – ma a pálya üresen áll. AMI EZT MEGTÁMOGATJA, EGY HARMADIK FORRÁSBÓL: az Odesszai Állami Agráregyetem közleménye (abbsl.osau.edu.ua) szerint 2023-ban Ukrajna ipodromjain 237 ügetőfajtájú lovat vizsgáztak, és ez a 237 TELJES EGÉSZÉBEN két pályán oszlott meg: Kijev 143 (60,3%) és Odessza 94 (39,7%). Harkiv NEM szerepel a statisztikában. Ez önálló, szakcikkből vett megerősítése annak, hogy itt nincs ügetőversenyzés – vagyis a sárga `unknown` nem az én tájékozatlanságom, hanem forrásokkal alátámasztott állapot. Megszűnésre továbbra sincs forrás (a pálya létezik, lovak vannak rajta, menedékhelyként működik), ezért NEM `closed`. KÖRHOSSZ, SZÉLESSÉG, TALAJ, IRÁNY: egyik bevont forrás sem közli; az ESU a harkivi pályáról KIFEJEZETTEN nem ad műszaki paramétert. ——— AZ ÁLLAMI VAGYONFOND IRATA, 2026-12-07. Ez a forráskör a legtöbbet Harkivon hozta, és részben ÁTÍRJA a korábbi képet. Az Ukrán Állami Vagyonfond (spfu.gov.ua) és az állami privatizációs portál (privatization.gov.ua) is tartalmazza az objektum adatlapját, „Єдиний майновий комплекс КОЛИШНЬОГО Харківського державного сільськогосподарського іподрому” – a VOLT harkivi állami mezőgazdasági ipodrom egységes vagyonegyüttese – néven. PONTOS CÍM, MOST MÁR HIVATALOS IRATBÓL: 61023 Харків, майдан Першого Травня, 2. A kiegészítő gazdaság a Harkivi járás Olejnikove nevű településén van. PRIVATIZÁLVA 2018-BAN: az adásvételi szerződés 2018. OKTÓBER 8-án kelt, „викуп” (kivásárlás) módszerrel; a privatizáció befejezéséről szóló utasítás 2018. október 19-i, száma 2219; az eredményt október 24-én hirdették ki. Az objektum állapota az iratban: „продано” – eladva. A pálya tehát 2018 óta NEM állami. BÉRLŐ ÉS MÉRLEGTARTÓ: ТОВ «Харківський кінний завод», ЄДРПОУ 31935878, székhelye Ljubotin. A bérleti szerződés 2030. DECEMBER 9-ÉIG szól. Az `operatorName` ezért pontosítva: korábban csak „Kharkivskyi kinnyi zavod” állt benne az ESU alapján („Нині Харків. І. належить Харків. кінному заводу”), most a hivatalos jogi forma és azonosító is megvan. Az ESU „tulajdonlást” írt, az állami irat BÉRLETET – a kettő nem ugyanaz, és az irat a frissebb, erősebb forrás. Egy HASONLÓ NEVŰ MÁSIK szervezet is létezik: ГО «Харківський кінний завод» (ЄДРПОУ 45225207), ez nem azonos a bérlővel. A VAGYONEGYÜTTES ÖSSZETÉTELE – ITT VAN A PÁLYAADAT, AMIT KERESTEM: 21 nem lakóépület, összesen 10 565 m² alapterülettel. Név szerint: „трибуна (є пам’яткою архітектури місцевого значення); вбиральня; КОНЮШНІ (9 од.); лазарет; кузня; столярна майстерня; склади (3 од.); гараж; МАНЕЖ; сторожка; навіс.” Vagyis KILENC istálló, egy LOVARDA (manézs), lazarett, kovácsműhely, asztalosműhely, három raktár, garázs, őrház és egy fedett szín. A LELÁTÓ 1 914,4 m², és HELYI VÉDETTSÉGŰ MŰEMLÉK. Megjegyzés: a 10 565 m² az ÉPÜLETEK alapterülete, NEM a pálya területe – a 16 hektár a mykharkov.info adata, azt nem írja felül. AMIT EZ A STÁTUSZRÓL MOND, ÉS AMIT NEM. Az irat a nevében „колишнього” – VOLT – ipodromot ír, és a privatizációs lap sem erősíti meg, hogy ma versenyeznek ott. Ez a harmadik egymástól független jel ugyanabba az irányba: (1) „Сегодня ипподром пустует” – ma üresen áll (mykharkov.info); (2) a 2023-as 237 ukrán ügetővizsga 100%-a Kijev és Odessza között oszlott meg, Harkiv nem szerepel (abbsl.osau.edu.ua); (3) az állami irat „volt” ipodromként nevezi meg. A STÁTUSZ MÉGIS `unknown` MARAD, ÉS EZT NEM ÉN DÖNTÖM EL VÉGLEG. Két dolog szól a piros `closed` ellen: a „колишнього” szó a vagyonegyüttes JOGI megnevezésére utal (a volt ÁLLAMI mezőgazdasági ipodrom mint állami vagyontárgy), nem feltétlenül a versenyzés megszűnésére; és a Szuszpilne 2026-04-06-i riportja szerint a pálya MA IS használatban van – evakuált lovak menedékhelyeként, 32 lóval. Egyetlen forrás sem mondja ki, hogy a versenyzés megszűnt. A megszűnés kimondásához tulajdonosi döntés kell, mert a státuszszabályt (`closed` 2010-től piros, `historical` 2010 előtt szürke) a tulajdonos szabta meg. LINK: a pályának nincs saját honlapja, és a bérlő ТОВ-nak sem találtam weboldalt – a cégregiszterek (youcontrol, clarity-project, opendatabot) egyike sem ad weboldalt, és azok nagy része robots-tiltott is. Ezért a harkivi adatlapon továbbra sincs link.","operatorNameNative":"ТОВ «Харківський кінний завод»"},
        {"nagyversenyek":[],"nagyversenyekNative":[],"name":"Lvivskyi ipodrom","nameNative":"Львівський іподром","slug":"lvivskyi-ipodrom","city":"Lviv","lat":49.776891,"lng":24.019665,"founded":1977,"length":null,"direction":null,"surface":null,"ownSite":null,"org":null,"orgKivul":true,"operatorName":"PrAT \"Lvivskyi ipodrom\"","operatorSite":null,"status":"unknown","note":"STÁTUSZ UNKNOWN. A pálya létezik – az OpenStreetMapen saját, NÉVVEL ellátott relációja van („Львівський іподром”) –, de versenyzésre nincs bizonyíték, megszűnésre sem. EGY NYOM, AMI MAJDNEM FÉLREVEZETETT. A Lvivi Megyei Állami Közigazgatás sportoldala 2025 júliusában azt hírelte, hogy „Після багаторічної перерви на Львівщину повертаються змагання з кінного спорту” – sokéves szünet után visszatérnek a lovasversenyek Lviv megyébe. Ez első olvasásra a pálya újraindulásának látszik. NEM AZ: a versenyek (Equicor Jumping Tour, akadályugratás, július 4–6.) az ÚJONNAN ÉPÜLT „Еквікор” lovassport-komplexumban voltak, Zimna Voda településen, nem az ipodromon. Más helyszín, más szakág. A PÁLYA ÁLLAPOTA ROSSZ: a Galinfo tudósítása szerint „манеж потопає у болоті, лавки для глядачів повиламувані” – a lovarda sárba süllyed, a nézőpadok kitörve. A lvivi városi képviselők viszont döntéssel megmentették a pályát. Jogi formája ПрАТ (magán részvénytársaság), ezért az `orgKivul` igaz. ALAPÍTÁS 1977, ÉS ITT ELTÉREK A SZOKOTT ELVTŐL. A sorban eddig az `founded` a PÁLYA történetének kezdete volt (Kurszk 1873, Kazany 1868, Orjol 1900, Kosztroma 1898). Lvivnél a mező a MAI létesítményé: az Ukrajna Modern Enciklopédiája szerint ennek első objektumai 1977 ŐSZÉN nyíltak meg. A lvivi versenyekről ugyan már 1843-ban van említés, de az a VÁROSBAN folyó versenyzésre vonatkozik, nem erre a pályára – és a helytörténet „NÉGY lvivi ipodromról” beszél, vagyis a forrás maga sem állít folytonosságot. Ahol a forrás nem köti össze a helyszíneket, ott én sem kötöm össze. Az 1843 itt marad a jegyzetben. CÍMÜTKÖZÉS, AMIT AZ OSM DÖNTÖTT EL: a sportplace.in.ua a Sztrijszka utca 133-at adja, a Google Places a „Львовский ипподром” bejegyzést a Sztrijszka 179. alatt (49.777081, 24.0150596) – ráadásul tévesen „campground” kategóriában, 3 értékeléssel. A tárolt koordináta az OSM NÉVVEL ELLÁTOTT relációjáé (relation/2295685, sports_centre), mert az a teljes létesítmény súlypontja; a Places pontja 331 MÉTERRE van tőle, ami egy versenypálya méretéhez képest egyezésnek számít (egy 1000 méteres kör átmérője ~300 m). AMI HIÁNYZIK: a körhossz, a szélesség, a talaj, az irány, a nagydíjak, az üzemeltető neve és a mai versenystátusz. ——— PÁLYAADATOK ÉS ÜZEMELTETŐ, 2026-12-07-I FORRÁSBEVONÁS. A LEGFONTOSABB ÚJ TÉNY: EZ GALOPP-PÁLYA, NEM ÜGETŐ. Az Ukrajna Modern Enciklopédiája kimondja: „Нині є єдиним в Україні, який спеціалізується на проведенні випробувань коней ВЕРХОВИХ порід” – ma ez az EGYETLEN pálya Ukrajnában, amely HÁTASLÓ-fajták (galopp) vizsgáira szakosodott; évente mintegy 150 ló edz és vizsgázik rajta. EZ EGY HIBÁT ELŐZÖTT MEG. A kiegészítés írásakor készültem beírni a `length: 1600`-at azzal az indoklással, hogy Ukrajnában az ügetőtáv 1600 m – a szabvány igaz, de Lvivre NEM alkalmazható, mert itt nem ügetnek. A levezetés hamis volt, ezért a mező üres marad. NÉGY PÁLYA, MÉRETEKKEL (sykhiv.media helytörténeti leírása): FŰ 1800 × 30 m; HOMOK 1600 × 20 m; HOMOK-KŐZÚZALÉK 1500 × 15 m; plusz egy FÖLD tréningpálya. Mivel a létesítménynek négy, eltérő talajú és méretű pályája van, és a forrás nem jelöli meg, melyik a „fő” pálya, sem a `length`, sem a `width`, sem a `surface` nem kap egyetlen értéket – a négy pálya itt, a jegyzetben van dokumentálva. A galoppszakágat figyelembe véve a legnagyobb, 1800 m-es füves pálya a valószínű főpálya, de ezt egyik forrás sem állítja, ezért nem írom be. TERÜLET: „площа іподрому – 88,5 га”. ISTÁLLÓ: „стайні на 200 коней” – 200 lóra. ÉPÍTÉS: 1977, a Sztrijszka utca végén. TÖRTÉNET: 2001-ben II. János Pál pápa itt tartott szentmisét mintegy 1,5 millió embernek; a pálya 2003-ban nyitott újra; 2008-tól évente voltak országos lovasversenyek. ÜZEMELTETŐ, MOST MÁR CÉGREGISZTERBŐL. A korábbi jegyzet csak annyit tudott, hogy „jogi formája ПрАТ”. A youcontrol.com.ua (állami cégregiszter-tükör) szerint a cég teljes neve ПРИВАТНЕ АКЦІОНЕРНЕ ТОВАРИСТВО «ЛЬВІВСЬКИЙ ІПОДРОМ», ЄДРПОУ 35501892, bejegyezve 2007. OKTÓBER 24-én, székhelye a Sztrijszka utcában, fő tevékenysége KVED 93.19 „Інша діяльність у сфері спорту”, alaptőkéje 575 000 UAH, állapota 2026-12-06-án „bejegyezve” – felszámolás nincs. VAN EGY MÁSODIK, HASONLÓ NEVŰ CÉG IS: ТЗОВ «ЛЬВІВСЬКИЙ ІПОДРОМ», ЄДРПОУ 33981690. A pálya földhasználója a városi iratok szerint a ПрАТ, ezért az került a mezőbe. A CÍMÜTKÖZÉS ELDŐLT – ÉS NEM ÚGY, AHOGY A KORÁBBI JEGYZET HAGYTA. A cégregiszter székhelye és a lvivi városi határozat egyaránt a SZTRIJSZKA 133-at adja; a Google Places 179-es száma téves (a bejegyzés ráadásul „campground” kategóriában van). A 133 a helyes cím. ÚJ, SÚLYOS KÉRDŐJEL A JÖVŐ FELETT: a varianty.lviv.ua 2025. március 3-i cikke szerint a lvivi városi tanács határozattervezetet készített a 2011-es, 1140. számú határozat VISSZAVONÁSÁRÓL, amely a céget a Sztrijszka 133. alatti telkek használatára jogosította. Az indok: a cég SOHA nem kötötte meg a bérleti szerződéseket és nem regisztráltatta a földhasználatot, így a joghatások „не виникли” – nem keletkeztek. Az Állami Vagyonalap levele szerint az ÉPÜLETEK BÉRLETE 2024 JÚLIUSÁBAN MEGSZŰNT. A végső tulajdonosok Roman Viszocsanszkij és Mikola Sztec. 2018-ban a városi tanács a szomszédos telken kereskedelmi-irodai komplexum építésére adott engedélyt. A YouControl adatai szerint a cég bejelentett tevékenysége lótenyésztés („розведенням коней”). A STÁTUSZ EZEK UTÁN IS `unknown`, DE MÁS INDOKKAL. Korábban azért volt sárga, mert nem találtam versenyt. Most két külön ok tartja ott: (1) a pálya az ESU szerint GALOPP-vizsgákat futtat, nem ügetőt – egy ügetős adatbázisban ez önmagában is más kategória, és a tulajdonosi nyitott kérdés (Ropsa, Krasznodar: felkerüljenek-e a tisztán galopp-pályák?) ide is érvényes; (2) a földhasználat és az épületbérlet jogi helyzete 2024 óta rendezetlen. Megszűnésre továbbra sincs forrás, ezért NEM `closed`. SAJÁT HONLAP: a cégregiszter szerint nincs bejegyzett weboldal; telefon +380322343736. Ellenőrizetlen domaint nem írok be.","operatorNameNative":"ПрАТ «Львівський іподром»"},
        {"name":"Kyivskyi ipodrom","slug":"kijivskij-ipodrom","city":"Kijev","lat":50.3755317,"lng":30.4603905,"founded":1867,"status":"active","length":1600,"direction":"left","org":null,"orgKivul":true,"ownSite":"https://ipodrom.kiev.ua","operatorSite":null,"operatorName":"KP \"Kyivskyi ipodrom\"","operatorNameNative":"КП «Київський іподром»","note":"KIEGÉSZÍTVE 2026-12-07-én, mert a rekord alapítási év, üzemeltető és forrásmegjelölés nélkül állt. ALAPÍTÁS 1867, HIVATALOS VÁROSI FORRÁSBÓL. Kijev város hivatala szerint („Іподром на Печерську: історичний екскурс”, kyivcity.gov.ua) a kijevi lóversenyzés kezdete a Kijevi Lovaspróbáló Társaság megalapítása, 1867. FEBRUÁR 5-én. A társaság Lukjanivkán, a Drevljanszka téren kapott földet, és az 1880-as évek végéig ott működött. A PÁLYA KÉTSZER KÖLTÖZÖTT. 1889. JÚNIUS 26-án nyílt meg a PECSERSZKI fa pálya (a mai Mihajlo Omeljanovics-Pavlenko utca 9.) – ott indultak az első profi versenyek, a derbi és a totalizátor. A társaság 1895-ben megszűnt; a mai főépület 1915–1916-ban épült a fapavilon helyére; a lelátót 1935-ben átépítették. 1945-ben újranyitott (szeptember 9. – november 8. közötti idénnyel), 1946-os nagy felújítás után egész évben működött. 1964-BEN a Pecserszken MEGSZŰNT a versenyzés, és öt év múlva, 1969 körül költözött a pálya a VDNH melletti új komplexumba – ez a MAI helyszín. Az Ukrajna Modern Enciklopédiája ezt úgy adja meg, hogy a mai pályát 1962–69 KÖZÖTT építették. Az `founded` mezőben az 1867 áll, a sorban következetesen alkalmazott elv szerint (Kurszk, Szaratov, Uljanovszk, Kazany, Orjol): az alapítás a PÁLYA történetének kezdete, a koordináta a MAI helyszíné. ÜZEMELTETŐ: КП «Київський іподром» – VÁROSI (kommunális) vállalat, nem az országos állami ДП «Конярство України». Az `orgKivul` ezért igaz. MA, A HÁBORÚ ALATT: a life.kyiv.ua 2026-05-30-i riportja szerint körülbelül 310–330 ló van a pályán, és MÁJUSTÓL OKTÓBERIG MINDEN VASÁRNAP van versenynap; télen időjárásfüggő. A státusz ezért egyértelműen `active`. Az épületek és a lelátók a hatvanas évek végén épültek, és 2002-BEN „щойно виявленої пам’ятки” – újonnan felfedezett műemlék – státuszt kaptak, ezért csak helyreállítás engedélyezett. A terület beépítésének fenyegetése mintegy két évtizede visszatérő téma. KOORDINÁTA MEGERŐSÍTVE: a Google Places pontja (Akademika Hluskova sugárút 10., 4,1 csillag, 1206 értékelés) és az OpenStreetMap objektuma (way/436160454) 61 MÉTERRE egyezik a tárolt ponttal. | Háború alatt is működik, kb. 300 ló. FIGYELEM: légiriadó esetén a látogatóknak el kell hagyniuk a területet.. Koordináta forrása: Nominatim (postai cím) + OpenStreetMap (Nominatim) + Wikipédia (uk) – Київський іподром. Pálya forrása: KP Kijevi Hippodrom hivatalos közlése ——— PÁLYAADATOK, 2026-12-07-I FORRÁSBEVONÁS. HÁROM PÁLYA EGY FŐPÁLYÁN. Az Ukrajna Modern Enciklopédiája (esu.com.ua, „Іподром”) szerint: „На гол. полі сучас. Київ. І. — 3 доріжки: для забігу коней риссю, для алюру та робоча тренувальна” – a mai kijevi pálya fő mezején HÁROM pálya van: ügetőfutamra, galoppra (алюр) és munka-tréningre. A tykyiv.com 2024-07-04-i pályabejárása ezt mérettel is megadja: a BELSŐ pálya 1477 m (tréning), a KÖZÉPSŐ 1600 m (ÜGETŐ), a KÜLSŐ 1800 m (galopp). A tárolt `length: 1600` tehát a KÖZÉPSŐ, ügetőpályáé, és ezt két független forrás támasztja alá: a tykyiv méretlistája, valamint az ESU normamondata, amely szerint „Довжина доріжок для випробувань верхових коней 2000, 2400 і 3000 м, рисистих — 1600 м” – vagyis Ukrajnában az ügetővizsga-pálya szabványhossza 1600 m. TERÜLET: „Територія іподрому займає 40 гектарів” (tykyiv). ISTÁLLÓK: „Тут збудували 9 капітальних стаєнь” – kilenc szilárd istálló (tykyiv). LELÁTÓ – KÉT ELTÉRŐ SZÁM, EGYIKET SEM ÍRTAM FELÜL A MÁSIKKAL. Az ESU „трибуни на 3 тис. місць”-et ír, vagyis 3000 helyet; a tykyiv „Трибуни комплексу могли вмістити 3550 осіб” – 3550 főt, de MÚLT időben („могли вмістити” = be tudtak fogadni). A kettő nem ugyanazt az állapotot írja le, ezért mindkettő itt marad, és a rekordban nincs lelátószám-mező. NAGYDÍJ: a DERBI felvéve. Kijev város hivatala a derbit a „головне свято спортивного сезону” – a sportidény főünnepe – megnevezéssel illeti, és a kijevi derbi már az 1889-es pecserszki megnyitás óta fut. VERSENYNAP-PÉLDA, HIVATALOS VÁROSI KÖZLEMÉNYBŐL (kmr.gov.ua): augusztus 6., 12:45, „Відбудуться дев’ять заїздів, у яких візьмуть участь 46 рисаків” – kilenc futam, 46 ügetővel, ingyenes belépéssel. ORSZÁGOS SÚLY, SZAKCIKKBŐL: az Odesszai Állami Agráregyetem közleménye (abbsl.osau.edu.ua) szerint 2023-ban Ukrajna ipodromjain összesen 237 ügetőfajtájú lovat vizsgáztak, ebből KIJEVEN 143-at, azaz 60,3%-ot. Kijev tehát az ország legnagyobb ügetőközpontja. SAJÁT HONLAP: NINCS FELVÉVE, ÉS ENNEK OKA VAN. A tykyiv cikk fotóforrásként az „ipodrom.kiev.ua”-t jelöli meg, de a domain élő oldalként egyetlen keresésben sem jött vissza – csak térképes és katalógusoldalak (Yandex, Apple Maps, jsprav) hozzák a pályát. A hivatalos városi tudásbázis-lap (wiki.1551.gov.ua) és a felügyelő városi departament alárendelt-szervezeti listája (dms-2023.kyivcity.gov.ua) robots-tiltás, illetve olvashatatlan robots.txt miatt nem volt letölthető. Ellenőrizetlen domaint nem írok `ownSite`-ba. ——— SAJÁT HONLAP FELVÉVE 2026-12-07-én: ipodrom.kiev.ua. A tulajdonos adta meg a címet, és betöltve élő: a KP «Київський іподром» saját oldala, „просп. Академіка Глушкова, буд 10” címmel – ez pontosan a rekordban tárolt cím –, telefonszámokkal és Перегони/Шоу/Адреса menüvel. A tartalom nincs frissítve (a legfrissebb esemény egy 2019-07-14-i derbinap), de az oldal él és a pálya sajátja, ezért `ownSite`. Korábban azért nem írtam be, mert a keresés élő oldalként nem adta vissza, csak fotóforrás-hivatkozásként – a keresőindex itt hiányos volt.","nameNative":"Київський іподром","nagyversenyek":["Derbi"],"nagyversenyekNative":["Дербі"]},
    ],
    RUS: [
        {"nagyversenyek":[],"name":"Tomskiy ippodrom","slug":"tomskiy-ippodrom","city":"Tomszk","lat":56.4595422,"lng":84.9722699,"founded":1879,"trotSince":null,"length":null,"finalStraight":null,"width":null,"surface":null,"direction":null,"ownSite":null,"org":null,"orgKivul":true,"operatorName":null,"operatorSite":null,"status":"historical","note":"TÖRTÉNELMI HELYSZÍN – a pálya 1970 MÁRCIUSÁBAN szűnt meg, a 2026-11-27-i tulajdonosi szabály szerint (2010 előtti megszűnés = `historical`, szürke). A felvitelt a 2026-12-07-i tulajdonosi döntés rendelte el: a bezárt és lebontott pályák történelmi helyszínként felmennek. ALAPÍTÁS 1879: a Tomszki Lóversenyvadász Egyesület („Томское общество охотников конского бега”) nyitotta meg. A tomszki kormányzóságban a huszadik század elején nagy lóállomány volt, és a pálya ennek vizsgahelye lett. KÉT HELYSZÍNE VOLT. Az ELSŐ a Kazanszkaja és a Bulvarnaja utca környékén állt – „ныне к северо-западу от пл. Кирова”, vagyis ma a Kirov tértől északnyugatra. A tizenkilencedik század végén a környéket beépítették, ezért a pályát átköltöztették a Szoldatszkaja utca melletti pusztaságra („на пустырь, примыкавший к ул. Солдатской”). Az utca mai neve KRASZNOARMEJSZKAJA. A MEGSZŰNÉS OKA MAGA A SPORTPALOTA. A Tomszki Területi Könyvtár helytörténeti archívuma pontosan fogalmaz: „сейчас это место занято Дворцом спорта”, és a bezárás 1970 márciusában történt „в связи со строительством Дворца спорта” – a Sportpalota építése miatt. A pálya tehát nem elsorvadt, hanem a helyére építkeztek. A TÁROLT KOORDINÁTA EZÉRT A SPORTPALOTÁÉ: Dvorec Zrelistny i Szporta im. Trahtenberga, Krasznoarmejszkaja utca 126. Ez nem tippelt pont: a hivatalos helytörténeti forrás NÉVVEL nevezi meg, mi áll a pálya helyén, és ennek a megnevezett épületnek a geokódolása a forrásszabály szerint gépi lépés, nem második vélemény. A pálya persze terület volt, nem épület – a pont a hajdani terület egy ismert helyére mutat, nem a versenypálya középvonalára. VIGYÁZAT, NÉVÜTKÖZÉS – ÉS EZ EGY VALÓDI CSAPDA. Az OpenStreetMapen ma is van egy „Томский ипподром” nevű objektum a Nyizsnyij közben (56.48617, 85.02168), a Google Places pedig „Tomsk Stable” néven hozza ugyanezt. EZ NEM EZ A PÁLYA, és nem is versenypálya: a „BALANSZ” LOVASKLUB működik ott, több mint száz lóval, négy istállóval, fedett lovardával és díjugrató pályával. A területen a nyolcvanas évektől állami ménes volt, 2013-tól a „Zsokej” klub bérelte, 2017-ben az AO „Rosippodromy” bontotta a szerződést, azóta a Balansz bérli az egészet. Versenyek nem futnak rajta – a klub saját közlése szerint a versenyeztetés „на паузе”. A térképi név tehát ÖRÖKÖLT. A SZAKÁG: a helytörténeti forrás szerint itt „рысистых” és „скаковых” lovak vizsgái egyaránt folytak, vagyis ügető és vágta is. MŰSZAKI ADAT NINCS: körhossz, szélesség, talaj, irány és a nagydíjak nevei egyaránt hiányoznak. A fennmaradt versenyprogramok közül a tomszki könyvtár az 1924–1925-ös és az 1928–1929-es TÉLI idényét őrzi – ez téli versenyzésre utal, de a programok tartalmát nem láttam.","nameNative":"Томский ипподром"},
        {"nagyversenyek":["Kubok Povolzhya","Chempionat \"Russkikh troek\"","Chempionat naezdnikov \"Molodezh Rossii\""],"name":"Samarskiy ippodrom","slug":"samarskiy-ippodrom","city":"Szamara","lat":53.252833,"lng":50.217639,"founded":1891,"trotSince":null,"length":1506,"finalStraight":null,"width":16,"surface":null,"direction":null,"ownSite":null,"org":null,"orgKivul":true,"operatorName":null,"operatorSite":null,"status":"closed","note":"VÉGLEGESEN BEZÁRT, ÉS LEBONTOTT – a felvitelt a 2026-12-07-i tulajdonosi döntés rendelte el (a bezárt, lebontott pályák felmennek). A SZÍN VISZONT PIROS, NEM SZÜRKE, ÉS EZT ÉRDEMES TUDNI: a 2026-11-27-i tulajdonosi szabály szerint a 2010 ELŐTTI megszűnés `historical` (szürke), a 2010-es vagy későbbi `closed` (piros). A szamarai pályát 2010 NOVEMBERÉBEN rombolták le („разрушен в 2010 году”), ami 2010-BEN van, nem 2010 ELŐTT. Pontosan ugyanaz a határeset, mint a Harold Park Paceway (2010-12-17) vagy a Moonee Valley. Ha a tulajdonos minden lebontott pályát szürkének akar, ez egy mozdulattal átállítható – de akkor a Harold Parkot és a Gold Coast Parklandst is érinti. ALAPÍTÁS 1891. JANUÁR 15., ÉS SZOKATLAN MÓDON: a szamarai hipodrom születésnapjának azt a napot tartják, amikor a SZAMARA FOLYÓ JEGÉN megrendezték az első versenyeket („Днём рождения самарского ипподрома принято считать 15 января 1891 года”). Állandó helye többször változott: 1903-tól a Maszlennyikov-gyár területén, 1913-tól az orvosegyetem klinikáinak mai helyén. A MAI – MÁR NEM LÉTEZŐ – PÁLYA 1936-BAN épült, a Moszkovszkoje sossze és a Kirov sugárút kereszteződésénél. KÉT KÖRE volt: a DÍJPÁLYA 1506 MÉTER hosszú és 16 MÉTER széles, a munkapálya 1350 méter hosszú és 8 méter széles. A tárolt hossz és szélesség a díjpályáé. 1985-ben kétszintes fedett lelátó épült. ÜGETŐ ÉS VÁGTA EGYARÁNT: a forrás szerint „скаковые” és „беговые” versenyek is folytak. A nagydíjak között a Volga-menti Kupa, az OROSZ TROJKÁK BAJNOKSÁGA és a hajtók „Oroszország Ifjúsága” bajnoksága. Télen jégpályás autó- és motorversenyeket, sőt kutyaversenyeket is rendeztek rajta – a rendszeres lóversenyidény május–október és január–március között ment. A VÉG: a kilencvenes évek közepétől a „SZOK” vállalatcsoporté volt; 2008-ban az állami tulajdonban lévő OAO „Szamarszkij ippodrom” magánkézbe került; 2010 őszén az új tulajdonos, az OOO „Sztroj-Ka” felszólította a bérlőket – köztük az „Avangard” lovasklubot és a lovasrendőrséget – a terület elhagyására, majd novemberben lebontották. A helyén ma üzlethelyiségek és magasházak állnak, egy ortodox templom és egy Magnit üzlet; a régi pályából egy betonív maradt. A KOORDINÁTA HÁROM FORRÁSSAL ÁLL, ÉS AZ EGYIK ÉRDEKES. Az enciklopédia EXPLICIT koordinátát ad a pályára (53.252833, 50.217639) – ez a tárolt érték. A helyszínen álló „Ипподром Арена” sportkomplexum (Kirov sugárút 320a) pontja 112 méterre van tőle. A harmadik pedig a legbeszédesebb: az OpenStreetMapen TÍZ közlekedési megálló viseli az „Ипподром” nevet a Kirov sugárúton, mind 340 és 540 méter között – a megállónevek megőrizték a hajdani pályát, jóval azután is, hogy lebontották. Ugyanaz a bizonyítéktípus, ami Orjolnál is megerősítette a helyet. FIGYELEM: az „Ипподром Арена” nevű objektum ma JÉGCSARNOK és sportkomplexum (műkorcsolya, szauna, öltözők) – a nevet örökölte, nem versenypálya. AMI HIÁNYZIK: a talaj és az irány.","nameNative":"Самарский ипподром","nagyversenyekNative":["Кубок Поволжья","Чемпионат «Русских троек»","Чемпионат наездников «Молодёжь России»"]},
        {"nagyversenyek":[],"name":"Abakanskiy ippodrom","slug":"abakanskiy-ippodrom","city":"Abakan (Hakaszföld)","lat":53.733612,"lng":91.4604414,"founded":null,"trotSince":null,"length":null,"finalStraight":null,"width":null,"surface":null,"direction":null,"ownSite":null,"org":null,"orgKivul":true,"operatorName":"GBU RKh \"Ippodrom\"","operatorSite":null,"status":"active","note":"NEM AZ AO «РОСИПОДРОМЫ» PÁLYÁJA – hakaszföldi KÖZTÁRSASÁGI létesítmény, az `orgKivul` ezért igaz. Hivatalos neve Abakan város honlapján „Республиканский ипподром г. Абакан”; a térképeken és a köznyelvben Abakani hipodrom. A CÍMET HIVATALOS FORRÁS ADJA: Abakan város önkormányzati oldala (abakan.ru) szerint „г. Абакан, ул. Маршала Жукова, 46Б”, telefon 8 (3902) 35-44-38 és 35-46-36. A Google Places pontja pontosan ezen a címen áll, az OpenStreetMap pontja pedig 130 méterre tőle. ÜGETÉS DOKUMENTÁLVA, ÉS EZ DÖNTÖTTE EL A FELVITELT. A 2025-ös idénynyitó programja: „В программе 8 ЗАЕЗДОВ и 2 скачки” – nyolc ügetőfutam és két vágta. Az orosz versenynyelvben a „заезд” az ügetőfutam szakkifejezése, a „скачка” a vágtáé, tehát a program döntően ügető. A résztvevők „рысистые и беговые породы лошадей”. A tájékoztatást a hakaszföldi regionális Mezőgazdasági és Élelmezési Minisztérium (Минсельхозпрод Хакасии) adta. A STÁTUSZ ezért ACTIVE. AZ ALAPÍTÁSI ÉVET SZÁNDÉKOSAN NEM SZÁMOLTAM KI, ÉS MEGMONDOM, MIÉRT. A 2025. május 7-i versenynap a lap szerint „станет 93 ПО СЧЕТУ” – a 93. idény. Visszaszámolva ez 1933-at adna. Orenburgnál ugyanez a számítás bevált, mert ott a hivatalos lap FÜGGETLENÜL is megadta az 1891-es évet, és a kettő egyezett. Abakannál ilyen második horgony NINCS, az idényszámlálás pedig háborús vagy gazdasági kimaradásokat rejthet, ami az eredményt évekkel eltolja. Kitalált évszám helyett inkább üres mező: a 93-as idényszám itt marad, és ha előkerül egy független forrás, egy mozdulattal kitölthető. A SAJÁT HONLAPJA LEJÁRT: az ippo19.ru – amire Abakan város oldala és a Google Places is mutat – 2026-12-07-én azt írja, hogy „Сайт недоступен”, a domain le van tiltva, a tulajdonosnak meg kell hosszabbítania a tarifáját. A Places „hivatalos honlap” jelzése tehát ELAVULT. Az `ownSite` mező üres maradt – halott linket nem írok bele. A lap korábban „Бега и скачки” rovatot vezetett. AZ ÜZEMELTETŐ NEVE GYENGÉBB FORRÁSÚ, mint a többi adat: a „ГБУ РХ «Ипподром»” megjelölés a lejárt honlap lapcíméből származik, nem működő hivatalos oldalról. A „ГБУ” köztársasági állami költségvetési intézményt jelent, ami egybevág azzal, hogy a versenyekről a köztársasági minisztérium tájékoztat – de ha pontos jogi név kerül elő, ezt felül kell írni. A PÁLYA EGYÉB ÉLETE: 2026. június 10–11-én itt rendezték Hakaszföld nyílt bajnokságát adaptív lovassportban. AMI HIÁNYZIK: az alapítás éve, a körhossz, a szélesség, a talaj, az irány és a nagydíjak nevei. A Google-értékelés 4,2 csillag 287 véleményből – ez látogatottságra utal, de adatnak nem használható.","nameNative":"Абаканский ипподром","operatorNameNative":"ГБУ РХ «Ипподром»"},
        {"nagyversenyek":["Chempionat Rossii na russkikh troykakh"],"name":"Kostromskoy ippodrom","slug":"kostromskoy-ippodrom","city":"Kosztroma","lat":57.7901238,"lng":40.9644397,"founded":1898,"trotSince":null,"length":null,"finalStraight":null,"width":null,"surface":null,"direction":null,"ownSite":null,"org":null,"orgKivul":true,"operatorName":"GBU DO KO \"Sportivnaya shkola s ippodromom\"","operatorSite":null,"status":"active","note":"NEM AZ AO «РОСИПОДРОМЫ» PÁLYÁJA. A Rosplemkonzavod tenyésztőegyesület (rpkz.org) tagnyilvántartásából került elő – ugyanaz a forrás, amely Orenburgot és Orjolt is adta, és amely a térképi átfésülés vakfoltját fedi. Az `org` üres, az `orgKivul` igaz. ÜZEMELTETŐ: ГБУ ДО КО «Спортивная школа с ипподромом» – a Kosztromai terület állami költségvetési intézménye, sportiskola hipodrommal. A pálya a Mira sugárút 159. szám alatt van. ALAPÍTÁS 1898: a lóversenyzés kosztromai története ebben az évben kezdődött, amikor helyi kereskedők és tisztviselők megalapították az ÜGETŐFUTAM-KEDVELŐK TÁRSASÁGÁT („Общество любителей рысистого бега”), Ivan Szoszipatrovics Szidorov kezdeményezésére. Az első pálya a Pavlovszkaja utca végén állt, kétszintes faépülettel és nyitott fa lelátókkal. Az 1898-as fődíj 750 rubel volt, Dmitrij Konsztantinovics nagyherceg nevét viselte; a derbi díja 1000 rubel. HÁROM ÉVSZÁM, ÉS MEGMONDOM, MELYIKET MIÉRT VÁLASZTOTTAM. Szidorov 1904-ben meghalt, a pálya elsorvadt; ÚJ hipodromot 1940-BEN építettek, és a Rosplemkonzavod szerint „история Костромского ипподрома начинается с 1945 года – года Великой победы”, vagyis az intézmény ÚJ története 1945-ben kezdődik. Az `founded` mezőbe mégis az 1898 került, a sorban következetesen alkalmazott elv szerint: az alapítás a PÁLYA történetének kezdete, a koordináta a MAI helyszíné – ugyanúgy, mint Kurszknál, Szaratovnál, Uljanovszknál, Kazanynál és Orjolnál. Mindhárom évszám (1898, 1940, 1945) itt marad, a döntés visszafordítható. A SZAKÁG NEM KÉRDÉS: ügetés. A pályán „рысистых пород (бега)” futamok mennek, és a kosztromai különlegesség az OROSZ TROJKA – itt rendezték az Oroszországi Trojka-bajnokságot, a trojkákat orosz ügető (русский рысак) húzza. A szovjet és orosz bajnokságok visszatérő helyszíne volt. A Rosplemkonzavod két régi sikert emel ki: 1969-ben Kijevben az Ukrán SZSZK Minisztertanácsának díját nyerték 1600 méteren 2:04,0-val, két évvel később Tbilisziben Moszkva Hős Város díját 2400 méteren 3:05,6-tal. STÁTUSZ ACTIVE: a nyári idényben MINDEN VASÁRNAP vannak versenyek. Az istállókban 74 ló áll. 1976 óta a pályán gyermek- és ifjúsági lovassport-iskola működik. 2023-ban 29 millió rubelt különítettek el egy 1500 NÉGYZETMÉTERES FEDETT LOVARDÁRA, ahol 2023 novemberében indultak meg a foglalkozások – ez élő, fejlesztés alatt álló létesítményre vall. A versenyek mellett akadályverseny és díjlovaglás is folyik. AMI HIÁNYZIK: a körhossz, a szélesség, a talaj, az irány, és a nagydíjak teljes névsora. A saját oldala (school-horse.kst.sportsng.ru) 2026-12-07-én nem válaszolt, ezért az `ownSite` mező üres maradt – inkább üres, mint halott link.","nameNative":"Костромской ипподром","nagyversenyekNative":["Чемпионат России на русских тройках"],"operatorNameNative":"ГБУ ДО КО «Спортивная школа с ипподромом»"},
        {"nagyversenyek":["Derbi","Kubok regionov"],"name":"Orenburgskiy ippodrom","slug":"orenburgskiy-ippodrom","city":"Orenburg","lat":51.7339702,"lng":55.0396143,"founded":1890,"trotSince":null,"length":null,"finalStraight":null,"width":null,"surface":null,"direction":null,"ownSite":"http://ippodrom.orb.ru/","org":null,"orgKivul":true,"operatorName":"GBU \"Gosudarstvennaya konyushnya s ippodromom \"Orenburgskaya\"","operatorSite":null,"status":"active","note":"NEM AZ AO «РОСИПОДРОМЫ» PÁLYÁJA. A Rosplemkonzavod tenyésztőegyesület (rpkz.org) tagnyilvántartásából került elő. Az `org` üres, az `orgKivul` igaz. ÜZEMELTETŐ: ГБУ «Государственная конюшня с ипподромом «Оренбургская» – állami ménesistálló hipodrommal. A pálya NEM Orenburgban, hanem a várostól 4 kilométerre, DÉLI-URÁL (Южный Урал) faluban van, a Bugyonnij utca 2b alatt – a Google Places pontja pontosan ezen a címen áll. Kapcsolat: +7 (3532) 99-33-36, ippodrom.04@mail.ru. ALAPÍTÁS 1890, ÁLLANDÓ HELY 1891: a Rosplemkonzavod szerint „Созданный в 1890 году” az Orenburg-Turgaji Lótenyésztés-támogató Társaság kezdeményezésére, és 1891-ben került állandó helyére. Az 1890-es pálya még EGYENES volt („Дорожка на ипподроме была прямая”). AZ ÉVSZÁMOT A SAJÁT IDÉNYSZÁMLÁLÁSUK IGAZOLJA, és ez szép megerősítés: 2026-ban a 136. versenyidény futott. Visszaszámolva 1891 az első idény éve – pontosan az az év, amelyet a hivatalos lap az állandó helyre költözéshez köt. Két független adat ugyanarra mutat. STÁTUSZ ACTIVE, BŐ BIZONYÍTÉKKAL: a 136. idényt 2026. MÁJUS 16-án, szombaton nyitották 11:00-kor („Уже в эту субботу, 16 мая, на Оренбургском ипподроме официально откроют 136-й летний сезон испытаний лошадей”), és 2026. OKTÓBER 3-án zárták. Tizenegy versenynap volt, a zárónapon vásárral. ÜGETŐ ÉS VÁGTA EGYÜTT: a futamok „заезды рысистых и верховых пород” – ügető- ÉS hátasfajták versenyei. A Rosplemkonzavod lapja szerint ma orosz, amerikai, francia és ORLOVI ügetőt, valamint telivér, arab és félvér lovakat vizsgáztatnak. Két friss ügetőeredményt is megad: 2019-ben a francia Nissan 2:00,0-t, 2020-ban a Filoszofija nevű kanca 2:00,8-at ért el. NAGYDÍJAK: a 2026-os naptárból a Régiók Kupája (szeptember 5.) és a derbi (július 13. és 25.) nevesített; a többi versenynap neve nem derült ki. A Rosplemkonzavod lapja megemlíti a Nagy Összszövetségi Díjat, amelyet 1938-ban a Szonet nevű telivér mén nyert – de azt a PJATYIGORSZKI pályán, nem itt; ezt nem vettem át. AMI HIÁNYZIK: a mai körhossz, a szélesség, a talaj és az irány.","nameNative":"Оренбургский ипподром","nagyversenyekNative":["Дерби","Кубок регионов"],"operatorNameNative":"ГБУ «Государственная конюшня с ипподромом «Оренбургская»"},
        {"nagyversenyek":[],"name":"Tverskoy oblastnoy ippodrom","slug":"tverskoy-ippodrom","city":"Tver","lat":56.8411044,"lng":35.9026266,"founded":1922,"trotSince":null,"length":null,"finalStraight":null,"width":null,"surface":null,"direction":null,"ownSite":null,"org":null,"orgKivul":true,"operatorName":null,"operatorSite":null,"status":"inactive","note":"STÁTUSZ INACTIVE, DOKUMENTÁLTAN – ÉS EZ A REKORD ARRA PÉLDA, HOGY AZ AGGREGÁTOR MIÉRT NEM ELÉG. A Google Places leírása szerint a pálya 13 hektáron fekszik, jelenlegi határai 1922 óta állnak, és van rajta ÖT istálló, 1010 MÉTERES versenypálya, 800 méteres edző- és 700 méteres járatópálya – ez működő versenypálya képét adja. A hipodrom vezetésével készült 2022. JÚLIUS 29-i interjú (ТИА, „100 лет Тверскому ипподрому”) viszont kimondja: „РЫСИСТЫХ ИСПЫТАНИЙ ТОЖЕ НЕ ПРОВОДЯТ” – ügetővizsgákat sem tartanak. Ma regionális lovastornákat, díjugratást és díjlovaglást rendeznek. A `status` ezért `inactive`: a létesítmény él, lovasélet folyik rajta, de VERSENYZÉS nincs. EGY MÁSODIK CSAPDA, AMIBE MAJDNEM BELEESTEM. A 2026-os tveri hírek tele vannak egy új „БЕГОВОЙ ЦЕНТР” megnyitásával, amit első olvasásra ügetőközpontnak vettem. NEM AZ: ATLÉTIKAI FUTÓKÖZPONT, az Összorosz Atlétikai Szövetség (ВФЛА) programjában, az „Евразия” alapítvány támogatásával, a városlakók futására. Az orosz „бега” a lóversenyben ügetőfutamot jelent, a mai városi szóhasználatban viszont futást – aki ezt a szót keresi, erre figyeljen. ALAPÍTÁS 1922. JÚLIUS 30. Ebben a Places és a ТИА egyezik: a Places a jelenlegi határokat köti 1922-höz, a cikk a megnyitást. A HANYATLÁS ÚTJA: a fénykor a nyolcvanas években volt, az épületek 1970 és 1975 között épültek, a kilencvenes években megszűnt a finanszírozás. Egykor 150–200 ló állt itt 18 ménesből; 2022-ben mintegy 70, de ezek NEM a hipodroméi, hanem magántulajdonosokéi és lovasiskoláké. Öt alkalmazott dolgozik. A versenypálya elavult, felújítása mintegy 100 MILLIÓ rubelbe kerülne. TULAJDONOS: a társaság 100 százalékban a tveri területi kormányé, a Terület Vagyon- és Földügyi Minisztériumán keresztül – ugyanakkor KERESKEDELMI szervezet, amelynek önfenntartónak kell lennie. Ez a kettősség a cikk szerint maga a probléma. MŰSZAKI ADAT NINCS, ÉS VAN EGY NYÍLT ELLENTMONDÁS: a Places ÖT istállót ír, a 2022-es cikk NÉGYET (ebből három bérbe adva, a negyedik felújításra szorul). Mivel a két forrás nem egyezik, és a Places adatai egyetlen aggregátorból jönnek, az 1010 méteres hosszt sem vettem át – a hossz, a szélesség, a talaj és az irány mező üres. A TERÜLET MÁS CÉLOKRA ÉL: télen itt van a város legnagyobb korcsolyapályája, működik rajta több lovasklub és egy szolgálati-alkalmazott kutyatenyésztő iskola, sőt téli pályás autóversenyt is rendeztek rajta. ELLENŐRIZENDŐ: a kulcsforrás 2022-es, vagyis négyéves. Semmi nem utal arra, hogy az ügetés azóta visszatért volna – a 2026-os hírek az atlétikai futóközpontról szólnak –, de ha friss forrás kerül elő, ez a státusz felülvizsgálandó.","nameNative":"Тверской областной ипподром"},
        {"nagyversenyek":[],"name":"Orlovskiy ippodrom","slug":"orlovskiy-ippodrom","city":"Orjol","lat":52.9109829,"lng":36.0118349,"founded":1900,"trotSince":null,"length":null,"finalStraight":null,"width":null,"surface":null,"direction":null,"ownSite":"http://орловскийипподром.рф/","org":null,"orgKivul":true,"operatorName":null,"operatorSite":null,"status":"active","note":"NEM AZ AO «РОСИПОДРОМЫ» PÁLYÁJA – a 2026-12-06-i felismerés szerint az a nyilvántartás csak az állami társaság tizennyolc pályáját tartalmazza. Az orjoli hipodrom az Ассоциация «Росплемконзавод» (Rosplemkonzavod tenyésztőegyesület) TAGJA – és épp ez a tagnyilvántartás vezetett rá a pályára, amely az OpenStreetMap-átfésülésből kiesett. Az `org` mező ezért üres, az `orgKivul` igaz. A SZAKÁG NEM KÉRDÉS: ez ügetőpálya. A Rosplemkonzavod lapja szerint „Сейчас здесь регулярно проводятся испытания лошадей рысистых пород и спортивные состязания” – ma rendszeresen tartanak ÜGETŐFAJTA-vizsgákat és sportversenyeket. A STÁTUSZ ezért ACTIVE. A saját honlapon „Календарное расписание” rovat is van, és a 2023-as hírek szerint a hagyományos díjakat ORLOVI ÜGETŐ fajtájú lovak futják. NÉGY ORJOLI HIPODROM VOLT, ÉS EZ A NEGYEDIK – a saját honlap történeti lapja mind a négyet végigköveti. ELSŐ: a mai Vaszilevszkaja, Kolhoznaja, Szpivaka és Ciolkovszkij utcák tömbjében állt, egy régi térkép szerint 440 SZAZSENY hosszú körrel. Innen szállt fel 1909-ben az első repülőgép, amely Orjol fölött elrepült, Ja. I. Szedov pilótával. A második világháború előtt megszűnt; a német légi felvételeken már nem látszik. MÁSODIK: „25 октября 1911 года – Обществом поощрения рысистого конезаводства приобретена земля у крестьян Подмонастырской сл. для устройства ипподрома возле Троицкого кладбища” – 1911. OKTÓBER 25-én a Rysistoje Konyezavodsztvo Ösztönzésének Társasága földet vásárolt a Troickij temető mellé, hipodrom céljára. Az 1930-as várostérképen „Конские бега” felirattal szerepel. 1938-ban helyreállították, 1939-ben a bázisán megalakult a Területi Lovassport-iskola 15 tanulólóval. A Leszkov, Priborosztroityelnaja, Cvetajev és Granovszkij utcák tömbjében volt; emlékét az IPPODROMNIJ KÖZ neve őrzi, amely részben a hajdani pálya területén fut. A vége: a „Diffuzant” gyárat (ma „Proton”) 1969 DECEMBERÉBEN alapították a volt hipodrom területén; a lebontott régi pálya helyét ma a „Naucspribor” és a „Diffuzant” üzemek foglalják el. HARMADIK–NEGYEDIK, A MAI: „Новый ипподром был построен на территории Сельхозвыставки, где находится и по настоящее время. Соревнования возобновились в 1971 г.” – az új hipodrom a MEZŐGAZDASÁGI KIÁLLÍTÁS területén épült, ahol ma is áll, és a versenyek 1971-BEN indultak újra. A kiállítást korábban a Con folyó mellé helyezték át, bejárati pavilont építettek, leaszfaltozták a központi fasort és tartottak néhány versenynapot, de a dolog elakadt – csak ezután került ide a hipodrom. A hivatalos megnyitó a Rosplemkonzavod szerint ezután volt: „Ипподром на улице Высоковольтной г. Орла официально открылся 24 ДЕКАБРЯ 1980 г.” AZ ALAPÍTÁS ÉVE ÍTÉLET KÉRDÉSE, ÉS MEGMONDOM, MIÉRT ÍGY DÖNTÖTTEM. A mezőben 1900 áll, mert a Rosplemkonzavod lapja szerint a hipodrom 1900 ÓTA működik, azelőtt két másik helyszínen. Ez ugyanaz az elv, amit Kurszknál (1873 / mai hely 1956), Szaratovnál, Uljanovszknál és Kazanynál is alkalmaztam: az `founded` a PÁLYA történetének kezdete, a koordináta a MAI helyszíné. AMI ELLENE SZÓL, ÉS AMIT A TULAJDONOSNAK TUDNIA KELL: a pálya SAJÁT LOGÓJÁBAN az 1980-as évszám áll („1980 ОРЛОВСКИЙ ИППОДРОМ”), vagyis az intézmény ÖNMAGÁT 1980-tól datálja – és az orjoli történet, a négy külön helyszínnel, a lebontással és a megszakításokkal, nem is olyan folytonos, mint a kurszki. Ha az üzemeltető önmeghatározását követnénk, 1980 volna a helyes érték. A forrásszabály szerint az ellentmondás kivizsgálandó, nem rangsorolandó: mindhárom évszám (1900, 1971, 1980) itt marad, és a döntés egy mozdulattal visszafordítható. MŰSZAKI ADAT NINCS, ÉS SZÁNDÉKOSAN ÜRES. A saját honlap történeti lapja NEM adatlap, hanem EMLÉKIRAT: Leonyid Nyikolajevics Potapov (1943–2004) festő, költő és helytörténész írása az „Orjol a háború után” című könyvből, és a lap maga figyelmeztet: „не судите строго, писалось по детским воспоминаниям” – gyerekkori emlékekből íródott. Amit ad – hogy a kör VERSZTÁS volt („Круг на ипподроме был верстовой”, 1067 m), hogy a negyed kör 250 méter, hogy a pálya AGYAGOS volt és esőben felázott –, az a RÉGI, Troickij temető melletti pályáé, nem a maié. Ezért a hossz, a szélesség, a talaj és az irány mező üres. AMIT AZ EMLÉKIRAT MÉGIS BIZONYÍT: hogy itt ügetés folyt. „Летом на афишных тумбах появлялся плакат «Бега», а ниже мелким шрифтом: «Испытание рысистых лошадей»” – a plakát „Futamok”, alatta apró betűvel „Ügetőlovak vizsgája”. A régi pályán fa lelátó állt a célegyenesnél, fölötte a bírói fülke haranggal; a távolabbi kanyar mögött az Állami Ménesistálló és a ZLINYI MÉNES istállói. A versenyek vasárnaponként mindig ugyanabban az időben kezdődtek. Az első háború utáni években működött totalizatőr – néhány furnérbódé a lelátó mögött –, de a helyiek inkább kalapba dobtak össze 5–10 (1961 előtti) rubeles téteket. A pályát behangosították, a fő lelátónál rezesbanda játszott, és néhány száz néző gyűlt össze. Akkoriban még nem volt rajtgép („Тогда еще не было машин-стартеров с турникетом”). A PÁLYA REKORDJAI AZ EMLÉKIRATBÓL, az ötvenes évek közepéről: RAZGOVOR, a nagy almásderes mén Bologov hajtásával két orjoli pályarekordot állított fel – 2:26 kétéveseknek és 2:16 háromévesnek. ASZKOLD volt a legidősebb korosztály leggyorsabbja 2:11-gyel. TAMERLAN, az 1949-es születésű pej mén (Talantlivij és Armejszkaja ivadéka) a pálya egyik kedvence volt 2:12-vel. Az akkori ORSZÁGOS rekordot ZSEST tartotta 1:59,6-tal, és a lap szerint a két perces határ MA IS a legmagasabb osztály mércéje az orlovi ügető számára. A kor hajtói: N. I. Lapikov (első kategória), K. Gyjacskin, N. Ankin, F. Bologov, Estokin, Bafanov. AMI HIÁNYZIK: a nagydíjak nevei (a saját honlap naptára adná meg), a körhossz, a talaj, az irány, az üzemeltető jogi formája. KOORDINÁTA, ÉS EGY MÓDSZERTANI TANULSÁG: a Google Places pontja a hivatalos címen (Viszokovoltnaja utca 6.) áll, az OpenStreetMap „Орловский ипподром” pontja pedig 342 MÉTERRE tőle; ráadásul két, „Ипподром” nevű megálló is van 202 és 218 méterre. A pálya mégis KIESETT a 2026-12-06-i OSM-átfésülésből, mert az ottani objektumokon NINCS lóverseny-címke – a szűrőm pedig címke szerint válogatott. Egy működő hipodrom tehát hiányozhat a térképi sportobjektumok közül; a tagnyilvántartások (rpkz.org) ezt a vakfoltot fedik le.","nameNative":"Орловский ипподром"},
        {"nagyversenyek":["Priz Raisa Respubliki Tatarstan","Priz imeni S. M. Budennogo","Skachki Sabantuya","Kubok konnozavodchikov"],"name":"Kazanskiy ippodrom","slug":"kazanskiy-ippodrom","orgKivul":true,"city":"Kazany (Tatárföld)","lat":55.7867089,"lng":49.19533,"founded":1868,"trotSince":null,"length":1600,"finalStraight":null,"width":null,"surface":null,"direction":null,"ownSite":"https://kazan-hip.ru/","org":null,"operatorName":"MKSK \"Kazan\"","operatorSite":null,"status":"active","note":"NEM AZ AO «РОСИПОДРОМЫ» PÁLYÁJA – ezért hiányzott eddig az adatbázisból. A 2026-12-06-án felvitt tizennyolc orosz rekord az AO „Rosippodromy” nyilvántartásából jött, az viszont CSAK AZ ÁLLAMI TÁRSASÁG pályáinak listája. Kazany, Ufa és Izsevszk KÖZTÁRSASÁGI tulajdonban van, tehát nincs abban a listában – a tulajdonos mutatott rá erre a hiányra. Az `org` mező ezért szándékosan üres. HIVATALOS NEVE Nemzetközi Lovassport-komplexum „Kazany” (МКСК «Казань»); a köznyelv és a saját honlapja is Kazanyi Hipodromként hivatkozik rá. ALAPÍTÁS 1868, a Tatár Enciklopédia (tatarica.org, a Tatárföldi Tudományos Akadémia kiadása) szerint: „Основан в 1868 г.”, a Kazanyi Vadász-Lovasfuttató Társaság kezdeményezésére, és AZ ELSŐ ÜGETŐPRÓBÁKAT ugyanabban az évben tartották. A pálya tehát ÜGETŐINTÉZMÉNYKÉNT jött létre. Területe 1922-ben 30, 1948-ban 23, 1991-ben 12 hektár volt; 1991-ben 1067×12 m-es és 1000×6 m-es pályával, 1400 ülőhelyes lelátóval és 8 istállóban 150 lóhellyel működött. A MAI KOMPLEXUM ÚJ HELYEN ÁLL, és a tárolt koordináta ezé. A saját honlap szerint az építés 2000-ben kezdődött Mintyimer Sajmijev akkori elnök támogatásával, 2005-ben fejeződött be, és az ünnepélyes megnyitó 2005. AUGUSZTUS 27-én volt: „Торжественное открытие Казанского ипподрома состоялось 27 августа 2005 года”. A régi pálya helyét a Tatár Enciklopédia szerint ezután beépítették lakóházakkal. Az `founded` mezőben ezért az 1868 áll – ugyanaz az elv, mint Kurszknál, Szaratovnál, Uljanovszknál: az alapítás a PÁLYA történetének kezdete, a koordináta a MAI helyszíné. HÁROM PÁLYA VAN, NEM EGY (saját honlap): vágtapálya 1800 m („скаковой (1800 метров)”), VERSENYPÁLYA 1600 m („беговой (1600 метров)”) és edzőpálya 1400 m. A tárolt hossz a versenypályáé – ugyanaz a megállapodás, mint a moszkvai ЦМИ-nél. A honlap szerint a versenypálya DŐLT KANYAROKKAL épült („беговую дорожку с виражами”), ami ügető-infrastruktúra. A TALAJ MEZŐ ÜRES: a saját honlap a versenypályánál nem ad borítást; az ippodrom.ru portál a 1800 méteres VÁGTApályát írja szintetikusnak, azt ide beírni hiba volna. LÉTESÍTMÉNY: tizenkét istálló 500 lóhellyel („Двенадцать конюшен, способные разместить 500 лошадей”), és a honlap szerint egyszerre „не один десяток тысяч зрителей” fogadható. STÁTUSZ ACTIVE, 2026-os versenynapokkal: a Szabantuj-vágták június 19–20-án a hipodromon, a KazanForum keretében nemzetközi zsoké-bajnokság, augusztus–szeptemberben a Tatárföldi Rais Díja és a Bugyonnij-díj, október 9-én a Lótenyésztők Kupája. A SZAKÁGRÓL ŐSZINTÉN: a 2026-ra dokumentált futamok VÁGTÁK. Az ügetés mellett szól, hogy az intézmény 1868-ban ügetőtársasági alapítás volt ügetőpróbákkal, és hogy ma is van 1600 méteres, dőlt kanyaros versenypályája; ÉS 2026-12-07-ÉN EZ LEZÁRULT: a VNIIK (Összorosz Lótenyésztési Kutatóintézet) KONI-3 adatbázisának ügetőfutam-nyilvántartása (service.ruhorses.ru) KAZANYT is hozza, 2026. NOVEMBER 14-i futamokkal, Tambov és Ramenszkoje mellett. Kazanyban tehát ügetőfutamok is mennek, nemcsak vágta. A korábbi „ellenőrizendő” jelzés ezzel megszűnt. KOORDINÁTA: Google Places (a honlap címével, pr. Alberta Kamalejeva 27/1, egyezően) és OpenStreetMap („Международный конно-спортивный комплекс «Казань»”) pontja 349 méterre egyezik. Kapcsolat: sales@mksk-kzn.ru, +7 (953) 412-98-06.","nameNative":"Казанский ипподром","nagyversenyekNative":["Приз Раиса Республики Татарстан","Приз имени С. М. Будённого","Скачки Сабантуя","Кубок коннозаводчиков"],"operatorNameNative":"МКСК «Казань»"},
        {"nagyversenyek":[],"name":"Ippodrom \"Akbuzat\"","slug":"ippodrom-akbuzat","orgKivul":true,"city":"Ufa (Baskírföld)","lat":54.7496556,"lng":56.0344183,"founded":1982,"trotSince":null,"length":null,"finalStraight":null,"width":null,"surface":null,"direction":null,"ownSite":"https://akbuzat-ufa.ru/","org":null,"operatorName":"Respublikanskiy ippodrom \"Akbuzat\" imeni T. T. Kusimova","operatorSite":null,"status":"active","note":"NEM AZ AO «РОСИПОДРОМЫ» PÁLYÁJA – ezért hiányzott eddig az adatbázisból. KÖZTÁRSASÁGI (baskírföldi) hipodrom, az `org` mező ezért szándékosan üres. Teljes neve a saját honlapja és a Google Places szerint „Ипподром «Акбузат» имени Т. Т. Кусимова” – Tagir Tajupovics Kuszimov tábornokról, a baskír lovashadosztály parancsnokáról. A saját honlap hírszövegei „Республиканского ипподрома «Акбузат»”-ként hivatkoznak rá. A SOR LEGAKTÍVABB ÚJ PÁLYÁJA, ÉS EZ A FELVITEL LEGFONTOSABB ADATA: a saját honlapon a 2026-os idény ÜGETŐVERSENY-NAPJAI sorszámozva futnak, és a legutóbbi hír szerint „04 Декабря 2026 года на ипподроме «Акбузат» состоится 27 ДЕНЬ испытаний лошадей рысистых пород” – vagyis 2026. december 4-én a HUSZONHETEDIK ügetőverseny-nap volt. A június 12-i versenynap ügető- ÉS hátasfajtákat vizsgáztatott („рысистых и верховых пород”), Oroszország napja és Ufa napja alkalmából. Egy ilyen sűrű ügetőnaptárral bíró pálya teljesen hiányzott az adatbázisból. A hírfolyam 2026. december 3-ig friss, a státusz tehát ACTIVE, bőséges bizonyítékkal. ALAPÍTÁS 1982, A MAI HELYÉN: „Ипподром «Акбузат» был открыт в 1982 г.” (Ufa-enciklopédia), és a goldmustang.ru szerint is „был построен в 1982 году”. A KORÁBBI UFAI HIPODROMRÓL KÉT FORRÁS KÉT ÉVSZÁMOT AD, ÉS EZT NEM RANGSOROLOM: az Ufa-enciklopédia szerint az első városi hipodrom 1891-ben épült a mai Központi piac közelében („Первый городской ипподром был построен в 1891 г.”), a goldmustang viszont 1883-ra vezeti vissza a pálya történetét. A két állítás nyolc évre van egymástól, és egyik sem hivatalos forrás – ráadásul a mai „Akbuzat” nem annak a pályának a helyén áll. Az `founded` mezőbe ezért az 1982 került, amit KÉT forrás egyezően ad a MAI létesítményre; a két korábbi évszám itt marad, és a döntés visszafordítható. A régi pálya a húszas évek végén a Novo-Ivanovszkoje temető mellé került, istállói a hetvenes évek elejéig álltak, egy része a mai Gafuri-parkban volt. FELÚJÍTÁS: a 2006–2007-es átépítés után a pálya a gyorsasági és a díjlovagló versenyekre is alkalmas lett; a beruházást Baskírföld kormánya finanszírozta. MŰSZAKI ADAT – SZÁNDÉKOSAN ÜRES, ÉS MEGMONDOM, MIÉRT. Az Ufa-enciklopédia 1067 méteres, legfeljebb 24 m széles, gránitzúzalékos díjpályáról, 5000 nézős lelátóról és 200 lóhelyes istállókról ír – de MÚLT IDŐBEN („имела”, „вмещали”), vagyis a 2006–2007-es átépítés ELŐTTI állapotról. A goldmustang a mai pályáról csak „апробированный всепогодный грунт”-ot (minden időjárásban használható talajt) és 142 edzőistálló-férőhelyet ad. A két leírás nem ugyanarról az állapotról szól, ezért a hossz, a szélesség és a talaj mezőt nem töltöttem ki – inkább üres, mint téves. A pályákat biztonsági műanyag szegély zárja, és az ügetőfutamokhoz amerikai rajtgépet használnak. AMI MÉG HIÁNYZIK: a nagydíjak nevei (a saját honlap sorszámozott versenynapokat közöl, Grand Prix-nevek nélkül), az irány és az alapítási év korábbi szakasza. KOORDINÁTA: Google Places (Mendelejev utca 174/1 – pontosan a saját honlap címe) és OpenStreetMap („Ипподром Акбузат”) pontja 181 méterre egyezik. Kapcsolat: +7 (347) 258-65-65.","nameNative":"Ипподром «Акбузат»","operatorNameNative":"Республиканский ипподром «Акбузат» имени Т. Т. Кусимова"},
        {"nagyversenyek":["Priz M. T. Kalashnikova","Bolshoy priz Minselkhoza Rossii","Priz Krepysha","Priz Piona","Priz Elity","Priz Budushchnosti","Bolshoy chetyrekhletniy priz"],"name":"Izhevskiy ippodrom","slug":"izhevskiy-ippodrom","orgKivul":true,"city":"Izsevszk (Udmurtföld)","lat":56.8443981,"lng":53.2518886,"founded":1949,"trotSince":null,"length":null,"finalStraight":null,"width":null,"surface":null,"direction":null,"ownSite":"https://ippodrom18.ru/","org":null,"operatorName":"GU UR \"Gosudarstvennaya zavodskaya konyushnya \"Udmurtskaya\" s ippodromom\"","operatorSite":null,"status":"active","note":"NEM AZ AO «РОСИПОДРОМЫ» PÁLYÁJA – ezért hiányzott eddig az adatbázisból. A TULAJDONOS EZT A PÁLYÁT CSATOLTA a Google-kártyájával (Lenin utca 104., 4,4 csillag, 188 értékelés, ippodrom18.ru), és ez a kártya vezetett rá a felismerésre, hogy a Rosippodromy-lista csak az állami társaság pályáit tartalmazza. Az `org` mező ezért szándékosan üres. ÜZEMELTETŐ ÉS JOGI FORMA a saját honlapról: ГУ УР «Государственная заводская конюшня „Удмуртская“ с ипподромом» – vagyis Udmurtföld állami intézménye, „Udmurtszkaja” Állami Ménes hipodrommal. 2001-ben OAO „Udmurtszkaja” is szerepel a szövegben – a kettő viszonyát a lap nem tisztázza. ALAPÍTÁS 1949: a honlap „Рождение ипподрома” fejezete a Mezőgazdasági Minisztérium 1949. OKTÓBER 21-i, 781. SZÁMÚ rendeletéhez köti. ÜGETÉS, DOKUMENTÁLTAN: a honlap a 2024-es évről „рысистые бега”-t ír a vágta mellett, „более полсотни рысаков” – több mint ötven ügető – vizsgázott, és NÉGY REKORD született. A 2026-os díjak között pedig ott van az ügetőklasszisok teljes sora: Krepis-díj, Pion-díj, Elit-díj, Jövő-díja, Nagy Négyéves Díj, Elsőmájusi díj, Sorrento-díj, Ippika-díj. Ez nem vitás: ez ügetőpálya. A két legfontosabb nagydíj a Kalasnyikov-díj (a nyolcvanas évek végétől – Izsevszk a Kalasnyikov városa) és a Nagy Minszelhoz-díj, amelyet 1971-ben Urál-bajnokságként rendeztek. STÁTUSZ ACTIVE, DE ÉRDEMES TUDNI A TÖRÉSEKET. A 2026-os idény elindult („Ярко открыли беговой сезон”, május 30.), augusztus 22-én volt versenynap kiírt eredményekkel – de a június 20-i ügetőfutamokat KEVÉS NEVEZÉS miatt törölték („Отмена рысистых бегов 20 июня”), a szeptember 19-ieket műszaki okokból, a július 4-it és az augusztus 8-it pedig elhalasztották. A honlap utolsó híre 2026. november 19. („День кавалерии”). A státusz tehát `active` – futottak versenyek –, de a naptár töredezett, és ezt a látogatónak tudnia kell. MŰSZAKI ADAT – ÜRES, ÉS MEGMONDOM, MIÉRT. A honlap történeti fejezeteiben a pályaborítás az 1958–1965 közötti évekből „мартеновского шлака” (Martin-kemencei kohósalak), később aszfaltozás szerepel – ez a MAI állapotra nem bizonyíték, ezért a talaj mező üres. Körhossz, szélesség, célegyenes és irány nincs a lapon. LÉTESÍTMÉNY A TÖRTÉNETBŐL: a lelátók 1958–1965 között fából épültek, az 1975–1987-es rekonstrukció 1987-ben zárult. Az első kőistálló 1967-ben készült 42 hellyel, később 240 lóra méretezett komplexumok, 1988–1989-ben egy 40 lóhelyes istálló és fedett lovarda. A „Muzsvaji” melléküzem 1969-ben jött létre, 20 lovas udvarral. KOORDINÁTA: Google Places (Lenin utca 104. – egyezik a tulajdonos képernyőképével és a honlap címével) és OpenStreetMap („Ижевский ипподром”) pontja 92 MÉTERRE egyezik – a három új rekord közül ez a legjobban alátámasztott pont.","nameNative":"Ижевский ипподром","nagyversenyekNative":["Приз М. Т. Калашникова","Большой приз Минсельхоза России","Приз Крепыша","Приз Пиона","Приз Элиты","Приз Будущности","Большой четырёхлетний приз"],"operatorNameNative":"ГУ УР «Государственная заводская конюшня „Удмуртская“ с ипподромом»"},
        {"nagyversenyek":["Bolshoy Vserossiyskiy priz (Derbi)","Priz Mira"],"name":"Tsentralnyy Moskovskiy ippodrom","slug":"centralnyj-moskovskij-ippodrom","city":"Moszkva","lat":55.77872,"lng":37.55976,"founded":1834,"status":"active","length":1600,"direction":"left","org":"AO \"Rosippodromy\"","ownSite":"https://cmh.ru/","operatorSite":null,"operatorName":"AO \"Rosippodromy\"","note":"A VILÁG ELSŐ ÜGETŐPÁLYÁJA és Oroszország legrégebbi versenypályája – a szövetség saját adatlapja így fogalmaz: „ЦМИ – первый рысистый ипподром мира и старейший ипподром России”. ALAPÍTÁS: a Lóversenyzési Társaság 1831-ben kapott 122 gyeszjatyina földet a Hodinka-mezőn szenátusi rendelettel; az első ügetőfutamot 1834. augusztus 1-jén rendezték, és hivatalosan 1834 az alapítás éve. NÉGY PÁLYA VAN, NEM EGY (hivatalos adatlap, 2026-12-06): 1. galopp-pálya, homokborítás, kb. 1800 m; 2. VERSENYPÁLYA („призовая”), különleges burkolat, 1600 m – az adatbázisban ez a tárolt hossz; 3. munkapálya betonalapon, különleges zúzalékkal, kb. 1400 m; 4. munkapálya földborítással, kb. 1200 m. A TALAJ MEZŐ AZÉRT ÜRES, mert az adatlap a versenypályánál csak „специальное покрытие” (különleges burkolat) megjelölést ad, nevet nem; a homok a GALOPP-pályáé, azt ide beírni hiba volna. LÉTESÍTMÉNY: kb. 40 istálló ügető- és galopposztállyal, több lovarda és karám, gyengélkedő és karanténrészleg; rajtboxok, fotófinis, rajtautó és kísérőautó. ÉPÜLET: a Begovaja beszedka – a főépület – 1889–1894 között épült I. T. Barjutyin és Sz. F. Kulagin tervei szerint, Sz. M. Zsarov közreműködésével. Az 1949-es nagy tűzvész után 1951–1955 között I. V. Zsoltovszkij vezetésével építették újjá, sztálinista stílusban. TÖRTÉNELMI MEGSZAKÍTÁSOK: 1918-tól konzerválva (a polgárháború alatt katonai kiképzés folyt a területen, a lelátón Lenin is beszédet mondott – ennek emlékére sztélé áll a pálya előtt); az ügetőfutamok 1921 szeptemberében indultak újra, abban az évben 163 ügetőt vizsgáztattak, 1929-ben már 1030-at, 101 versenynapon. 1941–1943: a lovakat Kujbisevbe, majd Szverdlovszkba menekítették, a területen légvédelmi állások voltak, mintegy száz dolgozó önkéntesnek jelentkezett a frontra; a versenyzés 1944-ben indult újra. 1930-ig az ügető- és a galopp-pálya külön létesítmény volt egymás mellett, más-más társaság tulajdonában – a Belorusszkij pályaudvar bővítése miatt 1930-ban vonták össze őket az ügetőpálya helyén. MÉRFÖLDKÖVEK: 1965-ben vezették be az autostartot az ügetőknél, 1974-ben az automata rajtboxokat a galoppnál. 1970 és 1983 között az itt futó ügetők több tucat össz-szövetségi és egy abszolút rekordot állítottak fel. TULAJDONOSI SZERKEZET: 2011-ben a FGUP „Központi Moszkvai Ippodrom” elnöki rendelettel alakult át AO „Rosippodromy”-vá – vagyis a tizennyolc orosz hipodromot működtető cég MAGÁBÓL A MOSZKVAI PÁLYÁBÓL jött létre. Ezért azonos a pálya saját honlapja és a társaság országos címe (cmh.ru), és ezért nincs külön üzemeltetői link az adatlapon. A legális totalizátor 2012. július 1-jén indult újra. VERSENYZÉS: az ország kevés egész éves pályájának egyike. Télen vasárnaponként 12:00-tól, nyáron szombaton és vasárnap 13:00-tól; nyáron májustól szeptemberig telivér- és arab galoppfutamok is. Minden versenynapot élőben közvetít a „Московский ипподром” YouTube-csatorna. Belépő 250 rubeltől, hat év alatt ingyenes. Koordináta forrása: Wikidata Q2382815 + ru.wikipédia; a pálya létezése és műszaki adatai az AO Rosippodromy hivatalos adatlapjáról (cmh.ru/index.php?id=34), a tulajdonos képernyőképein keresztül – a lap az index.php útvonalon van, amit a cmh.ru robots.txt-je tilt. | FELÚJÍTÁSI MEGJEGYZÉS (2026-12-06, a ramenszkojei adatlapról): a ramenszkojei lap szerint „a Központi Moszkvai Hipodrom FELÚJÍTÁSA miatt a fővárosi hajtók edzőrészlegei Ramenszkojébe települtek át”. A moszkvai adatlap erről nem szól, és egész éves versenyzésről ír – a két lap tehát nem egyidős. A státusz MARAD `active`, mert a felújítás ténye nem mondja meg, hogy szünetel-e a versenyzés, és a bizonyíték hiánya nem a hiány bizonyítéka. ELLENŐRZENDŐ: a cmh.ru „Испытания” – „Расписания” rovatában közzétett friss versenynaptár mutatná meg, fut-e ma Moszkvában versenynap.","nameNative":"Центральный Московский ипподром","nagyversenyekNative":["Большой Всероссийский приз (Дерби)","Приз Мира"],"operatorNameNative":"АО «Росипподромы»"},
        {"name":"Omskiy ippodrom","slug":"omskij-ippodrom","city":"Omszk","lat":54.963536,"lng":73.400495,"founded":1887,"status":"active","length":null,"direction":"left","org":"AO \"Rosippodromy\"","ownSite":null,"operatorSite":"https://www.cmh.ru/","operatorName":"AO \"Rosippodromy\"","note":"HIVATALOS SZÖVETSÉGI ADATLAP (cmh.ru, AO Rosippodromy, 2026-12-06, a tulajdonos képernyőképeiről – a lap az index.php útvonalon van, amit a cmh.ru robots.txt-je tilt). ALAPÍTÁS 1887. MÁJUS 29., amikor Illarion Voroncov-Daskov gróf, az Orosz Állami Lótenyésztés főigazgatója jóváhagyta az „Omszki Lóversenyzés Kedvelőinek Társasága” alapszabályát. Az első ügető- és vágtafutamok 1888-ban voltak; ügetőlóból akkor még kevés volt, ezért főleg helyi fajták vágtáztak. A 20. század elején, ahogy megérkeztek Oroszországba az amerikai ügetők (standardbred), ezek és orlovi keresztezéseik megjelentek Omszkban is – nemcsak a létszám nőtt, hanem a sebesség is. A vizsgákat 1 veszta (1067 m), 1,5 veszta (1600 m) és fél veszta (533 m) távon futották. 1891-BEN MIKLÓS TRÓNÖRÖKÖS járt Omszkban, a tiszteletére versenyt rendeztek, és személyesen díjazta a győzteseket. Mintegy 5000 néző volt kint – a lelátón kívül a kör közepén, a kerítésen lógva, sőt a kerítésen túl is –, miközben Omszk lakossága akkor 30 000 fő volt. 1915-re akkora lett az ügetőállomány, hogy nőhetett az indulók száma és a díjak értéke; az 1916. november 13-i versenyprogram minden lovat és hajtót bemutatott, és a díjak 60-tól 200 rubelig terjedtek, ami akkoriban óriási összeg volt. AZ AMERIKAI HAJTÓ. 1918–1919-ben V. Keyton amerikai hajtó versenyzett az omszki pályán: szentpétervári szerződéssel dolgozott, és az 1917-es forradalom sodorta ide. Keyton ismertette meg az omszki hajtókat a kor legmodernebb edzés- és takarmányozási rendszerével, valamint a lóverseny-totalizátor gondolatával, amely az amerikai pályákon jól működött. Az 1918-as idényben a Biloj nevű mén hajtójaként 1600 méteren 2.08,5-ös rekordot futott – EZ A REKORD A 20. SZÁZAD 1970-es éveinek közepéig állt az omszki pályán. A 30-as években Omszké volt Oroszország egyik „legkönnyebb” és „leggyorsabb” pályája, Moszkva és Odessza után. A lap szerint a pálya hírnevét mégis az emberek adták: N. P. Lipatnyikov pályaigazgató, M. V. Koptyin, V. V. Rilov és I. I. Uljanov hajtók, később I. Sz. Rudakov, N. I. Enns és N. P. Lucenko. MA: gyakorlatilag minden hétvégén van ügető- és vágtafutam („бега и скачки”) – az ÜGETŐ tehát itt kifejezetten szerepel a hivatalos szövegben. Emellett bemutatók, lóbérlés és lovasiskola működik, valamint egy kozák lovasklub 15-20 gyerekkel, akik naponta bejárnak a lovakat gondozni, és egy hippoterápiás központ is van. TÉLEN AUTÓVERSENYT RENDEZNEK A PÁLYÁN. Erős edzőiskola működik itt, amely nem a legmodernebb körülmények között is minőségi lovakat tud felkészíteni; az omszki lovakra több orosz régióban van kereslet. 2021-ben a naptári terv szerint 36 díjat osztottak ki, a versenynap szombat volt, 13:00-s kezdéssel; belépő 50 rubel, hét év alatt ingyenes. MŰSZAKI ADAT NINCS A MAI PÁLYÁRÓL: körhossz, célegyenes, talaj és irány egyaránt hiányzik. A fenti 1067 / 1600 / 533 méter VERSENYTÁVOLSÁG a 20. század elejéről, nem körhossz – ezért a hossz mezőt nem töltöttem ki vele. Az irány a rekordban korábban is balkéz volt, ezt az adatlap nem érinti. Koordináta forrása: OpenStreetMap + ru.wikipédia, a 2026-12-06-i Places–OSM összevetés 14 méteres egyezést adott. Kapcsolat: cmh@cmh.ru. ——— ÜZEMELTETŐI LINK FELVÉVE 2026-12-07-én. Hiányzó érték volt, nem új döntés: a szervezet (AO \"Rosippodromy\") már be volt írva a rekordba, és a honlapja a countryMeta-ban is szerepelt – csak az `operatorSite` maradt le erről a rekordról, ezért az adatlapon nem volt link.","nameNative":"Омский ипподром","operatorNameNative":"АО «Росипподромы»"},
        {"nagyversenyek":["Vserossiyskie prizy dlya loshadey orlovskoy rysistoy i prizovykh rysistykh porod"],"name":"Ramenskiy ippodrom","slug":"ramenskij-ippodrom","city":"Ramenszkoje (Moszkvai terület)","lat":55.5551304,"lng":38.2419257,"founded":1936,"status":"active","length":null,"direction":"left","org":"AO \"Rosippodromy\"","ownSite":null,"operatorSite":"https://www.cmh.ru/","operatorName":"AO \"Rosippodromy\"","note":"HIVATALOS SZÖVETSÉGI ADATLAP (cmh.ru, AO Rosippodromy, 2026-12-06, a tulajdonos képernyőképeiről – a lap az index.php útvonalon van, amit a cmh.ru robots.txt-je tilt). A sor leghosszabb adatlapja. A REKORDOK PÁLYÁJA. A lap szerint Oroszország egyetlen hipodromja sem büszkélkedhet annyi olyan ügetővel, amelyik ELŐSZÖR lépte át a 2.00,0-s határt, mint Ramenszkoje – és itt futotta Oroszország ABSZOLÚT REKORDJÁT az orlovi Kovboj (Blokposzt–Krutyizna, permi ménes) 1991-ben: 1.57,2. ALAPÍTÁS 1936: ekkor írt először az „Avangard” területi lap a ramenszkojei ügetőfutamokról. A Prohorovics-kolhoz akkor a SAJÁT területén épített pályát, amely NEM a mai helyén volt, hanem Klisevótól délkeletre, a Krasznaja és a Centralnaja utca között, „Ramenszkojei járási hipodrom” néven; vezetője Kuzma Antonovics Bugajev volt. A tárolt koordináta a MAI helyszíné. A háború előtt a környező kolhozok lovasai jártak ide. A Védelmi Népbiztosság államvédelmi jelentőségű ágazatként kezelte a lótenyésztést – ezért érkezett maga Szemjon Bugyonnij marsall az új stratégiai létesítmény, a ramenszkojei Moszkvai Területi Hipodrom 1947-es háború utáni megnyitójára. A pálya évtizedeken át, az 1974-es felújítási bezárásig az orosz ügetőtenyésztés kísérleti terepe volt: nemcsak a Moszkvai terület, hanem más régiók lovai is itt vizsgáztak, és a legjobban futókat továbbküldték a moszkvai ЦМИ-re. 1966-ban kapta a „Köztársasági Ramenszkojei Ügetőló-vizsgáló” nevet. ÚJ KORSZAK 1972-TŐL: Isza Bulatovics Karajev igazgatósága alatt indult a nyolcéves felújítás 1974-ben; az építkezés idejére az edzőrészlegek más pályákra kerültek (Tbiliszi, Szaratov, Tver, Harkov, Moszkva), és csak a sportiskola lovai maradtak, valamint egy különleges részleg, amely az 1980-as olimpia megnyitójának fogatait készítette elő. Az 1982-es újranyitáson több mint háromezren voltak a lelátón. A 80-as évek eleje volt a vállalat legjobb korszaka: működő totalizátor, étterem a lelátó alatt, és a „Bega” szálloda. LEJTMENET: az 1994–1998 közötti időszak a lap szerint a legnegatívabb – a vizsgák színvonala zuhant, a bérek elmaradtak, az épületek romlottak. A 2006. december 29-i 244-FZ törvény, amely megtiltotta a szerencsejátékot az állami vállalatoknál, BEZÁRTA a totalizátort, ami átszervezést és az edzőszemélyzet leépítését hozta. 1997 és 2011 között télen autós pályaversenyeket, tenyészállat-kiállításokat és háromszor a „Nasesztvije” rockfesztivált rendezték itt – az ügetővizsgák viszont végig mentek. 2011. augusztus 8-án Medvegyev elnök rendeletével jött létre az orosz hipodromokat egyesítő részvénytársaság, 27 állami ménessel és hipodrommal – köztük a ramenszkojeivel. MA: 40 km-re Moszkvától a kazanyi irányban, 34 HEKTÁRON. A vizsgák EGÉSZ ÉVBEN mennek, szombatonként 13:00-tól; nyáron a magas lólétszám miatt péntekenként 14:00-tól egy további versenynap is van. 2023-BAN KISZÉLESÍTETTÉK ÉS MEGÚJÍTOTTÁK A VERSENYPÁLYÁT, ami látványosabbá tette a futamokat és új rekordokat tett lehetővé, és ekkor indult újra a hivatalos totalizátor is. 2023-ban itt futották az orlovi és a versenyügető fajták Összoroszországi Díjait. TULAJDONOSI VÁLTOZÁS: 2016 és 2023 között a vagyonegyüttes az OOO „Total Horsz” bérletében volt, 2023 tavaszától az AO „Rosippodromy” kezeli. EZ AZ ADAT MOSZKVÁRA IS VISSZAHAT: a lap szerint a MOSZKVAI ЦМИ FELÚJÍTÁSA MIATT a fővárosi hajtók edzőrészlegei IDE települtek át. A moszkvai adatlap (id=34) egész éves versenyzésről ír és erről a felújításról nem szól – a két lap tehát nem egyidős. A moszkvai rekordot emiatt NEM írtam át: a felújítás ténye nem mondja meg, hogy szünetel-e ott a versenyzés. MŰSZAKI ADAT NINCS: körhossz, célegyenes és talaj hiányzik; az irány a rekordban korábban is balkéz volt, ezt a lap nem érinti. LÁTOGATÁS: rendezvénynapokon ingyenes. Az „Ippodrom” vasútállomást felújították, a Vihino megállóból 10-15 percenként indul vonat. Minden versenynapot élőben közvetít a „Московский ипподром” YouTube-csatorna. Kávézó, kirándulóprogramok lovaglással, és nagykorúaknak „Fogadjunk, uraim” program a totalizátor meglátogatásával. Közösségi oldal: vk.com/ram_hip – ez NEM saját honlap, ezért az ownSite mező üres marad. Kapcsolat: cmh@cmh.ru. ——— ÜZEMELTETŐI LINK FELVÉVE 2026-12-07-én a tulajdonos jelzésére: a pálya a cmh.ru oldalt használja. Ez hiányzó érték volt, nem döntés: az `operatorName` már eddig is АО «Росипподромы» volt, és a vállalat másik 15 pályáján ugyanez a cmh.ru szerepel `operatorSite`-ként – csak erről a rekordról maradt le.","nameNative":"Раменский ипподром","nagyversenyekNative":["Всероссийские призы для лошадей орловской рысистой и призовых рысистых пород"],"operatorNameNative":"АО «Росипподромы»"},
        {"nagyversenyek":["Etap Bolshogo Sibirskogo kruga","Vserossiyskiy festival orlovskogo rysaka"],"founded":1914,"trotSince":null,"length":1600,"finalStraight":null,"width":null,"surface":"kőzúzalék","direction":null,"ownSite":null,"org":"AO \"Rosippodromy\"","operatorName":"AO \"Rosippodromy\"","operatorSite":"https://www.cmh.ru/","status":"active","name":"Barnaulskiy ippodrom","slug":"barnaulskiy-ippodrom","city":"Barnaul","lat":53.380864,"lng":83.668121,"note":"HIVATALOS SZÖVETSÉGI ADATLAP (cmh.ru, AO Rosippodromy, 2026-12-06, a tulajdonos képernyőképeiről – a lap az index.php útvonalon van, amit a cmh.ru robots.txt-je tilt). ALAPÍTÁS: a történet 1914-ben kezdődött, amikor a városi duma 14 gyeszjatyina földet adott a lóversenyzés kedvelőinek egyesületének. KÖLTÖZÉS 1957-BEN, ÉS EZ MAGYARÁZ EGY KORÁBBI FURCSASÁGOT: a pálya akkor más helyre került, ahol jobbak lettek a körülmények – új épületek, lelátó és istállók. A 2026-12-06-i felvitelkor a Google Places és az OpenStreetMap pontja 388 méterre tért el egymástól, ami a tizenöt új orosz pálya közül a második legnagyobb eltérés volt, és akkor csak a pálya méretével tudtam magyarázni. A költözés ismeretében ez nem véletlen zaj: a barnauli térképadatokban a régi helyszín is kísért. A tárolt pont az OSM `horse_racing` objektumáé, vagyis a mai pályáé. KÉT PÁLYA: 1. VERSENYPÁLYA („призовая”) 1600 m, „отсев” borítással – ez zúzott kő finom frakciója, a szótárunkban kőzúzalék, ugyanoda, ahová a szerb „rizla” került; 2. munkapálya 1500 m, homokborítással. A tárolt hossz és talaj a VERSENYPÁLYÁÉ. LÉTESÍTMÉNY: nyitott lelátó 1340 férőhellyel; az istállóudvaron 3 istálló 122 lóhellyel egész éves tartásra, 1 nyári istálló 21 lóhellyel, és karanténrészleg 12 lóhellyel. Felszerelés: videofinis, rajtgép, garázs, 995 m²-es szénaraktár és két 424 m²-es raktár. AMI NINCS, ÉS AZT IS KIÍRJA AZ ADATLAP: nincs paddock, nincs kísérőautó és nincsenek rajtboxok – ez utóbbi a galoppé, az ügetőhöz a meglévő rajtgép kell. Ritka, hogy egy hivatalos adatlap a hiányokat is felsorolja; érdemes megjegyezni, mert így a hallgatás máshol sem jelent automatikusan meglétet. VERSENYZÉS: májustól októberig; az adatlap szerint 2021-ben szombat volt a versenynap. Évente versenynaptár szerint osztják ki a hagyományos díjakat; a visszatérő nagyrendezvények a Nagy Szibériai Kör egyik állomása és az Oroszországi Orlov-ügető Fesztivál. Belépő felnőtteknek 150, gyerekeknek 50 rubel, a pálya pénztárában. Istállólátogatás, lovaglás és pónifogatozás, szánkózás, valamint hippoterápia is van. STÁTUSZ ACTIVE (2026-12-06, korábban unknown): az adatlap jelen időben írja le a működést, és ez hivatalos forrás saját állítása. FENNTARTÁS: a versenynap megjelölésénél 2021-et említ, tehát a szöveg nem feltétlenül friss – ez viszont a nap NEVÉRE vonatkozik, nem arra, hogy működik-e a pálya. IRÁNY: az adatlap nem közli, ezért a mező üres marad.","nameNative":"Барнаульский ипподром","nagyversenyekNative":["Этап Большого Сибирского круга","Всероссийский фестиваль орловского рысака"],"operatorNameNative":"АО «Росипподромы»"},
        {"nagyversenyek":["Kubok Gubernatora Amurskoy oblasti po konnomu sportu"],"founded":1905,"trotSince":null,"length":null,"finalStraight":null,"width":null,"surface":null,"direction":null,"ownSite":null,"org":"AO \"Rosippodromy\"","operatorName":"AO \"Rosippodromy\"","operatorSite":"https://www.cmh.ru/","status":"active","name":"Blagoveshchenskiy ippodrom","slug":"blagoveshchenskiy-ippodrom","city":"Blagovescsenszk (Amuri terület)","lat":50.281188,"lng":127.558104,"note":"HIVATALOS SZÖVETSÉGI ADATLAP (cmh.ru, AO Rosippodromy, 2026-12-06, a tulajdonos képernyőképeiről – a lap az index.php útvonalon van, amit a cmh.ru robots.txt-je tilt). AZ OROSZ TÁVOL-KELET EGYETLEN HIPODROMJA – a szövetség adatlapja így fogalmaz: „продолжая оставаться единственным на Дальнем Востоке”. ALAPÍTÁS: a lap 1904-et adja a történet kezdeteként, mert akkor jött létre az Amuri Lótenyésztést Támogató Társaság; maga a PÁLYA viszont 1905-ben épült, ezért az alapítás éve 1905. Az amuri kozákok építették, a városon kívül, teljesen elmocsarasodott, utaktól távoli helyen. Az első versenyt 1905. december 11-én rendezték, és 1906 tavaszáig a téli és tavaszi idényt tizenhárom versenynappal zárták. Csaknem minden vasárnap volt ügetőfutam, valamint kozák és tiszti akadályverseny; a versenyek után a kozákok dzsigitovkát mutattak be. 1906 januárjában az orosz–japán háborúból hazatérő amuri hadosztály 1500 ajándékba kapott lovat hozott magával a helyi lótenyésztés javítására; 1908-ban már 134 ló indult a versenyeken. 1909-ben alapították az Amuri Kozákezred díját 200 rubeles díjalappal: a mezőnynek 65 versztás távlovaglást kellett teljesítenie, amit kétversztás vágta zárt. AZ 1950-es évek végén a pálya melletti területen felépült a Népgazdasági Eredmények Kiállítása (VDNH), amely nyaranta működött és ezreket vonzott; minden ottani nagy eseményt lovasversenyek és bemutatók kísértek. Az 1990-es években a VDNH felhagyott a mezőgazdasági ünnepekkel, és ezzel egy időben hanyatlott a lóipar is. A lap szerint a pálya ma új fejlődési szakaszba lépett, a Priamurje lovaskultúráját élesztve. MŰSZAKI ADAT NINCS AZ ADATLAPON: körhossz, célegyenes, talaj és irány egyaránt hiányzik, ezért ezek a mezők üresek maradnak. A képeken látszik a poros, földes pálya, de fényképről talajt besorolni tippelés volna, nem adat. VERSENYZÉS: az adatlap szerint 2021-ben havonta egyszer, vasárnap 13:00-tól volt versenynap, és a belépés mindenki számára ingyenes. A legnagyobb rendezvény az Amuri Terület Kormányzójának Kupája. Istállólátogatás 200 rubel, hét év alatt ingyenes. Kapcsolat: cmh@cmh.ru – vagyis a pályának nincs saját e-mail-címe, a központi cégét használja, ami megerősíti, hogy nincs külön honlapja sem. STÁTUSZ ACTIVE (2026-12-06, korábban unknown): a lap jelen időben írja le a működést és megnevez egy visszatérő nagyrendezvényt. FENNTARTÁS: a versenynapok rendjénél 2021-et említ, tehát a szöveg nem feltétlenül friss – ugyanaz a fenntartás, mint Barnaulnál.","nameNative":"Благовещенский ипподром","nagyversenyekNative":["Кубок Губернатора Амурской области по конному спорту"],"operatorNameNative":"АО «Росипподромы»"},
        {"nagyversenyek":["Priz Zemli Nizhegorodskoy"],"founded":1878,"trotSince":null,"length":1200,"finalStraight":null,"width":null,"surface":"föld","direction":null,"ownSite":null,"org":"AO \"Rosippodromy\"","operatorName":"AO \"Rosippodromy\"","operatorSite":"https://www.cmh.ru/","status":"unknown","name":"Nizhegorodskiy ippodrom","slug":"nizhegorodskiy-ippodrom","city":"Nyizsnyij Novgorod","lat":56.221092,"lng":43.943082,"note":"HIVATALOS SZÖVETSÉGI ADATLAP (cmh.ru, AO Rosippodromy, 2026-12-06, a tulajdonos képernyőképeiről – a lap az index.php útvonalon van, amit a cmh.ru robots.txt-je tilt). AZ ELSŐ HIPODROM, AMIT SZOVJET-OROSZORSZÁGBAN MEGNYITOTTAK: az októberi forradalom után itt indultak újra a vizsgák 1920. szeptember 1-jén, a kormányzósági földhivatal pályáján – a moszkvai csak 1921-ben következett. ALAPÍTÁS 1878. JÚLIUS 23. A lap maga mondja ki, hogy ez a hipodrom alapítási dátuma: ekkor közölte a „Konnozavodsztvo” folyóirat először a nyizsnyij-novgorodi ügetőversenyek eredményeit. A következő versenynapok augusztus 1-jén, 6-án, 13-án és 15-én voltak. Az előzmény 1877: a Lóverseny Kedvelőinek Társasága földet bérelt az arzamaszi országút mellett, és két földpályát fektetett le, végükön fordulókkal, egy-egy veszta (1067 m) hosszan; akkor még drozskival futottak. 1894-ben alakult az Ügetőtenyésztést Támogató Társaság, amely MÁSIK pályát alapított a Gordejevi réteken, a vásár mellett, ahol 1896-ban az Összoroszországi Kiállítást tartották: ellipszis alakú földpálya kb. 1450 m-rel és kétszintes lelátóval. A 20. század első éveiben a felső réteget 400 tonna olajmaradékkal itatták át – ilyen pálya nem volt több Oroszországban –, és ekkor jelentek meg a légabroncsos „amerikai” sulkyk. A kéthónapos idény moszkvai, kazanyi és penzai tenyésztőket vonzott. TÖBB KÖLTÖZÉS: 1938-ban Ratmanyiha település mellé, az 1950-es évek elején a Leninszkij kerületbe, majd SCSERBINKIBE, ahol 1974 óta folynak a vizsgák egy 1200 MÉTERES FÖLDPÁLYÁN. A lovakat hat istállóban tartják. A tárolt hossz és talaj ezé a mai pályáé. NAGY DÍJ: a Nyizsnyij-Novgorodi Föld Díja, amelyen az ország több régiójából indultak lovak; a lap egy 1999. augusztus 8-i felvételt is közöl róla. MÁSODIK TEVÉKENYSÉG: az agrárakadémia (NGSZHA) hallgatóinak fogadása előadásra és gyakorlatra. STÁTUSZ MARAD UNKNOWN, ÉS EZ A REKORD LÉNYEGE. A szövetségi lap szerint 1974 óta A MAI NAPIG folynak a vizsgák, nyaranta kiosztják a hagyományos díjakat, és 2021-ben vasárnaponként 12:00-tól volt versenynap, szabad belépéssel. A 2026-12-06-i felvitelkor viszont a Vremja N 2022 nyári cikkére hivatkoztam, amely szerint versenyzés már nincs, a területet benőtte a fű, az épületek romlanak. A KÉT FORRÁSNAK VAN EGY ÁTFEDÉSE, AMI SOKAT ELÁRUL: a sajtócikk épp azt írja le megmaradó tevékenységként, amit a szövetségi lap MÁSODLAGOSKÉNT említ – lovakat tartanak, és agrárakadémiai hallgatók gyakorlatoznak. Vagyis a sajtó ugyanazt a létesítményt írta le hitelesen, csak két évvel később, amikor a másodlagos tevékenység lett a fő. A szövetségi lap hivatalos, de 2021-es évszámmal datálja magát; a sajtó frissebb, de másodlagos forrás. A forrásszabály szerint az ellentmondás KIVIZSGÁLANDÓ, NEM RANGSOROLANDÓ – és a kivizsgálás eredménye épp az, hogy nem tudjuk, 2026-ban megy-e ott verseny. Ez a sárga definíciója. KOORDINÁTA: a Google Places és az OpenStreetMap 131 méterre egyezik; a pont Scserbinkiben, a Gagarin sugárút mentén van, ami megfelel a lap szerinti mai helyszínnek. A Places ugyanitt „Dom Platiny” néven egy VÉGLEG BEZÁRT objektumot is hoz – ez is a bizonytalanságot erősíti.","nameNative":"Нижегородский ипподром","nagyversenyekNative":["Приз Земли Нижегородской"],"operatorNameNative":"АО «Росипподромы»"},
        {"nagyversenyek":["Bolshoy Sibirskiy krug","Priz imeni Prilepskogo konnogo zavoda","Priz imeni Novotomnikovskogo konnogo zavoda","Priz pamyati V. O. Vitta","Memorial P. N. Kuleshova"],"founded":1912,"trotSince":null,"length":1600,"finalStraight":null,"width":15,"surface":"kőzúzalék","direction":null,"ownSite":null,"org":"AO \"Rosippodromy\"","operatorName":"AO \"Rosippodromy\"","operatorSite":"https://www.cmh.ru/","status":"active","name":"Novosibirskiy ippodrom","slug":"novosibirskiy-ippodrom","city":"Novoszibirszk","lat":54.994918,"lng":82.794191,"note":"HIVATALOS SZÖVETSÉGI ADATLAP (cmh.ru, AO Rosippodromy, 2026-12-06, a tulajdonos képernyőképeiről – a lap az index.php útvonalon van, amit a cmh.ru robots.txt-je tilt). MŰSZAKI ADAT, SZÉLESSÉGGEL: a pályának KÉT köre van – munkapálya 1067 m hosszú és 6 m széles, VERSENYPÁLYA 1600 m hosszú és 15 m széles. A tárolt érték a versenypályáé. MINDEN IDŐJÁRÁSBAN FUTHATÓ PÁLYA: 2005-ben a versenypályát újjáépítették – különböző szemcseméretű zúzott követ terítettek rá, a felszínen „отсев” (zúzalékfinom) borítással –, és azóta VALAMENNYI IDŐJÁRÁSBAN használható. A lap szerint ennek köszönhetően az utóbbi években megdőltek a pálya sok éve álló rekordjai. A talaj ugyanaz a kategória, mint Barnaulnál. A lelátó 2000 nézőt fogad. KÉT HIBA VAN EBBEN AZ ADATLAPBAN, ÉS MINDKETTŐ A SZÖVETSÉGÉ. EGY – A LAP ELLENTMOND ÖNMAGÁNAK AZ ALAPÍTÁS ÉVÉBEN. A nyitó bekezdés szerint a pálya építése az úgynevezett Tatár-külvárosban 1912-BEN kezdődött (az utca azóta viseli az Ippodromszkaja nevet). A lap vége viszont azt írja: „В октябре 2021 года ипподрому исполнится 118 лет” – 2021 októberében lesz 118 éves, ami 1903-at ad. A két állítás KILENC ÉVRE van egymástól, ugyanazon a lapon. A mezőbe az 1912 került, mert az a konkrét, eseményhez és helyhez kötött állítás, míg a 118 év kerek évfordulószám, amely akár korábbi, építés előtti kezdetet is számolhat. A forrásszabály szerint az ellentmondás kivizsgálandó, nem rangsorolandó – ezért mindkét évszám itt marad, és a döntés visszafordítható. KETTŐ – ROSSZ VÁROSNÉV A SZÖVEGBEN. A „több mint 100 éve” kezdetű bekezdés közepén ez áll: „Также НИЖЕГОРОДСКИЙ ипподром является культурно-развлекательным центром” – vagyis a NOVOSZIBIRSZKI lap kellős közepén a NYIZSNYIJ NOVGOROD-I pálya neve szerepel. Ez nyilvánvaló másolási hiba a szövetség oldalán. Nem vettem át belőle semmit; azért rögzítem, mert óvatosságra int ezeknek a lapoknak a szövegével szemben, és mert a nyizsnyij-novgorodi rekordunknál épp egy forrásellentmondás áll nyitva. A KEZDETEK: 1912-ben a létesítmény csak egy kerítéssel körülvett terület volt, rajta egy istálló, néhány fogatoló szín és kis lelátó; a lovakat a tulajdonosok otthon tartották, és csak versenynapra hozták be. 1922-ben a pálya ÁLLAMI lett, felújították, meleg istállókat és nézőtribünt építettek. Hosszú időre a városiak kedvelt kikapcsolódási helye lett: a közeli piacot és a kerületet is Ippodromszkijnak hívták, sőt „Ippodromszkij” nevű mozi is működött. KÖLTÖZÉS: a lótenyésztés iránti pártérdeklődés hanyatlásával, miután a háború a lovasságot végleg kiszorította az ország védelméből, és a belváros beépítése miatt a pályát a város peremére, az ipari negyeden túlra helyezték. 1962-BEN telepedett meg a VÉGLEGES helyén, a Leninszkij kerületben – a tárolt koordináta ezé. A Google Places és az OpenStreetMap pontja 138 méterre egyezik. ÚJABB FEJLESZTÉSEK: 2019-ben és 2020-ban az OOO „Novoszibirszki Hipodrom” kazánházat épített, bevezette a fűtést, megkezdte a versenypálya korszerűsítését, felújította az istállókat, és kovácsot, minihotelt, bankett-termet, valamint a NOVOSZIBIRSZKI HIPODROM MÚZEUMÁT rendezte be. Figyelemre méltó, hogy ezt a munkát egy önálló korlátolt felelősségű társaság végezte, nem közvetlenül az AO Rosippodromy – a pontos viszonyukat a lap nem írja le, ezért az üzemeltető mezőt nem írtam át. STÁTUSZ UNKNOWN -> ACTIVE: a lap szerint több mint száz éve folynak itt ügetőfutamok, és MINDEN ÉVBEN megrendezik a NAGY SZIBÉRIAI KÖR nevű nagyeseményt, a hagyományos díjakkal együtt. Versenynapokon a lelátóra a belépés ingyenes. Működik totalizátor, lovaglás, bankett-terem rendezvényekhez, és fotózásra is lehet helyet bérelni. AMI HIÁNYZIK: az irány. Kapcsolat: cmh@cmh.ru.","nameNative":"Новосибирский ипподром","nagyversenyekNative":["Большой Сибирский круг","Приз имени Прилепского конного завода","Приз имени Новотомниковского конного завода","Приз памяти В. О. Витта","Мемориал П. Н. Кулешова"],"operatorNameNative":"АО «Росипподромы»"},
        {"nagyversenyek":["Bolshoy Letniy","OKS","Bolshoy nalchikskiy priz (Derbi)","Priz ministerstva selskogo khozyaystva","Priz Budennogo","Kubok Elbrusa (Priz Sravneniya)"],"founded":1939,"trotSince":null,"length":null,"finalStraight":null,"width":null,"surface":null,"direction":null,"ownSite":null,"org":"AO \"Rosippodromy\"","operatorName":"AO \"Rosippodromy\"","operatorSite":"https://www.cmh.ru/","status":"active","name":"Nalchikskiy ippodrom","slug":"nalchikskiy-ippodrom","city":"Nalcsik (Kabard- és Balkárföld)","lat":43.507441,"lng":43.615438,"note":"HIVATALOS SZÖVETSÉGI ADATLAP (cmh.ru, AO Rosippodromy, 2026-12-06, a tulajdonos képernyőképeiről – a lap az index.php útvonalon van, amit a cmh.ru robots.txt-je tilt). STÁTUSZ JAVÍTVA 2026-12-06: active -> unknown, ÉS EZ EGY SAJÁT, UGYANAZNAPI TÉVEDÉS HELYREIGAZÍTÁSA. A tizenöt orosz pálya felvitelekor Nalcsik lett az EGYETLEN, amit aktívnak jelöltem, azzal az indokkal, hogy a szövetség versenynaptár-menüjében saját, külön 2026-os menetrendje van („Расписание 2026 Нальчик”), a „Расписание 2026 (рысистые)”, vagyis az ÜGETŐ menetrend MELLETT. Ebből arra következtettem, hogy kiemelt ügetőnaptára van. A valóság az ellenkezője: Nalcsik azért szerepel külön tételként, mert NEM ügetőpálya. A saját adatlapja szerint itt „испытания лошадей верховых пород”, azaz HÁTASFAJTÁK vizsgái folynak; a lap végig „скаковой сезон”-ról, vágtaidényről ír, és ügetőfutamot egyetlen mondat sem említ. Amit bizonyítéknak vettem, valójában a szakág-elkülönítés jele volt. A PÁLYA NAGYON IS MŰKÖDIK: évente 29-30 hagyományos és mintegy 100 szponzori, névre szóló díjat osztanak ki. Az első csoportos díjak: Nagy Nyári Díj, OKSZ, Nagy Nalcsiki Díj (Derbi), a Mezőgazdasági Minisztérium Díja, a Bugyonnij-díj és az Elbrusz Kupa (Összehasonlító Díj) – EZEK MIND VÁGTADÍJAK, nem ügetőklasszisok. A sárga tehát nem a pálya állapotáról szól, hanem arról, hogy ügetőversenyre nincs forrásunk. Ugyanaz az eset, mint Zobnaticánál, Belgrádnál és Rosztovnál. ALAPÍTÁS 1939: az állandó nalcsiki hipodrom építéséről a KBAO területi végrehajtó bizottság elnöksége 1931. április 16-án döntött, de a tervet csak 1939-ben sikerült megvalósítani. Az épületet J. F. Gurjanov tervezte. A 1941-45-ös háború óriási kárt tett az ország lóállományában és törzskönyvezett állományában; a létszámot csak az 1950-es évek végére, az 1960-as évek elejére sikerült részben helyreállítani – és épp ezekben az években született meg Kabard- és Balkárföld lovassport-hírneve. A peresztrojka idején viszont az állami támogatás elvesztésével a tenyésztés hanyatlott, a szelekciós munka gyakorlatilag leállt, vágtavizsgákat nem tartottak, és a pálya pusztult. ÚJJÁÉPÍTÉS 2006-BAN: a köztársaság elnöke, Arszen Basirovics Kanokov a SAJÁT alapjából 50 millió rubelt fektetett a felújításba, hogy példát mutasson a lehetséges mecénásoknak; a köztársaság lótulajdonosai – Daut Nalojev, Vlagyimir Szekrekov, Muhamed Kudalijev és mások – csatlakoztak. Ekkor épült a PATKÓ ALAKÚ istállóudvar, amelyet a Guinness Rekordok Könyve a „legnagyobb istálló” kategóriában vizsgált. A Gurjanov-féle 1939-es épület visszakapta eredeti arculatát, és a nézőtér is bővült. VERSENYZÉS: az adatlap szerint 2021-ben május 1-jén nyílt a vágtaidény, a futamok szombatonként voltak. A belépés a legtöbb versenynapon ingyenes, a legnagyobb rendezvények kivételével. A vágták mellett lovasbemutatókat is tartanak. MŰSZAKI ADAT NINCS: körhossz, célegyenes, talaj és irány egyaránt hiányzik az adatlapról. A képeken homokosnak tűnő pálya látszik, de fényképről talajt besorolni tippelés volna. Kapcsolat: cmh@cmh.ru, vagyis itt sincs saját e-mail-cím. | TULAJDONOSI SZABÁLY A SZAKÁGRÓL (2026-12-06): „Mivel ezek a pályák a hivatalos ügetős oldalon vannak, ezt ne mi döntsük el.” Ha egy pálya szerepel az AO Rosippodromy – az orosz ügetőszervezet – hivatalos hipodrom-nyilvántartásában, akkor a szakág kérdése NEM a mi döntésünk. Az, hogy egy adatlap szövege csak vágtát említ, önmagában nem ok arra, hogy a pályát kivegyük az ügető-nyilvántartásból. ENNEK ALAPJÁN A FENTI STÁTUSZJAVÍTÁSOM ÉRVÉNYTELEN: a pálya visszakerül `active`-ra. A vágtára vonatkozó megfigyelés fent MARAD, mert tény – csak nem olyan tény, ami a státuszt megalapozza. A pálya működése amúgy sem volt vitás: évente 29-30 hagyományos és mintegy 100 szponzordíj.","nameNative":"Нальчикский ипподром","nagyversenyekNative":["Большой Летний","ОКС","Большой нальчикский приз (Дерби)","Приз министерства сельского хозяйства","Приз Будённого","Кубок Эльбруса (Приз Сравнения)"],"operatorNameNative":"АО «Росипподромы»"},
        {"nagyversenyek":["Bolshoy Kurskiy priz (Derbi)","Priz \"Barsa\"","Kubok Gubernatora Kurskoy oblasti","Kubok AO \"Agrokompleks \"Mansurovo\""],"founded":1873,"trotSince":null,"length":1067,"finalStraight":null,"width":null,"surface":null,"direction":null,"ownSite":null,"org":"AO \"Rosippodromy\"","operatorName":"AO \"Rosippodromy\"","operatorSite":"https://www.cmh.ru/","status":"active","name":"Kurskiy ippodrom","slug":"kurskiy-ippodrom","city":"Kurszk","lat":51.646099,"lng":36.129897,"note":"HIVATALOS SZÖVETSÉGI ADATLAP (cmh.ru, AO Rosippodromy, 2026-12-06, a tulajdonos képernyőképeiről – a lap az index.php útvonalon van, amit a cmh.ru robots.txt-je tilt). EZZEL MIND A TIZENNYOLC OROSZ ADATLAP FELDOLGOZVA. ALAPÍTÁS 1873: a lap szerint a lóvizsgák kurszki története közel 150 éves, és az ELSŐ hipodrom itt 1873-ban épült. A MAI kurszki hipodrom a MAGISZTRALNAJA UTCÁBAN 1956-ban jelent meg – a tárolt koordináta ezé. Ugyanaz az eset, mint Szaratovnál és Uljanovszknál: az alapítás mező a pálya történetének kezdete, a koordináta a mai helyszíné. A KOORDINÁTA EZZEL HÁROM FORRÁSSAL ÁLL. A lap a Magisztralnaja utcát nevezi meg; a Google Places pontosan ezen a címen (Magisztralnaja utca 42.) hozza az objektumot, ráadásul az „AO Rossziszkije Ippodromy” megjelöléssel a nevében; az OpenStreetMap pontja pedig 31 MÉTERRE egyezik a Places-ével. A hivatalos lap, a Places és az OSM ugyanarra az utcára és helyre mutat – ez a tizennyolc közül az egyik legjobban alátámasztott pont. INTÉZMÉNYI ÚT: 1964-ben az OSZSZSZK Mezőgazdasági Minisztériumának rendeletére a hipodromot egyesítették a Kurszki Állami Ménessel (FGU GZK „Kurszkaja” hipodrommal). 1970-ig IDÉNYJELLEGŰ volt, utána tért át az egész éves működésre. 1973. SZEPTEMBER 19-én rendezték a pályán az első ügetőfutamokat – a lap így fogalmaz, ami a korábbi dátumokkal együtt olvasva valószínűleg az egész éves működésre átállás utáni első versenynapot jelenti. MÉRET ÉS LÉTESÍTMÉNY: a mai hipodrom 14 HEKTÁROS. A területén igazgatási épület áll, hozzá csatlakozó, 500 FÉRŐHELYES lelátóval. A futamokat az 1067 MÉTERES VERSENYPÁLYÁN rendezik – ez pontosan EGY VESZTA, és a sor LEGRÖVIDEBB versenypályája; a többi orosz versenypálya 1600 méter körül van. Van ezen kívül edzőpálya és díjugrató pálya, valamint három tágas istálló. STÁTUSZ UNKNOWN -> ACTIVE: a versenynapok rendje RÖGZÍTETT, a díjak kiosztásának naptári beosztása szerint. A futamok VASÁRNAPONKÉNT mennek, 12:00-s kezdéssel, és a lelátóra a belépés ingyenes. A FŐ DÍJAK: Nagy Kurszki Díj (Derbi), a „Barsz” díj, a Kurszki Terület Kormányzójának Kupája és az AO „Manszurovo Agrokomplexum” Kupája – ez utóbbi a sorban az egyetlen olyan nagydíj, amelyet nevesített mezőgazdasági vállalat ad. A versenyeken kívül a látogatók lovagolhatnak, szánkózhatnak vagy hintózhatnak magántulajdonban lévő lovakkal. AMI HIÁNYZIK: a talaj és az irány. Kapcsolat: cmh@cmh.ru.","nameNative":"Курский ипподром","nagyversenyekNative":["Большой Курский приз (Дерби)","Приз «Барса»","Кубок Губернатора Курской области","Кубок АО «Агрокомплекс «Мансурово»"],"operatorNameNative":"АО «Росипподромы»"},
        {"nagyversenyek":["Bolshoy Krasnoyarskiy priz (Derbi)","Priz \"Elity\"","Priz \"Barsa\"","Kubok Gubernatora kraya","Chempionat \"Molodezh Sibiri\""],"founded":1923,"trotSince":null,"length":null,"finalStraight":null,"width":null,"surface":"föld","direction":null,"ownSite":null,"org":"AO \"Rosippodromy\"","operatorName":"AO \"Rosippodromy\"","operatorSite":"https://www.cmh.ru/","status":"active","name":"Krasnoyarskiy ippodrom","slug":"krasnoyarskiy-ippodrom","city":"Krasznojarszk","lat":56.024118,"lng":92.897742,"note":"HIVATALOS SZÖVETSÉGI ADATLAP (cmh.ru, AO Rosippodromy, 2026-12-06, a tulajdonos képernyőképeiről – a lap az index.php útvonalon van, amit a cmh.ru robots.txt-je tilt). EDDIG EZ A LEGBŐSÉGESEBB MŰSZAKI ADATLAP az orosz sorban. ALAPÍTÁS: a lap szerint a szovjet hatalom alatti HIVATALOS megnyitás dátuma 1923. augusztus 19. – ez került a mezőbe. Versenyt viszont már korábban futottak ezen a helyen: 1897-ben vagy 1898-ban, és a krasznojarszki lapok első híre arról, hogy a városi duma telket jelölt ki hipodrom céljára, 1897 májusából való. A két dátum közül azért a hivatalosat tároljuk, mert a besorolás a szövetség dolga, nem a miénk. FOLYAMATOS MŰKÖDÉS: „С 1923 года и по сей день Красноярский ипподром остаётся действующим” – 1923 óta a mai napig működik. Itt edzenek és vizsgáznak a Krasznojarszki határterület vezető mezőgazdasági vállalatainak ÜGETŐI és vágtalovai. A 70-80-as években a város egyik kedvelt kirándulóhelye volt; a 2000-es évektől magántulajdonosok lovai is idejárnak más szibériai régiókból (Kemerovói terület, Altaji határterület, Hakaszföld, Bajkálontúl). MÉRET ÉS FELSZERELÉS: 18 hektár, 4 istálló 140 lóhellyel, karámokkal. KÉT PÁLYA: a VERSENYPÁLYA („призовая”) föld-homok keverék borítással, és a galopp-pálya tisztán homokkal. Van még díjugrató pálya és military-pálya. A lelátó nyári, nyitott, a hipodrom 1500 nézőt tud fogadni. Műszaki felszerelés: elektronikus időmérés, fotófinis-kamera, videofelvétel a nagy versenyekről, hangosbemondó. A TALAJ MEZŐ KÖZELÍTÉS, ÉS EZT ÉRDEMES TUDNI: az eredeti kifejezés „грунтово-песчаное покрытие”, vagyis FÖLD-HOMOK KEVERÉK. A szótárunkban nincs kevert kategória, ezért a „föld” került be – az alapanyag. Nem a homokot választottam, mert az ITT a MÁSIK, galopp-pálya borítása, és a kettőt összekeverni rosszabb volna. A KÖRHOSSZ HIÁNYZIK: a lap a területet, az istállókat és a lelátót részletezi, a kör hosszát nem közli. VERSENYZÉS: évente több mint 150 ügető- és hátasló vizsgázik itt, és több mint 1 300 000 rubel díjat osztanak ki. A versenyidény május közepétől október közepéig tart, ügető- és vágtafutamok szombatonként, 12:00-s kezdéssel. A BELÉPŐ MAGA A VERSENYPROGRAM, amit a bejáratnál lehet megvenni 100 rubelért. HASZNOS A JÖVŐRE NÉZVE: a programot HETENTE kiteszik az AO Rosippodromy oldalára a „Календарь” rovatba – ez állandó, ellenőrizhető forrás a későbbi státuszellenőrzésekhez. NAGY DÍJAK: a Nagy Szibériai Kör fődíjai (a határterület Kormányzójának Kupája, a Törvényhozó Gyűlés díja, a területi Mezőgazdasági Minisztérium díja, a Lótulajdonosok Kupája), valamint az idény hagyományos fődíjai – Nagy Krasznojarszki Díj (Derbi), az „Elit”, a „Barsz” és a „Kovboj” díj. 2007 óta évente rendezik a „Szibéria Ifjúsága” fiatal hajtó bajnokságot, amely selejtező: győztese a moszkvai ЦМИ-n futó „Oroszország Ifjúsága” bajnokságon indulhat. A SPORTÁGON TÚL: két sportosztály működik, évente a Krasznojarszki határterület Sportminisztériumának naptára szerinti versenyekkel, a területi Lovasszövetség támogatásával. Gyerekversenyek pónin és hobbilovakon – 2020-ban több mint száz gyerek indult. Óvodás- és iskoláskorúaknak rendszeresek a kirándulások lovaglással, 2017 óta pedig adaptív lovaglás (hippoterápia) is van fogyatékkal élőknek: havonta 30-40 fő, ebből 20 állandó látogató. Rendeztek itt pályás autóversenyt és fajtakutya-versenyt is. Kapcsolat: cmh@cmh.ru.","nameNative":"Красноярский ипподром","nagyversenyekNative":["Большой Красноярский приз (Дерби)","Приз «Элиты»","Приз «Барса»","Кубок Губернатора края","Чемпионат «Молодёжь Сибири»"],"operatorNameNative":"АО «Росипподромы»"},
        {"nagyversenyek":["Kubok Gubernatora Kurganskoy oblasti","Vserossiyskiy chempionat zhenshchin-naezdnits pamyati Marii Burdovoy","Chempionat po tipu i ekstereru orlovskoy rysistoy porody"],"founded":1911,"trotSince":null,"length":null,"finalStraight":null,"width":null,"surface":null,"direction":null,"ownSite":null,"org":"AO \"Rosippodromy\"","operatorName":"AO \"Rosippodromy\"","operatorSite":"https://www.cmh.ru/","status":"active","name":"Kurganskiy ippodrom","slug":"kurganskiy-ippodrom","city":"Kurgan","lat":55.389281,"lng":65.390196,"note":"HIVATALOS SZÖVETSÉGI ADATLAP (cmh.ru, AO Rosippodromy, 2026-12-06, a tulajdonos képernyőképeiről – a lap az index.php útvonalon van, amit a cmh.ru robots.txt-je tilt). A SOR LEGTISZTÁBBAN ÜGETŐ PÁLYÁJA: a mai működésnél a lap kizárólag ügetőről ír – „испытывается около 150 голов лошадей РЫСИСТЫХ пород” –, és mindhárom megnevezett nagyrendezvény ügető. Galoppot csak az 1911-es megnyitó kapcsán említ. Nalcsik után ez a másik véglet. ALAPÍTÁS 1911. AUGUSZTUS 21.: a lap kimondja, hogy ezen a napon kezdődött a hipodrom saját története. A Kurgani Lótenyésztést Támogató Társaság ünnepélyes megnyitóján, könyörgés és a lelátó felszentelése után tizenöt ló futott ügető- és vágtafutamokban, 250 rubeles összdíjazásért. Az első pályát magántenyésztők és lókedvelők hozták létre, még a forradalom előtti Oroszországban. A HÁBORÚ ALATT SEM ÁLLT LE A MUNKA – ez a sorban eddig egyedülálló. 1945-ben a Kavicska nevű orlovi ügetőkanca nyerte az Össz-szövetségi Derbit, az idény fő versenyét, amelyet az országban 1886 óta rendeznek. A pályán főként a Kurgani terület ménesein (Kurgani, Sadrinszki, Jurgamisi) született lovakat vizsgáztatták. 1967-ben David Mihaliscsev kurgani hajtó III. fokozatú oklevelet kapott a legendás Szemjon Bugyonnij, a versenyek főbírája kezéből; a X. Össz-szövetségi lovasversenyen aratott győzelmét a Vetrenij nevű orlovi ügetőménnel osztotta meg. KÖLTÖZÉS 1971-BEN: ekkor kezdődött az istállók építése Uval településen, és az állami ménes a hipodrommal a város zöldövezetébe került. A mai helyszín jól azonosított: a 2026-12-06-i felvitelkor a Google Places és az OpenStreetMap pontja mindössze 7 MÉTERRE volt egymástól – ez a tizenöt új orosz pálya közül a legpontosabb egyezés. A költözés tehát nem hagyott kettős nyomot a térképadatban, ellentétben Barnaullal. 1979-ben több mint 120 kilométeres lovas túraútvonal nyílt a területen; a kurgani hipodrom lovaival májustól szeptemberig jártak a Ketovói és Pritobolnijei járás festői helyein. INTÉZMÉNYI ÚT: 2000-től a „Kurganszkaja” állami ménes a hipodrommal szövetségi állami intézményi rangot kapott, és többször kitüntették kiállítási részvételért és magas osztályú lovak neveléséért. 2004-BEN OROSZORSZÁG LEGJOBB ORLOVI ÜGETŐ-TENYÉSZTŐJÉNEK ismerték el. 2006 óta tagja az „Oroszországi Ügetőtenyésztés Közössége” nonprofit partnerségnek. 2005 óta az Oroszországi FSZB Kurgani Határőr Intézetének hallgatói itt tanulnak lovagolni. 2014-ben, a „GZK Kurganszkaja hipodrommal” szövetségi intézmény felszámolása után a kurgani hipodrom bázisán szervezték meg az AO „Rosippodromy” kurgani regionális igazgatóságát. VERSENYZÉS MA: évente 10-20 versenynap, mintegy 150 ügetőfajtájú ló vizsgázik. A nyári idényben kéthetente van versenynap, télen az időjárás és a pálya állapota szerint; kezdés nyáron 12:00, télen 13:00, a belépés mindenkinek ingyenes. NAGYRENDEZVÉNYEK: a Kurgani Terület Kormányzójának Kupája (1997 óta), amelyet augusztusban, a Nagy Orlovi hagyományos díjak idején futnak kétéves orlovi ügetőknek; a Marija Burdova emlékére rendezett Összoroszországi Női Hajtóbajnokság (2009 óta); és az orlovi ügetőfajta típus- és küllembajnoksága (1997 óta), amit a Kormányzói Kupával együtt tartanak. MŰSZAKI ADAT NINCS: körhossz, célegyenes, talaj és irány egyaránt hiányzik az adatlapról. A területen a „Kurgani Rehabilitációs Központ” tart hippoterápiás foglalkozásokat; kirándulás előzetes egyeztetéssel lehetséges. Kapcsolat: cmh@cmh.ru.","nameNative":"Курганский ипподром","nagyversenyekNative":["Кубок Губернатора Курганской области","Всероссийский чемпионат женщин-наездниц памяти Марии Бурдовой","Чемпионат по типу и экстерьеру орловской рысистой породы"],"operatorNameNative":"АО «Росипподромы»"},
        {"founded":1935,"trotSince":null,"length":1609,"finalStraight":null,"width":null,"surface":null,"direction":null,"ownSite":null,"org":"AO \"Rosippodromy\"","operatorName":"AO \"Rosippodromy\"","operatorSite":"https://www.cmh.ru/","status":"inactive","name":"Salskiy ippodrom","slug":"salskiy-ippodrom","city":"Szalszk (Rosztovi terület)","lat":46.460297,"lng":41.560263,"note":"HIVATALOS SZÖVETSÉGI ADATLAP (cmh.ru, AO Rosippodromy, 2026-12-06, a tulajdonos képernyőképeiről – a lap az index.php útvonalon van, amit a cmh.ru robots.txt-je tilt). STÁTUSZ UNKNOWN -> INACTIVE (FELFÜGGESZTVE), ÉS EZ AZ ELSŐ OROSZ REKORD, AMELYET A SZÖVETSÉG MAGA MOND NEM MŰKÖDŐNEK. A lap záró mondata: „Сам ипподром как испытательный полигон в настоящее время не функционирует” – maga a hipodrom mint vizsgaterep jelenleg nem működik. A 2026-12-06-i szabály szerint ez a címke dokumentációt kíván, és itt a lehető legerősebb forrásból megvan: az üzemeltető saját adatlapjáról. NEM `closed`, MERT A LÉTESÍTMÉNY ÉL: a területen istállók, sportlovarda, karámok és kis szálloda működik, és a pálya melletti állami ménes (GZK) továbbra is tart fedezőméneket hátas- és FOGATOS fajtákból, amelyeket más lovas gazdaságoknak adnak fedeztetésre. Pontosan ugyanaz az eset, mint a civitanovai San Marone: a versenyzés állt le, a tenyésztés nem. ALAPÍTÁS 1935: ekkor lett a Szalszki Állami Tenyészcentrum az első a doni és angol-doni lovak tenyésztésében, és még ugyanabban az évben állandóan működő hipodrom létesült mellette. A FÉNYKOR 1970 ÉS 1991 KÖZÖTT volt: a szalszki hipodrom szolgáltatásait állandóan 19 farm és 2 ménes vette igénybe (a Zimovnyikovszkij és a Sz. M. Bugyonnijról elnevezett), és évente 200-350 ló vizsgázott itt. A SZOVJETUNIÓ FELBOMLÁSA UTÁN ezek a számok erősen visszaestek: 2012-ben MINDÖSSZE EGY versenynap volt a pályán. A 2000-es évek legismertebb itteni lova a Piligrim nevű angol telivér pej mén (2007-es születésű), aki 2011-ben 7. helyen végzett a rosztovi hipodrom egyik futamán. MÉRET ÉS PÁLYA: 39,9 hektár. A pálya hossza 1609 MÉTER – pontosan egy angol mérföld. A lap csak EZT az egy pályát adja meg, és „скаковая дорожка”, azaz vágtapálya néven nevezi; nincs külön versenypálya, amiből választani lehetne, ezért ez került a hossz mezőbe. Talajt nem közöl. AMIT A LAP AZT IS KIÍR, AMI NINCS – ahogy a barnauli adatlap: a kör EGYSZERŰ ÉS NEM KERÍTETT, a belső szegélyt gréderrel planírozzák, és NINCSENEK RAJTBOXOK. A start a starter zászlójelére történik, miután a mezőny felsorakozott. KOORDINÁTA: a Google Places és az OpenStreetMap pontja 158 méterre egyezik (2026-12-06-i összevetés). Kapcsolat: cmh@cmh.ru.","nameNative":"Сальский ипподром","operatorNameNative":"АО «Росипподромы»"},
        {"nagyversenyek":["Bolshoy Saratovskiy priz \"Derbi\"","Priz \"Barsa\"","Priz \"Elity\"","Priz \"Gibrida\"","Priz \"Piona\"","Kubok Gubernatora Saratovskoy oblasti","Kubok Mera"],"founded":1858,"trotSince":null,"length":null,"finalStraight":null,"width":null,"surface":null,"direction":null,"ownSite":null,"org":"AO \"Rosippodromy\"","operatorName":"AO \"Rosippodromy\"","operatorSite":"https://www.cmh.ru/","status":"active","name":"Saratovskiy ippodrom","slug":"saratovskiy-ippodrom","city":"Szaratov","lat":51.58291,"lng":45.98236,"note":"HIVATALOS SZÖVETSÉGI ADATLAP (cmh.ru, AO Rosippodromy, 2026-12-06, a tulajdonos képernyőképeiről – a lap az index.php útvonalon van, amit a cmh.ru robots.txt-je tilt). ALAPÍTÁS 1858. AUGUSZTUS 8., II. SÁNDOR CÁR RENDELETÉRE: ekkor jött létre a szaratovi „Lóverseny Kedvelőinek Társasága”, és a lap szerint ezzel kezdődik a helyi hipodrom története. Ezzel ez a MÁSODIK LEGRÉGEBBI pálya az orosz sorban – csak a moszkvai ЦМИ előzi meg (1834). NÉGYSZER KÖLTÖZÖTT, és ezt érdemes tudni, mert a tárolt koordináta csak az UTOLSÓ helyszínt jelöli: 1858-ban a mai Szaratov-2 állomás környékén rendezték be (a szomszédos utca innen kapta a Begovaja, azaz „Futó” nevet); 1889-ben a vasútállomás mellé került, ahol ma a Lokomotyiv stadion áll, és ott pályák, istállók, kiszolgálóhelyiségek és kis nézőtribün épült, valamint elindult a totalizátor; 1915-ben az 1. Dacsnaja körzetbe; 1926-ban vissza a vasútállomás mellé; végül 1958-ban, az alapítás századik évfordulójára a 3. Dacsnaja körzetbe, mintegy 30 hektárra – ez a mai hely. KÉT KÜLÖNÖS ADAT A FORRADALOM ÉVEIBŐL, amit a lap maga emel ki: a lázadó 1917-ben TIZENKÉT versenynapot tartottak (természetesen az október előtti időszakban), 1918-ban pedig – amikor kitört a polgárháború, az éhínség és a romlás – HARMINCEGYSZER rendeztek futamot, és augusztusban kiosztották a hipodrom 60. évfordulójára alapított nagy jubileumi díjat. A lap szerint mindkét „furcsa tény” a lovassport szívósságáról és gyakorlati „örökkévalóságáról” szól, bármilyen politikai események zajlottak is körülötte. MEGSZAKÍTÁSOK: 1919 és 1921 között a pálya nem működött, a futamok csak 1922-ben indultak újra. A Nagy Honvédő Háború kezdetétől 1943-ig szintén állt a munka – éppen a vasútállomás melletti fekvés miatt: a területen katonai rakományt tároltak, és légvédelmi üteg állt rajta. AZ 1958-AS JUBILEUMI NAP: bőséges versenyprogram, parádé, és több trojka teljes vágtában, igazi orosz prolotkába fogva, a kocsisok és utasaik régi orosz viseletben. A pálya utána három évig ideiglenes körülmények között működött; a SZABVÁNYOS VERSENYPÁLYA ferde profillal és dőlt kanyarokkal 1961-ben készült el, az első istállóval együtt, és az építkezés 1970-ig tartott. Az új körülmények között a lovak gyorsasága ugrásszerűen nőtt, és egymás után dőltek a rekordok. A MŰSZAKI MEZŐK MÉGIS ÜRESEK: a lap a „szabványos” jelzőn túl nem ad körhosszt, célegyenest és talajt. A „szabványos” szóból méretet következtetni tippelés volna. LÉTSZÁM 2008 KÖZEPÉN: hat edzőrészlegben 96 ÜGETŐ, és jelentősen nőtt a hátaslovak száma is (41 fő) vágtához, díjugratáshoz és díjlovagláshoz. STÁTUSZ UNKNOWN -> ACTIVE: „В настоящее время Саратовский ипподром регулярно проводит испытания лошадей” – jelenleg rendszeresen tart lóvizsgákat. Versenynap MINDEN SZOMBATON 12:00-tól, a belépés mindenkinek ingyenes. Az időjárás miatti szünet áprilisra, novemberre és decemberre esik. A pálya kirándulásokat szervez, és oktatókomplexum működik itt a Vavilovról elnevezett Szaratovi Állami Agráregyetem, valamint a mellette működő pénzügyi-technológiai főiskola hallgatóinak. KOORDINÁTA: a Google Places és az OpenStreetMap pontja 218 méterre egyezik (2026-12-06-i összevetés); a pálya az Ippodromnaja utcában fekszik, amely róla kapta a nevét. Kapcsolat: cmh@cmh.ru.","nameNative":"Саратовский ипподром","nagyversenyekNative":["Большой Саратовский приз «Дерби»","Приз «Барса»","Приз «Элиты»","Приз «Гибрида»","Приз «Пиона»","Кубок Губернатора Саратовской области","Кубок Мэра"],"operatorNameNative":"АО «Росипподромы»"},
        {"nagyversenyek":["Bolshoy Tambovskiy priz (Derbi)","Priz \"Gibrida\"","Priz \"Elity\"","Priz \"Piona\"","Priz \"Barsa\"","Priz \"Kovboya\"","Memorial Ya. I. Butovicha","Memorial grafa A. G. Orlova"],"founded":1837,"trotSince":null,"length":1600,"finalStraight":null,"width":null,"surface":null,"direction":null,"ownSite":null,"org":"AO \"Rosippodromy\"","operatorName":"AO \"Rosippodromy\"","operatorSite":"https://www.cmh.ru/","status":"active","name":"Tambovskiy ippodrom","slug":"tambovskiy-ippodrom","city":"Tambov","lat":52.7313482,"lng":41.4218373,"note":"HIVATALOS SZÖVETSÉGI ADATLAP (cmh.ru, AO Rosippodromy, 2026-12-06, a tulajdonos képernyőképeiről – a lap az index.php útvonalon van, amit a cmh.ru robots.txt-je tilt). VILÁGELSŐSÉG: a lap szerint a moszkvai „Коневодство и конный спорт” folyóirat 1887-es beszámolója alapján A VILÁGON ELŐSZÖR itt, a tambovi hipodromon valósítottak meg AUTOMATIKUS RAJTINDÍTÁST, Lanszkij tambovi lótenyésztő szerkezetével. ALAPÍTÁS 1837, ÉS EZZEL A MÁSODIK LEGRÉGEBBI AZ OROSZ SORBAN: a pálya létrejötte a Lóverseny Kedvelőinek Társasága 1837-es megalapításához kötődik, és még abban az év márciusában felépült a tagok pénzéből; a lap „Oroszország egyik legrégebbijének” nevezi. Nagyjából ekkor épültek a lovak tartására, vizsgáztatására és edzésére szolgáló istállók is. A tamboviak a hipodromot egyszerűen csak „бег”-nek, vagyis „futásnak” hívták. Csak a moszkvai ЦМИ előzi meg (1834); Szaratov 1858-cal a harmadik. HOSSZ 1600 M, 1869 ÓTA. A lap a PÁLYA hosszának változását közli: 1854-ben egy veszta (1067 m), 1869-ben másfél veszta (1600 m) volt. Későbbi változásról nem ír, ezért ez a legjobban alátámasztott érték. Fontos, hogy ez PÁLYAHOSSZ és nem versenytáv – az omszki adatlapon szereplő hasonló számok versenytávok voltak, azokat nem is vittem fel. 1876-ban a versenypályát a kor követelményei szerint átépítették. HULLÁMVÖLGYEK: 1841-ben mindössze négy versenynap volt 22 ügetővel és egy vonóerő-vizsgával; hasonló 1847-ben, amikor a Tambovi Lóverseny Kedvelőinek Társasága az induló lovak száma szerint a 36. helyen állt Oroszországban. A TAMBOVI TROJKÁK gyorsaságukról voltak híresek. Levéltári iratokból ismert a hipodrom megnyitóján rendezett első verseny győztes trojkájának összetétele is: az „Ezüst aranyozott cigarettatárca” díjat a Zakrasz rudas, valamint az Abrikosz és Pavlin oldalasló alkotta fogat nyerte. MA: a lap szerint a pálya aktívan fejlődik, az istállókban a LÉTSZÁM ELÉRI A 150-ET, köztük összoroszországi versenyek győztesei és rekorderei, valamint pónik a legkisebb látogatóknak. A TAMBOVI PÁLYA AZ ORSZÁG EGYIK LEGGYORSABBJA („одна из самых резвых в России”), ami lótulajdonosokat és vendégversenyzőket vonz az egész országból. 2020-ban itt rendezték az „Ügetőfutamok varázsa” ünnepet, amelynek DÍJALAPJA A TELJES FORRADALOM UTÁNI IDŐSZAK LEGNAGYOBBJA LETT AZ ORSZÁGBAN: több mint 8 millió rubel. STÁTUSZ UNKNOWN -> ACTIVE: a vizsgák EGÉSZ ÉVBEN mennek, vasárnaponként 12:00-tól; 2024. január 28-án a téli idényt a fő orlovi hagyományos díjak kiosztásával nyitották. A belépés többnyire ingyenes, a különleges és nagy rendezvényeken 200-500 rubel, öt év alatt ingyenes. Hétfő szünnap. A KOORDINÁTA TOVÁBBRA IS HIÁNYZIK, DE EGY MEGERŐSÍTÉS ELŐKERÜLT. Az adatlap címet nem ad, csak telefonszámot, tehát hivatalos címet nem lehet geokódolni. Az egyik fényképen viszont a lelátó fölötti molinón „…И ИППОДРОМ ИМ. С.М.БУДЕНН…” olvasható – a pálya tehát Bugyonnij nevét viseli, és PONTOSAN EZEN A NÉVEN hozza a Google Places az Ippodromnaja utca 5. szám alatti objektumot (237 értékeléssel). A NÉV tehát egyezik a hivatalos forrással; a HELY viszont továbbra is egyetlen forráson áll, mert az OpenStreetMapben a környéken nincs lóversenypálya-objektum, csak a pályáról elnevezett Ippodromnaja utca, és a legközelebbi sportcímkés elem egy park. A 2gis.ru-n talált tambovi tétel másik létesítmény (SSOR No. 3 sportiskola). A rekord tehát megvan, pötty nincs – de a következő próbálkozáshoz már a pontos név is ismert. SZOLGÁLTATÁSOK: ügetőfutamok és díjugrató versenyek, lovaglásoktatás, ló- és pónikocsikázás, gyógylovaglás, női egészséget célzó hippoterápia, kirándulások és profi fotózás, mesterkurzusok gyerekeknek és felnőtteknek, lóbérlés és -tartás, valamint bankettterem és irodahelyiség bérlése. MŰSZAKI ADAT, AMI HIÁNYZIK: talaj és irány. | KOORDINÁTA FELVÉVE 2026-12-06, A TULAJDONOSTÓL: 52,7313482 / 41,4218373. Ezzel a 692 rekord közül az UTOLSÓ koordináta nélküli pálya is a térképre került. A pont 47 MÉTERRE van a Google Places „Bugyonnijról elnevezett tambovi hipodrom” objektumától – vagyis a kézi adat és a Places ugyanazt a létesítményt jelöli, és a fenti névegyezéssel (a lelátó molinóján „…И ИППОДРОМ ИМ. С.М.БУДЕНН…”) együtt a hely immár alátámasztott. A projekt szabványa szerint a kézzel gyűjtött koordinátát nem bíráljuk felül geokódolóval. A korábbi fenntartás (egyetlen forrás, az OSM-ben nincs pályaobjektum) ezzel tárgytalan; az OSM-hiány megmarad, de már nem akadály.","nameNative":"Тамбовский ипподром","nagyversenyekNative":["Большой Тамбовский приз (Дерби)","Приз «Гибрида»","Приз «Элиты»","Приз «Пиона»","Приз «Барса»","Приз «Ковбоя»","Мемориал Я. И. Бутовича","Мемориал графа А. Г. Орлова"],"operatorNameNative":"АО «Росипподромы»"},
        {"founded":1871,"trotSince":null,"length":null,"finalStraight":null,"width":null,"surface":null,"direction":null,"ownSite":null,"org":"AO \"Rosippodromy\"","operatorName":"AO \"Rosippodromy\"","operatorSite":"https://www.cmh.ru/","status":"active","name":"Tyumenskiy ippodrom","slug":"tyumenskiy-ippodrom","city":"Tyumeny","lat":57.151418,"lng":65.503022,"note":"HIVATALOS SZÖVETSÉGI ADATLAP (cmh.ru, AO Rosippodromy, 2026-12-06, a tulajdonos képernyőképeiről – a lap az index.php útvonalon van, amit a cmh.ru robots.txt-je tilt). SZIBÉRIA, AZ URÁL ÉS A VOLGA-VIDÉK ELSŐ ÉS LEGRÉGEBBI HIPODROMJA – a lap szó szerint: „первый и старейший ипподром в Сибири, на Урале и в Поволжье”. EZ EGY KORÁBBI FENNTARTÁST ZÁR LE: a 2026-12-06-i felvitelkor ugyanezt a Google Places adatlapjáról vettem át, de másodlagos forrásként jelöltem és kimondtam, hogy a státuszt nem változtatja. A szövetség saját lapja most megerősíti, sőt a Volga-vidékre is kiterjeszti. ALAPÍTÁS 1871 JÚNIUSA: Alekszandr Pavlovics Rossosnih, a Tyumenyi Lótenyésztő Társaság alelnöke és Sztyepan Ivanovics Kolokolnyikov pénztáros alapította, tyumenyi kereskedők – Kolokolnyikov, Kolmakov, Kolmogorov, Rossosnih és Vardoner német kereskedő – pénzéből. A HELY AZÓTA VÁLTOZATLAN: a városi duma a társaság kérelmére 9 hektárt jelölt ki a Gorogyiscsén, „ahol a tyumenyi hipodrom a mai napig található”. Ez a sorban ritka – Barnaul, Kurgan, Ramenszkoje, Szaratov és Nyizsnyij Novgorod mind költözött. A Places és az OpenStreetMap pontja 31 méterre egyezik, amit a folyamatos helyszín meg is magyaráz. A KEZDETEKBEN kizárólag ORLOVI fajtájú lovakkal futottak. Ügető- és vágtaversenyt minden vasárnap rendeztek, és nagyon népszerűek voltak a városiak körében: versenynaponként két ügetőfutam ment, egyenként akár húsz lóval. MEGSZAKÍTÁS: 1919-ben a polgárháború miatt bezárt, versenyzés nem volt; a szovjet hatalom alatt 1921 júliusában nyitották újra, a Tyumenyi Kormányzósági Lótenyésztés-javító Társaság bizottságának kezdeményezésére. 1984-re a faépületek alkalmatlanná váltak a lovak tartására és vizsgáztatására; az 1984–1990-es felújítás FORDULÓPONT volt: két új istálló, lelátós pavilon, karámok, díjlovagló- és díjugrató pálya, fedett lovarda, szilárd burkolatú utak és bejárók, valamint a kor követelményeinek megfelelő versenypálya épült. 2017 és 2019 között a lelátós pavilont felújították, a bírói helyiség visszakerült eredeti helyére, a pályát ÚJRAMÉRTÉK, a jelzőoszlopokat és táblákat áthelyezték, és új karámok épültek. SORRENTO SÍRJA – A SOR LEGKÜLÖNÖSEBB ADATA. 2008-ban itt temették el a híres ügetőt, Sorrentót. A lap szerint a forradalom előtti Oroszországban és a Szovjetunióban az ügetősport egész történetében nem volt hozzá fogható ló: 61 indulásból 45 győzelem, össznyereménye több mint 250 ezer dollár. ÁLLVA temették el, a tyumenyi pálya körének KÖZEPÉN; 2008-ban emlékművet állítottak a sírjára, a mellszobrot 2018-ban restaurálták, és ma is a pályán áll. A nevét viselő díjat MINDEN orosz hipodromon futják 2400 méteren, idősebb versenyfajtájú mének számára – ezért NEM vettem fel a kiemelt versenyek közé: az országos díj, nem tyumenyi. 2021-BEN ÜNNEPELTE A 150. ÉVFORDULÓJÁT. A pályán két versenyrészleg, egy bérletrészleg, a területi olimpiai utánpótlás-sportiskola, lovasfelszerelés-bolt és étterem működik. Rendszeresen futnak hagyományos és névre szóló díjak, és új pályacsúcsok, valamint ÖSSZOROSZORSZÁGI REKORDOK is születnek. STÁTUSZ UNKNOWN -> ACTIVE: a futamok jóváhagyott versenynaptár szerint, HAVONTA KÉTSZER, vasárnaponként mennek. A téli idény januártól márciusig, a nyári májustól októberig tart; a vizsgák 13:00-kor kezdődnek, a belépés mindenkinek ingyenes. Versenynapon külön díjért lovagolni és pónikocsikázni is lehet, és nyitva a vendéglő, valamint a lovasfelszerelés- és ajándékbolt. MŰSZAKI ADAT NINCS: körhossz, talaj és irány hiányzik. A 2017–2019-es felújításkor újramérték a pályát, de számot a lap nem közöl. Kapcsolat: cmh@cmh.ru.","nameNative":"Тюменский ипподром","operatorNameNative":"АО «Росипподромы»"},
        {"nagyversenyek":["Bolshoy Ulyanovskiy priz","Novogodniy priz","Priz pamyati V. O. Vitta","Priz imeni Prilepskogo konnogo zavoda","Pervomayskiy priz","Priz \"Barsa\"","Priz \"Piona\"","Kubok Konevladeltsev"],"founded":1853,"trotSince":null,"length":1600,"finalStraight":null,"width":null,"surface":"föld","direction":null,"ownSite":null,"org":"AO \"Rosippodromy\"","operatorName":"AO \"Rosippodromy\"","operatorSite":"https://www.cmh.ru/","status":"active","name":"Ulyanovskiy ippodrom","slug":"ulyanovskiy-ippodrom","city":"Uljanovszk","lat":54.361042,"lng":48.359369,"note":"HIVATALOS SZÖVETSÉGI ADATLAP (cmh.ru, AO Rosippodromy, 2026-12-06, a tulajdonos képernyőképeiről – a lap az index.php útvonalon van, amit a cmh.ru robots.txt-je tilt). EZ AZ ELSŐ OROSZ ADATLAP, AMELY MINDHÁROM PÁLYÁT MÉRETTEL ÉS TALAJJAL MEGADJA: 1. VERSENYPÁLYA feketeföld borítással, 1600 m; 2. munkapálya homokkal, 1068 m; 3. lépőpálya feketeföld borítással, 800 m. Eddig minden orosz lapnál vagy a hossz, vagy a talaj, vagy mindkettő hiányzott. A tárolt hossz és talaj a VERSENYPÁLYÁÉ; a „черноземная” feketeföld a szótárunk „föld” kategóriájába tartozik. AZ ALAPÍTÁS ÉVE ÍTÉLET KÉRDÉSE, EZÉRT TÉTELESEN: a lap NÉGY dátumot ad. 1844 – zemsztvói istálló működött Szimbirszkben; 1852 – megalakult a „Szimbirszki Lóverseny Kedvelőinek Társasága”; 1853. JANUÁR 22. – ennek kezdeményezésére lezajlott AZ ELSŐ HIVATALOS FUTAM a szimbirszki hipodromon, a városhatáron kívül; 1898 – létrejött a Ménesistálló, amely az 1844-es zemsztvói istálló folytatása volt, és amellyel a lap szerint „a fejlődés története kezdődik”. A MEZŐBE 1853 KERÜLT, mert az adatbázisban ez a mező a PÁLYÁÉ, és a lap szerint a pályán 1853-ban már hivatalos futam ment. Az 1898-as dátum az ISTÁLLÓÉ, nem a pályáé – azt beírni azt állítaná, hogy a pálya fiatalabb a saját dokumentált első futamánál. Ugyanazt az elvet követi, mint Kurgan (1911, első futam) és Tambov (1837, a pálya felépülése). A másik három évszám itt marad, tehát a döntés visszakereshető. KÖLTÖZÉS 1948-BAN: ekkor helyezték át a pályát a város ÉSZAKI részébe, 30 hektárra. A területen három versenypálya, termelő- és állattartó épületek, valamint lakótelep kapott helyet; a versenypálya már akkor is 1600 méteres volt, az istállók 200 lóra méretezve. Ez magyarázza a felvitelkori koordináta-bizonytalanságot is: a Places és az OpenStreetMap pontja 544 méterre tért el egymástól – a tizenöt új orosz pálya közül a legnagyobb eltérés –, és akkor azért fogadtam el az OSM-ét, mert az objektum neve kiírva „Ульяновский ипподром”. A városon belüli áthelyezés és a 30 hektáros terület ezt alátámasztja. 1976. SZEPTEMBER 5-én épült meg a lelátó, az igazgatási épülettel egybeépítve. STÁTUSZ UNKNOWN -> ACTIVE: a lap szerint rendszeresen tartanak lóvizsgákat télen és nyáron is, SZOMBATONKÉNT 13:00-tól, mindenki számára szabad belépéssel. A versenyeken kívül lovassport-iskola működik, és kirándulásokat is szerveznek. HAGYOMÁNYOS DÍJAK: Újévi díj, V. O. Vitt emlékdíja, a Prilepi Ménes díja, Május elsejei díj, a „Barsz”, „Pion”, „Gibrid” és „Pavlin” díj, a Nagy Uljanovszki Díj és a Lótulajdonosok Kupája. AMI HIÁNYZIK: az irány. Kapcsolat: cmh@cmh.ru.","nameNative":"Ульяновский ипподром","nagyversenyekNative":["Большой Ульяновский приз","Новогодний приз","Приз памяти В. О. Витта","Приз имени Прилепского конного завода","Первомайский приз","Приз «Барса»","Приз «Пиона»","Кубок Коневладельцев"],"operatorNameNative":"АО «Росипподромы»"},
        {"nagyversenyek":["Derbi","Bolshoy priz dlya kobyl \"Oks\"","Bolshoy letniy priz","Bolshoy priz Pervoy korony","Priz Ministerstva selskogo khozyaystva","Kubok Glavy Respubliki Kalmykiya"],"founded":null,"trotSince":null,"length":1600,"finalStraight":null,"width":16,"surface":"homok","direction":null,"ownSite":null,"org":"AO \"Rosippodromy\"","operatorName":"AO \"Rosippodromy\"","operatorSite":"https://www.cmh.ru/","status":"active","name":"Elistinskiy ippodrom","slug":"elistinskiy-ippodrom","city":"Elista (Kalmükföld)","lat":46.322119,"lng":44.243775,"note":"HIVATALOS SZÖVETSÉGI ADATLAP (cmh.ru, AO Rosippodromy, 2026-12-06, a tulajdonos képernyőképeiről – a lap az index.php útvonalon van, amit a cmh.ru robots.txt-je tilt). EZ A SOR LEGRÉSZLETESEBB MŰSZAKI LEÍRÁSA – még az uljanovszkinál is bővebb, mert SZÉLESSÉGET is ad. A versenykör 1600 m hosszú és 16 m széles, borítása HOMOK, egynemű; a munkapálya 1200 m hosszú, 7 m széles, dőlt kanyarokkal. A versenypálya szélét MŰANYAG CSŐ szegélyezi, és oszlopok jelölik az 500, 1000, 1200, 1400, 1600, 1800 és 2400 méteres távokat; a rajt és a cél helyét szintén oszlop jelzi. A tárolt hossz, szélesség és talaj a VERSENYKÖRÉ. LÉTESÍTMÉNY: a pálya a város ÉSZAKNYUGATI részén, 34 hektáron fekszik, a 7-es és 11-es busszal érhető el. Van szálloda, lelátó, igazgatási épület, lovarda jellegű kiállítási csarnok, mérlegelő, paddock, nyári boxok, karámok, magtárak és 3 istálló 145 lóhellyel; beléptetőrendszer működik. RAJTBOXOK TÍZ LÓRA. A lelátó 808 négyzetméteres, kétszintes, 2000 ülőhellyel, műanyag székekkel és VIP-páhollyal; fölötte a bírói helyiség. ALAPÍTÁSI ÉV NINCS AZ ADATLAPON, ÉS NEM TALÁLOK KI EGYET. A lap annyit mond, hogy a pálya a Kalmük Állami Ménes bázisán jött létre, azzal a céllal, hogy a köztársaságban akkor elterjedt doni és bugyonnij fajtájú lovakat vizsgáztassák – de a gyenge infrastruktúra és a szakemberhiány miatt 1983-IG CSAK NAGY ÜNNEPEK alkalmával használták. 1983 tehát az első teljes versenyidény éve, nem az alapításé; a pálya korábban is létezett. Az `founded` mező ezért üresen marad. 1983-ban mintegy 300 ló vizsgázott itt évente. 1992 és 1994 között az ország legjobb méneseinek AHALTEKE lovai is indultak az elisztai vágtákon. 2008-ban a pályát felújították. EGY MINTA MEGERŐSÍTÉSE: a 2026-12-06-i felvitelkor feltűnt, hogy a szövetség naptármenüjében NALCSIKNAK és ELISZTÁNAK van saját, külön menetrendje a „рысистые” (ügető) naptár MELLETT. Nalcsiknál ma kiderült, hogy ott hátasfajták vizsgái folynak; Elisztánál a lap ugyanezt mondja – „испытания лошадей ВЕРХОВЫХ пород” –, és a felsorolt díjak is vágtaklasszisok (Oaks, Derbi, Első Korona). A külön naptár tehát SZAKÁG-ELKÜLÖNÍTÉS, nem kiemelés. Ez megerősíti a nalcsiki helyreigazítás okfejtését. A STÁTUSZT EZ NEM BEFOLYÁSOLJA. A 2026-12-06-i tulajdonosi szabály szerint a szakág kérdése nem a mi döntésünk, a pálya pedig bizonyítottan működik: évente tartanak lóvizsgákat, és a lap hat nagydíjat nevez meg. STÁTUSZ UNKNOWN -> ACTIVE. FENNTARTÁS A NÉZŐKRŐL: a lap szerint 2020 óta a mai napig meghosszabbított önelszigetelési rend van érvényben Kalmükföldön, ezért MINDEN lovasrendezvény ZÁRT FORMÁBAN, NÉZŐK NÉLKÜL zajlik. Ez a versenyzés tényét nem érinti, a látogathatóságot viszont igen – aki ide tervez utazni, ezt nézze meg előre. A versenyeken kívül a területen a köztársasági lovassport-iskola működik, ahol több mint ötven gyerek sportol, és hippoterápiás foglalkozásokat is tartanak. AMI HIÁNYZIK: az alapítás éve és az irány. KOORDINÁTA: a Google Places és az OpenStreetMap pontja 208 méterre egyezik (2026-12-06-i összevetés), és a lap szerinti északnyugati fekvés is ezt támasztja alá. Kapcsolat: cmh@cmh.ru.","nameNative":"Элистинский ипподром","nagyversenyekNative":["Дерби","Большой приз для кобыл «Окс»","Большой летний приз","Большой приз Первой короны","Приз Министерства сельского хозяйства","Кубок Главы Республики Калмыкия"],"operatorNameNative":"АО «Росипподромы»"},
        {"founded":null,"trotSince":null,"length":null,"finalStraight":null,"width":null,"surface":null,"direction":null,"ownSite":null,"org":"AO \"Rosippodromy\"","operatorName":"AO \"Rosippodromy\"","operatorSite":"https://www.cmh.ru/","status":"active","name":"Rostovskiy ippodrom","slug":"rostovskiy-ippodrom","city":"Rosztov-na-Donu","lat":47.236342,"lng":39.723602,"note":"HIVATALOS SZÖVETSÉGI ADATLAP (cmh.ru, AO Rosippodromy, 2026-12-06, a tulajdonos képernyőképéről – a lap az index.php útvonalon van, amit a cmh.ru robots.txt-je tilt). A LEGRÖVIDEBB LAP A TIZENNYOLCBÓL, ÉS EZ ÖNMAGÁBAN INFORMÁCIÓ: nincs rajta történeti fejezet, mert a pálya MOST csatlakozott a társasághoz. A PONTOS DÁTUM: „Распоряжением Росимущества от 10 сентября 2026 года Ростовский ипподром передан в управление АО «Росипподромы»” – a szövetségi vagyonkezelő (Roszimuscsesztvo) 2026. SZEPTEMBER 10-i rendelkezésével került a pálya az AO Rosippodromy kezelésébe. EZ HÁROM KORÁBBI KÉRDÉST ZÁR LE. EGY: megmagyarázza, miért Rosztové a LEGMAGASABB menüazonosító (id=59867) a szövetség hipodrom-listájában – ez a legfrissebb felvétel a nyilvántartásba. A 2026-12-06-i felvitelkor ezt még csak sejtettem, most bizonyított. KETTŐ: megerősíti és datálja a 161.ru 2026-09-14-i tudósítását, amely szerint a pálya hosszú szünet után újraindult, a Kormányzói Kupát a Shtab-Oficer nevű telivér nyerte, és a létesítményt állami tulajdonba vették, miután egy lakóparképítési terv fenyegette. A két dátum egymásba ér: szeptember 10-én a vagyonkezelői rendelkezés, szeptember 14-én a sajtóbeszámoló a versenynapról. HÁROM: véglegesen elintézi az OpenStreetMap „бывший Ростовский Ипподром”, azaz EGYKORI rosztovi hipodrom címkéjét – az elavult, nem a pálya szűnt meg. A koordináta egyébként 36 méterre egyezik a Google Places pontjával. A FŐ TEVÉKENYSÉG a lap szerint a lóvizsgák lebonyolítása: évente akár ÖTSZÁZ félvér és telivér ló vizsgázik a vágtapályán, köztük doni és bugyonnij fajtájúak – a Don-vidékhez történetileg kötődő hagyományos fajták. A STÁTUSZ ACTIVE, a 2026-12-06-i tulajdonosi szabály szerint: a pálya szerepel az AO Rosippodromy – az orosz ügetőszervezet – hivatalos nyilvántartásában, tehát a szakág kérdése nem a mi döntésünk. A dokumentált versenyzés itt vágta; ügetőfutamról a lap sem ír. MŰSZAKI ADAT NINCS: körhossz, célegyenes, talaj, irány és alapítási év egyaránt hiányzik – a lap rövidsége miatt ez a legszűkösebb adatlap a sorban. Minden kérdésben az AO Rosippodromyhoz irányít. Kapcsolat: cmh@cmh.ru.","nameNative":"Ростовский ипподром","operatorNameNative":"АО «Росипподромы»"},
    ],
    ARG: [
        {"name":"Hipódromo Dr. Hernán Ayerza","slug":"hipodromo-dr-hernan-ayerza","city":"Hurlingham (Buenos Aires)","region":"Buenos Aires","lat":-34.5743724,"lng":-58.6316296,"founded":1890,"status":"active","length":null,"finalStraight":null,"direction":"left","surface":null,"org":"Asociación Argentina de Trote (A.T.A.)","ownSite":null,"operatorSite":"https://trote.com.ar/","operatorName":"Federación Argentina de Trote (F.A.T.)","note":"AZ ARGENTIN ÜGETŐSPORT KÖZPONTJA, beszélt nevén \"Monumental del Trote\". Cím: Avenida Combate de Pavón 1799, Hurlingham és Tres de Febrero partido határán, a Camino Parque del Buen Aire közelében, percekre a fővárostól (CABA). ALAPÍTÁS: a founded 1890, két egymást erősítő forrásból – a szövetségi pályalap idéz egy 1890. július 6-i La Prensa-cikket a \"Hurlingham állomás melletti\" hipodrom versenyeiről, a Diario Anticipos pedig 2020-ban \"130 év történetként\" írta meg a pályát, ami ugyanerre az évre vezet. 1957-re kb. 21 naponként volt ügetőverseny. HIVATALOS ELISMERÉS: Buenos Aires tartomány törvénye (a 13.253-as törvény módosítása, Boletín Oficial 2026. 10. 21.) öt pályát mond ki hivatalos ügetőpályának – Hurlingham, Navarro, Chivilcoy, Pehuajó, Lincoln. A törvény kimondja, hogy ez NEM jelent automatikus működési engedélyt: a kategóriában való működés a tartományi hatóság habilitációs követelményeihez kötött. ORSZÁGOS KERET RÉSZLETESEN (Reglamento General de la F.A.T. 2024): 40. cikk – a pályát a Gran Premio Nacional előtt 45 nappal a Comisión Veedora y Evaluadora hagyja jóvá; a szélesség engedje legalább NYOLC sulky egy vonalban való felállását; a kanyarok legyenek bővek és szimmetrikusak, megtartva a célegyenes szélességét; a felület jól tömörített és elegyengetett; a belső terület gyommentes, rövid gyeppel vagy sima talajjal; a méter- és rajtjelzések jól láthatók; a közönség felé palánk vagy kerítés. 128. cikk: indulónként 2,10 m front. 103. cikk: az első sorban legfeljebb nyolc ló. 30. cikk: rajt mozgó barrierrel (egy vagy több vonalban), állóhelyzetből vagy gumiszalaggal; a klasszikusok (23. cikk) mozgó barrierrel, egy vonalban. HOSSZ NINCS: a szövetségi rekordjegyzékben szereplő 1100, 1700 és 2300 m VERSENYTÁV, nem körhossz – a jegyzék távonként áll, nem pályánként. KOORDINÁTA HIÁNYZIK, ezért a pálya egyelőre nem jelenik meg a földgömbön; a cím ismert, műholdas megkeresés kell. Forrás: trote.com.ar/hurlingham + Reglamento General de la F.A.T. 2024 (PDF) + Records Nacionales de Pista (PDF) + 25 Digital (2026-10-21) + Diario Anticipos (2020-09-17), 2026-11 | KOORDINÁTA (2026-11-23): Google Places: „Hernán Ayerza Racetrack”, B1686 Hurlingham, Buenos Aires. A látogatói vélemények kifejezetten SULKY-versenyt említenek, ami megerősíti, hogy ügetőpálya."},
        {"name":"Hipódromo de Navarro","slug":"hipodromo-de-navarro","city":"Navarro (Buenos Aires)","region":"Buenos Aires","lat":-35.018872,"lng":-59.280497,"founded":2019,"status":"active","length":1020,"finalStraight":280,"direction":"left","surface":null,"org":"Asociación Civil Trote Navarrense","ownSite":null,"operatorSite":"https://trote.com.ar/","operatorName":"Federación Argentina de Trote (F.A.T.)","note":"MŰSZAKI ADAT A SZÖVETSÉGI PÁLYALAPRÓL: a pálya 1020 m, a célegyenes 280 m. A pálya önkormányzati földön épült, egy több intézménnyel megosztott sportterületen. A FOUNDED A MAI PÁLYA ÁTADÁSA: 2019. szeptember 8. Ez NEM a navarrói ügetősport kezdete – a szövetségi rekordjegyzék szerint az országos 3100 m-es rekord 1990. április 9-én itt született, tehát korábban is volt Navarróban versenypálya. A kettő viszonyát egyik forrás sem tisztázza. HIVATALOSAN ELISMERT PÁLYA: Buenos Aires tartomány törvénye (13.253 mód., Boletín Oficial 2026. 10. 21.) öt hivatalos ügetőpályája közül az egyik. KOORDINÁTA: a szövetségi pályalapon megadott \"XPJ9+FR\" plus code-ból visszaállítva (Open Location Code, Navarro referenciapont) – kb. 14 m pontosság, a település középpontjától kb. 1,9 km-re délre. A dekódolót önteszttel ellenőriztem (8FVC2222+22 → 47,0000 / 8,0000). Helyben a versenyt \"carrera de carritos\" néven ismerik. ORSZÁGOS KERET: a Federación Argentina de Trote (F.A.T., 1984. 08. 10.) 11 tagpályát tart négy régióban. AZ IRÁNYT A SZÖVETSÉGI SZABÁLYKÖNYV NEM MONDJA KI (Reglamento General de la F.A.T. 2024), ezért a direction üres – a 146. cikk csak annyit rögzít, hogy a bemelegítés a versenyiránnyal egyezően a belső, azzal szemben a külső sávokban történik. A TALAJ anyagát sem nevezi meg: a 40. cikk csak \"buena compactación y nivelación\"-t ír elő, ezért a surface üres, nem tippelt érték. Forrás: trote.com.ar/navarro + Records Nacionales de Pista (PDF) + 25 Digital (2026-10-21), 2026-11"},
        {"name":"Hipódromo de Chivilcoy","slug":"hipodromo-de-chivilcoy","city":"Chivilcoy (Buenos Aires)","region":"Buenos Aires","lat":-34.9307537,"lng":-59.9979476,"founded":null,"status":"active","length":1400,"finalStraight":null,"direction":"left","surface":null,"org":"Asociación Chivilcoyana de Trote","ownSite":null,"operatorSite":"https://trote.com.ar/","operatorName":"Federación Argentina de Trote (F.A.T.)","note":"A SPORT MÁSODIK KÖZPONTJA, beszélt nevén \"Catedral del Trote\". HOSSZ: 1400 m \"de disco a disco\" (szövetségi pályalap). Versenytávok 1500, 1609, 1700, 2300 és 2400 m. EGY ELLENTMONDÁS RÖGZÍTVE: a pályalap szerint KILENC ló állhat egy vonalban, miközben a szövetségi szabálykönyv 103. cikke az első sorban legfeljebb NYOLC lovat engedélyez. Lehet, hogy a pálya fizikai szélességéről van szó, nem engedélyezett rajtlétszámról – a források nem oldják fel. FEKVÉS: kb. 160 km-re a fővárostól (CABA) nyugatra, az 5-es főút (Ruta Nacional 5) és a 30-as, 51-es tartományi utak találkozásánál. A kapcsolati adatokban \"Asociación Hípica Chivilcoy\" is szerepel szervezőként. HIVATALOSAN ELISMERT PÁLYA: Buenos Aires tartomány törvénye (13.253 mód., Boletín Oficial 2026. 10. 21.). ELLENŐRZÉSRE VÁR: a helyi sajtó 2026 februárjában arról írt, hogy a gazdasági válság kérdésessé teszi a chivilcoyi ügetősport folytatását – a cikket nem tudtam megnyitni, ezért a tartalmát nem állítom, de a tartományi törvény nyolc hónappal KÉSŐBBI, és hivatalos pályaként ismeri el. A status ezért active. KOORDINÁTA HIÁNYZIK, a pálya egyelőre nem jelenik meg a földgömbön. ORSZÁGOS KERET: a Federación Argentina de Trote (F.A.T., 1984. 08. 10.) 11 tagpályát tart négy régióban. AZ IRÁNYT A SZÖVETSÉGI SZABÁLYKÖNYV NEM MONDJA KI (Reglamento General de la F.A.T. 2024), ezért a direction üres – a 146. cikk csak annyit rögzít, hogy a bemelegítés a versenyiránnyal egyezően a belső, azzal szemben a külső sávokban történik. A TALAJ anyagát sem nevezi meg: a 40. cikk csak \"buena compactación y nivelación\"-t ír elő, ezért a surface üres, nem tippelt érték. Forrás: trote.com.ar/chivilcoy + Reglamento General de la F.A.T. 2024 (PDF) + 25 Digital (2026-10-21), 2026-11 | KOORDINÁTA (2026-11-23): Google Places, az RN5 mellett. KÉT FÜGGETLEN FORRÁS EGYEZIK: a geokódoló pipeline Nominatim-találata (-34.93143, -60.00097) 280 méteren belül ugyanide mutat."},
        {"name":"Hipódromo Julio Rodríguez","slug":"hipodromo-julio-rodriguez","city":"Pehuajó (Buenos Aires)","region":"Buenos Aires","lat":-35.8282245,"lng":-61.9057667,"founded":1990,"status":"active","length":null,"finalStraight":null,"direction":"left","surface":null,"org":"Asociación de Trote Pehuajense","ownSite":null,"operatorSite":"https://trote.com.ar/","operatorName":"Federación Argentina de Trote (F.A.T.)","note":"A pálya JULIO RODRÍGUEZ nevét viseli. ELŐZMÉNY ÉS ÚJRAÉPÍTÉS: az első pehuajói hipodrom 1986 elején nyílt, de az 1987-es árvíz elmosta; a mai pályát 1990. május 25-én adták át – ez a founded. HIVATALOSAN ELISMERT PÁLYA: Buenos Aires tartomány törvénye (13.253 mód., Boletín Oficial 2026. 10. 21.) öt hivatalos ügetőpályája közül az egyik. HOSSZ NINCS: a rekordjegyzék 1550 és 2000 m-es adatai VERSENYTÁVOK. KOORDINÁTA HIÁNYZIK. ORSZÁGOS KERET: a Federación Argentina de Trote (F.A.T., 1984. 08. 10.) 11 tagpályát tart négy régióban. AZ IRÁNYT A SZÖVETSÉGI SZABÁLYKÖNYV NEM MONDJA KI (Reglamento General de la F.A.T. 2024), ezért a direction üres – a 146. cikk csak annyit rögzít, hogy a bemelegítés a versenyiránnyal egyezően a belső, azzal szemben a külső sávokban történik. A TALAJ anyagát sem nevezi meg: a 40. cikk csak \"buena compactación y nivelación\"-t ír elő, ezért a surface üres, nem tippelt érték. Forrás: trote.com.ar/pehuajo + Records Nacionales de Pista (PDF) + 25 Digital (2026-10-21), 2026-11 | KOORDINÁTA (2026-11-23): Google Places. A Google „Hipódromo de Pehuajó” néven ismeri, a mi nevünk a hivatalos elnevezés; Pehuajóban ez az egyetlen pálya, és a Google is versenypályaként (race_course) tartja nyilván."},
        {"name":"Hipódromo de Lincoln","slug":"hipodromo-de-lincoln","city":"Lincoln (Buenos Aires)","region":"Buenos Aires","lat":-34.8580048,"lng":-61.5458425,"founded":null,"status":"active","length":null,"finalStraight":null,"direction":"left","surface":null,"org":null,"ownSite":null,"operatorSite":"https://trote.com.ar/","operatorName":"Federación Argentina de Trote (F.A.T.)","note":"A NÉV NEM MEGERŐSÍTETT. A szövetségi pályalap csak \"Hip. Lincoln\"-t ír; a kapcsolati e-mail (hipodromomunicipaldelincoln@hotmail.com) önkormányzati üzemeltetésre utal, a beágyazott térkép a Club Atlético El Linqueño telephelyére mutat, a lincolni önkormányzat oldalának egyik címe pedig \"hipódromo del Parque\" alakot használ a Gran Premio Nacional de Yeguas kapcsán – ezt a lap tartalma nem erősítette meg, ezért a név a semleges \"Hipódromo de Lincoln\", az org pedig üres. ELLENŐRZÉSRE VÁR. HIVATALOSAN ELISMERT PÁLYA: Buenos Aires tartomány törvénye (13.253 mód., Boletín Oficial 2026. 10. 21.) öt hivatalos ügetőpályája közül az egyik. A szövetségi rekordjegyzékben Lincoln a legtöbb országos rekord helyszíne (700, 750, 800 és 2250 m) – ezek VERSENYTÁVOK, nem körhossz. KOORDINÁTA HIÁNYZIK. ORSZÁGOS KERET: a Federación Argentina de Trote (F.A.T., 1984. 08. 10.) 11 tagpályát tart négy régióban. AZ IRÁNYT A SZÖVETSÉGI SZABÁLYKÖNYV NEM MONDJA KI (Reglamento General de la F.A.T. 2024), ezért a direction üres – a 146. cikk csak annyit rögzít, hogy a bemelegítés a versenyiránnyal egyezően a belső, azzal szemben a külső sávokban történik. A TALAJ anyagát sem nevezi meg: a 40. cikk csak \"buena compactación y nivelación\"-t ír elő, ezért a surface üres, nem tippelt érték. Forrás: trote.com.ar/lincoln + Records Nacionales de Pista (PDF) + 25 Digital (2026-10-21), 2026-11 | KOORDINÁTA (2026-11-23): Google Places, versenypályaként (race_course) nyilvántartva."},
        {"name":"Hipódromo de Pilar","slug":"hipodromo-de-pilar-cordoba","city":"Pilar (Córdoba)","region":"Córdoba","lat":-31.6947634,"lng":-63.8857713,"founded":1943,"status":"active","length":1029,"finalStraight":null,"direction":"left","surface":null,"org":"Asociación Cordobesa de Trote","ownSite":null,"operatorSite":"https://trote.com.ar/","operatorName":"Federación Argentina de Trote (F.A.T.)","note":"NE KEVERJÜK a Buenos Aires tartományi Pilarral: ez a córdobai Pilar, kb. 50 km-re Córdoba városától, a pálya a település belterületének határán. HOSSZ: \"Su pista cuenta con un trazado de 1029 metros\" (szövetségi pályalap). ALAPÍTÁS: 1943 augusztusa, Club Hípico Deportivo Los Granaderos néven; a mai nevet (Asociación Cordobesa de Trote) 1948. december 19-én fogadták el. Versenytávok a pályalap eredményeiben: 1609 és 1650 m. KOORDINÁTA HIÁNYZIK. ORSZÁGOS KERET: a Federación Argentina de Trote (F.A.T., 1984. 08. 10.) 11 tagpályát tart négy régióban. AZ IRÁNYT A SZÖVETSÉGI SZABÁLYKÖNYV NEM MONDJA KI (Reglamento General de la F.A.T. 2024), ezért a direction üres – a 146. cikk csak annyit rögzít, hogy a bemelegítés a versenyiránnyal egyezően a belső, azzal szemben a külső sávokban történik. A TALAJ anyagát sem nevezi meg: a 40. cikk csak \"buena compactación y nivelación\"-t ír elő, ezért a surface üres, nem tippelt érték. Forrás: trote.com.ar/pilar, 2026-11 | KOORDINÁTA (2026-11-23): Google Places. FIGYELEM A NÉVAZONOSSÁGRA: ez a CÓRDOBA tartományi Pilar, nem a sokkal ismertebb Buenos Aires-i Pilar – a koordináta Córdobában van."},
        {"name":"Hipódromo de la Asociación Devotense de Trote","slug":"hipodromo-asociacion-devotense-de-trote","city":"Devoto (Córdoba)","region":"Córdoba","lat":-31.4119857,"lng":-62.3023252,"founded":1992,"status":"active","length":null,"finalStraight":null,"direction":"left","surface":null,"org":"Asociación Devotense de Trote","ownSite":null,"operatorSite":"https://trote.com.ar/","operatorName":"Federación Argentina de Trote (F.A.T.)","note":"Átadás: 1992. június 7. – ez a founded; az egyesület alapítási évét a pályalap nem közli. FEKVÉS: Devoto, Córdoba tartomány, kb. 20 km-re San Franciscótól és 190 km-re a tartományi székhelytől. A rekordjegyzékben Devoto az 1600 m-es országos rekord helyszíne (2005) – VERSENYTÁV, nem körhossz. KOORDINÁTA HIÁNYZIK. ORSZÁGOS KERET: a Federación Argentina de Trote (F.A.T., 1984. 08. 10.) 11 tagpályát tart négy régióban. AZ IRÁNYT A SZÖVETSÉGI SZABÁLYKÖNYV NEM MONDJA KI (Reglamento General de la F.A.T. 2024), ezért a direction üres – a 146. cikk csak annyit rögzít, hogy a bemelegítés a versenyiránnyal egyezően a belső, azzal szemben a külső sávokban történik. A TALAJ anyagát sem nevezi meg: a 40. cikk csak \"buena compactación y nivelación\"-t ír elő, ezért a surface üres, nem tippelt érték. Forrás: trote.com.ar/devoto + Records Nacionales de Pista (PDF), 2026-11 | KOORDINÁTA (2026-11-23): Google Places: „Hipódromo de Juampi”, Devoto, Córdoba, versenypályaként nyilvántartva. BIZONYTALAN AZONOSÍTÁS: a Google-név nem egyezik a mi rekordunkkal – valószínűleg a pálya helyi neve, az egyesület hivatalos neve mellett. Devotóban ez az egyetlen versenypálya, de ezt érdemes megerősíteni."},
        {"name":"Club Hípico Varillense","slug":"club-hipico-varillense","city":"Las Varillas (Córdoba)","region":"Córdoba","lat":-31.8795398,"lng":-62.7332291,"founded":null,"status":"active","length":null,"finalStraight":null,"direction":"left","surface":null,"org":"Club Hípico Varillense","ownSite":null,"operatorSite":"https://trote.com.ar/","operatorName":"Federación Argentina de Trote (F.A.T.)","note":"A PÁLYA KELETKEZÉSE: 1962-ben tizenöt ügetőrajongó megvásárolt egy 13 hektáros területet, és a Club Hípico Varillensének adományozta; a nevük márványtáblán van a pályán. A founded ÜRES, mert 1962 a telekvásárlás éve, nem a klub alapítása – azt egyik forrás sem közli. A klub a saját versenybizottságával rendezett futamokat, kezdetben főként mesztic lovakkal; a F.A.T. 1984-es megalakulása után először a Villa María-i egyesület támogatásával versenyzett, majd maga is belépett a szövetségbe. Egy forrás \"Club Hípico y Deportivo Varíllense\" alakot is használ. A rekordjegyzékben Las Varillas az 1200 és 2100 m-es országos rekord helyszíne – VERSENYTÁVOK. KOORDINÁTA HIÁNYZIK. ORSZÁGOS KERET: a Federación Argentina de Trote (F.A.T., 1984. 08. 10.) 11 tagpályát tart négy régióban. AZ IRÁNYT A SZÖVETSÉGI SZABÁLYKÖNYV NEM MONDJA KI (Reglamento General de la F.A.T. 2024), ezért a direction üres – a 146. cikk csak annyit rögzít, hogy a bemelegítés a versenyiránnyal egyezően a belső, azzal szemben a külső sávokban történik. A TALAJ anyagát sem nevezi meg: a 40. cikk csak \"buena compactación y nivelación\"-t ír elő, ezért a surface üres, nem tippelt érték. Forrás: trote.com.ar/las-varillas + Records Nacionales de Pista (PDF), 2026-11 | KOORDINÁTA (2026-11-23): Google Places: „Club Hípico Las Varillas”, Venezuela 1395, X5941 Las Varillas, Córdoba. A látogatói vélemények ügetőt említenek."},
        {"name":"Hipódromo de Villa María","slug":"hipodromo-de-villa-maria","city":"Villa María (Córdoba)","region":"Córdoba","lat":-32.4101507,"lng":-63.2624815,"founded":1951,"status":"active","length":null,"finalStraight":null,"direction":"left","surface":null,"org":"Asociación Villamariense de Trote","ownSite":null,"operatorSite":"https://trote.com.ar/","operatorName":"Federación Argentina de Trote (F.A.T.)","note":"ALAPÍTÁS: az Asociación Villamariense de Trote 1951. augusztus 1-jén jött létre – ez a founded. Ügetőverseny a városban 1936 óta van, de a pálya alapítási éveként a szervezet létrejöttét vettem, mert a korábbi versenyzés helyszínét a forrás nem azonosítja. CÍMELLENTMONDÁS: a pályalap szövegtörzse \"Av. Colón 99\"-et, a kapcsolati rovata \"Av. Colón 199\"-et ad; a Waze \"Bv. Colón\"-ként ismeri. Egyik sem eldönthető, ezért címet nem rögzítek külön mezőben. A pályalap \"la mejor pista del país\"-nak nevezi a pályát, de ez a szervezet SAJÁT állítása, nem mért adat, és a talajt sem nevezi meg. A rekordjegyzékben Villa María a 900 m-es országos rekord helyszíne (2009) – VERSENYTÁV. KOORDINÁTA HIÁNYZIK. ORSZÁGOS KERET: a Federación Argentina de Trote (F.A.T., 1984. 08. 10.) 11 tagpályát tart négy régióban. AZ IRÁNYT A SZÖVETSÉGI SZABÁLYKÖNYV NEM MONDJA KI (Reglamento General de la F.A.T. 2024), ezért a direction üres – a 146. cikk csak annyit rögzít, hogy a bemelegítés a versenyiránnyal egyezően a belső, azzal szemben a külső sávokban történik. A TALAJ anyagát sem nevezi meg: a 40. cikk csak \"buena compactación y nivelación\"-t ír elő, ezért a surface üres, nem tippelt érték. Forrás: trote.com.ar/villa-maria + Records Nacionales de Pista (PDF), 2026-11 | KOORDINÁTA (2026-11-23): Google Places, Bv. Colón, X5900 Villa María. KÉT FÜGGETLEN FORRÁS EGYEZIK: a Nominatim-találat (-32.40743, -63.26609) 470 méteren belül ugyanide mutat."},
        {"name":"Hipódromo de Trote Club Alianza","slug":"hipodromo-de-trote-club-alianza","city":"Arteaga (Santa Fe)","region":"Santa Fe","lat":-33.0943783,"lng":-61.7860717,"founded":1975,"status":"active","length":null,"finalStraight":null,"direction":"left","surface":null,"org":"Asociación Santafesina de Trote Club Alianza","ownSite":null,"operatorSite":"https://trote.com.ar/","operatorName":"Federación Argentina de Trote (F.A.T.)","note":"ALAPÍTÁS: az egyesület 1975-ben jött létre Antonio Bedrán kezdeményezésére; az Instituto Nacional de Actividades Hípicas 1979-ben ismerte el. A rekordjegyzékben Arteaga négy országos rekord helyszíne (950, 1400, 1800, 2200 m) – VERSENYTÁVOK, nem körhossz. EGY TOVÁBBI, NEM AZONOSÍTOTT HELYSZÍN: ugyanaz a rekordjegyzék CRUZ ALTA pályáját is említi (1300, 1350 és 1750 m-es országos rekordok, 2005–2006), ami NINCS a F.A.T. tizenegy tagpályája között. Cruz Alta szintén Santa Fe tartományban van. Célzott keresés nem talált rá működő ügetőpályát, ezért nem vettem fel rekordként – de az adatbázis szempontjából nyitott kérdés, hogy megszűnt pályáról vagy névváltozásról van-e szó. ORSZÁGOS KERET: a Federación Argentina de Trote (F.A.T., 1984. 08. 10.) 11 tagpályát tart négy régióban. AZ IRÁNYT A SZÖVETSÉGI SZABÁLYKÖNYV NEM MONDJA KI (Reglamento General de la F.A.T. 2024), ezért a direction üres – a 146. cikk csak annyit rögzít, hogy a bemelegítés a versenyiránnyal egyezően a belső, azzal szemben a külső sávokban történik. A TALAJ anyagát sem nevezi meg: a 40. cikk csak \"buena compactación y nivelación\"-t ír elő, ezért a surface üres, nem tippelt érték. Forrás: trote.com.ar/arteaga + Records Nacionales de Pista (PDF), 2026-11 | KOORDINÁTA (2026-11-23): Google Places, Arteaga, Santa Fe. A név SZÓ SZERINT egyezik a mi rekordunkkal, és versenypályaként van nyilvántartva."},
        {"name":"Hipódromo de Cintra","slug":"hipodromo-de-cintra","city":"Cintra (Córdoba)","region":"Córdoba","lat":-32.3003024,"lng":-62.6423461,"founded":null,"status":"active","length":null,"finalStraight":null,"direction":"left","surface":null,"org":null,"ownSite":null,"operatorSite":"https://trote.com.ar/","operatorName":"Federación Argentina de Trote (F.A.T.)","note":"A F.A.T. IV. régiójának pályája Cintrában, Córdoba tartományban. A szövetségi pályalap nem nevezi meg az üzemeltetőt – a megadott kapcsolattartó Adrián Monetto –, ezért az org üres. AKTIVITÁS: a pályalap 2024-es versenynapokat közöl (07. 28., 10. 19.), a szövetségi rekordjegyzék szerint pedig két friss országos rekord helyszíne: 1500 m (2022. 10. 02.) és 1609 m (2022. 03. 13.) – ezek VERSENYTÁVOK, nem körhossz. Cintra NEM tartozik az öt, Buenos Aires tartomány által hivatalosan elismert pálya közé, mert az a törvény csak a tartományi pályákra vonatkozik. KOORDINÁTA HIÁNYZIK. ORSZÁGOS KERET: a Federación Argentina de Trote (F.A.T., 1984. 08. 10.) 11 tagpályát tart négy régióban. AZ IRÁNYT A SZÖVETSÉGI SZABÁLYKÖNYV NEM MONDJA KI (Reglamento General de la F.A.T. 2024), ezért a direction üres – a 146. cikk csak annyit rögzít, hogy a bemelegítés a versenyiránnyal egyezően a belső, azzal szemben a külső sávokban történik. A TALAJ anyagát sem nevezi meg: a 40. cikk csak \"buena compactación y nivelación\"-t ír elő, ezért a surface üres, nem tippelt érték. Forrás: trote.com.ar/cintra + Records Nacionales de Pista (PDF), 2026-11 | KOORDINÁTA (2026-11-23): Google Places, Cintra, Córdoba. KÉT FÜGGETLEN FORRÁS EGYEZIK: a Nominatim-találat (-32.30073, -62.64269) mindössze 45 méterre van ettől."},
    ],
    PRT: [
        {"name":"Hipódromo de Ponte de Lima","slug":"hipodromo-de-ponte-de-lima","city":"Calvelo (Ponte de Lima)","lat":41.663951,"lng":-8.551274,"founded":null,"status":"active","length":null,"direction":"left","org":"Liga Portuguesa de Trote e Galope (LPTG)","ownSite":null,"operatorSite":"https://www.ligacavaloscorrida.pt/","operatorName":"Liga Portuguesa de Trote e Galope (LPTG)","note":"PORTUGÁLIA LEGTÖBBET FUTÓ PÁLYÁJA: a 2026-os bajnokságban 5 fordulót rendezett, többet, mint bármely más portugál helyszín. A pálya a Liga Portuguesa de Trote e Galope (LPTG) nemzeti bajnokságának helyszíne. A portugál rendszer VEGYES: egy versenynapon ügető (trote atrelado), galopp (galope) és garranos futamok is mennek – a 2026-os záró fordulóban hét futamból három volt kocsis ügető. A 2026-os szezon 18 kiírt fordulóból 16-ot futott le hat helyszínen. Címe Rua do Lugar da Rua 71, 4990-635 Calvelo. A helyszíni visszajelzések angolul kifejezetten \"thoroughbred and Arabian trotting\" versenyekről írnak, és új pályaként említik."},
        {"name":"Hipódromo do Carvalho","slug":"hipodromo-do-carvalho","city":"Carvalho (Celorico de Basto)","lat":41.385081,"lng":-8.07966,"founded":null,"status":"active","length":null,"direction":"left","org":"Liga Portuguesa de Trote e Galope (LPTG)","ownSite":null,"operatorSite":"https://www.ligacavaloscorrida.pt/","operatorName":"Liga Portuguesa de Trote e Galope (LPTG)","note":"A BAJNOKSÁG NYITÓ- ÉS ZÁRÓHELYSZÍNE: a 2026-os szezon első fordulója (03-08) és a tizennyolcadik, utolsó fordulója (11-08) is itt ment, összesen 4 fordulóval. A zárónapra 73 lovat neveztek. A pálya a Liga Portuguesa de Trote e Galope (LPTG) nemzeti bajnokságának helyszíne. A portugál rendszer VEGYES: egy versenynapon ügető (trote atrelado), galopp (galope) és garranos futamok is mennek – a 2026-os záró fordulóban hét futamból három volt kocsis ügető. A 2026-os szezon 18 kiírt fordulóból 16-ot futott le hat helyszínen. A Google Places \"Hipódromo Municipal de Celorico de Basto\" néven hozza, race_course típussal – a két megnevezés ugyanaz a helyszín, ezért egy rekordot vezetünk."},
        {"name":"Hipódromo Municipal da Maia","slug":"hipodromo-municipal-da-maia","city":"Silva Escura (Maia)","lat":41.259654,"lng":-8.582575,"founded":null,"status":"active","length":null,"direction":"left","org":"Liga Portuguesa de Trote e Galope (LPTG)","ownSite":null,"operatorSite":"https://www.ligacavaloscorrida.pt/","operatorName":"Liga Portuguesa de Trote e Galope (LPTG)","note":"Porto melletti pálya, a 2026-os bajnokságban 3 fordulóval. A pálya a Liga Portuguesa de Trote e Galope (LPTG) nemzeti bajnokságának helyszíne. A portugál rendszer VEGYES: egy versenynapon ügető (trote atrelado), galopp (galope) és garranos futamok is mennek – a 2026-os záró fordulóban hét futamból három volt kocsis ügető. A 2026-os szezon 18 kiírt fordulóból 16-ot futott le hat helyszínen. Címe Rua de Amaro Correia e Sá 318, 4475-143 Silva Escura. A Google Places \"Centro Equestre da Maia / Hipódromo Municipal da Maia\" néven hozza: a létesítmény lovasközpontként és versenypályaként is működik."},
        {"name":"Hipódromo de Ponte da Barca","slug":"hipodromo-de-ponte-da-barca","city":"Vila Nova de Muía (Ponte da Barca)","lat":41.813651,"lng":-8.400813,"founded":null,"status":"active","length":null,"direction":"left","org":"Liga Portuguesa de Trote e Galope (LPTG)","ownSite":null,"operatorSite":"https://www.ligacavaloscorrida.pt/","operatorName":"Liga Portuguesa de Trote e Galope (LPTG)","note":"A LIMA FOLYÓ PARTJÁN fekvő önkormányzati pálya, a 2026-os bajnokságban 2 fordulóval. A pálya a Liga Portuguesa de Trote e Galope (LPTG) nemzeti bajnokságának helyszíne. A portugál rendszer VEGYES: egy versenynapon ügető (trote atrelado), galopp (galope) és garranos futamok is mennek – a 2026-os záró fordulóban hét futamból három volt kocsis ügető. A 2026-os szezon 18 kiírt fordulóból 16-ot futott le hat helyszínen. A 2025-ös itteni fordulón 70 ló indult kilenc mangában. A helyszíni visszajelzések szerint a megközelítő út szűk és kevés a parkolóhely."},
        {"name":"Hipódromo Municipal de Santo Tirso","slug":"hipodromo-municipal-de-santo-tirso","city":"Santo Tirso","lat":41.347797,"lng":-8.472793,"founded":null,"status":"active","length":null,"direction":"left","org":"Liga Portuguesa de Trote e Galope (LPTG)","ownSite":null,"operatorSite":"https://www.ligacavaloscorrida.pt/","operatorName":"Liga Portuguesa de Trote e Galope (LPTG)","note":"ÉVI EGY VERSENYNAP, EZÉRT IDŐSZAKOS – NARANCS (tulajdonosi döntés, 2026-11-27). A küszöb évi két versenynap, az alatt a pálya nem aktív. A státusz NEM unknown, hanem inactive: a sárga azt jelenti, hogy nem tudjuk, fut-e, a narancs azt, hogy tudjuk, hogy fut, csak nem érdemi mennyiségben. Itt a versenynap bizonyított, csak kevés. A 2026-os bajnokság negyedik fordulója ment itt, április 26-án – a 3. Grande Prémio de Santo Tirso. A pálya a Liga Portuguesa de Trote e Galope (LPTG) nemzeti bajnokságának helyszíne. A portugál rendszer VEGYES: egy versenynapon ügető (trote atrelado), galopp (galope) és garranos futamok is mennek – a 2026-os záró fordulóban hét futamból három volt kocsis ügető. A 2026-os szezon 18 kiírt fordulóból 16-ot futott le hat helyszínen. HELYSZÍN: a futamok az Escola Profissional Agrícola Conde de São Bento nevű mezőgazdasági szakiskola Quinta de Fora nevű birtokán mennek, az Ave folyó mellett. A tárolt pont a Google Places \"Pista de corrida de cavalos\" nevű bejegyzése, kb. 430 méterre az iskola főbejáratától (Largo Abade Pedrosa) – a bejegyzés neve szó szerint lóversenypályát jelent, és az értékelése név szerint említi a Grande Prémiót. FENNTARTÁS: a bejegyzés típusa scenic_spot, nem race_course. | STÁTUSZ ÁTSOROLVA inactive -> periodic (IDŐSZAKOS, 2026-12-06). A tulajdonosi szabály szerint a „felfüggesztve” címke CSAK dokumentált esetben használható – ez a rekord nem az: évi EGY dokumentált bajnoki forduló (2026-04-26, a 3. Grande Prémio de Santo Tirso) – fut, csak keveset. A szín változatlanul narancs, csak az adatlap címkéje lett pontos. | STÁTUSZ ÁTSOROLVA periodic -> ACTIVE (ZÖLD, 2026-12-07). Tulajdonosi döntés: „ahol van naptár szerinti verseny, az legyen zöld”. A korábbi szabály évi KÉT versenynapot kívánt a zöldhöz, és az alatta lévőket narancsra tette – ez viszont olyan pályát minősített le, amely BIZONYÍTOTTAN futott. Egy lefutott versenynap is versenynap. A pálya ritka üzeme tény marad, és a jegyzetben fent is áll; a jelölő színe viszont innentől azt mutatja, hogy VAN-e naptári versenye, nem azt, hogy hány."},
    ],
};

const countryMeta = {
    /* PORTUGÁLIA, felvéve 2026-11-27. Vegyes ügető-galopp rendszer:
       a Liga Portuguesa de Trote e Galope (LPTG) EGYETLEN szervezetként
       futtatja mindkét szakágat, ezért itt nincs külön ügetőszövetség. */
    PRT: { name: "Portugal", hasGallop: true, hasTrot: true, flag: "🇵🇹", orgSite: "https://www.ligacavaloscorrida.pt/", orgSiteLabel: "Liga Portuguesa de Trote e Galope",
        raceOrgSite: "https://medunion.it/en/",
        raceOrgLabel: "Mediterranean Horse Racing Union (MHRU)"
    },
    SWE: { name: "Sweden", hasGallop: false, hasTrot: true, flag: "🇸🇪", orgSite: "https://www.travsport.se/", orgSiteLabel: "Svensk Travsport" },
    FRA: { name: "France", hasGallop: true,  hasTrot: true, flag: "🇫🇷", orgSite: "https://www.fnch.fr/", orgSiteLabel: null, orgSiteName: "Fédération Nationale des Courses Hippiques (FNCH)", raceOrgSite: "https://www.letrot.com/", raceOrgLabel: null, raceOrgName: "Société d'Encouragement à l'élevage du Trotteur Français (SETF)" },
    ITA: { name: "Italy",  hasGallop: true,  hasTrot: true, flag: "🇮🇹", orgSite: "https://trottoweb.it/", orgSiteLabel: "TrottoWeb – versenynaptár", orgSiteAlt: "https://www.politicheagricole.it/", orgSiteAltLabel: "Masaf",
        raceOrgSite: "https://www.grandeippicaitaliana.it/",
        raceOrgLabel: "Grande Ippica Italiana"
    },
    FIN: { name: "Finland", hasGallop: false, hasTrot: true, flag: "🇫🇮", orgSite: "https://www.hippos.fi/", orgSiteLabel: "Suomen Hippos ry" },
    NOR: { name: "Norway",  hasGallop: true,  hasTrot: true, flag: "🇳🇴", orgSite: "https://www.travsport.no/", orgSiteLabel: "Det Norske Travselskap (DNT)" },
    POL: { name: "Poland", hasGallop: true, hasTrot: true, flag: "🇵🇱", orgSite: "https://pkwk.org/", orgSiteLabel: "Polski Klub Wyścigów Konnych" },
    CZE: { name: "Czech Republic", hasGallop: true, hasTrot: true, flag: "🇨🇿", orgSite: "http://www.czetra.cz/", orgSiteLabel: "Česká Klusácká Asociace" },
    SVK: { name: "Slovakia", hasGallop: true, hasTrot: true, flag: "🇸🇰", orgSite: "https://www.harness.sk/", orgSiteLabel: "Trotting Slovakia" },
    HUN: { name: "Hungary", hasGallop: true, hasTrot: true, flag: "🇭🇺", orgSite: "https://kincsempark.hu/", orgSiteLabel: "Kincsem Park" },
    EST: { name: "Estonia", hasGallop: false, hasTrot: true, flag: "🇪🇪", orgSite: "https://www.hipodroom.ee/", orgSiteLabel: "Eesti Traaviliit MTÜ" },
    USA: { name: "United States", hasGallop: true, hasTrot: true, flag: "🇺🇸", orgSite: "https://www.ustrotting.com/", orgSiteLabel: "USTA (United States Trotting Association)" },
    CAN: { name: "Canada", hasGallop: true, hasTrot: true, flag: "🇨🇦", orgSite: "https://standardbredcanada.ca/", orgSiteLabel: "Standardbred Canada" },
    AUS: { name: "Australia", hasGallop: true, hasTrot: true, flag: "🇦🇺", orgSite: "https://www.harness.org.au/", orgSiteLabel: "Harness Racing Australia" },
    NZL: { name: "New Zealand", hasGallop: true, hasTrot: true, flag: "🇳🇿", orgSite: "https://hrnz.co.nz/", orgSiteLabel: "Harness Racing New Zealand" },
    DNK: { name: "Denmark", hasGallop: true, hasTrot: true, flag: "🇩🇰", orgSite: "https://www.trav.dk/", orgSiteLabel: "Dansk Travsports Centralforbund" },
    DEU: { name: "Germany", hasGallop: true, hasTrot: true, flag: "🇩🇪", orgSite: "https://www.hvtonline.de/", orgSiteLabel: "HVT (Hauptverband für Traberzucht)" },
    AUT: { name: "Austria", hasGallop: true, hasTrot: true, flag: "🇦🇹", orgSite: "https://www.krieau.at/", orgSiteLabel: "Wiener Trabrenn-Verein" },
    /* A VICTORIA PARK WOLVEGA EGY PÁLYA, NEM ORSZÁGOS SZERVEZET (2026-12-07).
       Korábban itt állt országos orgSite-ként, ezért mind a hét holland pálya
       kártyáján az szerepelt, hogy a „Hivatalos oldal” a wolvegai pálya
       honlapja – Duindigtén és a groningeni fűpályákén is. A holland országos
       szervezet az NDR. */
    NLD: { name: "Netherlands", hasGallop: true, hasTrot: true, flag: "🇳🇱", orgSite: "https://ndr.nl/", orgSiteLabel: "Stichting Nederlandse Draf- en Rensport (NDR)" },
    /* A FEDERACIÓ BALEAR DE TROT REGIONÁLIS SZÖVETSÉG (2026-12-07).
       Országos sorban állt, ezért minden spanyol pálya kártyájára rákerült –
       köztük a GALÍCIAI Anteláéra, több mint ezer kilométerre Mallorcától.
       A link rekordszinten a helyén van: mind a hat spanyol rekord
       operatorSite mezője viszi, Antelánál azért, mert a baleári szövetség
       „Programas” menüje közli a versenyprogramját. Az országos sorból
       kikerült, hogy egy jövőbeli szárazföldi pálya ne kapja meg. */
    ESP: { name: "Spain", hasGallop: true, hasTrot: true, flag: "🇪🇸",
        raceOrgSite: "https://medunion.it/en/",
        raceOrgLabel: "Mediterranean Horse Racing Union (MHRU)",
        orgSite: "https://www.federaciobaleardetrot.com/",
        orgSiteName: "Federació Balear de Trot"
    },
    BEL: { name: "Belgium", hasGallop: true, hasTrot: true, flag: "🇧🇪", orgSite: "https://www.trotting.be", orgSiteLabel: "Fédération Belge des Courses Hippiques" },
    /* A WALES & BORDER COUNTIES NEM ORSZÁGOS SZERVEZET (2026-12-07).
       Korábban itt `orgSiteAlt`-ként szerepelt, ezért a walesi kör linkje
       MIND A TIZENKILENC brit pálya kártyájára rákerült – a skóciai
       Musselburgh-ére és Haugh Fieldére, a yorkshire-i Kilnsey-ére és a
       durhami Stanhope-éra is. A tulajdonos szúrta ki.
       A kör linkje REKORDSZINTEN a helyén van: azt a hét pályát, amelynek
       a jegyzete dokumentálja a Wales & Border kört, az `operatorSite`
       mezője viszi. Az országos sorból ezért kikerült. */
    GBR: { name: "Great Britain", hasGallop: true, hasTrot: true, flag: "🇬🇧", orgSite: "https://v2.bhrc.org.uk/", orgSiteLabel: "British Harness Racing Club (BHRC)" },
    IRL: { name: "Ireland", hasGallop: true, hasTrot: true, flag: "🇮🇪", orgSite: "https://www.irishharnessracing.com", orgSiteLabel: "Irish Harness Racing Association" },
    LTU: { name: "Lithuania", hasGallop: false, hasTrot: true, flag: "🇱🇹", orgSite: "https://www.ristunusportas.lt", orgSiteLabel: "Lithuania National Trotting League" },
    LVA: { name: "Latvia", hasGallop: false, hasTrot: true, flag: "🇱🇻", orgSite: "https://lzb.lv/", orgSiteLabel: "Latvijas Zirgaudzētāju biedrība", orgSiteAlt: "https://lszaa.lv/", orgSiteAltLabel: "LŠZAA – tenyésztési program" },
    ARG: { name: "Argentina", hasGallop: true, hasTrot: true, flag: "🇦🇷", orgSite: "https://trote.com.ar/", orgSiteLabel: "Federación Argentina de Trote (F.A.T.)" },
    /* A MALTA RACING CLUB NEM FEDI LE GOZÓT (2026-12-07).
       A maltaracingclub.com egyszerre a klub és a MARSAI pálya honlapja –
       ott a rekord saját `ownSite` mezője viszi. Országos sorban viszont a
       gozói Ta' Xħajma kártyájára is rákerült, pedig azt a GOZO HORSE
       RACING ASSOCIATION működteti, egy másik sziget másik szervezete.
       A gozói szövetségnek nincs saját honlapja, ezért ott most NINCS
       szervezeti link – ami helyesebb, mint egy rossz link. */
    MLT: { name: "Malta", hasGallop: false, hasTrot: true, flag: "🇲🇹",
        raceOrgSite: "https://medunion.it/en/",
        raceOrgLabel: "Mediterranean Horse Racing Union (MHRU)"
    },
    ROU: { name: "Romania", hasGallop: true, hasTrot: true, flag: "🇷🇴", orgSite: "https://www.trapas.ro/", orgSiteLabel: "Asociația Calului de Trap",
        raceOrgSite: "https://medunion.it/en/",
        raceOrgLabel: "Mediterranean Horse Racing Union (MHRU)"
    },
    SRB: { name: "Serbia", hasGallop: true, hasTrot: true, flag: "🇷🇸", orgSite: "https://www.serbia-trot.org.rs", orgSiteLabel: "Srpski Kasački Savez",
        raceOrgSite: "https://medunion.it/en/",
        raceOrgLabel: "Mediterranean Horse Racing Union (MHRU)"
    },
    SVN: { name: "Slovenia", hasGallop: false, hasTrot: true, flag: "🇸🇮", orgSite: "https://kasaska-zveza.si/", orgSiteLabel: "Kasaška zveza Slovenije",
        raceOrgSite: "https://medunion.it/en/",
        raceOrgLabel: "Mediterranean Horse Racing Union (MHRU)"
    },
    CHE: { name: "Switzerland", hasGallop: true, hasTrot: true, flag: "🇨🇭", orgSite: "https://suisse-trot.ch/", orgSiteLabel: "Suisse Trot" },
    /* A KP «КИЇВСЬКИЙ ІПОДРОМ» EGY PÁLYA ÜZEMELTETŐJE, NEM ORSZÁGOS
       SZERVEZET (2026-12-07). Országos sorban állt – ugyanaz a hibatípus,
       mint a briteknél, hollandoknál, spanyoloknál és máltaiaknál. A kijevi
       pálya VÁROSI vállalaté; az országos állami vállalat a
       ДП «Конярство України», amelynek az odesszai pálya a fióktelepe.
       A másik három ukrán rekord (Kijev városi, Harkiv ménesi, Lviv magán)
       ezért orgKivul jelzést kapott. */
    UKR: { name: "Ukraine", hasGallop: true, hasTrot: true, flag: "\u{1F1FA}\u{1F1E6}", orgSite: "https://konukraine.com.ua/", orgSiteLabel: "DP \"Koniarstvo Ukrainy\"" },
    RUS: { name: "Russia", hasGallop: true, hasTrot: true, flag: "\u{1F1F7}\u{1F1FA}", orgSite: "https://www.cmh.ru/", orgSiteLabel: "AO Rosippodromy" },
};


/* ==========================================================
   2. SZAKASZ – LOGIKA
   ========================================================== */

// A státusz-feliratok itt, a logika ELEJÉN vannak definiálva, hogy
// egy későbbi hiba (pl. a földgömb betöltésénél) ne akadályozza meg
// a menük működését. Korábban ez a lenti sorokban volt, és egy
// földgömb-hiba miatt inicializálatlan maradt.
/* ============================================================
   A NYELVVÁLASZTÓ ZÁSZLÓI
   ------------------------------------------------------------
   Az index.html-ben a zászlók helye üres <span class="flag">,
   a rajzot itt tesszük bele. Így nem kell tíz SVG-t kézzel a
   HTML-be másolni, és a földgömb popupjával AZONOS rajzokat
   használjuk – egy forrás, nem két rendszer.

   Nyelv → ország leképezés: a nyelvet a legjellemzőbb zászlóval
   jelöljük, ez a bevett gyakorlat a nyelvválasztókban. */
const NYELV_ZASZLO = {
    en: 'GBR', de: 'DEU', fr: 'FRA', sv: 'SWE', es: 'ESP',
    it: 'ITA', ja: 'JPN', zh: 'CHN', ar: 'SAU', hu: 'HUN'
};

function nyelvZaszlokFeltolt() {
    document.querySelectorAll('#langMenu [data-lang-flag]').forEach(el => {
        const iso = NYELV_ZASZLO[el.getAttribute('data-lang-flag')];
        const sv = iso && ZASZLO_SVG[iso];
        if (sv) el.innerHTML = sv;
    });
}

/* ============================================================
   HIRDETÉSI SÁV VEZÉRLÉSE
   ------------------------------------------------------------
   A sáv szerkezete készen áll (index.html + styles.css), de
   ALAPBÓL REJTETT. Ez a függvény kapcsolja be – jelenleg SENKI
   nem hívja, tudatosan.

   ÉLESÍTÉSKOR két dolog kell:
     1) a hirdetéskód (AdSense vagy affiliate) beillesztése a
        #reklamTartalom elembe,
     2) a reklamSavAktival() meghívása – de CSAK a hozzájárulás
        után (CookieYes: a "hirdetési" kategória elfogadva).

   Miért nem elég a CSS-t átírni: a sáv megjelenése eltolja a
   láblécet, az utasítássávot és a nappal/éjszaka gombot. Ezt a
   --reklam-magassag változó és a body.van-reklam osztály együtt
   oldja meg – ha csak a display-t állítanánk, a sáv RÁTAKARNA
   ezekre az elemekre.
   ============================================================ */
function reklamSavAktival() {
    const sav = document.getElementById('reklamSav');
    if (!sav) return false;

    sav.classList.add('aktiv');
    document.body.classList.add('van-reklam');

    /* A tényleges magasságot MÉRJÜK, nem feltételezzük: a
       hirdetés mérete szolgáltatónként és eszközönként eltér.
       A mért érték alapján tolódnak el a többi elemek. */
    const magassag = Math.ceil(sav.getBoundingClientRect().height);
    document.documentElement.style.setProperty('--reklam-magassag', magassag + 'px');
    return true;
}

function reklamSavRejt() {
    const sav = document.getElementById('reklamSav');
    if (sav) sav.classList.remove('aktiv');
    document.body.classList.remove('van-reklam');
}

/* ============================================================
   PARTNERPROGRAM (affiliate) — a földgömb adatlapján
   ------------------------------------------------------------
   Ugyanaz a logika, mint a statikus oldalakon (generator.mjs),
   de itt is szükség van rá: a látogatók többsége a FÖLDGÖMBÖT
   használja, nem a statikus oldalakat – ez a fő felület.

   ALAPBÓL KIKAPCSOLVA: amíg az azonosító null, a blokk NEM
   jelenik meg. Élesítéskor elég ide beírni az azonosítót.

   FONTOS: ha itt beírod, a generator.mjs-ben is írd át –
   a kettő külön fájlban él, és a két felületnek ugyanazt kell
   mutatnia.

   A partnerkapcsolat jelzése kötelező (uniós fogyasztóvédelem),
   ezért a blokk mindig tartalmazza – nem opcionális elem. */
const PARTNER = {
    bookingAid: null,

    bookingUrl(varos, orszagNev) {
        const q = encodeURIComponent(varos + ', ' + orszagNev);
        return 'https://www.booking.com/searchresults.html?ss=' + q +
               '&aid=' + PARTNER.bookingAid;
    }
};

/* ============================================================
   IDŐZÓNÁK — helyi idő a pályán
   ------------------------------------------------------------
   API NÉLKÜL, nulla hálózati kéréssel. A böngésző beépített
   Intl.DateTimeFormat függvénye bármely IANA-időzónában kiírja a
   helyi időt, és a nyári időszámítást is magától követi.

   Miért nem tárolunk időzónát pályánként: 523 rekordba felvenni
   és karbantartani feleslegesen sok. A legtöbb ország EGYETLEN
   zónában van – ott elég az országkód. Csak a valóban több zónás
   országoknál kell finomítani, és ott is állam/tartomány szinten.

   Ez a tábla a MEGJELENÍTÉST szolgálja, nem adat: ha egy ország
   időzónája megváltozik (előfordul), itt egy sort kell javítani,
   nem 40 rekordot.
   ============================================================ */

/* Egy zónás országok: az országkód elég. */
const ORSZAG_IDOZONA = {
    SWE: 'Europe/Stockholm', FIN: 'Europe/Helsinki', NOR: 'Europe/Oslo',
    DNK: 'Europe/Copenhagen', EST: 'Europe/Tallinn', LTU: 'Europe/Vilnius',
    LVA: 'Europe/Riga',
    POL: 'Europe/Warsaw',     CZE: 'Europe/Prague',  SVK: 'Europe/Bratislava',
    HUN: 'Europe/Budapest',   AUT: 'Europe/Vienna',  DEU: 'Europe/Berlin',
    NLD: 'Europe/Amsterdam',  BEL: 'Europe/Brussels', CHE: 'Europe/Zurich',
    ITA: 'Europe/Rome',       SVN: 'Europe/Ljubljana', SRB: 'Europe/Belgrade',
    ROU: 'Europe/Bucharest',  UKR: 'Europe/Kyiv',    MLT: 'Europe/Malta',
    GBR: 'Europe/London',     IRL: 'Europe/Dublin',
    ARG: 'America/Argentina/Buenos_Aires',
    /* Franciaország: a szárazföldi pályák mind Európa/Párizs
       zónában. A tengerentúli területek (DROM-COM) kivételt
       képeznek – azokat a FRA_DROMCOM_IDOZONA kezeli, és a
       palyaIdozona() ELŐBB azt nézi meg. */
    FRA: 'Europe/Paris',
    /* Spanyolország: mind az öt pálya a félszigeten vagy a
       Baleárokon van (Sevilla, Mallorca, Menorca) – ezek egy
       zónában. A Kanári-szigetek külön zóna, de ott nincs pályánk. */
    ESP: 'Europe/Madrid',
    /* Új-Zéland: mind a kilenc pálya a fő szigeteken. A Chatham-
       szigetek külön zóna, de ott nincs pályánk. */
    NZL: 'Pacific/Auckland'
};

/* Több zónás országok: állam/tartomány szintű leképezés.
   A kód a city mező végéről jön ("Batavia, NY"), amit a
   koordinátákkal is összevetettünk. */
const ALLAM_IDOZONA = {
    USA: {
        NY: 'America/New_York', PA: 'America/New_York', NJ: 'America/New_York',
        OH: 'America/New_York', MI: 'America/Detroit',  ME: 'America/New_York',
        DE: 'America/New_York', MD: 'America/New_York', MA: 'America/New_York',
        VA: 'America/New_York', KY: 'America/New_York', IN: 'America/Indiana/Indianapolis',
        IL: 'America/Chicago',  MN: 'America/Chicago',  CA: 'America/Los_Angeles'
    },
    CAN: {
        ON: 'America/Toronto',  QC: 'America/Toronto',  MB: 'America/Winnipeg',
        SK: 'America/Regina',   AB: 'America/Edmonton', BC: 'America/Vancouver',
        NB: 'America/Moncton',  NS: 'America/Halifax',  PE: 'America/Halifax',
        NL: 'America/St_Johns'
    },
    AUS: {
        NSW: 'Australia/Sydney',   ACT: 'Australia/Sydney',
        VIC: 'Australia/Melbourne', TAS: 'Australia/Hobart',
        QLD: 'Australia/Brisbane',  SA:  'Australia/Adelaide',
        WA:  'Australia/Perth'
    }
};

/* Egyedi esetek, ahol sem az ország, sem az államkód nem elég.
   A kulcs a pálya SLUGJA – az fagyasztott, tehát stabil hivatkozás. */
const PALYA_IDOZONA = {
    /* Oroszország: a két pálya két különböző zónában van
       (Moszkva UTC+3, Omszk UTC+6). */
    'centralnyj-moskovskij-ippodrom': 'Europe/Moscow',
    'omskij-ippodrom': 'Asia/Omsk'
};

/* Francia tengerentúli területek: a régió DROM-COM, de a
   tényleges zóna a Karib-térségben van (UTC-4), nem Párizsban. */
const FRA_DROMCOM_IDOZONA = {
    'Karukera (Guadeloupe)': 'America/Guadeloupe',
    'Madinina (Martinique)': 'America/Martinique'
};

/**
 * Egy pálya időzónája. Ha nem sikerül megállapítani, null –
 * ilyenkor a helyi időt EGYSZERŰEN NEM jelenítjük meg, nem
 * találgatunk (rossz idő rosszabb, mint semmi idő).
 */
function palyaIdozona(iso, palya) {
    if (!palya) return null;

    // 1. Egyedi eset (slug alapján)
    if (palya.slug && PALYA_IDOZONA[palya.slug]) return PALYA_IDOZONA[palya.slug];

    // 2. Francia tengerentúli
    if (iso === 'FRA' && FRA_DROMCOM_IDOZONA[palya.city]) {
        return FRA_DROMCOM_IDOZONA[palya.city];
    }

    // 3. Állam/tartomány szintű (USA, CAN, AUS)
    const allamTabla = ALLAM_IDOZONA[iso];
    if (allamTabla) {
        const m = String(palya.city || '').match(/,\s*([A-Z]{2,3})\s*$/);
        const kod = m ? m[1] : palya.region;
        if (kod && allamTabla[kod]) return allamTabla[kod];
        return null;   // ismeretlen állam – nem találgatunk
    }

    // 4. Egy zónás ország
    return ORSZAG_IDOZONA[iso] || null;
}

/**
 * A pálya helyi ideje, a felület nyelvén formázva.
 * Üres string, ha az időzóna nem ismert.
 */
function helyiIdoSzoveg(iso, palya) {
    const zona = palyaIdozona(iso, palya);
    if (!zona) return '';
    try {
        return new Intl.DateTimeFormat(aktualisNyelv || 'hu', {
            timeZone: zona,
            hour: '2-digit',
            minute: '2-digit'
        }).format(new Date());
    } catch (e) {
        // Ismeretlen zónanév vagy régi böngésző – csendben kihagyjuk.
        return '';
    }
}

/* ============================================================
   IDŐJÁRÁS AZ ADATLAPON
   ------------------------------------------------------------
   Forrás: MET Norway (Meteorologisk institutt), CC BY 4.0.
   A kérés a saját Workerünkön megy át (/api/idojaras), nem
   közvetlenül – így a látogatók IP-címe nem jut ki, és a válasz
   gyorsítótárazható. Részletek: worker.js.

   MŰKÖDÉS: a popup megnyitásakor indul a lekérés, csak arra az
   EGY pályára. Amíg nem érkezik válasz, a sor nem jelenik meg –
   nem foglal helyet, nem villog. Ha a lekérés nem sikerül, a sor
   egyszerűen elmarad: az időjárás kiegészítés, nem alapadat.

   IKONOK: a MET saját ikonkészletét NEM töltjük le (külön fájlok,
   külön kérések). A jelkódból egyszerű, beágyazott SVG-t
   rajzolunk – ugyanaz az elv, mint a zászlóknál.
   ============================================================ */

/* A MET jelkódjai (pl. "clearsky_day", "lightrain") néhány
   alapkategóriára képezhetők le. A kód elejét vizsgáljuk, mert a
   variánsok (_day, _night, _polartwilight) csak a napszakot
   jelölik, az időjárást nem. */
function idojarasIkon(jel) {
    if (!jel) return '';
    const j = String(jel).toLowerCase();
    const A = 'var(--accent, #D89A5E)';
    const F = '#c9b8a8';
    const sv = (tartalom) =>
        `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">${tartalom}</svg>`;

    // Nap
    const nap = `<circle cx="12" cy="12" r="4.5" fill="${A}"/>` +
        [0, 45, 90, 135, 180, 225, 270, 315].map(f => {
            const r = f * Math.PI / 180;
            const x1 = 12 + 7 * Math.cos(r), y1 = 12 + 7 * Math.sin(r);
            const x2 = 12 + 9.5 * Math.cos(r), y2 = 12 + 9.5 * Math.sin(r);
            return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${A}" stroke-width="1.6" stroke-linecap="round"/>`;
        }).join('');

    const felho = `<path d="M7 17h10a3.4 3.4 0 0 0 .3-6.8A5 5 0 0 0 7.6 11 3.1 3.1 0 0 0 7 17z" fill="${F}"/>`;
    const eso = `<line x1="9" y1="19" x2="8" y2="22" stroke="${A}" stroke-width="1.6" stroke-linecap="round"/>` +
                `<line x1="13" y1="19" x2="12" y2="22" stroke="${A}" stroke-width="1.6" stroke-linecap="round"/>`;
    const ho = `<text x="12" y="22" text-anchor="middle" font-size="8" fill="${F}">❄</text>`;

    if (j.startsWith('clearsky')) return sv(nap);
    if (j.startsWith('fair') || j.startsWith('partlycloudy'))
        return sv(`<circle cx="9" cy="9" r="3.4" fill="${A}"/>` + felho);
    if (j.startsWith('cloudy')) return sv(felho);
    if (j.includes('snow')) return sv(felho + ho);
    if (j.includes('sleet')) return sv(felho + eso + ho);
    if (j.includes('rain') || j.includes('shower')) return sv(felho + eso);
    if (j.includes('fog')) return sv(
        `<line x1="4" y1="10" x2="20" y2="10" stroke="${F}" stroke-width="1.8" stroke-linecap="round"/>` +
        `<line x1="4" y1="14" x2="20" y2="14" stroke="${F}" stroke-width="1.8" stroke-linecap="round"/>` +
        `<line x1="6" y1="18" x2="18" y2="18" stroke="${F}" stroke-width="1.8" stroke-linecap="round"/>`);
    return sv(felho);
}

/** Szélirány nyíl – a MET fokban adja (0 = északról fúj). */
function szelNyil(fok) {
    if (fok === null || fok === undefined) return '';
    /* A nyíl abba az irányba mutat, AMERRE a szél fúj – tehát a
       megadott iránnyal ellentétesen. Ez a meteorológiai
       ábrázolás bevett módja. */
    return `<span class="pw-nyil" style="transform:rotate(${(fok + 180) % 360}deg)">↑</span>`;
}

/**
 * Az időjárás lekérése és beírása a már megnyitott popupba.
 *
 * A popup HTML-je akkor épül fel, amikor a látogató a jelölőre
 * koppint – az adat viszont később érkezik. Ezért a sor üresen,
 * REJTVE kerül be, és ez a függvény tölti fel utólag.
 */
async function idojarastBetolt(el) {
    if (!el || el.dataset.betoltve) return;
    const lat = el.dataset.lat, lng = el.dataset.lng;
    if (!lat || !lng) return;

    /* Megjelöljük, hogy már dolgozunk rajta. A Leaflet ugyanazt a
       popupot újranyithatja anélkül, hogy újraépítené – enélkül
       minden megnyitás új kérést indítana. */
    el.dataset.betoltve = '1';

    let adat;
    try {
        const v = await fetch(`/api/idojaras?lat=${lat}&lon=${lng}`);
        adat = await v.json();
    } catch (e) {
        return;   // csendben elmarad
    }
    if (!adat || adat.hiba || adat.homerseklet === null) return;
    if (!el.isConnected) return;   // a popup közben bezárult

    const reszek = [];
    reszek.push(`<span class="pw-ikon">${idojarasIkon(adat.jel)}</span>`);
    reszek.push(`<span class="pw-fok">${Math.round(adat.homerseklet)}°C</span>`);

    if (adat.szel !== null) {
        reszek.push(
            `<span class="pw-adat">${szelNyil(adat.szelirany)}` +
            `${Math.round(adat.szel)} m/s</span>`
        );
    }
    if (adat.csapadek !== null && adat.csapadek > 0) {
        reszek.push(`<span class="pw-adat pw-eso">${adat.csapadek} mm</span>`);
    }

    el.innerHTML = reszek.join('');
    el.classList.add('van-adat');
}

/* ============================================================
   ADATLAP-SZÓTÁR  (popup, pályalista, státuszok)
   ------------------------------------------------------------
   Korábban ezek a feliratok MAGYARUL voltak beégetve a kódba,
   így egy angol vagy német látogató is magyar mezőneveket látott.
   Itt egy helyen, nyelvenként állnak.

   FONTOS: a PÁLYANEVEKET soha nem fordítjuk – csak a mezőneveket,
   státuszokat és irányokat. A pálya neve az adat része.
   ============================================================ */
/* ============================================================
   RÓLUNK / KONTAKT SZÖVEGEK
   ------------------------------------------------------------
   Korábban ez a két szöveg az index.html-be volt beégetve,
   MAGYARUL – vagyis egy angol vagy japán látogató is magyar
   szöveget kapott. Itt most mind a tíz nyelven áll.

   A pályaszám és az országszám {p} és {o} helyőrzővel szerepel,
   és FUTÁSIDŐBEN, a trackDatabase-ből számolódik. Így soha nem
   avul el: a korábbi szövegben "27 ország 230 pályája" állt,
   miközben már 30 ország 523 pályája volt az adatbázisban.
   ============================================================ */
const INFO_SZOTAR = {
    hu: {
        about: "Rólunk",
        contact: "Kontakt",
        p1: "A <b>Racecourse360</b> célja, hogy egyetlen, könnyen áttekinthető térképen mutassa be a nemzetközi ügetőversenypályákat – azok elhelyezkedését, alapadatait, működési státuszát és történetét.",
        p2: "Jelenleg <b>{o} ország {p} versenypályája</b> szerepel az adatbázisunkban, Skandináviától Ausztráliáig. Minden adatot nyilvánosan elérhető forrásokból (nemzeti ügetőszövetségek, a UET tagnyilvántartása, hivatalos pályalisták, sajtó) gyűjtünk össze, több forrás kereszthivatkozásával, saját szerkesztésben.",
        p3: "Az adatbázis folyamatosan épül és pontosodik. A pályák státuszát négy szinten jelöljük – aktív, felfüggesztett, ellenőrzés alatt, illetve véglegesen bezárt. Ahol egy adat nem megerősített, azt inkább jelöljük, mint hogy pontatlanságot közöljünk.",
        p4: "<b>Független oldal.</b> Nem állunk kapcsolatban a bemutatott versenypályákkal, üzemeltetőkkel vagy szövetségekkel. A hivatalos versenynaptárakért mindig az adott pálya saját honlapja az irányadó.",
        cGen: "Általános megkeresés, adatjavítás, együttműködés",
        cPriv: "Adatvédelem, GDPR-kérelmek",
        cOp: "Üzemeltető",
        cNote: "Ha egy pálya adatában pontatlanságot talál, vagy hiányzó pályát szeretne jelezni, kérjük, írjon nekünk – a visszajelzéseket köszönettel fogadjuk és beépítjük.",
        metForras: "Időjárási adatok: MET Norway"
    },
    en: {
        about: "About us",
        contact: "Contact",
        p1: "<b>Racecourse360</b> sets out to present the world's harness racing tracks on a single, clear map – their location, key facts, operating status and history.",
        p2: "The database currently covers <b>{p} racecourses in {o} countries</b>, from Scandinavia to Australia. All data is compiled from publicly available sources (national trotting federations, the UET membership register, official track lists, press), cross-referenced across several sources and edited in-house.",
        p3: "The database is continually growing and being refined. Track status is recorded at four levels – active, suspended, under verification, and permanently closed. Where a fact is not confirmed, we mark it as such rather than publish something inaccurate.",
        p4: "<b>An independent site.</b> We are not affiliated with the racecourses, operators or federations listed here. For official race calendars, the track's own website is always authoritative.",
        cGen: "General enquiries, corrections, partnerships",
        cPriv: "Privacy, GDPR requests",
        cOp: "Operator",
        cNote: "If you spot an inaccuracy or know of a track we have missed, please write to us – feedback is very welcome and we act on it.",
        metForras: "Weather data: MET Norway"
    },
    de: {
        about: "Über uns",
        contact: "Kontakt",
        p1: "<b>Racecourse360</b> zeigt die Trabrennbahnen der Welt auf einer einzigen, übersichtlichen Karte – Lage, Eckdaten, Betriebsstatus und Geschichte.",
        p2: "Derzeit umfasst die Datenbank <b>{p} Rennbahnen in {o} Ländern</b>, von Skandinavien bis Australien. Alle Angaben stammen aus öffentlich zugänglichen Quellen (nationale Trabrennverbände, UET-Mitgliederverzeichnis, offizielle Bahnlisten, Presse), mehrfach abgeglichen und redaktionell aufbereitet.",
        p3: "Die Datenbank wächst und wird laufend präzisiert. Der Status wird auf vier Stufen erfasst – aktiv, ausgesetzt, in Prüfung, dauerhaft geschlossen. Nicht bestätigte Angaben kennzeichnen wir lieber, als Ungenaues zu veröffentlichen.",
        p4: "<b>Unabhängige Seite.</b> Wir stehen in keiner Verbindung zu den aufgeführten Bahnen, Betreibern oder Verbänden. Für offizielle Rennkalender ist stets die Website der jeweiligen Bahn maßgeblich.",
        cGen: "Allgemeine Anfragen, Korrekturen, Kooperationen",
        cPriv: "Datenschutz, DSGVO-Anfragen",
        cOp: "Betreiber",
        cNote: "Wenn Ihnen eine Ungenauigkeit auffällt oder eine Bahn fehlt, schreiben Sie uns bitte – wir freuen uns über Rückmeldungen und arbeiten sie ein.",
        metForras: "Wetterdaten: MET Norway"
    },
    fr: {
        about: "À propos",
        contact: "Contact",
        p1: "<b>Racecourse360</b> présente les hippodromes de trot du monde entier sur une seule carte claire – situation, données clés, statut d'exploitation et histoire.",
        p2: "La base couvre actuellement <b>{p} hippodromes dans {o} pays</b>, de la Scandinavie à l'Australie. Toutes les données proviennent de sources publiques (fédérations nationales de trot, registre des membres de l'UET, listes officielles, presse), recoupées et éditées par nos soins.",
        p3: "La base s'enrichit et se précise en continu. Le statut est indiqué à quatre niveaux – en activité, suspendu, à vérifier, définitivement fermé. Lorsqu'une donnée n'est pas confirmée, nous préférons le signaler plutôt que publier une information inexacte.",
        p4: "<b>Site indépendant.</b> Nous ne sommes affiliés à aucun des hippodromes, exploitants ou fédérations cités. Pour les calendriers officiels, le site de l'hippodrome fait toujours foi.",
        cGen: "Demandes générales, corrections, partenariats",
        cPriv: "Confidentialité, demandes RGPD",
        cOp: "Exploitant",
        cNote: "Si vous constatez une inexactitude ou connaissez un hippodrome manquant, écrivez-nous – vos retours sont les bienvenus et pris en compte.",
        metForras: "Données météo : MET Norway"
    },
    sv: {
        about: "Om oss",
        contact: "Kontakt",
        p1: "<b>Racecourse360</b> visar världens travbanor på en enda överskådlig karta – läge, fakta, driftstatus och historia.",
        p2: "Databasen omfattar för närvarande <b>{p} banor i {o} länder</b>, från Skandinavien till Australien. Alla uppgifter är hämtade från offentliga källor (nationella travförbund, UET:s medlemsregister, officiella banlistor, press), korsrefererade och redigerade av oss.",
        p3: "Databasen byggs ut och förfinas löpande. Status anges på fyra nivåer – aktiv, pausad, under kontroll och permanent stängd. När en uppgift inte är bekräftad markerar vi det hellre än publicerar något oriktigt.",
        p4: "<b>Oberoende sajt.</b> Vi har ingen koppling till banorna, operatörerna eller förbunden som nämns. För officiella tävlingskalendrar gäller alltid banans egen webbplats.",
        cGen: "Allmänna frågor, rättelser, samarbeten",
        cPriv: "Integritet, GDPR-förfrågningar",
        cOp: "Operatör",
        cNote: "Om du hittar ett fel eller känner till en bana som saknas, hör gärna av dig – vi tar tacksamt emot återkoppling.",
        metForras: "Väderdata: MET Norway"
    },
    es: {
        about: "Sobre nosotros",
        contact: "Contacto",
        p1: "<b>Racecourse360</b> presenta los hipódromos de trote del mundo en un único mapa claro: ubicación, datos clave, estado operativo e historia.",
        p2: "La base de datos abarca actualmente <b>{p} hipódromos en {o} países</b>, de Escandinavia a Australia. Todos los datos proceden de fuentes públicas (federaciones nacionales de trote, registro de miembros de la UET, listas oficiales, prensa), contrastados y editados por nosotros.",
        p3: "La base crece y se precisa continuamente. El estado se indica en cuatro niveles: activo, suspendido, en verificación y cerrado definitivamente. Cuando un dato no está confirmado, preferimos señalarlo antes que publicar algo inexacto.",
        p4: "<b>Sitio independiente.</b> No estamos afiliados a los hipódromos, operadores ni federaciones mencionados. Para los calendarios oficiales, la web del hipódromo es siempre la referencia.",
        cGen: "Consultas generales, correcciones, colaboraciones",
        cPriv: "Privacidad, solicitudes RGPD",
        cOp: "Operador",
        cNote: "Si detecta una inexactitud o conoce un hipódromo que falte, escríbanos: agradecemos los comentarios y los incorporamos.",
        metForras: "Datos meteorológicos: MET Norway"
    },
    it: {
        about: "Chi siamo",
        contact: "Contatti",
        p1: "<b>Racecourse360</b> presenta gli ippodromi del trotto di tutto il mondo su un'unica mappa chiara: posizione, dati principali, stato operativo e storia.",
        p2: "La banca dati comprende attualmente <b>{p} ippodromi in {o} paesi</b>, dalla Scandinavia all'Australia. Tutti i dati provengono da fonti pubbliche (federazioni nazionali del trotto, registro soci UET, elenchi ufficiali, stampa), verificati su più fonti e curati da noi.",
        p3: "La banca dati cresce e si affina di continuo. Lo stato è indicato su quattro livelli: attivo, sospeso, in verifica e chiuso definitivamente. Quando un dato non è confermato, preferiamo segnalarlo piuttosto che pubblicare informazioni imprecise.",
        p4: "<b>Sito indipendente.</b> Non siamo affiliati agli ippodromi, ai gestori o alle federazioni citati. Per i calendari ufficiali fa sempre fede il sito dell'ippodromo.",
        cGen: "Richieste generali, correzioni, collaborazioni",
        cPriv: "Privacy, richieste GDPR",
        cOp: "Gestore",
        cNote: "Se nota un'imprecisione o conosce un ippodromo mancante, ci scriva: i riscontri sono benvenuti e vengono recepiti.",
        metForras: "Dati meteo: MET Norway"
    },
    ja: {
        about: "私たちについて",
        contact: "お問い合わせ",
        p1: "<b>Racecourse360</b> は、世界の繋駕速歩競走場を一枚の見やすい地図にまとめています。所在地、基本データ、開催状況、そして歴史。",
        p2: "現在、データベースには<b>{o}か国の{p}競走場</b>が収録されています（北欧からオーストラリアまで）。すべてのデータは公開情報（各国速歩競走連盟、UET会員名簿、公式競走場一覧、報道）から収集し、複数の情報源で照合のうえ独自に編集しています。",
        p3: "データベースは継続的に拡充・精査されています。開催状況は4段階（開催中・休止中・確認中・閉鎖）で示します。未確認の情報は、不正確な内容を掲載するより、その旨を明示する方針です。",
        p4: "<b>独立したサイトです。</b> 掲載している競走場・運営者・連盟とは一切関係がありません。公式の開催日程は、必ず各競走場の公式サイトをご確認ください。",
        cGen: "一般のお問い合わせ・データ訂正・協業",
        cPriv: "プライバシー、GDPR に関するご請求",
        cOp: "運営者",
        cNote: "データの誤りにお気づきの場合、または未掲載の競走場をご存じの場合は、ぜひご連絡ください。ご意見は歓迎し、反映いたします。",
        metForras: "気象データ：MET Norway"
    },
    zh: {
        about: "关于我们",
        contact: "联系我们",
        p1: "<b>Racecourse360</b> 旨在用一张清晰的地图呈现全球轻驾车赛马场——位置、基本资料、运营状态与历史。",
        p2: "数据库目前收录<b>{o}个国家的{p}处赛马场</b>，从北欧到澳大利亚。所有资料均来自公开来源（各国轻驾车赛马协会、UET 会员名录、官方赛马场名单、新闻报道），经多方交叉核对并由我们自行编辑。",
        p3: "数据库持续扩充与完善。赛马场状态分为四级：运营中、暂停、待核实、已永久关闭。若某项资料未获确认，我们宁可标注说明，也不发布不准确的内容。",
        p4: "<b>独立网站。</b> 我们与所列赛马场、运营方或协会均无隶属关系。官方赛程请以各赛马场自身网站为准。",
        cGen: "一般咨询、资料更正、合作",
        cPriv: "隐私与 GDPR 请求",
        cOp: "运营方",
        cNote: "若您发现资料有误，或知道尚未收录的赛马场，欢迎与我们联系——我们感谢并会采纳您的反馈。",
        metForras: "气象数据：MET Norway"
    },
    ar: {
        about: "من نحن",
        contact: "اتصل بنا",
        p1: "يهدف <b>Racecourse360</b> إلى عرض مضامير سباق الهرولة حول العالم على خريطة واحدة واضحة – الموقع والبيانات الأساسية وحالة التشغيل والتاريخ.",
        p2: "تضم قاعدة البيانات حاليًا <b>{p} مضمارًا في {o} دولة</b>، من إسكندنافيا إلى أستراليا. جُمعت جميع البيانات من مصادر متاحة للجمهور (الاتحادات الوطنية، سجل أعضاء UET، القوائم الرسمية، الصحافة)، مع المقارنة بين عدة مصادر وتحريرها داخليًا.",
        p3: "تتوسع قاعدة البيانات وتزداد دقة باستمرار. تُسجَّل الحالة على أربعة مستويات: نشط، متوقف مؤقتًا، قيد التحقق، ومغلق نهائيًا. وحين لا تكون المعلومة مؤكدة، نفضّل الإشارة إلى ذلك بدل نشر معلومة غير دقيقة.",
        p4: "<b>موقع مستقل.</b> لا تربطنا أي صلة بالمضامير أو المشغّلين أو الاتحادات المذكورة. وللاطلاع على الروزنامة الرسمية، يبقى موقع المضمار نفسه هو المرجع.",
        cGen: "الاستفسارات العامة والتصحيحات والشراكات",
        cPriv: "الخصوصية وطلبات اللائحة العامة لحماية البيانات",
        cOp: "المشغّل",
        cNote: "إذا لاحظت خطأً أو كنت تعرف مضمارًا غير مُدرَج، فيرجى مراسلتنا – نرحّب بالملاحظات ونأخذها بعين الاعتبار.",
        metForras: "بيانات الطقس: MET Norway"
    }
};

/** Az aktuális ország- és pályaszám az adatbázisból. */
function adatSzamok() {
    const isok = Object.keys(trackDatabase);
    return { o: isok.length, p: isok.reduce((n, i) => n + trackDatabase[i].length, 0) };
}

/** Egy INFO szöveg lekérése, a helyőrzők behelyettesítésével. */
function info(kulcs) {
    const d = INFO_SZOTAR[aktualisNyelv] || INFO_SZOTAR.en;
    const sz = (d && d[kulcs] !== undefined) ? d[kulcs] : (INFO_SZOTAR.en[kulcs] || '');
    const n = adatSzamok();
    return sz.replace('{o}', n.o).replace('{p}', n.p);
}

/** A Rólunk / Kontakt modal tartalmának felépítése az aktuális nyelven. */
function infoModalFrissit() {
    const EMAIL_INFO = 'info@racecourse360.com';
    const EMAIL_PRIV = 'privacy@racecourse360.com';
    const CEG = 'Candidus Solution Kft.<br>2040 Budaörs, Domb utca 14.<br>Magyarország';

    const fulAbout = document.getElementById('infoTabAbout');
    const fulContact = document.getElementById('infoTabContact');
    if (fulAbout) fulAbout.textContent = info('about');
    if (fulContact) fulContact.textContent = info('contact');

    /* FORRÁSMEGJELÖLÉS
       A MET Norway feltüntetése a CC BY 4.0 licenc FELTÉTELE,
       nem udvariassági kérdés.

       Miért ide és nem (csak) a láblécbe: a földgömb lábléce
       kis képernyőn el van rejtve – ott viszont a látogatók
       többsége van. A "Rólunk" ablak minden eszközön elérhető,
       tehát a feltüntetés ténylegesen megvalósul.

       A statikus oldalak láblécében is szerepel (generator.mjs),
       az ugyanis mindig látszik. */
    const forrasSor =
        `<p style="margin-top:16px;font-size:0.75rem;color:#a89383;">` +
        `<a href="https://www.met.no/" rel="noopener" target="_blank">${info('metForras')}</a>` +
        ` &middot; CC BY 4.0</p>`;

    /* A DEKLARÁCIÓ SORRENDJE ITT HIBA VOLT (javítva 2026-11-29).
       Ez a const KORÁBBAN a felhasználása ALATT állt, 13 sorral
       később. A const a temporal dead zone miatt nem olvasható a
       deklarációja előtt, ezért az `+ forrasSor` kifejezés
       "Cannot access 'forrasSor' before initialization" hibát dobott,
       és az infoModalFrissit() MINDEN hívásnál elszállt: a Rólunk
       ablak tartalma soha nem épült fel, és vele a fenti,
       licencfeltételként kötelező MET Norway-feltüntetés sem. */

    const a = document.querySelector('[data-info="about"]');
    if (a) a.innerHTML =
        `<h2>${info('about')}</h2>` +
        `<p>${info('p1')}</p><p>${info('p2')}</p>` +
        `<p>${info('p3')}</p><p>${info('p4')}</p>` +
        `<p><b>${info('cOp')}:</b> Candidus Solution Kft. (2040 Budaörs, Domb utca 14.)</p>` +
        `<p style="margin-top:14px;font-size:0.8rem;color:#94a3b8;">${info('cNote')} ` +
        `<a href="mailto:${EMAIL_INFO}">${EMAIL_INFO}</a></p>` + forrasSor;

    const c = document.querySelector('[data-info="contact"]');
    if (c) c.innerHTML =
        `<h2>${info('contact')}</h2>` +
        `<p><b>${info('cGen')}:</b><br><a href="mailto:${EMAIL_INFO}">${EMAIL_INFO}</a></p>` +
        `<p><b>${info('cPriv')}:</b><br><a href="mailto:${EMAIL_PRIV}">${EMAIL_PRIV}</a></p>` +
        `<p><b>${info('cOp')}:</b><br>${CEG}</p>` +
        `<p style="margin-top:14px;font-size:0.8rem;color:#94a3b8;">${info('cNote')}</p>`;
}

const ADATLAP_SZOTAR = {
    hu: { stHistorical: "Történelmi helyszín", nagyversenyek: "Kiemelt versenyek", menuTracks: "Pályák", city: "Település", region: "Régió", founded: "Alapítás éve", length: "Pálya hossza", direction: "Irány", dirLeft: "balkéz", dirRight: "jobbkéz", surface: "Pálya talaja", ownSite: "Pálya honlapja", operatorSite: "Üzemeltető honlapja", officialSite: "Hivatalos oldal", org: "Szervezet", status: "Státusz", stActive: "Aktív", stInactive: "Felfüggesztve", stPeriodic: "Időszakos", stUnknown: "Ismeretlen – ellenőrzendő", stClosed: "Véglegesen bezárt", detailPage: "Megnyitás önálló oldalként", globeLink: "Megnézem a földgömbön", countries: "Országok", history: "Történelem", historyOf: "ügetősport története", trackWord: "ügetőpálya", dirLeftLong: "balkéz (óramutatóval ellentétes)", dirRightLong: "jobbkéz (óramutató szerinti)", sfGrass: "fű", sfSand: "homok", sfEarth: "föld", sfCinder: "salak", sfGravel: "zúzalék", sfPozzolana: "puccolán", orgNational: "Országos szervezet", orgRacing: "Versenyek szervezése", orgGeneric: "Versenyszervezet", noOwnSite: "nincs saját honlap", noExact: "nincs pontos adat", trotSince: "ügetőverseny {} óta", na: "nincs adat", oiCount: "dokumentált <b>ügető</b> versenypálya", oiHint1: "A megtekintéshez válassz szakágat:", oiHint2: "kattints fent az <b>Ügető</b> gombra", oiClose: "Bezárás", trackCount: "pálya", menuRaces: "Versenyek", menuBreeding: "Fajtatörténet", toDay: "Váltás világos Földre", toNight: "Váltás éjszakai Földre", hirdetes: "Hirdetés", partnerAjanlat: "Ajánlatok a közelben", partnerJelzes: "Partnerlink – ha ezen keresztül foglalsz, jutalékot kapunk. Neked nem kerül többe.", szallasGomb: "Szállás keresése", helyiIdo: "Helyi idő", szel: "szél", csapadek: "csapadék", idojarasForras: "Időjárás: MET Norway" },
    en: { stHistorical: "Historical venue", nagyversenyek: "Featured races", menuTracks: "Tracks", city: "Town", region: "Region", founded: "Founded", length: "Track length", direction: "Direction", dirLeft: "left-handed", dirRight: "right-handed", surface: "Track surface", ownSite: "Track website", operatorSite: "Operator website", officialSite: "Official website", org: "Organisation", status: "Status", stActive: "Active", stInactive: "Suspended", stPeriodic: "Occasional racing", stUnknown: "Unknown – to be verified", stClosed: "Permanently closed", detailPage: "Open as a standalone page", globeLink: "View on the globe", countries: "Countries", history: "History", historyOf: "harness racing history", trackWord: "harness racing track", dirLeftLong: "left-handed (anti-clockwise)", dirRightLong: "right-handed (clockwise)", sfGrass: "turf", sfSand: "sand", sfEarth: "dirt", sfCinder: "cinder", sfGravel: "crushed stone", sfPozzolana: "pozzolana", orgNational: "National body", orgRacing: "Racing organiser", orgGeneric: "Racing body", noOwnSite: "no dedicated website", noExact: "no exact data", trotSince: "harness racing since {}", na: "no data", oiCount: "documented <b>harness racing</b> tracks", oiHint1: "Choose a discipline to view them:", oiHint2: "tap the <b>Trotting</b> button above", oiClose: "Close", trackCount: "tracks", menuRaces: "Races", menuBreeding: "Breed history", toDay: "Switch to daylight Earth", toNight: "Switch to night Earth", hirdetes: "Advertisement", partnerAjanlat: "Nearby offers", partnerJelzes: "Partner link – we earn a commission if you book through it. No extra cost to you.", szallasGomb: "Find accommodation", helyiIdo: "Local time", szel: "wind", csapadek: "precip.", idojarasForras: "Weather: MET Norway" },
    de: { stHistorical: "Historischer Austragungsort", nagyversenyek: "Ausgewählte Rennen", menuTracks: "Bahnen", city: "Ort", region: "Region", founded: "Gegründet", length: "Bahnlänge", direction: "Laufrichtung", dirLeft: "linksherum", dirRight: "rechtsherum", surface: "Bahnbelag", ownSite: "Website der Bahn", operatorSite: "Website des Betreibers", officialSite: "Offizielle Website", org: "Verband", status: "Status", stActive: "Aktiv", stInactive: "Ausgesetzt", stPeriodic: "Gelegentlicher Rennbetrieb", stUnknown: "Unbekannt – zu prüfen", stClosed: "Dauerhaft geschlossen", detailPage: "Als eigene Seite öffnen", globeLink: "Auf dem Globus ansehen", countries: "Länder", history: "Geschichte", historyOf: "Geschichte des Trabrennsports", trackWord: "Trabrennbahn", dirLeftLong: "linksherum (gegen den Uhrzeigersinn)", dirRightLong: "rechtsherum (im Uhrzeigersinn)", sfGrass: "Gras", sfSand: "Sand", sfEarth: "Naturboden", sfCinder: "Schlacke", sfGravel: "Schotter", sfPozzolana: "Puzzolanerde", orgNational: "Nationaler Verband", orgRacing: "Rennveranstalter", orgGeneric: "Rennverband", noOwnSite: "keine eigene Website", noExact: "keine genauen Angaben", trotSince: "Trabrennen seit {}", na: "keine Angabe", oiCount: "dokumentierte <b>Trabrennbahnen</b>", oiHint1: "Wähle eine Disziplin zur Anzeige:", oiHint2: "oben auf <b>Trab</b> tippen", oiClose: "Schließen", trackCount: "Bahnen", menuRaces: "Rennen", menuBreeding: "Zuchtgeschichte", toDay: "Zur Tag-Ansicht wechseln", toNight: "Zur Nacht-Ansicht wechseln", hirdetes: "Anzeige", partnerAjanlat: "Angebote in der Nähe", partnerJelzes: "Partnerlink – bei Buchung erhalten wir eine Provision. Für Sie ohne Mehrkosten.", szallasGomb: "Unterkunft suchen", helyiIdo: "Ortszeit", szel: "Wind", csapadek: "Nied.", idojarasForras: "Wetter: MET Norway" },
    fr: { stHistorical: "Site historique", nagyversenyek: "Courses phares", menuTracks: "Hippodromes", city: "Commune", region: "Région", founded: "Fondé en", length: "Longueur de la piste", direction: "Sens de course", dirLeft: "main gauche", dirRight: "main droite", surface: "Nature de la piste", ownSite: "Site de l'hippodrome", operatorSite: "Site de l'exploitant", officialSite: "Site officiel", org: "Organisation", status: "Statut", stActive: "En activité", stInactive: "Suspendu", stPeriodic: "Courses occasionnelles", stUnknown: "Inconnu – à vérifier", stClosed: "Définitivement fermé", detailPage: "Ouvrir en page autonome", globeLink: "Voir sur le globe", countries: "Pays", history: "Histoire", historyOf: "histoire du trot", trackWord: "hippodrome de trot", dirLeftLong: "main gauche (sens antihoraire)", dirRightLong: "main droite (sens horaire)", sfGrass: "herbe", sfSand: "sable", sfEarth: "terre", sfCinder: "cendrée", sfGravel: "gravillon", sfPozzolana: "pouzzolane", orgNational: "Organisme national", orgRacing: "Organisateur des courses", orgGeneric: "Organisme de courses", noOwnSite: "pas de site propre", noExact: "donnée exacte inconnue", trotSince: "courses de trot depuis {}", na: "non renseigné", oiCount: "hippodromes de <b>trot</b> documentés", oiHint1: "Choisissez une discipline pour les afficher :", oiHint2: "appuyez sur <b>Trot</b> en haut", oiClose: "Fermer", trackCount: "hippodromes", menuRaces: "Courses", menuBreeding: "Histoire de la race", toDay: "Passer à la Terre de jour", toNight: "Passer à la Terre de nuit", hirdetes: "Publicité", partnerAjanlat: "Offres à proximité", partnerJelzes: "Lien partenaire – nous percevons une commission si vous réservez. Sans surcoût pour vous.", szallasGomb: "Chercher un hébergement", helyiIdo: "Heure locale", szel: "vent", csapadek: "précip.", idojarasForras: "Météo : MET Norway" },
    sv: { stHistorical: "Historisk bana", nagyversenyek: "Utvalda lopp", menuTracks: "Banor", city: "Ort", region: "Region", founded: "Grundad", length: "Banlängd", direction: "Löpriktning", dirLeft: "vänster", dirRight: "höger", surface: "Banunderlag", ownSite: "Banans webbplats", operatorSite: "Operatörens webbplats", officialSite: "Officiell webbplats", org: "Organisation", status: "Status", stActive: "Aktiv", stInactive: "Pausad", stPeriodic: "Enstaka tävlingsdagar", stUnknown: "Okänd – behöver kontrolleras", stClosed: "Permanent stängd", detailPage: "Öppna som egen sida", globeLink: "Visa på jordgloben", countries: "Länder", history: "Historia", historyOf: "travsportens historia", trackWord: "travbana", dirLeftLong: "vänster (moturs)", dirRightLong: "höger (medurs)", sfGrass: "gräs", sfSand: "sand", sfEarth: "jord", sfCinder: "slagg", sfGravel: "grus", sfPozzolana: "pozzolan", orgNational: "Nationellt förbund", orgRacing: "Tävlingsarrangör", orgGeneric: "Tävlingsorganisation", noOwnSite: "ingen egen webbplats", noExact: "exakt uppgift saknas", trotSince: "travlopp sedan {}", na: "uppgift saknas", oiCount: "dokumenterade <b>trav</b>banor", oiHint1: "Välj gren för att visa dem:", oiHint2: "tryck på <b>Trav</b> ovan", oiClose: "Stäng", trackCount: "banor", menuRaces: "Lopp", menuBreeding: "Rasens historia", toDay: "Byt till dagsljus", toNight: "Byt till natt", hirdetes: "Annons", partnerAjanlat: "Erbjudanden i närheten", partnerJelzes: "Partnerlänk – vi får provision om du bokar. Ingen extra kostnad för dig.", szallasGomb: "Hitta boende", helyiIdo: "Lokal tid", szel: "vind", csapadek: "nederbörd", idojarasForras: "Väder: MET Norway" },
    es: { stHistorical: "Sede histórica", nagyversenyek: "Carreras destacadas", menuTracks: "Hipódromos", city: "Localidad", region: "Región", founded: "Fundado en", length: "Longitud de la pista", direction: "Sentido de carrera", dirLeft: "a izquierdas", dirRight: "a derechas", surface: "Superficie", ownSite: "Sitio web del hipódromo", operatorSite: "Sitio web del operador", officialSite: "Sitio oficial", org: "Organización", status: "Estado", stActive: "Activo", stInactive: "Suspendido", stPeriodic: "Carreras ocasionales", stUnknown: "Desconocido – por verificar", stClosed: "Cerrado definitivamente", detailPage: "Abrir como página independiente", globeLink: "Ver en el globo", countries: "Países", history: "Historia", historyOf: "historia del trote", trackWord: "hipódromo de trote", dirLeftLong: "a izquierdas (sentido antihorario)", dirRightLong: "a derechas (sentido horario)", sfGrass: "hierba", sfSand: "arena", sfEarth: "tierra", sfCinder: "ceniza", sfGravel: "grava", sfPozzolana: "puzolana", orgNational: "Organismo nacional", orgRacing: "Organizador de carreras", orgGeneric: "Organismo de carreras", noOwnSite: "sin sitio propio", noExact: "sin dato exacto", trotSince: "carreras de trote desde {}", na: "sin datos", oiCount: "hipódromos de <b>trote</b> documentados", oiHint1: "Elige una disciplina para verlos:", oiHint2: "pulsa <b>Trote</b> arriba", oiClose: "Cerrar", trackCount: "pistas", menuRaces: "Carreras", menuBreeding: "Historia de la raza", toDay: "Cambiar a la Tierra diurna", toNight: "Cambiar a la Tierra nocturna", hirdetes: "Publicidad", partnerAjanlat: "Ofertas cercanas", partnerJelzes: "Enlace de afiliado – recibimos una comisión si reservas. Sin coste adicional para ti.", szallasGomb: "Buscar alojamiento", helyiIdo: "Hora local", szel: "viento", csapadek: "precip.", idojarasForras: "Meteorología: MET Norway" },
    it: { stHistorical: "Sede storica", nagyversenyek: "Corse di rilievo", menuTracks: "Ippodromi", city: "Località", region: "Regione", founded: "Fondato nel", length: "Lunghezza della pista", direction: "Senso di marcia", dirLeft: "sinistrorso", dirRight: "destrorso", surface: "Fondo della pista", ownSite: "Sito dell'ippodromo", operatorSite: "Sito del gestore", officialSite: "Sito ufficiale", org: "Organizzazione", status: "Stato", stActive: "Attivo", stInactive: "Sospeso", stPeriodic: "Corse occasionali", stUnknown: "Sconosciuto – da verificare", stClosed: "Chiuso definitivamente", detailPage: "Apri come pagina autonoma", globeLink: "Vedi sul globo", countries: "Paesi", history: "Storia", historyOf: "storia del trotto", trackWord: "ippodromo del trotto", dirLeftLong: "sinistrorso (antiorario)", dirRightLong: "destrorso (orario)", sfGrass: "erba", sfSand: "sabbia", sfEarth: "terra", sfCinder: "scoria", sfGravel: "pietrisco", sfPozzolana: "pozzolana", orgNational: "Ente nazionale", orgRacing: "Organizzatore delle corse", orgGeneric: "Organismo delle corse", noOwnSite: "nessun sito proprio", noExact: "dato esatto non disponibile", trotSince: "corse al trotto dal {}", na: "dato non disponibile", oiCount: "ippodromi del <b>trotto</b> documentati", oiHint1: "Scegli una disciplina per visualizzarli:", oiHint2: "tocca <b>Trotto</b> in alto", oiClose: "Chiudi", trackCount: "piste", menuRaces: "Corse", menuBreeding: "Storia della razza", toDay: "Passa alla Terra diurna", toNight: "Passa alla Terra notturna", hirdetes: "Pubblicità", partnerAjanlat: "Offerte nelle vicinanze", partnerJelzes: "Link partner – riceviamo una commissione se prenoti. Nessun costo aggiuntivo per te.", szallasGomb: "Cerca alloggio", helyiIdo: "Ora locale", szel: "vento", csapadek: "precip.", idojarasForras: "Meteo: MET Norway" },
    ja: { stHistorical: "歴史的開催地", nagyversenyek: "注目の競走", menuTracks: "競馬場", city: "所在地", region: "地域", founded: "開設年", length: "走路の長さ", direction: "走行方向", dirLeft: "左回り", dirRight: "右回り", surface: "走路面", ownSite: "競馬場の公式サイト", operatorSite: "運営者のサイト", officialSite: "公式サイト", org: "団体", status: "状況", stActive: "開催中", stInactive: "休止中", stPeriodic: "不定期開催", stUnknown: "不明 – 要確認", stClosed: "閉鎖", detailPage: "単独ページで開く", globeLink: "地球儀で見る", countries: "国", history: "歴史", historyOf: "繋駕速歩競走の歴史", trackWord: "繋駕速歩競走場", dirLeftLong: "左回り（反時計回り）", dirRightLong: "右回り（時計回り）", sfGrass: "芝", sfSand: "砂", sfEarth: "ダート", sfCinder: "シンダー", sfGravel: "砕石", sfPozzolana: "ポッツォラーナ", orgNational: "統括団体", orgRacing: "競走主催", orgGeneric: "競走団体", noOwnSite: "公式サイトなし", noExact: "正確なデータなし", trotSince: "{}年から繋駕速歩競走", na: "データなし", oiCount: "件の<b>繋駕速歩競走</b>場を収録", oiHint1: "表示するには競走種別を選んでください：", oiHint2: "上の「<b>速歩</b>」ボタンをタップ", oiClose: "閉じる", trackCount: "場", menuRaces: "レース", menuBreeding: "品種の歴史", toDay: "昼の地球に切り替え", toNight: "夜の地球に切り替え", hirdetes: "広告", partnerAjanlat: "近隣のご案内", partnerJelzes: "アフィリエイトリンク – ご予約時に手数料を受け取ります。追加費用はかかりません。", szallasGomb: "宿泊先を探す", helyiIdo: "現地時刻", szel: "風", csapadek: "降水", idojarasForras: "天気：MET Norway" },
    zh: { stHistorical: "历史场地", nagyversenyek: "重点赛事", menuTracks: "赛马场", city: "所在地", region: "地区", founded: "建立年份", length: "赛道长度", direction: "跑行方向", dirLeft: "左转", dirRight: "右转", surface: "赛道地面", ownSite: "赛马场网站", operatorSite: "运营方网站", officialSite: "官方网站", org: "组织", status: "状态", stActive: "运营中", stInactive: "暂停运营", stPeriodic: "不定期举办", stUnknown: "未知 – 待核实", stClosed: "已永久关闭", detailPage: "以独立页面打开", globeLink: "在地球仪上查看", countries: "国家", history: "历史", historyOf: "轻驾车赛马历史", trackWord: "轻驾车赛马场", dirLeftLong: "左转（逆时针）", dirRightLong: "右转（顺时针）", sfGrass: "草地", sfSand: "沙地", sfEarth: "泥地", sfCinder: "煤渣", sfGravel: "碎石", sfPozzolana: "火山灰", orgNational: "全国机构", orgRacing: "赛事组织", orgGeneric: "赛事机构", noOwnSite: "无独立网站", noExact: "无确切数据", trotSince: "自{}年起举办轻驾车赛马", na: "暂无数据", oiCount: "处已收录的<b>轻驾车赛马</b>场", oiHint1: "请选择赛种以查看：", oiHint2: "点击上方的「<b>快步</b>」按钮", oiClose: "关闭", trackCount: "处", menuRaces: "赛事", menuBreeding: "品种历史", toDay: "切换至白昼地球", toNight: "切换至夜间地球", hirdetes: "广告", partnerAjanlat: "附近推荐", partnerJelzes: "合作链接 – 通过此链接预订我们将获得佣金，您无需额外付费。", szallasGomb: "查找住宿", helyiIdo: "当地时间", szel: "风", csapadek: "降水", idojarasForras: "天气：MET Norway" },
    ar: { stHistorical: "موقع تاريخي", nagyversenyek: "سباقات مميزة", menuTracks: "المضامير", city: "البلدة", region: "المنطقة", founded: "سنة التأسيس", length: "طول المضمار", direction: "اتجاه السباق", dirLeft: "يسار", dirRight: "يمين", surface: "أرضية المضمار", ownSite: "موقع المضمار", operatorSite: "موقع المشغّل", officialSite: "الموقع الرسمي", org: "الهيئة", status: "الحالة", stActive: "نشط", stInactive: "متوقف مؤقتًا", stPeriodic: "سباقات متقطعة", stUnknown: "غير معروف – قيد التحقق", stClosed: "مغلق نهائيًا", detailPage: "فتح كصفحة مستقلة", globeLink: "عرض على الكرة الأرضية", countries: "الدول", history: "التاريخ", historyOf: "تاريخ سباق الهرولة", trackWord: "مضمار سباق الهرولة", dirLeftLong: "يسار (عكس عقارب الساعة)", dirRightLong: "يمين (مع عقارب الساعة)", sfGrass: "عشب", sfSand: "رمل", sfEarth: "تراب", sfCinder: "خبث", sfGravel: "حصى", sfPozzolana: "البوزولانا", orgNational: "الهيئة الوطنية", orgRacing: "منظّم السباقات", orgGeneric: "هيئة السباقات", noOwnSite: "لا يوجد موقع خاص", noExact: "لا توجد بيانات دقيقة", trotSince: "سباقات الهرولة منذ {}", na: "لا توجد بيانات", oiCount: "مضمار <b>هرولة</b> موثق", oiHint1: "اختر نوع السباق لعرضها:", oiHint2: "اضغط زر <b>الهرولة</b> بالأعلى", oiClose: "إغلاق", trackCount: "مضمار", menuRaces: "السباقات", menuBreeding: "تاريخ السلالة", toDay: "التبديل إلى الأرض نهارًا", toNight: "التبديل إلى الأرض ليلًا", hirdetes: "إعلان", partnerAjanlat: "عروض قريبة", partnerJelzes: "رابط شراكة – نحصل على عمولة عند الحجز، دون أي تكلفة إضافية عليك.", szallasGomb: "البحث عن إقامة", helyiIdo: "الوقت المحلي", szel: "رياح", csapadek: "هطول", idojarasForras: "الطقس: MET Norway" }
};

/** Egy felirat lekérése az aktuális nyelven. Hiány esetén angolra esik vissza. */
function ui(kulcs) {
    const d = ADATLAP_SZOTAR[aktualisNyelv] || ADATLAP_SZOTAR.en;
    return (d && d[kulcs] !== undefined) ? d[kulcs] : (ADATLAP_SZOTAR.en[kulcs] || '');
}

/* A státuszfeliratok FÜGGVÉNNYEL készülnek, nem konstansként.
   Ha konstans lenne, a betöltéskori nyelven ragadna, és későbbi
   nyelvváltáskor magyarul maradna. */
/* ============================================================
   MIT JELENT AZ EGYES STÁTUSZ — a döntés szabálya
   ------------------------------------------------------------
   Ez a lista nem stílus kérdése, hanem az adatminőségé. Amíg nem
   volt leírva, két jóhiszemű döntés mondhatott ellent egymásnak:
   a pozsonyi Starý háj például „inaktív" volt azzal az indokkal,
   hogy a rendszeres üzem 2012-ben leállt – miközben a szlovák
   Derbyt 2026-ban is ott futották.

   A szabály a VERSENYNAPRA épül, nem az üzem jellegére:

     active      VAN NAPTÁR SZERINTI VERSENYE: az elmúlt 12 hónapban
                 volt versenynapja, VAGY szerepel a futó szezon
                 hivatalos naptárában. EGYETLEN dokumentált
                 versenynap is elég.
     periodic    IDŐSZAKOS. Tudjuk róla, hogy versenypálya, de a FUTÓ
                 naptárban NINCS versenynapja – a versenyzés
                 rendszertelen, évekre is kihagyhat. Ide tartozik a
                 szezonján kívül álló szezonális pálya is.
     inactive    FELFÜGGESZTVE – és CSAK dokumentált esetben.
                 Forrással igazolt, hogy a pálya ABBAHAGYTA a
                 versenyrendezést: hatósági tiltás, elvont engedély,
                 bejelentett szünet, vagy a szövetségi jegyzékből
                 való kikerülés. Ha nincs ilyen forrás, a rekord nem
                 ide tartozik, hanem periodic vagy unknown lesz.
     unknown     NEM TUDJUK. Szerepel valamelyik nyilvántartásban,
                 de sem versenynapra, sem megszűnésre nincs
                 bizonyítékunk.
     closed      dokumentáltan megszűnt rajta a versenyzés, forrással,
                 ÉS a megszűnés 2010-ben vagy azután történt.
     historical  a versenyzés 2010 ELŐTT szűnt meg rajta.

   A HÁROM KÖZÉPSŐ ÁLLAPOT SZÉTVÁLASZTÁSA (tulajdonosi döntés,
   2026-12-06): "a felfüggesztve vagy inaktív státuszt csak akkor
   használjuk, ha dokumentált az adat; ha nem, akkor ismeretlen, ha
   nem tudjuk, vagy időszakos".

   MIÉRT KELLETT: korábban az `inactive` három esetet gyűjtött össze
   (felfüggesztve, időszakos, szezonális), és a felületen egyetlen
   címkét kapott: "Inaktív / felfüggesztve". Ez a tizenhét rekordból
   tízre NEM volt igaz. A szerb falusi pályák például egy-egy
   dokumentált versenynapot rendeznek évente – aki 2026. június 7-én
   versenyt tartott, az nincs felfüggesztve. A címke olyat állított,
   amire nem volt forrásunk; a "felfüggesztve" szó ettől kezdve
   bizonyítást kíván.

   A KÉTNAPOS KÜSZÖB MEGSZŰNT (tulajdonosi döntés, 2026-12-07):
   "ahol van naptár szerinti verseny, az legyen zöld". Korábban az
   aktív státuszhoz évi KÉT versenynap kellett, és az alatta lévők
   narancsok voltak. Ez tíz pályát minősített le olyat, amelyik
   bizonyítottan futott: kilenc szerb falusi pályát, amelyek a UKSS
   2026-os EREDMÉNYlistáján szerepelnek egy-egy lefutott nappal, és a
   portugál Santo Tirsót a 2026-04-26-i bajnoki fordulóval. Egy
   lefutott versenynap is versenynap. Innentől a `periodic` nem a
   "keveset fut" esete, hanem azé a pályáé, amelynek a FUTÓ naptárban
   egyáltalán NINCS napja.

   NÉGY KÉRDÉS, NÉGY VÁLASZ:
     Van naptár szerinti versenynapja?         -> active    (zöld)
     Versenypálya, de a naptárban nincs napja? -> periodic  (narancs)
     Tudjuk, hogy ABBAHAGYTA, forrással?       -> inactive  (narancs)
     Nem tudjuk, versenyez-e egyáltalán?       -> unknown   (sárga)

   A CLOSED / HISTORICAL HATÁRVONAL (tulajdonosi döntés, 2026-11-27):
   a kettő között kizárólag a DÁTUM dönt, 2010-es vágással. Nem az,
   hogy a pálya fizikailag megvan-e még. Egy 2013-ban lebontott pálya
   tehát closed (piros), nem historical (szürke), mert a megszűnése
   2010 utáni; egy 1953-ban megszűnt pálya historical, akkor is, ha a
   területe ma is beazonosítható.

   A megjelenítés:
     zöld   #22c55e  active
     narancs #d97706 periodic     (időszakos – fut, de keveset)
     narancs #d97706 inactive     (felfüggesztve – dokumentáltan áll)
     sárga  #fde047  unknown      (nem tudjuk)
     piros  #ef4444  closed       (2010-tól megszűnt)
     szürke #9ca3af  historical   (2010 előtt megszűnt)

   A periodic és az inactive SZÁNDÉKOSAN azonos színű: a térképen
   mindkettő azt jelenti, hogy a pálya létezik, de nem fut rendesen.
   A kettő közti különbség a jelölőn nem fér el, az adatlap címkéjén
   viszont igen – oda tartozik.

   A tools/statusz.mjs ugyanezt a szabályt alkalmazza gépileg, és
   SOHA nem javasol változást, ha egyetlen versenynaptárat sem ért el:
   a bizonyíték hiánya nem a hiány bizonyítéka.
   ============================================================ */
function statuszSzoveg(kulcs) {
    const map = {
        active:   { szotar: 'stActive',   cls: 'st-active' },
        periodic: { szotar: 'stPeriodic', cls: 'st-periodic' },
        inactive: { szotar: 'stInactive', cls: 'st-inactive' },
        unknown:  { szotar: 'stUnknown',  cls: 'st-unknown' },
        closed:   { szotar: 'stClosed',   cls: 'st-closed' },
        /* TÖRTÉNELMI HELYSZÍN – nem azonos a 'closed'-dal:
           az a modern adatgyűjtésünk idején még működő, azóta
           megszűnt pálya; ez a már nem létező, kizárólag
           történeti forrásból ismert helyszín. */
        historical: { szotar: 'stHistorical', cls: 'st-historical' }
    };
    const e = map[kulcs] || map.active;
    return { label: ui(e.szotar), cls: e.cls };
}

// ================================================================
// 1) PÁLYA-ADATBÁZIS
// ================================================================
const DATA_ISO_CODES = Object.keys(trackDatabase); // ["SWE", "FRA"]

/* ============================================================
   ÁTMENETI KAPCSOLÓK — a galopp szakág indulásáig (2026-11)
   ------------------------------------------------------------
   Tulajdonosi döntés: ezek a funkciók most nem kellenek, de NEM
   törlendők. Mindegyik egyetlen sorral hozható vissza.
   ============================================================ */

/* Szakágválasztó. false esetén nincs galopp/ügető gomb (a CSS
   rejti el), és a látogató egyből az ügető térképére érkezik. */
const SZAKAGVALASZTO = false;

/* Pályaképek az előugró ablakban. Jelenleg három svéd rekordban
   van kép (Solvalla, Färjestad, Tingsrydtravet) – az adat marad,
   csak nem jelenítjük meg. */
const KEPEK_LATSZANAK = false;

/* Aktív nyelvek. A japán, kínai és arab szótárak megmaradnak, de
   nem kínáljuk fel őket, és a generátor sem készít hozzájuk lapot
   (tools/generator.mjs -> NYELVEK, ugyanezzel a listával). */
const AKTIV_NYELVEK = ['hu', 'en', 'de', 'fr', 'sv', 'es', 'it'];

/* A currentFilter alapértéke: szakágválasztó nélkül rögtön ügető,
   különben 'all', ami azt jelenti, hogy még nincs választás. */
let currentFilter = SZAKAGVALASZTO ? 'all' : 'trot';

/**
 * Van-e ténylegesen kiválasztott szakág?
 *
 * A currentFilter alapértéke 'all', ami NEM azt jelenti, hogy minden
 * szakág aktív – hanem hogy egyik sincs kiválasztva. Ez a névválasztás
 * félrevezető volt, és okozott is hibát: a 2D térkép szakágválasztás
 * nélkül is felugrott. Ez a függvény egy helyre gyűjti a vizsgálatot.
 */
function vanSzakag() {
    return currentFilter === 'trot' || currentFilter === 'gallop';
}
let currentIso = null;

// ================================================================
// 2) ORSZÁG-AZONOSÍTÁS JAVÍTVA
// A Natural Earth 110m GeoJSON-ban Franciaországnál (és néhány más
// országnál) az ISO_A3 mező hibásan "-99" lehet a helyes "FRA" helyett
// (ismert, dokumentált adathiba a tengerentúli megyék miatt). Ezért
// az ADM0_A3 mezőt is megnézzük tartalék azonosítóként.
// ================================================================
function resolveIso(properties) {
    if (properties.ISO_A3 && properties.ISO_A3 !== '-99') return properties.ISO_A3;
    if (properties.ADM0_A3 && properties.ADM0_A3 !== '-99') return properties.ADM0_A3;
    return properties.ISO_A3; // ha semmi nem jó, marad az eredeti (lehet "-99")
}

// ================================================================
// 3) 3D FÖLDGÖMB
// ================================================================

// A látogató saját eszközének helyi ideje alapján döntjük el, hogy
// nappali (világos) vagy éjszakai (sötét) Föld-textúrát mutatunk.
// 6:00-18:00 között nappali, egyébként éjszakai textúra.
// ==========================================================
// FÖLDGÖMB TEXTÚRÁK
// ==========================================================
// Mind NASA-eredetű KÖZKINCS (public domain) kép, SAJÁT KISZOLGÁLÁSBAN
// (assets/globe/) – ingyenes, kereskedelmi célra is használható.
//
// MIÉRT NEM A CDN-RŐL (2026-11-28):
// Korábban a "https://unpkg.com/three-globe/example/img/" címről
// jöttek. Két baj volt ezzel:
//   1. az /example/ mappa a three-globe DEMÓ-könyvtára, nem publikus
//      felület – a szerző bármikor átnevezheti vagy törölheti, és
//      akkor a földgömb egyik percről a másikra textúra nélkül marad;
//   2. verzió nélküli hivatkozás volt, tehát mindig a LEGÚJABB
//      kiadásból szolgálta ki – ugyanaz a kockázat, csak folyamatos.
// A képek NASA-felvételek, közkincs, tartalmilag nem változnak,
// ezért bemásoltuk a repóba. Így a Cloudflare él-hálózata szolgálja
// ki őket (ugyanonnan, mint az oldalt – egy DNS-feloldással és egy
// TLS-kézfogással kevesebb), és nincs harmadik féltől való függés.
//
// IGAZOLT fájlnevek (a globe.gl SAJÁT hivatalos példájában
// szerepelnek, ezért biztosan léteznek):
//   earth-blue-marble.jpg  NASA Blue Marble – valósághű, "Google
//                          Earth"-szerű nappali kép
//   earth-topology.png     domborzati bump-map: a hegyek plasztikusak
//   earth-dark.jpg         sötét Föld (városfények NÉLKÜL)
//   night-sky.png          csillagos háttér
//
// VÁROSFÉNYES ÉJSZAKAI KÉP: két jelöltet próbálunk sorban
//   1. earth-night.jpg a CDN-ről (léte nem igazolt)
//   2. NASA Earth Observatory, Black Marble 2012 (közvetlen URL,
//      közkincs) – itt a CORS-fejléc hiánya lehet akadály
// Egyik sem épül be fixen: a kód teszteli őket, és csak a valóban
// betölthetőt használja. Ha egyik sem megy, az earth-dark.jpg marad,
// tehát a földgömb sosem tud tőle elromlani.
// ==========================================================
/* Gyökértől abszolút út (nem "assets/..."), hogy akkor is helyes
   maradjon, ha az app.js-t később egy alsóbb szintű oldal is
   betölti – a relatív út ott az adott mappához képest keresné. */
const TEX_BASE  = '/assets/globe/';
const TEX_DAY   = TEX_BASE + 'earth-blue-marble.jpg';
const TEX_BUMP  = TEX_BASE + 'earth-topology.png';

/* ÉJSZAKAI TEXTÚRA – közvetlenül, próbálkozás nélkül.
   ------------------------------------------------------------
   Korábban egy "öntesztelő" lánc futott: a gömb a városfények
   NÉLKÜLI earth-dark.jpg-vel indult, közben a háttérben próbálta
   betölteni a városfényes változatot, és csak utólag cserélte le.

   Ez okozta, hogy este megnyitva előbb egy sötét, üres gömb
   fogadta a látogatót, és csak másodpercekkel később (vagy a
   kapcsoló megnyomására) állt helyre a kép.

   A lánc fölösleges volt: az earth-night.jpg LÉTEZIK a
   three-globe csomagban – a projekt saját hivatalos példái is
   ezt használják. Ezért most közvetlenül ezt adjuk meg, és a
   gömb már az első képkockán a helyes textúrával jelenik meg. */
const TEX_NIGHT = TEX_BASE + 'earth-night.jpg';

// ==========================================================
// NAPPAL / ÉJSZAKA ÁLLAPOT
// ==========================================================
// Induláskor a látogató HELYI IDEJE dönt (6:00-18:00 = nappal),
// de a bal oldali gombbal bármikor átváltható.
//
// FONTOS a sorrend: ez a változó 'let', ami NEM hoistolódik, ezért
// a Globe inicializálása (ami meghívja a pickGlobeTexture-t) ELŐTT
// kell deklarálni - különben "Cannot access before initialization"
// hibát kapnánk, és a földgömb egyáltalán nem jönne létre.
const _startHour = new Date().getHours();
let isNightMode = (_startHour < 6 || _startHour >= 18);


// A polygonok magassága. Az emelkedés szándékosan kicsi és MINDIG
// ugyanennyi, hogy a hatás egyenletes legyen minden országnál.
const POLY_ALT_BASE  = 0.008;   // alaphelyzet: szinte a felszínen
const POLY_ALT_HOVER = 0.025;   // rámutatásnál: finom, de érzékelhető
const POLY_ALT_CLICK = 0.0375;  // kattintásnál: a korábbi érték fele

function pickGlobeTexture() {
    return isNightMode ? TEX_NIGHT : TEX_DAY;
}

// ==========================================================
//  FORGATÁS-ÉRZÉKELÉS
// ==========================================================
//  A gömb pörgetése közben a rámutatás-kezelést kikapcsoljuk.
//  Enélkül forgatás közben az országok sorra felvillannak és
//  kiemelkednek, ami zavaró és feleslegesen terheli a rajzolást.
//  A rövid utóidő (140 ms) azért kell, hogy a mozgás LEÁLLÁSA után
//  se villanjon fel azonnal az, ami épp a kurzor alá csúszott.
let globeForog = false;
let forgasIdozito = null;

function forgatasJelzes() {
    globeForog = true;
    clearTimeout(forgasIdozito);
    forgasIdozito = setTimeout(() => { globeForog = false; }, 140);
}

/**
 * Forog-e éppen a gömb – akár magától, akár mert húzzák?
 *
 * Az AUTOMATIKUS forgás a főképernyő alapállapota. Amíg az tart, a kurzor
 * ne "találjon el" országokat: a gömb csúszik alatta, és sorra villannának
 * fel a címkék olyan országokról, amikre a látogató rá sem mutatott.
 * Kattintani viszont lehet – az szándékos művelet.
 */
function gombForog() {
    if (globeForog) return true;
    return !!(world && world.controls() && world.controls().autoRotate);
}

/**
 * Szakág választása ELŐTT: kattintásra nem ugrunk 2D térképre,
 * csak kiírjuk, mennyi pálya van ott – és hogy mit kell tenni.
 */
/**
 * ORSZÁG-INFÓ ABLAK (szakágválasztás előtt)
 *
 * A gömb saját címkéje csak RÁMUTATÁSKOR látszik, és a kurzor
 * elmozdulásakor eltűnik. Kattintásnál viszont maradó visszajelzés kell,
 * amit a látogató el tud olvasni – ezért ezt külön, saját ablakban
 * jelenítjük meg.
 *
 * Magától bezárul, ha máshova kattintunk vagy Escape-et nyomunk.
 */
function orszagInfoAblak(iso, esemeny) {
    // Minden más felület bezárul – egyszerre csak egy dolog látszik
    zarjMindentKiveve('orszagInfo');

    // A gömb forgása MEGÁLL, amíg az ablak nyitva van.
    // Enélkül a forgás alatt sorra a kurzor alá csúsznak az országok,
    // és úgy tűnik, mintha magától kattintgatna – közben az ablak
    // tartalma is folyton cserélődne.
    forgatasLeallit();

    const meta = countryMeta[iso] || { name: iso };
    const db = trackDatabase[iso] || [];
    const szam = db.length;

    let doboz = document.getElementById('orszagInfo');
    if (!doboz) {
        doboz = document.createElement('div');
        doboz.id = 'orszagInfo';
        document.body.appendChild(doboz);
    }

    doboz.innerHTML = `
        <button class="oi-close" onclick="zarOrszagInfo()" aria-label="${ui('oiClose')}">✕</button>
        <div class="oi-name">${orszagNev(iso)}</div>
        <div class="oi-count">🏁 ${szam} ${ui('oiCount')}</div>
        <div class="oi-hint">
            ${ui('oiHint1')}<br>
            ${ui('oiHint2')}
        </div>`;
    // Az ablakot a KATTINTÁS HELYÉHEZ igazítjuk, nem a képernyő aljára.
    // Így ott jelenik meg, ahová a látogató néz, és nem tűnik külön,
    // független sávnak. A széleknél visszahúzzuk, hogy ne lógjon ki.
    if (esemeny && esemeny.clientX != null) {
        const SZEL = 280, MAGAS = 150, PEREM = 12;
        let x = esemeny.clientX - SZEL / 2;
        let y = esemeny.clientY + 18;
        x = Math.max(PEREM, Math.min(x, window.innerWidth - SZEL - PEREM));
        if (y + MAGAS > window.innerHeight - PEREM) y = esemeny.clientY - MAGAS - 12;
        doboz.style.left = x + 'px';
        doboz.style.top = y + 'px';
        doboz.classList.add('at-cursor');
    }
    doboz.classList.add('open');
}

function zarOrszagInfo() {
    const d = document.getElementById('orszagInfo');
    if (d) d.classList.remove('open');
    forgatasIndit();
}

/** A gömb automatikus forgásának leállítása (pl. ablak nyitásakor). */
function forgatasLeallit() {
    if (world && world.controls()) world.controls().autoRotate = false;
}

/** A forgás visszaindítása – csak akkor, ha nincs nyitott ablak. */
function forgatasIndit() {
    const d = document.getElementById('orszagInfo');
    if (d && d.classList.contains('open')) return;
    if (world && world.controls()) world.controls().autoRotate = true;
}

/**
 * KATTINTÁSKORI KIEMELKEDÉS
 *
 * A kiválasztott ország kiemelkedik a gömb síkjából, majd visszaereszkedik.
 * Ez nem díszítés: visszajelzés arról, hogy a kattintás célba ért – enélkül
 * a látogató nem tudja, sikerült-e.
 *
 * A két lépcsős időzítés adja a minőségérzetet:
 *   - felfelé 260 ms (gyors, határozott – a kattintásra azonnal reagál)
 *   - lefelé 420 ms (lassabb, lágy – nem "visszapattan", hanem leül)
 * A globe.gl a polygonsTransitionDuration értékét használja, ezért azt
 * menet közben állítjuk át, majd visszaállítjuk az eredetire.
 */
const POLY_TRANS_ALAP = 220;

function kiemelkedesAnimacio(feat, utana) {
    if (!world) { if (utana) utana(); return; }

    world.polygonsTransitionDuration(600);
    world.polygonAltitude(d => (d === feat ? POLY_ALT_CLICK : POLY_ALT_BASE));

    setTimeout(() => {
        world.polygonsTransitionDuration(900);
        world.polygonAltitude(d => {
            const iso = resolveIso(d.properties);
            return DATA_ISO_CODES.includes(iso) ? POLY_ALT_BASE : POLY_ALT_BASE;
        });
        setTimeout(() => world.polygonsTransitionDuration(POLY_TRANS_ALAP), 900);
    }, 780);

    if (utana) setTimeout(utana, 520);   // a művelet a csúcs közelében indul
}

let world;
try {
    // Előbb ellenőrizzük, hogy a könyvtár egyáltalán betöltődött-e.
    // Ez volt a korábbi hiba forrása: egy nem létező CDN-útvonal miatt
    // a Globe egyszerűen nem létezett, és a hibaüzenet félrevezető volt.
    if (typeof Globe === 'undefined') {
        throw new Error('a globe.gl könyvtár nem töltődött be (CDN-hiba?)');
    }
world = Globe()
    (document.getElementById('globeViz'))
    .globeImageUrl(pickGlobeTexture())
    .bumpImageUrl(TEX_BUMP)
    .backgroundImageUrl(TEX_BASE + 'night-sky.png')
    .lineHoverPrecision(0)
        // Az oldalfal színe követi az állapotot: szakág nélkül SEMLEGES,
    // különben a hártya konyakos árnyalatot kapna, ami szakágat sugallna.
    .polygonSideColor(() => vanSzakag()
        ? 'rgba(216, 154, 94, 0.18)'      // konyak = ügető
        : 'rgba(255, 255, 255, 0.10)')    // semleges
    .polygonStrokeColor(feat => polygonStroke(feat))
    .polygonCapColor(feat => polygonColor(feat, null))
    .polygonAltitude(POLY_ALT_BASE)
    .polygonLabel(({ properties }) => {
        // FONTOS: ezt a címkét a globe.gl MAGA jeleníti meg rámutatáskor,
        // függetlenül az onPolygonHover kezelőnktől. Ezért a forgás-tiltást
        // ITT is meg kell ismételni – különben a gömb pörgetése közben
        // sorra felvillannak a címkék az alattuk elhaladó országokról.
        if (gombForog()) return null;

        // Nyitott ország-ablaknál sincs címke: az ablak a maradó
        // visszajelzés, a mellette felvillanó címke csak zavarna.
        const info = document.getElementById('orszagInfo');
        if (info && info.classList.contains('open')) return null;

        const iso = resolveIso(properties);
        if (!DATA_ISO_CODES.includes(iso)) return null;
        const meta = countryMeta[iso];
        const count = trackDatabase[iso].length;
        // A rámutatás-címke CSAK a pályaszámot mutatja. Az utasítás a
        // kattintásra felugró ablakba került – így nem jelenik meg
        // kétszer, két különböző helyen.
        return `
            <div style="background:rgba(62,35,24,0.97);color:#f0e6dd;padding:10px 14px;
                        border-radius:4px;border:1px solid rgba(216,154,94,0.4);
                        box-shadow:0 8px 24px -8px rgba(0,0,0,0.75);max-width:250px;">
                <strong style="font-size:0.95rem;">${orszagNev(iso)}</strong><br/>
                <span style="color:#D89A5E;font-size:0.85rem;">🏁 ${count} ${ui('oiCount')}</span>
            </div>
        `;
    })
    // Az emelkedés/szín változása animálva, hogy ne "pattogjon".
    // 220 ms: érezhetően sima, de nem lomha.
    .polygonsTransitionDuration(220)
    .onPolygonHover(hoverD => {
        // A forgatás közben NEM reagálunk a rámutatásra. Enélkül a gömb
        // pörgetésekor az országok sorra felvillannak és kiemelkednek,
        // ami zavaró és lassítja is a megjelenítést.
        if (gombForog()) return;
        // Nyitott ország-ablaknál sem: különben a mögötte mozgó kurzor
        // folyamatosan cserélné a kiemelt országot.
        const info = document.getElementById('orszagInfo');
        if (info && info.classList.contains('open')) return;
        world.polygonAltitude(d => {
            const iso = resolveIso(d.properties);
            if (!DATA_ISO_CODES.includes(iso)) return POLY_ALT_BASE;
            // Finom, egyenletes kiemelkedés - mindig ugyanennyi,
            // országtól függetlenül, hogy szabályos legyen a hatás.
            return d === hoverD ? POLY_ALT_HOVER : POLY_ALT_BASE;
        });
        world.polygonCapColor(d => polygonColor(d, hoverD));
        world.polygonStrokeColor(d => polygonStroke(d));
    })
    .onGlobeReady(() => {
        // A vezérlők eseményeire kötjük a forgatás-jelzést
        const c = world.controls();
        if (c) { c.addEventListener('start', forgatasJelzes);
                 c.addEventListener('change', forgatasJelzes); }
    })
    .onPolygonClick((polygon, esemeny) => {
        // Országra kattintva új munkamenet indul: a nyitott menük
        // bezárulnak. (A goToCountry() ezt magától is megteszi, de a
        // szakág nélküli ág nem hívja meg – ezért kell ide is.)
        closeAllDropdowns();

        const iso = resolveIso(polygon.properties);
        if (!DATA_ISO_CODES.includes(iso)) return;

        // Ha még nincs kiválasztva szakág, NEM ugrunk 2D térképre.
        // Ilyenkor csak megmutatjuk, hány pálya van ott, és jelezzük,
        // hogy előbb szakágat kell választani.
        // FIGYELEM: a currentFilter alapértéke 'all', NEM null –
        // ezért itt kifejezetten arra kell vizsgálni, hogy van-e
        // TÉNYLEGES szakág kiválasztva.
        if (!vanSzakag()) {
            // Szakág nélkül nem megyünk 2D térképre: kiemelkedik az ország,
            // és felugrik egy maradó ablak a pályaszámmal és a teendővel.
            kiemelkedesAnimacio(polygon);
            orszagInfoAblak(iso, esemeny);
            return;
        }
        kiemelkedesAnimacio(polygon, () => goToCountry(iso));
    });
} catch (err) {
    // Ha a 3D földgömb bármi miatt nem tud elindulni, a hiba NE állítsa
    // meg a szkriptet: a menük, a 2D térkép és az adatlapok működjenek.
    console.error('[RC360] A 3D földgömb inicializálása nem sikerült:', err);
    // A hibát az oldalon is kiírjuk, hogy fejlesztői konzol nélkül is látszódjon
    window.addEventListener('DOMContentLoaded', function () {
        const el = document.getElementById('geoStatus');
        if (el) {
            el.textContent = 'A 3D földgömb nem indult el: ' + err.message;
            el.className = 'fail';
        }
    });
}

/* ============================================================
   ORSZÁGNEVEK A FELÜLET NYELVÉN
   ------------------------------------------------------------
   A countryMeta csak ANGOL nevet tárol. Egy magyar felületen a
   "Sweden" felirat zavaró, tíz nyelvnél pedig már komoly hiba:
   a japán vagy arab változaton is angolul jelenne meg.

   Itt csak azok az országok szerepelnek, amelyekhez van adatunk.
   Amelyik nyelv hiányzik, ott automatikusan az angol névre esünk
   vissza – így soha nem marad üres a mező.

   ⚠️ A japán, kínai és arab neveket ANYANYELVI BESZÉLŐVEL érdemes
   ellenőriztetni, mielőtt élesbe kerülnek. A latin betűs nyelvek
   (hu, de, fr, sv, es, it) megbízhatóak.
   ============================================================ */
const ORSZAGNEVEK = {
    SWE: { hu:'Svédország', de:'Schweden', fr:'Suède', sv:'Sverige', es:'Suecia', it:'Svezia', ja:'スウェーデン', zh:'瑞典', ar:'السويد' },
    NOR: { hu:'Norvégia', de:'Norwegen', fr:'Norvège', sv:'Norge', es:'Noruega', it:'Norvegia', ja:'ノルウェー', zh:'挪威', ar:'النرويج' },
    FIN: { hu:'Finnország', de:'Finnland', fr:'Finlande', sv:'Finland', es:'Finlandia', it:'Finlandia', ja:'フィンランド', zh:'芬兰', ar:'فنلندا' },
    DNK: { hu:'Dánia', de:'Dänemark', fr:'Danemark', sv:'Danmark', es:'Dinamarca', it:'Danimarca', ja:'デンマーク', zh:'丹麦', ar:'الدنمارك' },
    FRA: { hu:'Franciaország', de:'Frankreich', fr:'France', sv:'Frankrike', es:'Francia', it:'Francia', ja:'フランス', zh:'法国', ar:'فرنسا' },
    ITA: { hu:'Olaszország', de:'Italien', fr:'Italie', sv:'Italien', es:'Italia', it:'Italia', ja:'イタリア', zh:'意大利', ar:'إيطاليا' },
    DEU: { hu:'Németország', de:'Deutschland', fr:'Allemagne', sv:'Tyskland', es:'Alemania', it:'Germania', ja:'ドイツ', zh:'德国', ar:'ألمانيا' },
    AUT: { hu:'Ausztria', de:'Österreich', fr:'Autriche', sv:'Österrike', es:'Austria', it:'Austria', ja:'オーストリア', zh:'奥地利', ar:'النمسا' },
    CHE: { hu:'Svájc', de:'Schweiz', fr:'Suisse', sv:'Schweiz', es:'Suiza', it:'Svizzera', ja:'スイス', zh:'瑞士', ar:'سويسرا' },
    NLD: { hu:'Hollandia', de:'Niederlande', fr:'Pays-Bas', sv:'Nederländerna', es:'Países Bajos', it:'Paesi Bassi', ja:'オランダ', zh:'荷兰', ar:'هولندا' },
    BEL: { hu:'Belgium', de:'Belgien', fr:'Belgique', sv:'Belgien', es:'Bélgica', it:'Belgio', ja:'ベルギー', zh:'比利时', ar:'بلجيكا' },
    ESP: { hu:'Spanyolország', de:'Spanien', fr:'Espagne', sv:'Spanien', es:'España', it:'Spagna', ja:'スペイン', zh:'西班牙', ar:'إسبانيا' },
    GBR: { hu:'Egyesült Királyság', de:'Vereinigtes Königreich', fr:'Royaume-Uni', sv:'Storbritannien', es:'Reino Unido', it:'Regno Unito', ja:'イギリス', zh:'英国', ar:'المملكة المتحدة' },
    IRL: { hu:'Írország', de:'Irland', fr:'Irlande', sv:'Irland', es:'Irlanda', it:'Irlanda', ja:'アイルランド', zh:'爱尔兰', ar:'أيرلندا' },
    POL: { hu:'Lengyelország', de:'Polen', fr:'Pologne', sv:'Polen', es:'Polonia', it:'Polonia', ja:'ポーランド', zh:'波兰', ar:'بولندا' },
    CZE: { hu:'Csehország', de:'Tschechien', fr:'Tchéquie', sv:'Tjeckien', es:'Chequia', it:'Cechia', ja:'チェコ', zh:'捷克', ar:'التشيك' },
    SVK: { hu:'Szlovákia', de:'Slowakei', fr:'Slovaquie', sv:'Slovakien', es:'Eslovaquia', it:'Slovacchia', ja:'スロバキア', zh:'斯洛伐克', ar:'سلوفاكيا' },
    HUN: { hu:'Magyarország', de:'Ungarn', fr:'Hongrie', sv:'Ungern', es:'Hungría', it:'Ungheria', ja:'ハンガリー', zh:'匈牙利', ar:'المجر' },
    SVN: { hu:'Szlovénia', de:'Slowenien', fr:'Slovénie', sv:'Slovenien', es:'Eslovenia', it:'Slovenia', ja:'スロベニア', zh:'斯洛文尼亚', ar:'سلوفينيا' },
    SRB: { hu:'Szerbia', de:'Serbien', fr:'Serbie', sv:'Serbien', es:'Serbia', it:'Serbia', ja:'セルビア', zh:'塞尔维亚', ar:'صربيا' },
    EST: { hu:'Észtország', de:'Estland', fr:'Estonie', sv:'Estland', es:'Estonia', it:'Estonia', ja:'エストニア', zh:'爱沙尼亚', ar:'إستونيا' },
    LVA: { hu:'Lettország', de:'Lettland', fr:'Lettonie', sv:'Lettland', es:'Letonia', it:'Lettonia', ja:'ラトビア', zh:'拉脱维亚', ar:'لاتفيا' },
    LTU: { hu:'Litvánia', de:'Litauen', fr:'Lituanie', sv:'Litauen', es:'Lituania', it:'Lituania', ja:'リトアニア', zh:'立陶宛', ar:'ليتوانيا' },
    MLT: { hu:'Málta', de:'Malta', fr:'Malte', sv:'Malta', es:'Malta', it:'Malta', ja:'マルタ', zh:'马耳他', ar:'مالطا' },
    RUS: { hu:'Oroszország', de:'Russland', fr:'Russie', sv:'Ryssland', es:'Rusia', it:'Russia', ja:'ロシア', zh:'俄罗斯', ar:'روسيا' },
    UKR: { hu:'Ukrajna', de:'Ukraine', fr:'Ukraine', sv:'Ukraina', es:'Ucrania', it:'Ucraina', ja:'ウクライナ', zh:'乌克兰', ar:'أوكرانيا' },
    USA: { hu:'Egyesült Államok', de:'Vereinigte Staaten', fr:'États-Unis', sv:'USA', es:'Estados Unidos', it:'Stati Uniti', ja:'アメリカ合衆国', zh:'美国', ar:'الولايات المتحدة' },
    ARG: { hu:'Argentína', de:'Argentinien', fr:'Argentine', sv:'Argentina', es:'Argentina', it:'Argentina', ja:'アルゼンチン', zh:'阿根廷', ar:'الأرجنتين' },
    CAN: { hu:'Kanada', de:'Kanada', fr:'Canada', sv:'Kanada', es:'Canadá', it:'Canada', ja:'カナダ', zh:'加拿大', ar:'كندا' },
    AUS: { hu:'Ausztrália', de:'Australien', fr:'Australie', sv:'Australien', es:'Australia', it:'Australia', ja:'オーストラリア', zh:'澳大利亚', ar:'أستراليا' },
    NZL: { hu:'Új-Zéland', de:'Neuseeland', fr:'Nouvelle-Zélande', sv:'Nya Zeeland', es:'Nueva Zelanda', it:'Nuova Zelanda', ja:'ニュージーランド', zh:'新西兰', ar:'نيوزيلندا' },
};

/**
 * Az ország neve a felület AKTUÁLIS nyelvén.
 * Ha nincs fordítás, az angol névre esünk vissza – így soha nem marad üres.
 */
function orszagNev(iso) {
    const forditas = ORSZAGNEVEK[iso];
    const nyelv = (typeof aktualisNyelv !== 'undefined' && aktualisNyelv) ? aktualisNyelv : 'hu';
    if (forditas && forditas[nyelv]) return forditas[nyelv];
    const meta = countryMeta[iso];
    return (meta && meta.name) || iso;
}

// ==========================================================
// A FÖLDGÖMB MEGJELENÍTÉSI LOGIKÁJA
// ==========================================================
// Rögzített felhasználói folyamat:
//
//  1. MEGÉRKEZÉS (alapállapot, nincs aktív szűrő)
//     A látogató egy átlátszó, "hártya" jellegű réteget lát a
//     földgömbön, amelyen CSAK az országhatárok vonalai látszanak.
//     Nincs kitöltés, nincs színezés - a Föld textúrája szabadon
//     átüt. Így semmi nem sugall félrevezető adatot.
//
//  2. ÜGETŐ SZŰRŐ BEKAPCSOLÁSA
//     Ekkor - és csak ekkor - jelenik meg a kék szín azokon az
//     országokon, amelyekhez tényleges pálya-adatunk van.
//     A többi ország marad a hártya-állapotban.
//
//  3. KATTINTÁS
//     A kijelölt országra kattintva a földgömb belezoomol, majd
//     átúszik az ország 2D térképére a pályákkal.
//
//  GALOPP SZŰRŐ: adatfeltöltésig KIKAPCSOLVA (lásd setFilter).
// ==========================================================

function polygonColor(feat, hoverD) {
    const iso = resolveIso(feat.properties);
    const hasData = DATA_ISO_CODES.includes(iso);

    // RÁMUTATÁS: semleges, nagyon halvány fehér – szándékosan NEM kék.
    // A kék korábban azt sugallta, hogy a szín jelent valamit (pl. galoppot),
    // holott csak visszajelzés. A semleges fehér nem téveszt meg.
    //
    // Ha már ki van választva a szakág, a rámutatás CSAK egy árnyalattal
    // világosít a konyakon – nem vált színt, mert a szín ott már információt hordoz.
    if (hasData && feat === hoverD) {
        return currentFilter === 'trot'
            ? 'rgba(232, 186, 140, 0.62)'    // világosabb konyak
            : 'rgba(255, 255, 255, 0.14)';   // semleges, alig látható
    }

    if (currentFilter === 'trot') {
        const meta = countryMeta[iso] || {};
        // ÜGETŐ = KONYAK. (Galopp = racing zöld, majd: 'rgba(95, 191, 142, 0.5)')
        if (hasData && meta.hasTrot) return 'rgba(216, 154, 94, 0.5)';
        return 'rgba(0, 0, 0, 0)';   // a többi marad hártya
    }

    // ALAPÁLLAPOT (nincs kiválasztva szakág):
    // Az adatolt országok halvány, áttetsző FEHÉR hártyát kapnak – ugyanúgy
    // láthatók, mint a szakág-választás utáni konyak kitöltés, csak semleges
    // színnel. Így már az első pillantásra látszik, hol van pálya, anélkül
    // hogy a szín bármelyik szakágat sugallná.
    if (hasData) return 'rgba(255, 255, 255, 0.16)';

    // Ahol nincs adatunk, ott teljesen átlátszó marad.
    return 'rgba(0, 0, 0, 0)';
}

// A határvonalak adják a "hártya" hatást: alapállapotban MINDEN ország
// körvonala látszik halványan, így a látogató érzékeli a réteget.
function polygonStroke(feat) {
    const iso = resolveIso(feat.properties);
    const hasData = DATA_ISO_CODES.includes(iso);

    // Szűrő aktív: az adatolt országok határa kiemelten világít,
    // a többi visszahalványul, hogy a kijelölés egyértelmű legyen.
    if (currentFilter === 'trot') {
        return hasData ? '#7dd3fc' : 'rgba(148, 163, 184, 0.18)';
    }

    // Alapállapot: egységes, halvány határvonal MINDEN országon.
    // Ez a "hártya" - jelzi, hogy interaktív réteg van a gömbön,
    // de nem tesz különbséget adat szerint.
    return 'rgba(148, 163, 184, 0.45)';
}

// Határvonal színe. EZ a fő vizuális jelzés arról, hogy egy ország
// kattintható-e: az adatolt országok világos kék körvonalat kapnak,
// a többi országnak nincs látható határa.

// ==========================================================
// ORSZÁGHATÁROK (GeoJSON)
// ==========================================================
// FONTOS TANULSÁG: a korábbi verzióban a letöltés és a MEGJELENÍTÉS
// ugyanabban a .then() blokkban volt. Ha a megjelenítés hibázott,
// azt a .catch() letöltési hibának hitte, és továbblépett a
// következő forrásra - így mind a négy forrás "elhasalt", pedig a
// letöltés valójában sikerült.
//
// Ezért most a két lépés SZÉT VAN VÁLASZTVA:
//   - a fetch hibája  -> következő forrás
//   - a rajzolás hibája -> külön jelzés, NEM vált forrást
// ==========================================================
/* A SORREND MEGFORDÍTVA (2026-11-28). Korábban a saját fájl volt az
   UTOLSÓ a sorban – ráadásul NEM IS LÉTEZETT: a data/ mappa hiányzott
   a repóból. Vagyis az országhatárok teljes egészében három idegen
   másolaton múltak, mindhárom a vasturiano/globe.gl repó "master"
   ágának /example/datasets/ mappájából. Egy átnevezés, egy
   force-push vagy a GitHub nyers-fájl forgalomkorlátja elég lett
   volna ahhoz, hogy a gömbről eltűnjenek a határok.
   A fájl (Natural Earth 1:110m, közkincs, 177 poligon) most be van
   másolva a repóba, és ELSŐ a sorban: nincs külső kérés, nincs
   cross-origin kézfogás, és az él-hálózatról gyorsabb is.
   A CDN-ek tartaléknak maradnak arra az esetre, ha a saját fájl
   valamiért nem töltődne be. */
const GEOJSON_SOURCES = [
    '/data/countries.geojson',
    'https://raw.githubusercontent.com/vasturiano/globe.gl/master/example/datasets/ne_110m_admin_0_countries.geojson',
    'https://cdn.jsdelivr.net/gh/vasturiano/globe.gl@master/example/datasets/ne_110m_admin_0_countries.geojson',
    'https://cdn.statically.io/gh/vasturiano/globe.gl/master/example/datasets/ne_110m_admin_0_countries.geojson'
];

function setGeoStatus(text, cls) {
    const el = document.getElementById('geoStatus');
    if (!el) return;
    el.textContent = text;
    el.className = cls || '';
}

// A LETÖLTÖTT adat kirajzolása. Külön függvény, hogy az itt keletkező
// hiba SOHA ne keveredjen össze a hálózati hibával.
function renderCountries(countries, url, index) {
    try {
        if (!world) {
            setGeoStatus('A határok letöltődtek, de a 3D földgömb nem jött létre. '
                + 'A Pályák menü és a 2D térkép működik.', 'warn');
            return;
        }

        world.polygonsData(countries.features);

        const recognised = countries.features
            .filter(f => DATA_ISO_CODES.includes(resolveIso(f.properties))).length;

        const msg = 'Betöltve: ' + countries.features.length + ' poligon | felismert: '
                  + recognised + '/' + DATA_ISO_CODES.length + ' | forrás ' + (index + 1);
        console.log('[RC360] ' + msg, url);

        if (recognised === 0) {
            setGeoStatus(msg + ' — FIGYELEM: egyetlen országot sem sikerült azonosítani.', 'warn');
        } else {
            setGeoStatus(msg, 'ok');
            setTimeout(() => {
                const el = document.getElementById('geoStatus');
                if (el) { el.style.transition = 'opacity 1s'; el.style.opacity = '0'; }
            }, 10000);
        }
    } catch (err) {
        // Rajzolási hiba: NEM váltunk forrást, mert az adat megvan
        console.error('[RC360] A határok kirajzolása nem sikerült:', err);
        setGeoStatus('A határok letöltődtek, de a kirajzolás hibára futott: '
            + err.message, 'fail');
    }
}

function loadCountries(index) {
    index = index || 0;

    if (index >= GEOJSON_SOURCES.length) {
        setGeoStatus('Egyetlen forrás sem elérhető (hálózati hiba). '
            + 'A Pályák menü és a 2D térkép működik.', 'fail');
        return;
    }

    const url = GEOJSON_SOURCES[index];
    setGeoStatus('Letöltés (' + (index + 1) + '/' + GEOJSON_SOURCES.length + ')…');

    fetch(url)
        .then(res => {
            if (!res.ok) throw new Error('HTTP ' + res.status);
            return res.json();
        })
        .then(countries => {
            if (!countries || !countries.features) throw new Error('hibás GeoJSON szerkezet');
            // A rajzolást SETTIMEOUT-tal indítjuk: így kikerül ebből a
            // Promise-láncból, és egy rajzolási hiba nem tudja többé
            // "letöltési hibának" álcázni magát.
            setTimeout(() => renderCountries(countries, url, index), 0);
        })
        .catch(err => {
            console.log('[RC360] Forrás nem elérhető:', url, '-', err.message);
            loadCountries(index + 1);
        });
}

// Globális hibafigyelő: ha bárhol futásidejű hiba keletkezik, az
// állapotjelzőben megjelenik. Így a hibakeresés konzol nélkül is megy.
window.addEventListener('error', function (e) {
    const el = document.getElementById('geoStatus');
    if (el && !el.classList.contains('ok')) {
        el.textContent = 'JS hiba: ' + e.message + ' (' + (e.filename || '').split('/').pop() + ':' + e.lineno + ')';
        el.className = 'fail';
    }
});

loadCountries();

// ================================================================
// 4) VEZÉRLÉS - EGYSZERŰ, JÓL BEVÁLT BEÁLLÍTÁSOK
// Szándékosan nincs egyedi eseménykezelő-trükk (pl. auto-forgás
// leállítása kattintásra) - ez a szabványos three.js OrbitControls
// autoRotate + enableDamping kombináció, ami magától is helyesen
// kezeli a felhasználói húzást/nagyítást auto-forgás mellett.
// ================================================================
// Domborzat-mélység: a globe.gl saját globeMaterial() API-ján
// keresztül, KÜLSŐ THREE KÖNYVTÁR NÉLKÜL. (A vízcsillogás-effekt
// szándékosan kimaradt: ahhoz globális THREE kellene, ami korábban
// ütközött a globe.gl beépített three-jével és megölte a földgömböt.)
if (world && world.globeMaterial) {
    try {
        const gm = world.globeMaterial();
        if (gm) gm.bumpScale = 10;
    } catch (err) {
        console.log('[RC360] A domborzat-mélység beállítása kihagyva:', err.message);
    }
}

// Csak akkor állítjuk a vezérlést, ha a földgömb tényleg létrejött.
//
// MIÉRT VAN TRY/CATCH: a `world.controls` létezik FÜGGVÉNYKÉNT akkor is,
// ha a globe.gl belül még nem hozta létre a vezérlő objektumot - ilyenkor
// a world.controls() undefined-ot ad, és a .autoRotate = true értékadás
// TypeError-t dob. Ez a hiba a fájl TETEJÉN, top-level kódban keletkezett,
// ezért MEGÖLTE a teljes további betöltést: minden ez alatti let/const
// (köztük az aktualisNyelv) inicializálatlan maradt, és a felhasználó
// csak annyit látott, hogy "Cannot access 'aktualisNyelv' before
// initialization", amikor megnyitotta a Pályák menüt.
// Egyetlen, nem kritikus vizuális beállítás soha nem akadályozhatja meg
// az oldal többi részének működését.
if (world && typeof world.controls === 'function') {
    try {
        const ctrl = world.controls();
        if (ctrl) {
            ctrl.autoRotate = true;
            ctrl.autoRotateSpeed = 0.4;
            ctrl.enableDamping = true;
            ctrl.dampingFactor = 0.1;
        } else {
            console.log('[RC360] A földgömb vezérlője még nem áll készen - az automatikus forgás kimarad.');
        }
    } catch (err) {
        console.log('[RC360] A földgömb vezérlésének beállítása kihagyva:', err.message);
    }
}

// ================================================================
// 4b) KÉPERNYŐ-FORGATÁS / ÁTMÉRETEZÉS KEZELÉSE
// Enélkül a Globe.gl vászna (canvas) a régi, elforgatás előtti
// méretben ragad be, és a képernyő fele feketén marad. Ezt javítja:
// a földgömb ÉS a Leaflet térkép is újra méretezi magát, amikor a
// böngésző ablakmérete vagy a telefon tájolása megváltozik.
// ================================================================
// ==========================================================
// KÉPERNYŐ-ÁTMÉRETEZÉS ÉS -ELFORDÍTÁS KEZELÉSE
// ==========================================================
// A WebGL-vászon nem méretezi át magát automatikusan. Ha ez
// elmarad, a képernyő egy része feketén marad.
//
// Miért ilyen összetett: mobilon az elfordítás után a böngésző
// NEM azonnal jelenti be az új méretet - van, ahol 100 ms,
// van, ahol 600 ms is kell hozzá. Egyetlen késleltetett
// hívás ezért kevés. Ezért:
//   1. a KONTÉNER tényleges méretét olvassuk (nem a window-t)
//   2. több időpontban is újrapróbálunk
//   3. ResizeObserver-rel a tényleges méretváltozásra is figyelünk
// ==========================================================
function applyViewportSize() {
    const container = document.getElementById('globeViz');
    if (!container) return;

    // A konténer TÉNYLEGES mérete a mérvadó, nem a window.innerWidth:
    // mobilon az utóbbi az elfordítás után egy ideig még a régi értéket adja.
    const w = container.clientWidth  || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;

    if (world && w > 0 && h > 0) {
        world.width(w).height(h);
    }
    if (leafletMap) {
        leafletMap.invalidateSize();
    }
}

// Több időpontban újrapróbálunk, mert a böngésző késve jelenti
// be a végleges méretet elfordítás után.
function handleViewportResize() {
    applyViewportSize();
    [80, 250, 500, 900].forEach(ms => setTimeout(applyViewportSize, ms));
}

window.addEventListener('resize', handleViewportResize);
window.addEventListener('orientationchange', handleViewportResize);

// A Screen Orientation API pontosabb jelzést ad, ahol elérhető
if (screen.orientation && screen.orientation.addEventListener) {
    screen.orientation.addEventListener('change', handleViewportResize);
}

// A legmegbízhatóbb: közvetlenül a konténer méretváltozására figyelünk.
// Ez akkor is elsül, ha semmilyen esemény nem jelezte a változást
// (pl. böngésző-címsor eltűnése görgetéskor mobilon).
if (typeof ResizeObserver !== 'undefined') {
    const globeContainer = document.getElementById('globeViz');
    if (globeContainer) {
        new ResizeObserver(() => applyViewportSize()).observe(globeContainer);
    }
}

// ================================================================
// 5) ORSZÁG KÖZÉPPONT SZÁMÍTÁSA A SAJÁT ADATAINKBÓL
// ================================================================
function getCountryCenter(iso) {
    const tracks = trackDatabase[iso];
    const avgLat = tracks.reduce((s, t) => s + t.lat, 0) / tracks.length;
    const avgLng = tracks.reduce((s, t) => s + t.lng, 0) / tracks.length;
    return { lat: avgLat, lng: avgLng };
}

// ================================================================
// 6) ÁTVÁLTÁS 3D FÖLDGÖMBRŐL 2D TÉRKÉPRE
// ================================================================
function goToCountry(iso) {
    // Új munkamenet indul: a nyitott menük és panelek bezáródnak
    closeAllDropdowns();
    closeTracksMenu();

    currentIso = iso;
    const center = getCountryCenter(iso);

    document.getElementById('filterContainer').classList.add('disabled');
    document.getElementById('instructionBar').style.opacity = '0';

    // ---- 1. FÁZIS: a földgömb "belezoomol" a kiválasztott országba ----
    // Enyhén rövidebb, mint korábban, hogy ne érződjön lomhának.
    const ZOOM_MS = 1300;
    if (world) world.pointOfView({ lat: center.lat, lng: center.lng, altitude: 0.32 }, ZOOM_MS);

    // ---- 2. FÁZIS: a 2D térkép ELŐKÉSZÍTÉSE, még láthatatlanul ----
    // Ez a kulcs a szakadásmentes átmenethez: mire a térkép megjelenik,
    // már a helyes nézeten áll, tehát nincs látható "beugrás".
    // 250 ms-mal a zoom vége előtt indítjuk, hogy a csempéknek legyen
    // idejük betölteni.
    setTimeout(() => prepareMap(iso), Math.max(0, ZOOM_MS - 250));

    // ---- 3. FÁZIS: átúsztatás ----
    setTimeout(() => revealMap(), ZOOM_MS);
}

// ================================================================
// 7) 2D LEAFLET TÉRKÉP
// ================================================================
let leafletMap = null;
let currentTileLayer = null;
let labelsLayer = null;
/* FIGYELEM – ez MODULSZINTEN fut le, rögtön a szkript betöltésekor.
   Korábban feltétel nélkül "L.layerGroup()" állt itt, és ha a Leaflet
   CDN nem válaszolt, ez a sor dobott "L is not defined" kivételt. Egy
   modulszintű kivétel MEGÁLLÍTJA a szkript futását, tehát nem csak a
   térkép veszett el, hanem minden, ami ez alatt következik: a keresés,
   az adatlapok, a nyelvváltó, a földgömb beállításai. Egyetlen nem
   válaszoló CDN vitte az egész oldalt.
   Ezért most feltételes: Leaflet nélkül null marad, és a térképes
   függvények (initLeafletIfNeeded, renderMarkers) erre fel vannak
   készítve. A szkript végigfut. */
const markerLayerGroup = (typeof L !== 'undefined') ? L.layerGroup() : null;

// TÉRKÉP-CSEMPÉK - kizárólag szabadon, kereskedelmi célra is használható
// források, megfelelő attribúcióval:
//  - OpenStreetMap standard: ODbL licenc, attribúcióval kereskedelmi célra is szabad
//  - OpenTopoMap: OSM adat + SRTM domborzat, CC-BY-SA, szintén szabad
// (A korábbi Esri World Imagery műholdréteg eltávolítva: az ArcGIS Online
//  felhasználási feltételei kereskedelmi használatnál külön tisztázást igényelnek.)
// ==========================================================
// TÉRKÉPCSEMPÉK
// ==========================================================
// FONTOS JOGI MEGJEGYZÉS: az OpenStreetMap saját csempeszervere
// (tile.openstreetmap.org) INGYENES, DE a használati szabályzata
// kifejezetten korlátozza a nagy forgalmú és kereskedelmi
// felhasználást – blokkolhatnak. Reklámbevételes oldalnál ez
// valós kockázat.
//
// Éles, növekvő forgalomnál javasolt saját/fizetett csempeszolgáltató
// (pl. MapTiler, Stadia Maps, Thunderforest – mindegyiknek van
// ingyenes kvótája), vagy Cloudflare-proxy cache-eléssel.
//
// Amíg ez nem történik meg, tartalékként a szabadon használható
// OSM-tükröket használjuk láncban.
const TILE_STREET = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const TILE_STREET_FALLBACK = 'https://{s}.tile.openstreetmap.de/{z}/{x}/{y}.png';
const ATTR_STREET = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

/* Igaz = a térkép használható. Hamis = a Leaflet nincs meg, a hívó
   lépjen ki csendben (a hibaüzenet már a helyén van). */
function initLeafletIfNeeded() {
    if (leafletMap) return true;

    /* VÉDELEM A HIÁNYZÓ KÖNYVTÁR ELLEN (2026-11-28).
       A globe.gl-nek volt ilyen őre, a Leafletnek nem. Ha a CDN nem
       válaszolt (hálózati tiltás, céges tűzfal, reklámblokkoló,
       CDN-üzemzavar), itt "L is not defined" kezeletlen kivétel
       keletkezett – és mivel ez a szkript futását megszakítja, nem
       csak a 2D térkép halt meg, hanem minden, ami utána következett
       volna. Mérésnél pontosan ez történt.
       Most a hiba KEZELT: a többi funkció (Pályák menü, keresés,
       adatlapok, 3D földgömb) változatlanul működik, a látogató
       pedig érthető üzenetet kap a térkép helyén. */
    if (typeof L === 'undefined') {
        console.error('[RC360] A Leaflet könyvtár nem töltődött be (CDN-hiba?) – a 2D térkép kimarad.');
        const doboz = document.getElementById('mapViz');
        if (doboz && !doboz.dataset.hibaUzenet) {
            doboz.dataset.hibaUzenet = '1';
            doboz.innerHTML =
                '<div style="display:flex;align-items:center;justify-content:center;'
                + 'height:100%;padding:24px;text-align:center;color:#e5e7eb;'
                + 'font-size:15px;line-height:1.6">'
                + 'A térképkönyvtár most nem érhető el.<br>'
                + 'A 3D földgömb és a pályaadatlapok ettől függetlenül működnek.'
                + '</div>';
        }
        return false;
    }

    leafletMap = L.map('mapViz', { zoomControl: false, attributionControl: true }).setView([50, 10], 5);
    L.control.zoom({ position: 'bottomleft' }).addTo(leafletMap);
    markerLayerGroup.addTo(leafletMap);
    setBaseLayer('street');
    return true;
}

// Egyetlen alapréteg: OpenStreetMap (ODbL, kereskedelmi célra is szabad).
// A domborzati váltó eltávolítva - nem adott érdemi információt.
function setBaseLayer() {
    if (!initLeafletIfNeeded()) return;
    if (currentTileLayer) leafletMap.removeLayer(currentTileLayer);

    let tileErrors = 0;
    let switched = false;

    currentTileLayer = L.tileLayer(TILE_STREET, { attribution: ATTR_STREET, maxZoom: 19 });

    // Ha egymás után több csempe is hibára fut, átváltunk a tartalék
    // szerverre. Így egy szolgáltató-kimaradás nem üríti ki a térképet.
    currentTileLayer.on('tileerror', function () {
        tileErrors++;
        if (tileErrors > 6 && !switched) {
            switched = true;
            console.log('[RC360] Sok csempehiba – átváltás a tartalék csempeszerverre.');
            leafletMap.removeLayer(currentTileLayer);
            currentTileLayer = L.tileLayer(TILE_STREET_FALLBACK, {
                attribution: ATTR_STREET, maxZoom: 19, subdomains: 'abc'
            }).addTo(leafletMap);
        }
    });

    currentTileLayer.addTo(leafletMap);
}

// A térkép felépítése MÉG LÁTHATATLANUL: markerek, adatlapok és a
// helyes nézet beállítása. Így a megjelenítés pillanatában már minden
// a helyén van - nincs villanás, nincs beugró pásztázás.
// A jelölők (pöttyök) kirajzolása.
function renderMarkers(iso) {
    const meta = countryMeta[iso] || { name: iso };
    const tracks = trackDatabase[iso] || [];

    // Leaflet nélkül nincs mire rajzolni; a lista és az adatlapok
    // viszont a visszaadott tömbből továbbra is működnek.
    if (!markerLayerGroup) return tracks;

    markerLayerGroup.clearLayers();
    tracks.forEach(t => {
        /* Koordináta nélküli pálya: nincs pötty, de a rekord megmarad.
           A Leaflet [null, null]-ra kivételt dob, ami az egész nézetet
           megdönti - ezért itt szűrünk, nem a hibát kezeljük utólag. */
        if (!Number.isFinite(t.lat) || !Number.isFinite(t.lng)) return;
        const statusClass = t.status || 'active';
        /* NAGYVERSENY HELYSZÍNE: a pötty saját 2 px-es kerete ARANYRA
           VÁLT (lásd .track-marker.nagyverseny a CSS-ben). Nem jön
           hozzá új alakzat, a jelölő mérete és horgonypontja pontosan
           ugyanaz marad, mint a többié.
           A státusz színe (aktív / időszakos / bezárt) változatlanul
           látszik – a rang egy MÁSIK dimenzió, nem állapot, ezért nem
           fedheti el. Két korábbi megoldás nem vált be: az arany
           csillag eltakarta a kör közepét, vagyis épp a státuszt, és
           betűtípustól függően máshogy jelent meg; a külön, nagyobb
           arany gyűrű pedig a pötty megmaradó sötét kerete mellé
           került, így két koncentrikus kör futott egymás mellett. */
        const kiemelt = Array.isArray(t.nagyversenyek) && t.nagyversenyek.length > 0;
        const icon = L.divIcon({
            className: '',
            html: `<div class="track-marker ${statusClass}${kiemelt ? ' nagyverseny' : ''}"></div>`,
            /* 16 px minden jelölőnél, kiemelttől függetlenül: a perem
               csak színt vált, méretet nem. iconAnchor nincs megadva,
               így a Leaflet középre horgonyoz – a pötty közepe ül a
               koordinátán. */
            iconSize: [16, 16]
        });
        const marker = L.marker([t.lat, t.lng], { icon }).addTo(markerLayerGroup);
        marker.bindPopup(buildPopupHtml(t, meta, iso), {
            /* AZ ADATLAP NEM GÖRGETHETŐ – A TÉRKÉP MOZDUL EL.
               ------------------------------------------------------------
               A Leaflet magától lefelé tolja a térképet, hogy a popup
               teljesen elférjen. Korábban viszont a fejléc alá csúszott
               a teteje, mert a Leaflet nem tud a mi rögzített
               fejlécünkről – ő a térkép elemét méri, ami a fejléc
               MÖGÖTT kezdődik.

               Ezért adunk neki felül nagyobb helyet: a 76 pixeles
               fejléc plusz a jelölő fölötti térköz. Így a popup teteje
               a fejléc ALÁ kerül, és a térkép csúszik el annyival,
               amennyi kell.

               A maxHeight SZÁNDÉKOSAN nincs megadva: azzal a popup
               belseje válna görgethetővé, ami rosszabb élmény. */
            autoPan: true,
            autoPanPaddingTopLeft: L.point(14, 96),
            autoPanPaddingBottomRight: L.point(14, 46)
        });

        /* IDŐJÁRÁS – csak a TÉNYLEGESEN megnyitott adatlapnál.
           A bindPopup minden jelölőre lefut, a popupopen viszont
           csak arra, amit a látogató megnyit. Így egy lekérés
           indul, nem 223. */
        marker.on('popupopen', (e) => {
            const doboz = e.popup.getElement();
            if (!doboz) return;
            const el = doboz.querySelector('.popup-idojaras[data-lat]');
            if (el) idojarastBetolt(el);
        });

        // MUNKAMENET: az adatlap megnyitása is EGY munkamenet - ilyenkor
        // minden más nyitott felület (legördülő menü, Pályák panel,
        // ország-ablak, modal) bezárul. Enélkül az adatlap és a menü
        // egyszerre látszott, egymásra csúszva.
        marker.on('popupopen', () => {
            zarjMindentKiveve('adatlap');
            utasitasSavElrejt();
        });
        // Ha az utolsó adatlap is bezárult, visszatér az utasítássáv
        marker.on('popupclose', () => {
            // Késleltetés: ha a felhasználó EGYIK adatlapról a MÁSIKRA
            // kattint, a bezárás és a nyitás közvetlenül egymás után fut.
            // Villanás nélkül csak akkor mutatjuk újra a sávot, ha tényleg
            // nem nyílt ki közben másik adatlap.
            setTimeout(() => {
                if (!leafletMap || !document.querySelector('.leaflet-popup')) {
                    utasitasSavMutat(iso);
                }
            }, 60);
        });
    });
    return tracks;
}

/* ------------------------------------------------------------
   UTASÍTÁSSÁV a 2D térképen
   ------------------------------------------------------------
   MIÉRT KELL: a térképre érkezve a felhasználó pöttyöket lát, de
   semmi nem mondja meg, hogy rájuk kell kattintani, és azt sem,
   hogy hány pálya van egyáltalán dokumentálva az országban.
   Ez a sáv mindkettőt megmondja, és eltűnik, amint megnyílik egy
   adatlap - onnantól már nem tanít, csak zavarna.
   ------------------------------------------------------------ */
// Az utasítássáv szövegei. KÜLÖN tábla, mert a translations objektum a
// fejléc gombjait fordítja - ez viszont csak a 2D térképen jelenik meg.
const MAP_UTASITAS = {
    hu: { hint: 'Koppints egy pöttyre a pálya adatlapjához', db: 'dokumentált pálya', aktiv: 'aktív', nemAktiv: 'nem aktív' },
    en: { hint: 'Tap a dot to open the racecourse details', db: 'documented racecourses', aktiv: 'active', nemAktiv: 'inactive' },
    de: { hint: 'Tippe auf einen Punkt für die Bahndaten', db: 'dokumentierte Rennbahnen', aktiv: 'aktiv', nemAktiv: 'inaktiv' },
    fr: { hint: 'Touchez un point pour voir la fiche', db: 'hippodromes documentés', aktiv: 'actifs', nemAktiv: 'inactifs' },
    sv: { hint: 'Tryck på en punkt för banans uppgifter', db: 'dokumenterade banor', aktiv: 'aktiva', nemAktiv: 'inaktiva' },
    es: { hint: 'Toca un punto para ver la ficha', db: 'hipódromos documentados', aktiv: 'activos', nemAktiv: 'inactivos' },
    it: { hint: 'Tocca un punto per la scheda', db: 'ippodromi documentati', aktiv: 'attivi', nemAktiv: 'inattivi' },
    ja: { hint: '点をタップして競馬場の詳細を表示', db: '件の登録済み競馬場', aktiv: '稼働中', nemAktiv: '休止中' },
    zh: { hint: '点击圆点查看赛马场资料', db: '个已收录赛马场', aktiv: '运营中', nemAktiv: '已停用' },
    ar: { hint: 'انقر على نقطة لعرض بيانات المضمار', db: 'مضمار موثق', aktiv: 'نشط', nemAktiv: 'غير نشط' },
};

function utasitasSavMutat(iso) {
    const sav = document.getElementById('instructionBar');
    if (!sav) return;

    const tracks = trackDatabase[iso] || [];
    const orszag = orszagNev(iso);
    const t = MAP_UTASITAS[aktualisNyelv] || MAP_UTASITAS.hu;

    const aktiv = tracks.filter(x => (x.status || 'active') === 'active').length;
    const bezart = tracks.length - aktiv;

    sav.innerHTML = t.hint
        + ' &nbsp;&middot;&nbsp; <b>' + orszag + '</b>: '
        + tracks.length + ' ' + t.db
        + (bezart > 0
            ? ' <span class="ib-sub">(' + aktiv + ' ' + t.aktiv + ', ' + bezart + ' ' + t.nemAktiv + ')</span>'
            : '');

    // Az index.html-ben inline display:none van rajta (korábban ki volt
    // vezetve a felületről) - ezt itt oldjuk fel.
    sav.style.display = '';
    sav.style.opacity = '1';
}

function utasitasSavElrejt() {
    const sav = document.getElementById('instructionBar');
    if (!sav) return;
    sav.style.opacity = '0';
}

function prepareMap(iso) {
    if (!initLeafletIfNeeded()) return;

    const tracks = renderMarkers(iso);
    const bounds = tracks
        .filter(t => Number.isFinite(t.lat) && Number.isFinite(t.lng))
        .map(t => [t.lat, t.lng]);

    // A konténer opacity:0, de a méretei megvannak, ezért a Leaflet
    // helyesen tud méretezni és nézetet illeszteni már most.
    leafletMap.invalidateSize();
    if (bounds.length) {
        // animate: false - a beállítás NE legyen látható mozgás,
        // hiszen a térkép még nem látszik.
        leafletMap.fitBounds(bounds, { padding: [60, 60], maxZoom: 7, animate: false });
    }

    // Nincs kiválasztott pálya -> jöjjön az utasítás és a pályaszám
    utasitasSavMutat(iso);
}

// Az előkészített térkép megjelenítése: a földgömb és a térkép
// EGYSZERRE úsztat (CSS opacity-átmenet), így nincs fekete villanás.
function revealMap() {
    setDayNightButtonVisible(false);   // 2D nézetben nincs mit váltani
    document.getElementById('globeLayer').classList.add('hidden');
    document.getElementById('mapLayer').classList.add('visible');
    document.getElementById('backBtn').classList.add('visible');

    // Az átúsztatás után egy utolsó méret-ellenőrzés: ha a látogató
    // közben átméretezte az ablakot vagy forgatta a telefont, ez
    // helyrehozza. Nem mozgatja a nézetet, csak a vásznat igazítja.
    setTimeout(() => { if (leafletMap) leafletMap.invalidateSize(); }, 650);
}

// Visszafelé kompatibilis belépési pont (a Pályák menü ezt hívja):
// előkészít ÉS azonnal meg is jelenít.
function showMap(iso) {
    prepareMap(iso);
    revealMap();
}

// Egy pálya felugró adatlapjának felépítése: két fül -
// "Általános" (zászló, alapítás, hossz, szervezet, honlap) és
// "Történet és érdekességek" (a note mező szövege)
/**
 * ZÁSZLÓ MEGJELENÍTÉSE
 *
 * MIÉRT NEM EGYSZERŰEN EMOJI: a zászló-emojik Windowson EGYÁLTALÁN nem
 * jelennek meg – ott csak a két országbetű látszik ("HU"), ami elrontja
 * a megjelenést. iOS-en és macOS-en szépen renderelődnek, ezért könnyű
 * elnézni a hibát.
 *
 * MEGOLDÁS: a sávos zászlókat CSS-ből rajzoljuk (egységes forma és méret
 * minden platformon). Az összetettebbeket (csillagok, kereszt, címer)
 * emojiként hagyjuk – ott a CSS-rajz úgysem lenne hiteles.
 */
/* ============================================================
   ZÁSZLÓK — beágyazott SVG
   ------------------------------------------------------------
   Miért nem emoji: a Windows EGYÁLTALÁN nem jeleníti meg a
   zászló-emojikat (a Segoe UI Emoji nem tartalmazza őket) – ott
   csak a két országbetű látszik: "SE", "US", "GB". Vagyis épp a
   legfontosabb ügetőnemzeteknél tört el a megjelenés.

   Miért nem külső könyvtár: extra hálózati kérés, külső
   függőség és licenckérdés. Ezek a rajzok geometriai formák,
   saját kódból – nincs jogi kötöttség, és offline is működnek.

   Egységes 3:2 arány (viewBox 0 0 30 20), ahogy a zászlóikon-
   készletekben szokás. A shape-rendering="crispEdges" a
   sávhatárokat pixelpontosra igazítja: e nélkül 22 pixel
   szélességen elmosódnának a sávok szélei.
   ============================================================ */

const ZASZLO_SVG = (() => {
    // A width/height ATTRIBUTUM alapertelmezes, nem kotelme: a CSS
    // (.flag svg { width:100%; height:100% }) felul tudja irni.
    // Enelkul, ha a CSS barmi miatt nem ervenyesul, az SVG a
    // szuloelem teljes szelessegere nyulna szet.
    const M = 'width="22" height="15"';
    const V = M + ' viewBox="0 0 30 20" shape-rendering="crispEdges"';
    const VS = M + ' viewBox="0 0 30 20"';   // ívelt elemekhez (simítás kell)

    /** Vízszintes háromsávos */
    const h3 = (a, b, c) =>
        `<svg ${V}><rect width="30" height="20" fill="${b}"/>` +
        `<rect width="30" height="6.667" fill="${a}"/>` +
        `<rect y="13.333" width="30" height="6.667" fill="${c}"/></svg>`;

    /** Vízszintes háromsávos NEM egyenlő sávokkal.
        A középső sáv magassága paraméter – Lettország 2:1:2 arányú,
        a harmadoló h3() ott láthatóan hibás rajzot adna, mert a lett
        zászló éppen a keskeny fehér sávjáról ismerhető fel. */
    const h3u = (a, b, c, kozep) => {
        const szel = (20 - kozep) / 2;
        return `<svg ${V}><rect width="30" height="20" fill="${a}"/>` +
            `<rect y="${szel}" width="30" height="${kozep}" fill="${b}"/>` +
            `<rect y="${szel + kozep}" width="30" height="${szel}" fill="${c}"/></svg>`;
    };

    /** Vízszintes kétsávos */
    const h2 = (a, b) =>
        `<svg ${V}><rect width="30" height="10" fill="${a}"/>` +
        `<rect y="10" width="30" height="10" fill="${b}"/></svg>`;

    /** Függőleges háromsávos */
    const v3 = (a, b, c) =>
        `<svg ${V}><rect width="30" height="20" fill="${b}"/>` +
        `<rect width="10" height="20" fill="${a}"/>` +
        `<rect x="20" width="10" height="20" fill="${c}"/></svg>`;

    /** Függőleges kétsávos */
    const v2 = (a, b) =>
        `<svg ${V}><rect width="15" height="20" fill="${a}"/>` +
        `<rect x="15" width="15" height="20" fill="${b}"/></svg>`;

    /* Skandináv kereszt.
       A függőleges szár SZÁNDÉKOSAN nem középen van, hanem a
       rúd (bal oldal) felé tolva – ez a skandináv zászlók
       meghatározó vonása. Szár: x 9–13, vízszintes: y 8–12. */
    const kereszt = (hatter, szin, belso) => {
        let sv = `<svg ${V}><rect width="30" height="20" fill="${hatter}"/>` +
                 `<rect x="9" width="4" height="20" fill="${szin}"/>` +
                 `<rect y="8" width="30" height="4" fill="${szin}"/>`;
        if (belso) {   // norvég: a fehér kereszten belül kék
            sv += `<rect x="10" width="2" height="20" fill="${belso}"/>` +
                  `<rect y="9" width="30" height="2" fill="${belso}"/>`;
        }
        return sv + '</svg>';
    };

    /* Union Jack – a brit, ausztrál és új-zélandi zászló alapja.
       Paraméterezhető méretben, hogy kantonként is használható
       legyen. A ferde sávok clipPath-tal maradnak a kereten belül. */
    const unionJack = (sz, ma, id) => {
        const k = `uj${id}`;
        return `<clipPath id="${k}"><rect width="${sz}" height="${ma}"/></clipPath>` +
            `<g clip-path="url(#${k})">` +
            `<rect width="${sz}" height="${ma}" fill="#012169"/>` +
            `<path d="M0,0 L${sz},${ma} M${sz},0 L0,${ma}" stroke="#FFF" stroke-width="${ma * 0.3}"/>` +
            `<path d="M0,0 L${sz},${ma} M${sz},0 L0,${ma}" stroke="#C8102E" stroke-width="${ma * 0.12}"/>` +
            `<path d="M${sz / 2},0 V${ma} M0,${ma / 2} H${sz}" stroke="#FFF" stroke-width="${ma * 0.33}"/>` +
            `<path d="M${sz / 2},0 V${ma} M0,${ma / 2} H${sz}" stroke="#C8102E" stroke-width="${ma * 0.2}"/>` +
            `</g>`;
    };

    /** Ötágú csillag (a déli kereszthez és az USA-hoz) */
    const csillag = (cx, cy, r, szin) => {
        let d = '';
        for (let i = 0; i < 5; i++) {
            const kul = (Math.PI / 180) * (i * 72 - 90);
            const bel = (Math.PI / 180) * (i * 72 - 90 + 36);
            d += (i ? 'L' : 'M') + (cx + r * Math.cos(kul)).toFixed(2) + ',' +
                 (cy + r * Math.sin(kul)).toFixed(2) +
                 'L' + (cx + r * 0.42 * Math.cos(bel)).toFixed(2) + ',' +
                 (cy + r * 0.42 * Math.sin(bel)).toFixed(2);
        }
        return `<path d="${d}Z" fill="${szin}"/>`;
    };

    return {
        /* --- Vízszintes háromsávos --- */
        HUN: h3('#CE2939', '#FFFFFF', '#477050'),
        DEU: h3('#000000', '#DD0000', '#FFCE00'),
        NLD: h3('#AE1C28', '#FFFFFF', '#21468B'),
        AUT: h3('#ED2939', '#FFFFFF', '#ED2939'),
        RUS: h3('#FFFFFF', '#0039A6', '#D52B1E'),
        EST: h3('#0072CE', '#000000', '#FFFFFF'),
        /* Lettország: karmazsinvörös-fehér-karmazsinvörös 2:1:2 */
        LVA: h3u('#9E3039', '#FFFFFF', '#9E3039', 4),
        LTU: h3('#FDB913', '#006A44', '#C1272D'),
        ESP: h3('#AA151B', '#F1BF00', '#AA151B'),
        /* Argentína: világoskék-fehér-világoskék egyenlő sávok,
           középen a Májusi Nap. Ezen a méreten a nap arca és a
           32 sugár nem olvasható, ezért egyszerűsített korong. */
        ARG: h3('#74ACDF', '#FFFFFF', '#74ACDF').replace(
            '</svg>', '<circle cx="15" cy="10" r="2.6" fill="#F6B40E"/></svg>'),

        SRB: h3('#C6363C', '#0C4076', '#FFFFFF'),
        SVN: h3('#FFFFFF', '#0000A0', '#D50000'),
        SVK: h3('#FFFFFF', '#0B4EA2', '#EE1C25'),

        /* --- Vízszintes kétsávos --- */
        UKR: h2('#0057B7', '#FFD700'),
        POL: h2('#FFFFFF', '#DC143C'),

        /* --- Függőleges --- */
        FRA: v3('#002395', '#FFFFFF', '#ED2939'),
        ITA: v3('#008C45', '#F4F5F0', '#CD212A'),
        IRL: v3('#169B62', '#FFFFFF', '#FF883E'),
        BEL: v3('#000000', '#FDDA24', '#EF3340'),
        ROU: v3('#002B7F', '#FCD116', '#CE1126'),
        MLT: v2('#FFFFFF', '#CF142B'),

        /* --- Skandináv kereszt --- */
        DNK: kereszt('#C8102E', '#FFFFFF'),
        SWE: kereszt('#006AA7', '#FECC00'),
        FIN: kereszt('#FFFFFF', '#002F6C'),
        NOR: kereszt('#BA0C2F', '#FFFFFF', '#00205B'),

        /* --- Svájc: négyzet alakú, fehér kereszttel.
               A 3:2 keretben középre igazítva, hogy a sorban
               egyforma magas legyen a többivel. --- */
        CHE: `<svg ${V}><rect width="30" height="20" fill="#DA291C"/>` +
             `<rect x="13.4" y="4" width="3.2" height="12" fill="#FFF"/>` +
             `<rect x="9" y="8.4" width="12" height="3.2" fill="#FFF"/></svg>`,

        /* --- Csehország: fehér/piros vízszintes, kék ékkel --- */
        CZE: `<svg ${V}><rect width="30" height="10" fill="#FFFFFF"/>` +
             `<rect y="10" width="30" height="10" fill="#D7141A"/>` +
             `<path d="M0,0 L15,10 L0,20 Z" fill="#11457E"/></svg>`,

        /* --- Egyesült Államok: 13 sáv + csillagos mező.
               A csillagok 22 pixelen pontonként jelennek meg –
               a valódi 50 csillag ott már összemosódna, ezért
               ritkított, de szabályos rácsot rajzolunk. --- */
        USA: (() => {
            let sv = `<svg ${VS} shape-rendering="auto"><rect width="30" height="20" fill="#FFFFFF"/>`;
            for (let i = 0; i < 7; i++) {
                sv += `<rect y="${(i * 20 / 6.5).toFixed(3)}" width="30" height="1.538" fill="#B22234"/>`;
            }
            sv += `<rect width="13" height="10.77" fill="#3C3B6E"/>`;
            for (let s = 0; s < 5; s++) {
                for (let o = 0; o < 5; o++) {
                    const x = 1.6 + o * 2.5 + (s % 2 ? 1.25 : 0);
                    if (x > 12) continue;
                    sv += `<circle cx="${x.toFixed(2)}" cy="${(1.5 + s * 2).toFixed(2)}" r="0.62" fill="#FFF"/>`;
                }
            }
            return sv + '</svg>';
        })(),

        /* --- Nagy-Britannia --- */
        GBR: `<svg ${VS}>${unionJack(30, 20, 'gb')}</svg>`,

        /* --- Ausztrália: Union Jack kanton + Nemzetközösségi
               csillag + Dél Keresztje --- */
        AUS: `<svg ${VS}><rect width="30" height="20" fill="#012169"/>` +
             `<g transform="translate(0,0)">${unionJack(15, 10, 'au')}</g>` +
             csillag(7.5, 15, 2.4, '#FFF') +
             csillag(24, 4.5, 1.5, '#FFF') +
             csillag(21, 10, 1.5, '#FFF') +
             csillag(25.5, 12.5, 1.5, '#FFF') +
             csillag(27, 8, 1.2, '#FFF') +
             `</svg>`,

        /* --- Új-Zéland: Union Jack kanton + négy piros csillag --- */
        NZL: `<svg ${VS}><rect width="30" height="20" fill="#012169"/>` +
             `<g transform="translate(0,0)">${unionJack(15, 10, 'nz')}</g>` +
             csillag(26, 5, 1.5, '#CC142B') +
             csillag(22, 10.5, 1.5, '#CC142B') +
             csillag(26.5, 14, 1.5, '#CC142B') +
             csillag(21.5, 4.5, 1.3, '#CC142B') +
             `</svg>`,

        /* --- Kanada: piros-fehér-piros + juharlevél.
               A levél stilizált, de a jellegzetes háromkaréjos
               forma és a szár felismerhető marad kis méretben is. --- */
        CAN: `<svg ${VS}><rect width="30" height="20" fill="#FFFFFF"/>` +
             `<rect width="7.5" height="20" fill="#FF0000"/>` +
             `<rect x="22.5" width="7.5" height="20" fill="#FF0000"/>` +
             `<path fill="#FF0000" d="M15 3.2 l1.05 2.1 1.35-.45-.6 2.25 1.8-.6-.45 1.2 2.1.15-1.2 1.35.6.9-2.7.6.15 1.05-2.4-.3.3 2.85h-.9l.3-2.85-2.4.3.15-1.05-2.7-.6.6-.9-1.2-1.35 2.1-.15-.45-1.2 1.8.6-.6-2.25 1.35.45z"/>` +
             `</svg>`,

        /* --- A NYELVVÁLASZTÓHOZ (nem pályaországok) --- */
        JPN: `<svg ${VS}><rect width="30" height="20" fill="#FFFFFF"/>` +
             `<circle cx="15" cy="10" r="6" fill="#BC002D"/></svg>`,

        CHN: (() => {
            let sv = `<svg ${VS}><rect width="30" height="20" fill="#DE2910"/>`;
            sv += csillag(6, 5, 3, '#FFDE00');
            [[11.5,2.2],[13.5,4.2],[13.5,7],[11.5,9]].forEach(([x,y]) =>
                { sv += csillag(x, y, 1.1, '#FFDE00'); });
            return sv + '</svg>';
        })(),

        // Arab nyelv: a szaúdi zászló a bevett jelölés a nyelvválasztókban.
        // Az arab felirat és a kard apró méretben olvashatatlan lenne,
        // ezért egyszerűsített: zöld mező, fehér vízszintes sávval.
        SAU: `<svg ${V}><rect width="30" height="20" fill="#006C35"/>` +
             `<rect x="6" y="8" width="18" height="1.6" fill="#FFF"/>` +
             `<rect x="6" y="11.5" width="13" height="1.2" fill="#FFF"/></svg>`
    };
})();

/**
 * Egy ország zászlaja HTML-ként.
 * Ismeretlen kódnál üres marad – törött ikon soha nem jelenik meg.
 */
function zaszloHtml(orszagKod) {
    const sv = ZASZLO_SVG[orszagKod];
    if (!sv) return '';
    /* A méretet SORKÖZI stílussal is rögzítjük, nemcsak osztállyal.
       Oka: ha a styles.css régi, gyorsítótárazott változata fut (ami
       még nem ismeri az SVG-s .flag szabályt), az osztály önmagában
       nem korlátozná a méretet, és a zászló szétterülne a popupban.
       Így a megjelenés a CSS állapotától függetlenül helyes. */
    return `<span class="flag" role="img" aria-hidden="true"` +
           ` style="display:inline-block;width:22px;height:15px;line-height:0;` +
           `border-radius:2px;overflow:hidden;vertical-align:-2px;` +
           `border:1px solid rgba(0,0,0,0.35);flex-shrink:0;">${sv}</span>`;
}

function buildPopupHtml(t, meta, orszagKod) {
    // ================================================================
    // ADATLAP
    // Egyetlen nézet, fülek nélkül. (A korábbi "Történet" fül eltávolítva.)
    //
    // KÉP: csak akkor jelenik meg, ha van megerősített (verified: true)
    // képünk. Ha nincs, a TELJES képdoboz kimarad - nem hagyunk üres
    // keretet. A Commons Special:FilePath stabil, dokumentált végpont,
    // ami közvetlenül a kép fájlját adja vissza megadott szélességben.
    // ================================================================

    const status = t.status || "active";
    const statusLabel = statuszSzoveg(status).label;

    // ============================================================
    //  PÁLYAHOSSZ
    // ------------------------------------------------------------
    //  Az angolszász ügetősportban a pályát MÉRFÖLDBEN mérik, és a
    //  pályákat is így osztályozzák: "half-mile track", "five-eighths",
    //  "one-mile track". Ez nem átváltás kérdése, hanem SZAKMAI
    //  MEGNEVEZÉS – egy amerikai hajtónak a "805 m" semmit nem mond,
    //  a "half-mile" viszont azonnal megmondja a kanyarok élességét.
    //
    //  Ezért ezekben az országokban a mérföld áll elöl, a méter
    //  zárójelben. Máshol fordítva.
    //  FIGYELEM: Ausztrália és Új-Zéland NEM tartozik ide! Ők a metrikus
    //  átállás óta MÉTERBEN mérik a pályát – a Menangle "1400 metres",
    //  a Melton "1000 metres". Ha mérföldben írnánk ki, az félrevezető
    //  lenne az ottani olvasónak.
    // ============================================================
    const MERFOLD_ORSZAGOK = ['USA', 'CAN', 'GBR', 'IRL'];

    /* LEKÉPEZÉSI TÁBLA, nem osztás.
       ------------------------------------------------------------
       Az ügetősport TÖRTEKBEN beszél a pályahosszról ("half-mile
       bullring", "11/16 miles"), és ezek nemzetközileg használt,
       angol nyelvű jelölések – nem fordítjuk le őket, ahogy a
       pályaneveket sem. Korábban itt magyar elnevezések álltak
       ("fél mérföld", "öt-nyolcad mérföld"), amik minden nyelven
       magyarul jelentek meg.

       A tűrésalapú közelítés helyett pontos értékek: egy hivatalos
       forrásból származó hossz vagy szerepel a táblában, vagy nem –
       a szkript nem találgat. Ugyanez a tábla van a generátorban is,
       hogy a popup és a statikus adatlap SOHA ne mondjon mást. */
    const MERFOLD_TABLA = {
        402:  '1/4 mile',
        /* 3 furlong – a walesi Talsarn pálya mérete, a Wales & Border
           pályajegyzék saját közlése szerint ("three furlong").
           3 × 201,17 = 603 m. */
        603:  '3 furlongs',
        805:  '1/2 mile',
        1006: '5/8 mile',
        // A Century Downs (Alberta) hivatalosan 11/16 mérföldes –
        // a Standardbred Canada pályajegyzéke szerint. Ritka méret,
        // de valós: 11/16 × 1609 = 1106 m.
        1106: '11/16 mile',
        1207: '3/4 mile',
        1408: '7/8 mile',
        1609: '1 mile',
        2012: '1 1/4 miles',
        3219: '2 miles'
    };

    function hosszSzoveg(meter, orszagKod) {
        if (!meter) return ui('na');
        if (!MERFOLD_ORSZAGOK.includes(orszagKod)) return `${meter} m`;
        const nev = MERFOLD_TABLA[meter];
        // Ismeretlen érték: méterben írjuk ki – jobb, mint egy
        // kitalált törtet mutatni.
        if (!nev) return `${meter} m`;
        return `${nev} <span class="popup-sub-inline">(${meter} m)</span>`;
    }

    const lengthText = hosszSzoveg(t.length, orszagKod);

    /* ================================================================
       ORSZÁGFÜGGŐ ADATLAP-SÉMA
       ================================================================
       A pályaadatok NEM egységesek országonként: Franciaországra
       (LeTrot) van teljes, egy forrásból származó adatsorunk - régió,
       talaj, irány, hossz -, máshol viszont ezek nagyrészt hiányoznak.
       Egy közös, "gazdag" séma ezért a többi országnál csupa "N/A"-t
       mutatna, ami rosszabb, mintha a mező meg sem jelenne.

       Ezért: a bővített séma EGYELŐRE csak Franciaországnál fut. Ahogy
       egy-egy ország adatai összeállnak, az ISO-kódját ide kell
       felvenni - a megjelenítő kódot nem kell újraírni.

       A régi séma szövegei (ui('na'), ui('noOwnSite')) szintén
       megmaradnak a többi országnál, hogy a megjelenés ne törjön meg
       félúton. */
    /* BŐVÍTETT ADATLAP
       ------------------------------------------------------------
       Ezeknél az országoknál a talaj és a régió is megjelenik az
       adatlapon, mert az adatgyűjtés odáig eljutott.

       A lista SZÁNDÉKOSAN nem automatikus (pl. "van-e talaj adat"):
       egy ország akkor kerül ide, ha a feldolgozása LEZÁRULT.
       Így nem fordulhat elő, hogy egy félkész országnál a pályák
       fele bővített, a másik fele nem – az következetlen lenne. */
    const BOVITETT_ADATLAP = ['FRA', 'AUS', 'ITA'];
    const bovitett = BOVITETT_ADATLAP.includes(orszagKod);

    /* PÁLYA TALAJA (csak a bővített sémában)
       Az adatbázisban az értékek kisbetűvel és részben eltérő
       írásmóddal szerepelnek (pl. "puccolane" / "puccolan"), mert több
       forrásból, több menetben kerültek be. A megjelenítést itt
       egységesítjük, az adatot magát NEM írjuk át - így a forrásérték
       visszakereshető marad.

       A puccolán vulkáni eredetű, porózus kőzetliszt; a francia
       ügetőpályák jellemző, minden időben futható borítása. Zárójelben
       megadjuk a francia nevet is, mert a szaksajtóban így szerepel. */
    // A talajérték az ADATBAN magyarul szerepel ("fű", "homok", …) –
    // ez a magyar nyelvű adatgyűjtés öröksége. Az adatot nem írjuk át,
    // csak MEGJELENÍTÉSKOR képezzük le a felület nyelvére.
    const SURFACE_TEXT = {
        'fű':        ui('sfGrass'),
        'homok':     ui('sfSand'),
        'salak':     ui('sfCinder'),
        'zúzalék':   ui('sfGravel'),
        // Az ausztrál adatgyűjtés 'kőzúzalék'-ot használ ugyanerre.
        'kőzúzalék': ui('sfGravel'),
        'puccolane': ui('sfPozzolana'),
        'puccolan':  ui('sfPozzolana'),
        /* FÖLDPÁLYA (2026-12-06). Az orosz adatlapok „грунтовая” és
           „земляная” borítást adnak – ez tömörített természetes talaj,
           ami egyik eddigi kategóriánkba sem fért be. A nyizsnyij-
           novgorodi versenypálya ilyen, és a moszkvai negyedik
           munkapálya is. Angolul a lóverseny-szaknyelv „dirt”-nek
           hívja, a japán ugyanezt vette át. */
        'föld':      ui('sfEarth'),
    };
    /* HIÁNYZÓ ADAT JELÖLÉSE – EGYSÉGESÍTVE 2026-12-06.
       Három mező háromféleképpen jelezte ugyanazt a hiányt, és ez EGY
       kártyán belül is látszott: a Capannelle adatlapján a hossznál
       "nincs adat" állt, a talajnál "N/A". A hossz ugyanis a
       hosszSzoveg()-en át mindig a lefordított ui('na')-t adta, a talaj
       beégetett angol "N/A"-t, az irány és az alapítás éve pedig a
       bővített sémában szintén "N/A"-t. A bővített séma ráadásul nem
       csak Franciaországot jelenti: FRA, AUS és ITA is benne van, tehát
       az angol "N/A" mind a tíz nyelven kiszivárgott.
       Mostantól mindenhol a lefordított szöveg megy, a hossz mintájára.
       Az alapítás événél marad a ui('noExact') = "nincs pontos adat",
       mert az mást jelent: tudjuk, hogy régi, csak az évet nem. */
    const surfaceText = t.surface
        ? (SURFACE_TEXT[String(t.surface).trim().toLowerCase()]
           || String(t.surface).trim())
        : ui('na');

    // Haladási irány. A pályát a lovak szemszögéből nézzük:
    //   "left"  = balkéz  = az óramutató járásával ELLENTÉTES (a
    //             nemzetközi ügetősportban ez az elterjedtebb)
    //   "right" = jobbkéz = az óramutató járásával MEGEGYEZŐ
    // Csak ott jelenik meg érték, ahol tényleges forrásunk van;
    // egyébként őszintén ui('na').
    /* RÖVID MEGNEVEZÉS (2026-11-24, tulajdonosi döntés): elég a "balkéz"
       / "jobbkéz", nem kell mellé az óramutató-magyarázat. A hosszú
       változatok (dirLeftLong / dirRightLong) benne maradnak a
       szótárakban mind a tíz nyelven, ha később mégis kellenének. */
    const DIRECTION_TEXT = {
        left:  ui('dirLeft'),
        right: ui('dirRight')
    };
    const directionText = DIRECTION_TEXT[t.direction] || ui('na');

    // Alapítás éve. Ha a pálya korábban épült, mint amikor ügetőversenyt
    // kezdtek ott rendezni, MINDKETTŐT megmutatjuk – különben félrevezető.
    // (Menangle 1914-ben galopp-pályaként nyílt, ügetőpályaként 1953-ban.)
    const foundedText = t.founded
        ? (t.trotSince && t.trotSince !== t.founded
            ? `${t.founded} <span class="popup-sub-inline">(${ui('trotSince').replace('{}', t.trotSince)})</span>`
            : String(t.founded))
        : (t.trotSince
            ? `<span class="popup-sub-inline">${ui('trotSince').replace('{}', t.trotSince)}</span>`
            : ui('noExact'));

    // --- Linkek ---
    const linkOf = (url, extra = '') => `<a href="${url}" target="_blank" rel="noopener"${extra}>${url.replace(/^https?:\/\//, '').replace(/\/$/, '')}</a>`;

    /* ============================================================
       LINKEK AZ ADATLAPON  (átalakítva 2026-12-06, tulajdonosi kérés)
       ------------------------------------------------------------
       "Ahol van pálya oldal, maradjon. Ha nincs, a szövetségi,
        üzemeltetői és egyéb oldalaknál csak HIVATALOS OLDAL
        megnevezést kapjon. Ha több van, akkor egymás alá."

       MI VOLT A BAJ: az adatlap öt KÜLÖNBÖZŐ linkcímkét tudott
       megjeleníteni – "Pálya honlapja", "Üzemeltető honlapja",
       "Országos szervezet" (vagy a szövetség neve), "Versenyek
       szervezése" és "Egyéb hivatalos link". Ez önmagában is sok,
       de volt rosszabb is: a címkék MÖGÖTT sokszor UGYANAZ az URL
       állt. A szerb rekordoknál például az operatorSite és a
       countryMeta.orgSite egyaránt a serbia-trot.org.rs – vagyis
       ugyanaz a cím kétszer szerepelt, két különböző néven.

       MOST: a pálya saját honlapja megtartja a saját címkéjét (ez a
       leghasznosabb link, és a látogató ezt keresi), MINDEN MÁS
       hivatalos cím pedig EGYETLEN "Hivatalos oldal" sorba kerül,
       egymás alá, URL szerinti duplikátumszűréssel.

       AMIÉRT NEM CSÚSZIK SZÉT: a .popup-row egy kétoszlopos flex sor,
       a címke fix 42%-on áll. A jobb oldali oszlop (.popup-org) egy
       flex-column, benne tételenként egy .popup-hiv blokk: fölül a
       szervezet neve, alatta a cím. Így akárhány link fér el, mindig
       egymás alatt, a címke pedig egy helyben marad. */

    // A pálya saját honlapja: megmarad a saját címkéjével.
    // Ha NINCS, a sor egyszerűen kimarad – korábban itt egy
    // "nincs saját honlap" szöveg állt, ami a rekordok közel
    // kétharmadánál csak zajt adott.
    const ownSiteRow = t.ownSite
        ? `<div class="popup-row"><b>${ui('ownSite')}:</b> ${linkOf(t.ownSite)}</div>`
        : '';

    /* A hivatalos címek összegyűjtése, fontossági sorrendben:
       az adott pálya üzemeltetője előbb, mint az országos szervezet.
       A kulcs a protokoll, a "www." és a záró / nélküli cím, hogy a
       http/https és a www-s változat ne számítson két külön linknek. */
    const kulcs = (u) => String(u).replace(/^https?:\/\//, '').replace(/^www\./, '')
        .replace(/\/+$/, '').toLowerCase();
    const hivatalos = [];
    /* A PÁLYA SAJÁT OLDALA NEM ISMÉTLŐDHET (2026-12-06).
       A 2026-12-06-i duplikátumszűrés csak a "Hivatalos oldal" soron
       BELÜL nézte az ismétlődést, a pálya saját honlapjával nem vetette
       össze. A moszkvai ЦМИ-nél ez kiderült: a pálya saját oldala a
       cmh.ru, és ugyanez az AO Rosippodromy országos címe is – vagyis
       ugyanaz az URL jelent volna meg kétszer, két külön címke alatt.
       Ugyanaz a hiba, mint ami a szerb rekordoknál volt, csak egy
       mezővel arrébb. */
    const sajatKulcs = t.ownSite ? kulcs(t.ownSite) : null;
    const felvesz = (url, nev) => {
        if (!url) return;
        const k = kulcs(url);
        if (sajatKulcs && k === sajatKulcs) return;
        const meglevo = hivatalos.find((x) => kulcs(x.url) === k);
        // Ha ugyanaz a cím már bent van, de névtelenül, a nevet pótoljuk.
        if (meglevo) { if (!meglevo.nev && nev) meglevo.nev = nev; return; }
        hivatalos.push({ url, nev: nev || '' });
    };
    felvesz(t.operatorSite, t.operatorName);
    /* AZ ORSZÁGOS SZERVEZET NEM MINDEN PÁLYÁRA ÉRVÉNYES (2026-12-06).
       Eddig minden pálya kártyájára rákerült az országos szervezet címe,
       pusztán azért, mert abban az országban fekszik. Ez a kazanyi, ufai
       és izsevszki felvitelnél bukott ki: mindhárom KÖZTÁRSASÁGI
       tulajdonú hipodrom, egyik sincs az AO „Rosippodromy”
       nyilvántartásában – a kártyájukon mégis ott állt, hogy „Hivatalos
       oldal: AO Rosippodromy”. Épp az ellenkezőjét állította annak, ami
       az adat lényege volt.
       Az `orgKivul: true` mező azt jelenti: ez a pálya az országos
       szervezeten KÍVÜL áll, ezért csak a saját üzemeltetője jelenik
       meg. A pálya saját honlapja és üzemeltetője (fentebb) ettől
       függetlenül megmarad. */
    if (!t.orgKivul) {
        felvesz(meta.orgSite, meta.orgSiteName || meta.orgSiteLabel);
        felvesz(meta.raceOrgSite, meta.raceOrgName || meta.raceOrgLabel);
        felvesz(meta.orgSiteAlt, meta.orgSiteAltLabel);
    }

    const hivatalosRow = hivatalos.length
        ? `<div class="popup-row popup-row-org"><b>${ui('officialSite')}:</b>`
          + `<span class="popup-org">`
          + hivatalos.map((h) => `<span class="popup-hiv">`
              + (h.nev ? `<span class="popup-org-name">${h.nev}</span>` : '')
              + `<span class="popup-org-link">${linkOf(h.url)}</span>`
              + `</span>`).join('')
          + `</span></div>`
        : '';

    // 2. RÉGIÓ: csak a régió NEVE jelenik meg, link nélkül. A regionális
    // szövetségeknek nincs egységes, megbízható saját honlapjuk, ezért
    // szándékosan nem linkelünk - a név viszont szakmailag informatív
    // (pl. Franciaországban a "Fédération Ouest" a versenynaptárt is
    // meghatározza).
    const regionRow = t.region
        ? `<div class="popup-row"><b>${ui('region')}:</b> ${t.region}</div>`
        : '';

    // --- Kép: a teljes doboz csak akkor létezik, ha van megerősített kép ---
    const img = t.image;
    let imageBlock = '';
    /* KEPEK_LATSZANAK = false esetén a doboz meg sem épül – így nem
       indul felesleges képletöltés sem a Wikimedia felé. */
    if (KEPEK_LATSZANAK && img && img.verified && img.url) {
        // A Commons fájloldal URL-jéből előállítjuk a közvetlen kép-URL-t.
        // Special:FilePath = stabil, dokumentált végpont, width paraméterrel.
        const fajlNev = img.url.split('/wiki/File:')[1] || img.url.split('/wiki/Fájl:')[1];
        if (fajlNev) {
            const kepUrl = `https://commons.wikimedia.org/wiki/Special:FilePath/${fajlNev}?width=640`;
            imageBlock = `
            <div class="popup-image-box">
                <img src="${kepUrl}" alt="${t.name}" loading="lazy"
                     onerror="this.closest('.popup-image-box').remove()">
                <div class="popup-image-credit">
                    Kép: <a href="${img.url}" target="_blank" rel="noopener">Wikimedia Commons</a>${img.attribution ? ` – ${img.attribution}` : ''} (${img.license})
                </div>
            </div>`;
        }
    }

    /* TALAJ SOR A RÉGI SÉMÁHOZ - csak ha VAN adat.
       A bővített sémában a talaj mindig kiírásra kerül (ott teljes az
       adatsor), a többi országnál viszont 523-ból csak ~50 pályánál van
       talajadat. Ha itt is fix sor lenne, 470 adatlapon jelenne meg egy
       "N/A" - ez rosszabb, mintha a mező meg sem jelenne. Ezért a sor
       csak akkor kerül a DOM-ba, ha ténylegesen van mit mutatni. */
    /* NAGYVERSENYEK – a versenynevek TULAJDONNEVEK, nem fordítjuk
       őket, ahogy a pályaneveket sem; csak a címke fordul. A sor
       csak ott jelenik meg, ahol tényleg van adat. */
    /* EGY VERSENY = EGY SOR.
       ------------------------------------------------------------
       A versenynevek tulajdonnevek, nem fordítjuk őket. Azért kap
       mindegyik külön sort és saját elemet, hogy amikor a történeti
       versenyadatok elkészülnek, EGYETLEN helyen – ebben a
       függvényben – kelljen linkké alakítani őket. Addig sima
       szöveg: nem rakunk ki olyan linket, ami sehová nem vezet. */
    const versenyElem = (nev) =>
        `<span class="popup-verseny">${nev}</span>`;

    const nagyversenySor = (Array.isArray(t.nagyversenyek) && t.nagyversenyek.length)
        ? `<div class="popup-row popup-row-nagyverseny"><b>${ui('nagyversenyek')}:</b><span class="popup-nagyverseny">${t.nagyversenyek.map(versenyElem).join('')}</span></div>`
        : '';

    const surfaceRow = (!bovitett && t.surface)
        ? `<div class="popup-row"><b>${ui('surface')}:</b> ${surfaceText}</div>`
        : '';

    /* FEJLÉC — MINDEN ORSZÁGBAN AZONOS
       ------------------------------------------------------------
       Korábban kétféle fejléc létezett: a "bővített" országoknál
       (Franciaország stb.) a település a zászló előtt állt, a
       többinél viszont csak a zászló volt a fejlécben, a település
       pedig lejjebb, az első adatsorba került. Ez országonként
       eltérő megjelenést adott ugyanannak az adatlapnak.

       Mostantól egységes: balra a státusz, jobbra a település,
       utána a zászló. Az USA, Ausztrália és Kanada esetében az
       állam/tartomány rövidítése MÁR A city mezőben szerepel
       ("Batavia, NY"), tehát külön összefűzés nem kell. */
    /* PARTNERBLOKK – csak ha az azonosító be van állítva ÉS van
       településnév. Enélkül nem jelenik meg semmi: jobb kihagyni,
       mint egy találat nélküli keresésre küldeni a látogatót. */
    const partnerBlokk = (PARTNER.bookingAid && t.city)
        ? `<div class="popup-row popup-partner">
                    <a href="${PARTNER.bookingUrl(t.city, orszagNev(orszagKod))}"
                       rel="nofollow sponsored noopener" target="_blank">${ui('szallasGomb')} &rsaquo;</a>
                    <span class="popup-partner-jelzes">${ui('partnerJelzes')}</span>
                </div>`
        : '';

    /* HELYI IDŐ – a település alatt, halványan.
       Csak akkor jelenik meg, ha az időzóna ismert. Egyszeri
       érték a popup megnyitásakor; nem "ketyeg", mert a popup
       rövid ideig van nyitva, és egy másodpercenként frissülő
       óra fölöslegesen dolgoztatná a böngészőt. */
    /* HELYI IDŐ + IDŐZÓNA — a kártya jobb felső sarkában.
       Nem kiemelt információ, hanem apró dizájnelem: később ide
       kerül az időjárás is, ugyanebbe a sarokba. Ezért halvány
       és kicsi – nem versenyez a pálya nevével.

       A zóna neve rövidítve jelenik meg (az utolsó szegmens
       aláhúzások nélkül: "America/New_York" → "New York"),
       mert a teljes útvonal a szűk kártyán nem fér el, és a
       városnév amúgy is beszédesebb. */
    const idoSzoveg = helyiIdoSzoveg(orszagKod, t);
    const zonaNev = (() => {
        const z = palyaIdozona(orszagKod, t);
        if (!z) return '';
        return z.split('/').pop().replace(/_/g, ' ');
    })();

    const idoSarok = idoSzoveg
        ? `<span class="popup-ido-sarok">` +
          `<span class="popup-ido">${idoSzoveg}</span>` +
          (zonaNev ? `<span class="popup-zona">${zonaNev}</span>` : '') +
          `</span>`
        : '';

    /* A zászló és alatta az idő EGY oszlopban áll, a fejléc jobb
       szélén. Korábban az idő abszolút pozícióval "lebegett" a
       kártya sarkában, és rálógott a pálya nevére – így viszont
       a saját helyét foglalja, nem takar semmit. */
    const fejlecVege = `<span class="popup-head-right">
                    ${t.city ? `<span class="popup-city">${t.city}</span>` : ''}
                    <span class="popup-flag">${zaszloHtml(orszagKod)}</span>
                </span>`;

    /* IDŐ ÉS IDŐJÁRÁS – közös sor a fejléc alatt.
       Az idő azonnal megvan (számolás, nem lekérés), az időjárás
       később érkezik. Ezért a sor mindig megjelenik, ha van idő,
       és az időjárás-rész utólag töltődik bele.

       Az egyedi azonosító azért kell, mert egyszerre több popup
       is nyitva lehetne – így mindegyik a sajátját tölti fel. */
    const idoSor = idoSzoveg
        ? `<div class="popup-idosor">
                <span class="popup-ido-blokk">
                    <span class="popup-ido">${idoSzoveg}</span>` +
                    (zonaNev ? `<span class="popup-zona">${zonaNev}</span>` : '') +
                `</span>
                <span class="popup-idojaras" data-lat="${t.lat}" data-lng="${t.lng}"></span>
            </div>`
        : '';

    /* A LEKÉRÉS NEM ITT INDUL.
       ------------------------------------------------------------
       A buildPopupHtml MINDEN jelölőre lefut a térkép
       megnyitásakor (bindPopup), nem csak arra, amit a látogató
       megnyit. Ha innen indítanánk a lekérést, Franciaországnál
       egyszerre 223 kérés menne ki a MET felé – ami a
       forgalmi feltételeik megsértése, és letiltáshoz vezetne.

       Ezért a koordináta csak ADATKÉNT kerül az elembe, és a
       tényleges lekérést a 'popupopen' esemény indítja – akkor,
       amikor a látogató ténylegesen megnyit egy adatlapot, és az
       elem már a DOM-ban van. */

    /* TÖRZS
       A két séma külön épül fel, mert nemcsak a mezők sorrendje, hanem
       a mezőkészlet is más (talaj és régió csak a bővítettben van). */
    const torzs = bovitett
        ? `
                <div class="popup-row"><b>${ui('founded')}:</b> ${foundedText}</div>
                <div class="popup-row"><b>${ui('length')}:</b> ${lengthText}</div>
                <div class="popup-row"><b>${ui('surface')}:</b> ${surfaceText}</div>
                <div class="popup-row"><b>${ui('direction')}:</b> ${directionText}</div>
                ${nagyversenySor}
                ${ownSiteRow}
                ${regionRow}
                ${hivatalosRow}`
        : `
                <div class="popup-row"><b>${ui('founded')}:</b> ${foundedText}</div>
                <div class="popup-row"><b>${ui('length')}:</b> ${lengthText}</div>
                ${surfaceRow}
                <div class="popup-row"><b>${ui('direction')}:</b> ${directionText}</div>
                ${nagyversenySor}
                <div class="popup-row"><b>${ui('org')}:</b> ${t.org || ui('na')}</div>
                ${ownSiteRow}
                ${hivatalosRow}`;

    return `
        <div class="popup-card">
            ${imageBlock}
            <div class="popup-head">
                <span class="popup-head-left">
                    <span class="popup-statuszsor">
                        <span class="popup-status ${status}" title="${statusLabel}"></span>
                        <span class="popup-status-text">${statusLabel}</span>
                    </span>
                    <span class="popup-name">${t.name}</span>
                </span>
                ${fejlecVege}
            </div>
            ${idoSor}
            <div class="popup-body">${torzs}
                ${partnerBlokk}
                <div class="popup-row popup-adatlap">
                    <a href="${statikusUrl(orszagKod, t)}">${ui('detailPage')} &rsaquo;</a>
                </div>
            </div>
        </div>
    `;
}

// (A korábbi switchPopupTab() eltávolítva: az adatlapon már nincsenek fülek.)

// ================================================================
// 8) SZŰRŐ
// ================================================================
function setFilter(type, btn) {
    // ==========================================================
    // GALOPP SZŰRŐ: KIKAPCSOLVA ADATFELTÖLTÉSIG
    // ==========================================================
    // Az adatbázisunk jelenleg KIZÁRÓLAG ügetőpályákat tartalmaz.
    // Amíg nincs megbízható, ország-szintű galopp-adatunk, a gomb
    // szándékosan nem csinál semmit - nem állítunk olyat, amit nem
    // tudunk alátámasztani. A gomb helye viszont megvan a jövőre.
    // AKTIVÁLÁSHOZ: töröld az alábbi sort, és vedd fel a galopp-
    // adatokat a countryMeta hasGallop mezőibe + a trackDatabase-be.
    if (type === 'gallop') return;

    // Kapcsoló (toggle) viselkedés: ha ugyanarra az already aktív gombra
    // kattintasz, visszaáll az alapállapotra (mindkét szakág, saját színén)
    // A btn hiányozhat: a függvényt kódból is hívjuk (statikus oldalról
    // érkezés), és a gombok most rejtettek. Ezért minden DOM-művelet
    // feltételes – a szűrő állapota gomb nélkül is helyes marad.
    if (currentFilter === type) {
        currentFilter = 'all';
        if (btn) btn.classList.remove('active');
    } else {
        currentFilter = type;
        document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
        if (btn) btn.classList.add('active');
    }
    if (world) {
        world.polygonStrokeColor(d => polygonStroke(d));
        world.polygonsData(world.polygonsData());
    }
}

// ================================================================
// 9) VISSZA A FÖLDGÖMBHÖZ
// ================================================================
function resetToGlobe() {
    // Munkamenet vége: minden nyitott felület bezáródik
    closeAllDropdowns();
    closeTracksMenu();

    currentIso = null;
    // A földgömb kameráját MÁR MOST visszaindítjuk, még a keresztúsztatás
    // alatt - így mire a gömb láthatóvá válik, már úton van kifelé,
    // nem pedig ott ragad, ahol a belezoomolás véget ért.
    if (world) world.pointOfView({ lat: 20, lng: 0, altitude: 2.2 }, 1500);

    setDayNightButtonVisible(true);    // vissza a földgömbre: újra látszik
    document.getElementById('mapLayer').classList.remove('visible');
    document.getElementById('globeLayer').classList.remove('hidden');
    document.getElementById('backBtn').classList.remove('visible');
    document.getElementById('filterContainer').classList.remove('disabled');
    // A földgömbön nincs utasítássáv - ott az ország fölé húzott címke tanít
    document.getElementById('instructionBar').style.display = 'none';
}

// ================================================================
// 10) COOKIE-CONSENT KEZELÉS
// A döntést localStorage-ben tároljuk (ez a szokásos, elvárt módszer
// cookie-hozzájárulás perzisztálására - ez a fájl a saját szerveren
// fut majd, nem a Claude előnézetben).
// ================================================================

// KAPCSOLÓ: ha beállítottad a CookieYes-t (lásd a <head>-ben lévő
// utasítást), állítsd ezt true-ra - ekkor a saját, egyszerű bannerünk
// automatikusan nem jelenik meg, mert a CookieYes saját, TCF-kompatibilis
// bannere veszi át a szerepét. Amíg false, a saját bannerünk fut
// (jó a Booking-affiliate jelzésre, de ÖNMAGÁBAN NEM elég AdSense-hez).
const USE_COOKIEYES = true;

const COOKIE_CONSENT_KEY = 'rc360_cookie_consent'; // értéke: "accepted" | "rejected"

/* MEGÉRKEZETT-E TÉNYLEG A COOKIEYES?
   ------------------------------------------------------------
   Nem elég azt hinni, hogy igen. A CookieYes a CDN-jéről töltődik
   (cdn-cookieyes.com), amit a reklámblokkolók rendszeresen tiltanak –
   és ilyenkor NINCS hozzájárulási felület egyáltalán, mert a saját
   bannerünket a USE_COOKIEYES kapcsoló kikapcsolta. Pontosan ez a
   lyuk volt nyitva 2026-11-29-ig.

   A CookieYes a betöltéskor egy GLOBÁLIS FÜGGVÉNYT tesz le,
   `window.revisitCkyConsent`, és kilő egy `cookieyes_banner_load`
   eseményt. A függvény léte a megbízható jel.

   FIGYELEM, EZ A CSAPDA VITTE FÉLRE A KORÁBBI KÓDOT: a <head>-ben a
   script taget `id="cookieyes"` azonosítja, és a böngésző minden
   azonosítóval ellátott elemet kitesz a window-ra. Ezért a
   `window.cookieyes` MINDIG létezik – de nem a CookieYes API, hanem
   maga a <script> elem. Egy `if (window.cookieyes)` vizsgálat tehát
   mindig igaz, és utána bármilyen metódushívás kivételt dob. */
function cookieYesKesz() {
    return typeof window.revisitCkyConsent === 'function';
}

function initCookieBanner() {
    if (USE_COOKIEYES) {
        /* A hirdetési scriptek a CookieYes döntéséhez kötve. A
           dokumentált esemény a `cookieyes_consent_update`, a
           detail.accepted tömbben a kategóriák alapnevei állnak
           (necessary, functional, analytics, performance,
           advertisement, other) – átnevezés nem változtatja meg őket. */
        document.addEventListener('cookieyes_consent_update', (e) => {
            const elfogadva = e.detail && Array.isArray(e.detail.accepted)
                ? e.detail.accepted : [];
            if (elfogadva.includes('advertisement')) loadAdsAndAffiliateScripts();
        });

        if (cookieYesKesz()) return;                  // már itt van, kész
        document.addEventListener('cookieyes_banner_load', () => { /* megjött */ });

        /* TARTALÉK: ha 3 másodperc alatt sem jön meg, a saját
           bannerünkre esünk vissza. Így blokkolt CDN mellett sem marad
           a látogató hozzájárulási felület nélkül. */
        setTimeout(() => { if (!cookieYesKesz()) sajatBannerIndul(); }, 3000);
        return;
    }

    sajatBannerIndul();
}

function sajatBannerIndul() {
    let stored = null;
    try { stored = localStorage.getItem(COOKIE_CONSENT_KEY); } catch (e) { /* localStorage nem elérhető */ }

    if (!stored) {
        document.getElementById('cookieBanner').classList.add('visible');
    } else if (stored === 'accepted') {
        loadAdsAndAffiliateScripts();
    }
    // ha "rejected": nem csinálunk semmit, a hirdetési/affiliate scriptek nem töltődnek be
}

function setCookieConsent(accepted) {
    try { localStorage.setItem(COOKIE_CONSENT_KEY, accepted ? 'accepted' : 'rejected'); } catch (e) { /* nem elérhető */ }
    document.getElementById('cookieBanner').classList.remove('visible');
    if (accepted) loadAdsAndAffiliateScripts();
}

// A GDPR megköveteli, hogy a hozzájárulás visszavonása/módosítása
// ugyanolyan könnyű legyen, mint a megadása - ez a gomb bármikor,
// bárhonnan (lábléc, jogi modal) újra megnyitja a döntési sávot.
function reopenCookieBanner() {
    closeLegal();

    /* A CookieYes DOKUMENTÁLT visszahívó függvénye. Korábban itt
       `window.cookieyes.showSettings()` állt – az nem létezik, és mivel
       a `window.cookieyes` a script elem miatt mindig igaznak látszott
       (lásd cookieYesKesz()), ez a gomb MINDEN kattintásra
       "showSettings is not a function" kivételt dobott, és soha nem
       nyitott meg semmit. A hozzájárulás visszavonása pedig a GDPR
       szerint ugyanolyan könnyű kell legyen, mint a megadása. */
    if (cookieYesKesz()) { window.revisitCkyConsent(); return; }

    // Nincs CookieYes (blokkolva vagy kikapcsolva) → a saját sáv nyílik.
    document.getElementById('cookieBanner').classList.add('visible');
}

// Ide kell majd behelyettesíteni a tényleges hirdetési/affiliate scripteket
// (pl. Google AdSense, Booking.com affiliate pixel). Ez a függvény
// KIZÁRÓLAG akkor fut le, ha a látogató elfogadta a sütiket - eddig a
// pontig szándékosan üres/placeholder.
function loadAdsAndAffiliateScripts() {
    console.log('[RC360] Hirdetési/affiliate hozzájárulás megadva - ide kerülnek majd a valós script-betöltések.');
    // Példa (kikommentezve, cseréld a saját azonosítóidra):
    // const s = document.createElement('script');
    // s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-XXXXXXXXXX';
    // s.async = true;
    // document.head.appendChild(s);
}

// ================================================================
// 11) JOGI MODAL (Adatvédelem / Impresszum)
// ================================================================
function openLegal(tab) {
    zarjMindentKiveve('modal');   // új munkamenet: minden más bezárul
    document.getElementById('legalModal').classList.add('visible');
    switchLegalTab(tab || 'privacy');
}

function closeLegal() {
    document.getElementById('legalModal').classList.remove('visible');
}

function switchLegalTab(tab) {
    document.getElementById('legalTabPrivacy').classList.toggle('active', tab === 'privacy');
    document.getElementById('legalTabImpresszum').classList.toggle('active', tab === 'impresszum');
    document.getElementById('legalTabTerms').classList.toggle('active', tab === 'terms');
    document.querySelectorAll('.legal-tab-content').forEach(el => {
        el.classList.toggle('active', el.dataset.legal === tab);
    });
}

/* ------------------------------------------------------------
   BIZTONSÁGOS ESEMÉNYKÖTÉS
   ------------------------------------------------------------
   MIÉRT KELL: az index.html-ben a <script src="js/app.js"> tag a
   #legalModal és a #cookieBanner ELŐTT áll, ezért a script futásakor
   ezek az elemek MÉG NEM LÉTEZNEK. A régi kód közvetlenül hívta a
   document.getElementById('legalModal').addEventListener(...) sort,
   ami null-on hívott metódust -> TypeError.

   Ez top-level kódban keletkezett, ezért MEGÁLLÍTOTTA a teljes további
   betöltést: minden ez alatti let/const inicializálatlan maradt, és a
   Pályák menü "Cannot access 'aktualisNyelv' before initialization"
   hibával elszállt. Egyetlen hiányzó elem nem béníthatja meg az oldalt.

   Megoldás: ha az elem még nincs meg, megvárjuk a DOMContentLoaded-ot.
   ------------------------------------------------------------ */
function esemenytKot(elemId, esemeny, kezelo) {
    const kot = () => {
        const el = document.getElementById(elemId);
        if (el) {
            el.addEventListener(esemeny, kezelo);
        } else {
            console.log('[RC360] A(z) #' + elemId + ' elem nem található - az esemény kötése kimarad.');
        }
    };
    if (document.getElementById(elemId)) {
        kot();
    } else if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', kot, { once: true });
    } else {
        kot();   // a DOM már kész, de az elem tényleg hiányzik
    }
}

// Modal bezárása háttérre kattintva
esemenytKot('legalModal', 'click', (e) => {
    if (e.target.id === 'legalModal') closeLegal();
});

// ================================================================
// 12) LEGÖRDÜLŐ MENÜK (nyelvválasztó + hamburger)
// ================================================================
function toggleDropdown(id) {
    const menu = document.getElementById(id);
    const isOpen = menu.classList.contains('open');
    // Minden MÁS felület bezárul (ország-ablak, panelek, modalok is)
    zarjMindentKiveve('dropdown');
    document.querySelectorAll('.dropdown-menu').forEach(m => m.classList.remove('open'));
    if (!isOpen) menu.classList.add('open');
}

// ==========================================================
// A LEGÖRDÜLŐ MENÜK ZÁRÓDÁSA
// ==========================================================
// NEM automatikus (nem záródik magától időzítővel vagy azzal, hogy
// az egér elhagyja). Csak akkor csukódik be, ha a látogató
// ténylegesen máshová figyel:
//   1. mellékattintás / -koppintás
//   2. Escape billentyű
//   3. másik munkamenet indul az oldalon (ország kiválasztása,
//      pálya megnyitása, modal, visszatérés a földgömbhöz)
// ==========================================================

function closeAllDropdowns() {
    document.querySelectorAll('.dropdown-menu').forEach(m => m.classList.remove('open'));
}

/* ============================================================
   MUNKAMENET-KEZELÉS
   ------------------------------------------------------------
   ALAPELV: egyszerre EGY felület legyen nyitva.

   Korábban minden nyitó függvény külön-külön zárta be a többit –
   ezért fordulhatott elő, hogy a legördülő menü és az ország-ablak
   egyszerre látszott, egymásra csúszva.

   Mostantól minden nyitó függvény ELŐBB meghívja ezt, és megmondja,
   mit hagyjon nyitva. Ha új felület kerül az oldalra, elég ide
   felvenni – nem kell minden nyitó függvényt átírni.
   ============================================================ */
function zarjMindentKiveve(mitHagyjunk) {
    if (mitHagyjunk !== 'dropdown') closeAllDropdowns();

    if (mitHagyjunk !== 'orszagInfo') {
        const d = document.getElementById('orszagInfo');
        if (d) d.classList.remove('open');
        // A gömb forgása csak akkor indul újra, ha tényleg bezárult
        if (mitHagyjunk !== 'terkep') forgatasIndit();
    }

    if (mitHagyjunk !== 'tracks') {
        const t = document.getElementById('tracksPanel');
        if (t && t.classList.contains('open')) t.classList.remove('open');
    }

    if (mitHagyjunk !== 'modal') {
        const info = document.getElementById('infoModal');
        if (info) info.classList.remove('visible');
        const legal = document.getElementById('legalModal');
        if (legal) legal.classList.remove('visible');
    }

    // ADATLAP (Leaflet popup) - ez korábban KIMARADT a munkamenet-kezelésből,
    // ezért maradhatott nyitva a legördülő menüvel vagy a Pályák panellel
    // egyszerre. Most már minden más munkamenet bezárja.
    if (mitHagyjunk !== 'adatlap' && typeof leafletMap !== 'undefined' && leafletMap) {
        leafletMap.closePopup();
    }
}

// 1) Mellékattintás / -koppintás
//
// MIÉRT 'pointerdown' ÉS 'click' EGYARÁNT:
//   - A 'click' a WebGL-vászonról (földgömb) nem mindig jut el ide,
//     mert a globe.gl saját eseménykezelője elnyelheti.
//   - Érintőképernyőn a 'click' késleltetve érkezik, vagy elmarad.
//   - A 'pointerdown' viszont egér, érintés és toll esetén is azonnal fut.
// A kettő együtt lefedi az összes esetet; a kétszeri bezárás ártalmatlan.
//
// A 'capture: true' azért kell, mert a capture szakasz a dokumentumtól
// LEFELÉ halad, tehát még azelőtt megkapjuk az eseményt, hogy bárki
// lentebb megállíthatná a terjedését.
function menuBezaroKezelo(e) {
    // A target nem mindig Element (lehet szövegcsomópont is),
    // ilyenkor a closest() hibára futna és megállítaná a kezelőt.
    const cel = e.target instanceof Element ? e.target : null;
    if (cel && cel.closest('.dropdown-wrap')) return;
    closeAllDropdowns();
}
document.addEventListener('pointerdown', menuBezaroKezelo, { capture: true });
document.addEventListener('click', menuBezaroKezelo, { capture: true });

// 2) Escape billentyű - a nyitott panelekre és modalokra is
document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    closeAllDropdowns();
    zarOrszagInfo();
    const tracks = document.getElementById('tracksPanel');
    if (tracks && tracks.classList.contains('open')) closeTracksMenu();
    const legal = document.getElementById('legalModal');
    if (legal && legal.classList.contains('visible')) closeLegal();
    const info = document.getElementById('infoModal');
    if (info && info.classList.contains('visible')) closeInfo();
});

// ================================================================
// 13) RÓLUNK / KONTAKT MODAL
// ================================================================
function openInfo(tab) {
    infoModalFrissit();
    zarjMindentKiveve('modal');   // új munkamenet: minden más bezárul
    document.getElementById('infoModal').classList.add('visible');
    switchInfoTab(tab || 'about');
}
function closeInfo() {
    document.getElementById('infoModal').classList.remove('visible');
}
function switchInfoTab(tab) {
    document.getElementById('infoTabAbout').classList.toggle('active', tab === 'about');
    document.getElementById('infoTabContact').classList.toggle('active', tab === 'contact');
    document.querySelectorAll('.legal-tab-content[data-info]').forEach(el => {
        el.classList.toggle('active', el.dataset.info === tab);
    });
}
esemenytKot('infoModal', 'click', (e) => {
    if (e.target.id === 'infoModal') closeInfo();
});

// ================================================================
// 14) NYELVVÁLASZTÁS
// Fontos, őszinte korlát: ez a felhasználói felület kulcs-elemeit
// (gombok, feliratok) fordítja le, NEM a pálya-adatbázis részletes
// leírásait (100+ pálya jegyzete) - az egy külön, nagy volumenű
// fordítási feladat lenne.
// ================================================================
const translations = {
    hu: { back: "Vissza a földgömbhöz", legalTitle: "Adatvédelem / Impresszum", menu: "Menü", lang: "Nyelv / Language",
          menuTracks: "Pályák", menuHistory: "Történelem", menuRaces: "Versenyek", menuBreeding: "Fajtatörténet", menuAbout: "Rólunk", menuContact: "Kontakt", instruction: "Kapcsold be az Ügető szűrőt a pályákkal rendelkező országok megjelenítéséhez" },
    en: { back: "Back to the globe", legalTitle: "Privacy / Legal", menu: "Menu", lang: "Language",
          menuTracks: "Tracks", menuHistory: "History", menuRaces: "Races", menuBreeding: "Breed history", menuAbout: "About us", menuContact: "Contact", instruction: "Enable the Trotting filter to reveal countries with racecourse data" },
    de: { back: "Zurück zum Globus", legalTitle: "Datenschutz / Impressum", menu: "Menü", lang: "Sprache",
          menuTracks: "Bahnen", menuHistory: "Geschichte", menuRaces: "Rennen", menuBreeding: "Zuchtgeschichte", menuAbout: "Über uns", menuContact: "Kontakt", instruction: "Aktiviere den Trab-Filter, um Länder mit Rennbahndaten anzuzeigen" },
    fr: { back: "Retour au globe", legalTitle: "Confidentialité / Mentions légales", menu: "Menu", lang: "Langue",
          menuTracks: "Hippodromes", menuHistory: "Histoire", menuRaces: "Courses", menuBreeding: "Histoire de la race", menuAbout: "À propos", menuContact: "Contact", instruction: "Activez le filtre Trot pour afficher les pays avec des données" },
    sv: { back: "Tillbaka till jordgloben", legalTitle: "Integritet / Juridisk info", menu: "Meny", lang: "Språk",
          menuTracks: "Banor", menuHistory: "Historia", menuRaces: "Carreras", menuBreeding: "Historia de la raza", menuRaces: "Lopp", menuBreeding: "Rasens historia", menuAbout: "Om oss", menuContact: "Kontakt", instruction: "Aktivera travfiltret för att visa länder med banor" },
    es: { back: "Volver al globo", legalTitle: "Privacidad / Aviso legal", menu: "Menú", lang: "Idioma",
          menuTracks: "Hipódromos", menuHistory: "Historia", menuRaces: "Carreras", menuBreeding: "Historia de la raza", menuAbout: "Sobre nosotros", menuContact: "Contacto", instruction: "Activa el filtro de trote para mostrar los países con datos" },
    it: { back: "Torna al globo", legalTitle: "Privacy / Note legali", menu: "Menu", lang: "Lingua",
          menuTracks: "Ippodromi", menuHistory: "Storia", menuRaces: "Corse", menuBreeding: "Storia della razza", menuAbout: "Chi siamo", menuContact: "Contatti", instruction: "Attiva il filtro Trotto per mostrare i paesi con dati" },
    ja: { back: "地球儀に戻る", legalTitle: "プライバシー / 法的情報", menu: "メニュー", lang: "言語",
          menuTracks: "競馬場", menuHistory: "歴史", menuRaces: "レース", menuBreeding: "品種の歴史", menuAbout: "私たちについて", menuContact: "お問い合わせ", instruction: "「速歩」フィルターをオンにすると、データのある国が表示されます" },
    zh: { back: "返回地球", legalTitle: "隐私 / 法律信息", menu: "菜单", lang: "语言",
          menuTracks: "赛马场", menuHistory: "历史", menuRaces: "赛事", menuBreeding: "品种历史", menuAbout: "关于我们", menuContact: "联系我们", instruction: "开启「快步」筛选以显示有数据的国家" },
    ar: { back: "العودة إلى الكرة الأرضية", legalTitle: "الخصوصية / قانوني", menu: "القائمة", lang: "اللغة",
          menuTracks: "المضامير", menuHistory: "التاريخ", menuRaces: "السباقات", menuBreeding: "تاريخ السلالة", menuAbout: "من نحن", menuContact: "اتصل بنا", instruction: "شغّل مرشح الهرولة لعرض الدول التي تتوفر لها بيانات" }
};

// A felület aktuális nyelve – az országnevek fordításához kell
aktualisNyelv = 'hu';   // a deklaráció a fájl TETEJÉN van, lásd ott az indoklást

function setLanguage(code, btn, isManual = true) {
    const t = translations[code] || translations.hu;
    aktualisNyelv = code;

    // Segédfüggvények: ha egy elem hiányzik (pl. mert a felület
    // átalakult), NE dobjon hibát - egyszerűen kihagyja.
    // Korábban itt egy nem létező '#backBtn .full-text' elemre
    // hivatkoztunk, ami MINDEN nyelvváltást összeomlasztott volna.
    const setTitle = (id, val) => {
        const el = document.getElementById(id);
        if (el && val) el.title = val;
    };
    const setText = (sel, val) => {
        const el = document.querySelector(sel);
        if (el && val) el.textContent = val;
    };

    // A "Vissza" gomb csak ikon, szöveg nélkül - a fordítás a
    // tooltipbe kerül.
    setTitle('backBtn', t.back);
    setTitle('legalInfoBtn', t.legalTitle);
    setTitle('hamburgerBtn', t.menu);
    setTitle('langBtn', t.lang);
    // Ha épp nyitva van a Pályák panel, újraépítjük – különben a régi
    // nyelven maradnának benne az országnevek.
    const tp = document.getElementById('tracksPanel');
    if (tp && tp.classList.contains('open') && typeof buildTracksMenu === 'function') {
        try { buildTracksMenu(); } catch (e) { /* ne állítsa meg a nyelvváltást */ }
    }
    // A gomb felirata az AKTUÁLIS nyelv rövidítése (HU, EN, DE...) –
    // így egy pillantásra látszik, milyen nyelven van az oldal.
    const langBtn = document.getElementById('langBtn');
    if (langBtn) langBtn.textContent = String(code).toUpperCase();

    setText('[data-i18n="menuTracks"]', t.menuTracks);
    setText('[data-i18n="menuHistory"]', t.menuHistory);
    setText('[data-i18n="hirdetes"]', ui('hirdetes'));
    setText('[data-i18n="menuRaces"]', t.menuRaces);
    setText('[data-i18n="menuBreeding"]', t.menuBreeding);
    setText('[data-i18n="menuAbout"]', t.menuAbout);
    setText('[data-i18n="menuContact"]', t.menuContact);
    // Az utasítássáv el lett távolítva a főképernyőről – az utasítás
    // mostantól az ország fölé húzott címkében jelenik meg.

    // A Rólunk / Kontakt szövegek is kövessék a nyelvváltást.
    infoModalFrissit();

    // A főmenü linkjei az aktuális nyelvre mutassanak.
    fomenuLinkekFrissit(code);

    // A Pályák panel címe az index.html-ben statikusan "Pályák" –
    // itt írjuk felül, hogy ne kelljen a HTML-t szerkeszteni.
    const panelCim = document.querySelector('#tracksPanel .tp-title');
    if (panelCim) panelCim.textContent = t.menuTracks;

    // Arab nyelvnél jobbról-balra irányítás a fejléc jobb oldali csoportjára
    /* ARAB (jobbról balra író) NYELV
       ------------------------------------------------------------
       ELV: az arab írásirány a SZÖVEGRE vonatkozik, nem a felület
       felépítésére. A logó helye, a gombok sorrendje, a panelek
       elrendezése nyelvfüggetlen – ezeket nem tükrözzük.

       Ezért a felület egésze LTR marad. Az arab szöveg így is
       helyesen, jobbról balra jelenik meg: ezt a böngésző Unicode
       bidi-algoritmusa szövegrészenként automatikusan megoldja,
       nem kell hozzá a konténert megfordítani.

       Kivétel: a Rólunk / Kontakt ablak FOLYÓ SZÖVEGE. Ott több
       bekezdésnyi arab szöveg áll, és a bekezdés-igazítás
       ténylegesen számít az olvashatóság szempontjából. */
    const arab = (code === 'ar');
    document.documentElement.dir = 'ltr';
    document.body.dir = 'ltr';

    document.querySelectorAll('#infoModal .legal-tab-content').forEach(el => {
        el.dir = arab ? 'rtl' : 'ltr';
    });

    document.querySelectorAll('#langMenu button').forEach(b => b.classList.remove('active'));
    if (btn) btn.classList.add('active');
    document.querySelectorAll('.dropdown-menu').forEach(m => m.classList.remove('open'));

    // Ha a látogató KÉZZEL választott nyelvet, azt eltároljuk, hogy a
    // következő látogatáskor ezt tiszteletben tartsuk, és NE írja felül
    // az automatikus országfelismerés.
    if (isManual) {
        try { localStorage.setItem('rc360_lang_manual', code); } catch (e) { /* nem elérhető */ }
    }
}

// ================================================================
// 15) AUTOMATIKUS ORSZÁG-FELISMERÉS ÉS NYELVVÁLASZTÁS
// Ingyenes, kulcs nélküli IP-geolokációs szolgáltatással (ipwho.is)
// megállapítjuk, melyik országból érkezik a látogató, és ez alapján
// automatikusan beállítjuk a felület nyelvét - kivéve, ha korábban
// már kézzel választott nyelvet (azt mindig tiszteletben tartjuk).
// ================================================================
const COUNTRY_TO_LANG = {
    HU: 'hu', GB: 'en', US: 'en', IE: 'en', AU: 'en', CA: 'en',
    DE: 'de', AT: 'de', CH: 'de',
    FR: 'fr', BE: 'fr',
    SE: 'sv',
    ES: 'es', MX: 'es', AR: 'es',
    IT: 'it',
    JP: 'ja',
    CN: 'zh', TW: 'zh', HK: 'zh',
    SA: 'ar', AE: 'ar', EG: 'ar', QA: 'ar'
};

/* Az ország->nyelv táblában benne maradnak a kikapcsolt nyelvek is
   (JP, CN, SA...), különben a visszakapcsoláskor újra fel kellene
   építeni. Ez a szűrő gondoskodik róla, hogy addig ne válasszunk
   olyan nyelvet, amihez nincs is lapunk – a látogató ilyenkor az
   angolt kapja. */
function nyelvHaAktiv(kod) {
    return AKTIV_NYELVEK.includes(kod) ? kod : 'en';
}

async function detectAndSetLanguage() {
    /* ÉRKEZÉS A NYELVI GYÖKÉRRŐL  (/hu/, /en/ … → /?lang=xx)
       ------------------------------------------------------------
       A statikus oldalak fölötti nyelvi gyökér ide irányít át. Ha
       megkaptuk a nyelvet, azt tekintjük mérvadónak: a látogató
       épp egy adott nyelvű oldalról jött, nem akarjuk felülírni
       geolokációval.

       KÉZI választásként tároljuk el (isManual = true), mert ez
       tudatos döntést tükröz – aki a német oldalon böngészett,
       az németül szeretné folytatni. A paramétert utána
       kitöröljük a címsorból. */
    const kertNyelv = new URLSearchParams(window.location.search).get('lang');
    // A támogatott nyelvek listáját a szótárból vesszük, nem külön
    // felsorolásból: így egy új nyelv felvételekor nincs második
    // hely, amit frissíteni kellene (és elfelejteni lehetne).
    /* A szótár a KIKAPCSOLT nyelveket is tartalmazza (szándékosan:
       lásd AKTIV_NYELVEK). Ezért a szótárbeli létezés mellett az
       aktív listát is nézni kell, különben egy régi /ja/ könyvjelző
       japánra állítaná a felületet, amihez már nincs oldalunk. */
    if (kertNyelv && Object.prototype.hasOwnProperty.call(ADATLAP_SZOTAR, kertNyelv)
        && AKTIV_NYELVEK.includes(kertNyelv)) {
        window.history.replaceState({}, '', window.location.pathname);
        setLanguage(kertNyelv, null, true);
        return;
    }

    let manual = null;
    try { manual = localStorage.getItem('rc360_lang_manual'); } catch (e) { /* nem elérhető */ }

    if (manual) {
        // A látogató korábban már kézzel választott nyelvet - azt használjuk,
        // nem írjuk felül automatikus felismeréssel.
        // A szűrő arra kell, hogy aki korábban japánt/kínait/arabot
        // választott, ne egy most már nem létező nyelven kapja a lapot.
        setLanguage(nyelvHaAktiv(manual), null, false);
        return;
    }

    try {
        // Időtúllépés: ha a geolokációs szolgáltatás lassú vagy nem
        // válaszol, 3 másodperc után feladjuk. Enélkül a kérés
        // percekig lóghatna a háttérben.
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 3000);
        const res = await fetch('https://ipwho.is/', { signal: ctrl.signal });
        clearTimeout(timer);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const data = await res.json();
        if (data && data.success !== false && data.country_code) {
            const langCode = nyelvHaAktiv(COUNTRY_TO_LANG[data.country_code] || 'en');
            setLanguage(langCode, null, false);
        }
    } catch (e) {
        // Ha a geolokációs szolgáltatás nem elérhető, egyszerűen
        // magyar marad az alapértelmezett felület - nincs hibaüzenet,
        // a felhasználó ettől még bármikor kézzel válthat nyelvet.
        console.log('[RC360] Automatikus nyelvfelismerés nem elérhető, alapértelmezett marad.');
    }
}


// ================================================================
// 16) PÁLYÁK BÖNGÉSZŐ (hamburger menü -> Pályák)
// Háromszintű: menü -> országok -> pályák. Oldalról nyílik be,
// hogy ne fedje el a térkép közepét.
// ================================================================

function buildTracksMenu() {
    const body = document.getElementById('tracksPanelBody');
    if (!body) { console.error('[RC360] tracksPanelBody nem található'); return; }

    // A rendezés a LEFORDÍTOTT név szerint történik, különben magyar
    // felületen angol ábécésorrendben jelennének meg az országok.
    // A localeCompare a felület nyelvét kapja meg, hogy az ékezetes
    // betűk (á, ö, ü, š) a helyes sorrendbe kerüljenek.
    const isos = Object.keys(trackDatabase).sort((a, b) =>
        orszagNev(a).localeCompare(orszagNev(b), aktualisNyelv || 'hu'));

    // FONTOS: minden ország FELDOLGOZÁSA külön try/catch-ben történik.
    // Korábban egyetlen hibás pálya-rekord (pl. hiányzó mező) az EGÉSZ
    // listát kiüríthette, mert a dobott hiba megszakította a teljes
    // .map()-et, mielőtt bármi is body.innerHTML-be került volna - a
    // felhasználó ekkor semmit nem látott a "Pályák" menüben, hibaüzenet
    // nélkül. Mostantól egy hibás ország kimarad (és a konzolba ír),
    // a többi ország listája viszont megjelenik.
    const reszek = [];
    for (const iso of isos) {
        try {
            reszek.push(buildOrszagBlokk(iso));
        } catch (err) {
            console.error('[RC360] Hiba a "' + iso + '" ország pályalistájának felépítésekor - '
                + 'ez az ország kimarad a menüből, a többi rendben megjelenik:', err);
        }
    }

    if (reszek.length === 0) {
        body.innerHTML = '<p style="color:#f87171;padding:12px;">'
            + 'A pályalista felépítése hibára futott. Nézd meg a böngésző konzolját '
            + '(F12 → Console) a részletekért.</p>';
        console.error('[RC360] buildTracksMenu: EGYETLEN ország sem épült fel - '
            + 'ellenőrizd a trackDatabase/countryMeta adatok épségét.');
        return;
    }

    body.innerHTML = reszek.join('');
}

// Egyetlen ország blokkjának felépítése (ország-gomb + pályalista/régiók).
// KÜLÖN függvénybe kiemelve, hogy a buildTracksMenu országonként tudja
// elkapni a hibát (lásd fent).
function buildOrszagBlokk(iso) {
    const tracks = trackDatabase[iso] || [];

    // LAPOS LISTA: Ország -> Pálya.
    // A korábbi háromszintű (Ország -> Állam/Régió -> Pálya) változat
    // vissza lett vonva a régió-színezéssel együtt: kevesebb mozgó
    // alkatrész, kevesebb hibalehetőség. A `region` mező benne marad az
    // adatban - ha később mégis kellene, van mire építeni.
    const rows = tracks.map((t, idx) => {
        const st = statuszSzoveg(t.status || 'active');
        // VALÓDI LINK, nem gomb. Két okból:
        //   1) A keresőrobot csak <a href>-et követ. Gombbal a statikus
        //      pálya-oldalak "árva" oldalak lennének: csak a sitemapből
        //      derülne ki, hogy léteznek, ami sokkal gyengébb jelzés.
        //   2) A látogató új lapon is megnyithatja, és akkor a teljes
        //      adatlapot kapja.
        // A jumpToTrack a kattintást elfogja (preventDefault), így a
        // MEGSZOKOTT viselkedés marad: nincs oldalbetöltés, a földgömb
        // a helyén marad. Csak új lapon / középső gombbal navigál el.
        const url = statikusUrl(iso, t);
        return '<a class="tp-track" href="' + url + '"'
             + ' onclick="return jumpToTrack(\'' + iso + '\',' + idx + ', event)">'
             + '<span class="tp-tname">' + t.name + '</span>'
             + '<span class="tp-tmeta">' + t.city + '</span>'
             + '<span class="tp-status ' + st.cls + '"><span class="tp-dot"></span>' + st.label + '</span>'
             + '</a>';
    }).join('');

    // Zászló szándékosan nincs - a kérésnek megfelelően csak az országnév
    return '<button class="tp-country" onclick="toggleCountryGroup(this)">'
         + '<span>' + orszagNev(iso) + '</span>'
         + '<span><span class="tp-count">' + tracks.length + ' ' + ui('trackCount') + '</span> <span class="tp-arrow">&#9654;</span></span>'
         + '</button>'
         + '<div class="tp-tracks">' + rows + '</div>';
}

function toggleCountryGroup(btnEl) {
    const list = btnEl.nextElementSibling;
    const isOpen = list.classList.contains('open');
    // Csak egy ország legyen nyitva egyszerre - átláthatóbb
    document.querySelectorAll('#tracksPanelBody .tp-tracks').forEach(el => el.classList.remove('open'));
    document.querySelectorAll('#tracksPanelBody .tp-country').forEach(el => el.classList.remove('open'));
    if (!isOpen) { list.classList.add('open'); btnEl.classList.add('open'); }
}

// Régió-szintű kinyitás/becsukás - ugyanaz a "csak egy legyen nyitva" elv,
// de csak a SAJÁT ország dobozán belül, hogy más ország állapotát ne
// érintse (a felhasználó egyszerre több országot is nyitva tarthat, ha a
// tp-country szint azt engedné - jelenleg nem engedi, de a régió-szint
// önmagában konzisztens marad, ha ez később változna).

/**
 * TÖRTÉNELEM menüpont.
 *
 * A pályalistával ellentétben ez VALÓDI navigáció: a történeti
 * tartalom statikus oldalakon él, nem a földgömb adatában. Nincs
 * mit „azonnal" megjeleníteni, tehát nincs értelme elfogni a
 * kattintást.
 *
 * A menüt előbb bezárjuk, hogy visszalépéskor ne maradjon nyitva.
 */
/* A szekció-menüpontok VALÓDI linkek, ezért nincs szükség
   JS-navigációra. Csak a legördülő menüt zárjuk be, hogy
   visszalépéskor ne maradjon nyitva. */
/* A "Pályák" menüpont VALÓDI link a statikus listára (a keresőrobot
   miatt), de kattintásra a MEGSZOKOTT viselkedés marad: az oldalsó
   panel nyílik meg, oldalbetöltés nélkül.

   Kivétel: ha a látogató szándékosan új lapon nyitja (Ctrl/Cmd,
   Shift, középső gomb), nem avatkozunk be – akkor a statikus
   listaoldal jön be, ami helyes. */
function jumpTracksPanel(esemeny) {
    if (esemeny) {
        const ujLap = esemeny.ctrlKey || esemeny.metaKey ||
                      esemeny.shiftKey || esemeny.button === 1;
        if (ujLap) return true;
        esemeny.preventDefault();
    }
    openTracksMenu();
    return false;
}

function szekcioMenuZar() {
    document.querySelectorAll('.dropdown-menu').forEach(m => m.classList.remove('open'));
}

/* A FŐMENÜ LINKJEINEK FRISSÍTÉSE
   ------------------------------------------------------------
   A menüpontok az index.html-ben VALÓDI <a href> linkek, nem
   gombok. Ennek oka SEO: a főoldal a legerősebb oldalunk, és a
   keresőrobot csak <a href>-et követ. Ha a menü gombokból állna,
   a statikus szekciók "árván" lógnának – csak a sitemapből
   derülne ki, hogy léteznek, ami sokkal gyengébb jelzés.

   A href-ben az alapértelmezett nyelv áll; itt írjuk át az
   aktuálisra. A robot a magyar változatot látja és onnan a
   hreflang alapján megtalálja a többit. */
function fomenuLinkekFrissit(nyelv) {
    document.querySelectorAll('[data-szekcio]').forEach(el => {
        const ut = el.getAttribute('data-szekcio');
        el.setAttribute('href', '/' + nyelv + '/' + ut + '/');
    });
}

/* Megtartva a visszafelé kompatibilitás miatt: ha valahol még a
   régi onclick="openHistoryMenu()" hívás maradna, az sem törik el. */
function openHistoryMenu() {
    szekcioMenuZar();
    window.location.href = '/' + (aktualisNyelv || 'hu') + '/history/';
}

/* ============================================================
   ÉRKEZÉS A STATIKUS ADATLAPRÓL  (?track=ISO:slug)
   ------------------------------------------------------------
   A statikus pálya-oldalakon lévő „Megnézem a földgömbön" gomb
   ilyen címre mutat:  /?track=FRA:hippodrome-de-cabourg

   E nélkül a kezelés nélkül a látogató az ALAPÁLLAPOTÚ földgömbre
   érkezne: szakág nincs kiválasztva, a pálya nem látszik sehol –
   vagyis a gomb nem csinálna semmit. Ezért itt:

     1) bekapcsoljuk az ügető szűrőt (ez kell ahhoz, hogy az
        országok egyáltalán megjelenjenek),
     2) megnyitjuk az adott ország 2D térképét,
     3) ráugrunk a pályára és kinyitjuk az adatlapját.

   A paramétert a feldolgozás után KITÖRÖLJÜK a címsorból
   (replaceState), hogy frissítéskor ne induljon újra az egész,
   és hogy a megosztott link tiszta maradjon.
   ============================================================ */
/* ÉRKEZÉS A JOGI HIVATKOZÁSOKKAL  (/?legal=privacy|impresszum|terms)
   ------------------------------------------------------------
   A jogi szövegek és a cookie-beállító a kezdőlap modáljaiban élnek,
   a 4949 generált statikus oldalon viszont nincs saját felületük.
   Ezzel a paraméterrel a statikus lábléc is el tud oda vezetni.
   A `cookies` érték közvetlenül a hozzájárulási sávot nyitja. */
/* A PARAMÉTERT AZONNAL KIOLVASSUK, nem a DOM-ra várva.
   Miért: a detectAndSetLanguage() a ?lang= ág elején kiadja a
   window.history.replaceState(..., window.location.pathname) hívást,
   ami a TELJES query stringet eldobja — a legal= paraméterrel együtt.
   Ez a szkript utolsó sorában fut le, tehát még a DOMContentLoaded
   ELŐTT. Az első változatom a DOM-ra várt, és addig a paraméter
   nyomtalanul eltűnt: a /?lang=hu&legal=privacy cím nem nyitott
   semmit. Itt, modulszinten még megvan. */
const JOGI_PARAM = new URLSearchParams(window.location.search).get('legal');

function erkezesJogiLinkrol() {
    const mit = JOGI_PARAM;
    if (!mit) return;
    window.history.replaceState({}, '', window.location.pathname);
    if (mit === 'cookies') { reopenCookieBanner(); return; }
    if (['privacy', 'impresszum', 'terms'].includes(mit)) openLegal(mit);
}

function erkezesStatikusOldalrol() {
    const p = new URLSearchParams(window.location.search).get('track');
    if (!p) return;

    const ketto = p.indexOf(':');
    if (ketto < 1) return;
    const iso = p.slice(0, ketto);
    const slug = p.slice(ketto + 1);

    const palyak = trackDatabase[iso];
    if (!palyak) return;
    const idx = palyak.findIndex(t => t.slug === slug);
    if (idx < 0) return;   // ismeretlen slug – csendben a földgömbön maradunk

    // A cím megtisztítása, még mielőtt bármi hosszabb elindulna.
    window.history.replaceState({}, '', window.location.pathname);

    const inditas = () => {
        // Az ügető szűrő bekapcsolása. A setFilter kapcsolóként
        // működik, ezért csak akkor hívjuk, ha még nem ez az aktív –
        // különben épp kikapcsolnánk.
        if (currentFilter !== 'trot') {
            const gomb = document.querySelector('.filter-btn.btn-trot');
            setFilter('trot', gomb);
        }
        // A jumpToTrack esemény nélkül hívva nem navigál sehova,
        // csak megnyitja a térképet és az adatlapot.
        jumpToTrack(iso, idx);
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => setTimeout(inditas, 300), { once: true });
    } else {
        setTimeout(inditas, 300);
    }
}

erkezesStatikusOldalrol();

/* A DOM-ra VÁRNI KELL. A #legalModal és a #cookieBanner az
   index.html-ben a <script src="js/app.js"> UTÁN áll, ezért a script
   futásának pillanatában még nem létezik — lásd a „BIZTONSÁGOS
   ESEMÉNYKÖTÉS” szakaszt fentebb. Az első változatom közvetlenül hívta
   ezt a függvényt, és „Cannot read properties of null” hibát dobott,
   vagyis a jogi linkek pont nem működtek. */
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', erkezesJogiLinkrol, { once: true });
} else {
    erkezesJogiLinkrol();
}

/* A nyelvválasztó zászlóinak feltöltése – a DOM-ra vár. */
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', nyelvZaszlokFeltolt, { once: true });
} else {
    nyelvZaszlokFeltolt();
}

/* ============================================================
   STATIKUS OLDALAK URL-JE
   ------------------------------------------------------------
   A generator.mjs által előállított, kereshető adatlapok címe:

       /{nyelv}/tracks/{orszag-slug}/{palya-slug}/

   Az országslug forrása a tools/orszagok.json – itt csak a
   ténylegesen szükséges leképezést tartjuk, hogy a földgömb ne
   függjön egy külön fájl betöltésétől.

   FONTOS: ha új ország kerül az adatbázisba, ezt a táblát is
   bővíteni kell, KÜLÖNBEN a link a listaoldalra esik vissza.
   A generátor validálása ezt nem tudja ellenőrizni (az csak a
   tools/orszagok.json-t nézi), ezért érdemes a kettőt együtt
   frissíteni.
   ============================================================ */
const ORSZAG_SLUG = {
    SWE: 'sweden', FRA: 'france', ITA: 'italy', FIN: 'finland',
    NOR: 'norway', POL: 'poland', CZE: 'czech-republic', SVK: 'slovakia',
    HUN: 'hungary', EST: 'estonia', USA: 'united-states', CAN: 'canada',
    AUS: 'australia', NZL: 'new-zealand', DNK: 'denmark', DEU: 'germany',
    AUT: 'austria', NLD: 'netherlands', ESP: 'spain', BEL: 'belgium',
    GBR: 'great-britain', IRL: 'ireland', LTU: 'lithuania', MLT: 'malta',
    SRB: 'serbia', SVN: 'slovenia', CHE: 'switzerland', UKR: 'ukraine',
    RUS: 'russia', ROU: 'romania'
};

function statikusUrl(iso, palya) {
    const nyelv = aktualisNyelv || 'hu';
    const oSlug = ORSZAG_SLUG[iso];
    // Ha bármelyik hiányzik, az országlistára esünk vissza – törött
    // link soha ne keletkezzen.
    if (!oSlug) return '/' + nyelv + '/tracks/';
    if (!palya || !palya.slug) return '/' + nyelv + '/tracks/' + oSlug + '/';
    return '/' + nyelv + '/tracks/' + oSlug + '/' + palya.slug + '/';
}

/* ------------------------------------------------------------
   KÉPERNYŐN LÁTHATÓ DIAGNOSZTIKA
   ------------------------------------------------------------
   MIÉRT KELL: mobilon nem lehet fejlesztői konzolt nyitni, ezért
   ha valami elromlik, a felhasználó csak annyit lát, hogy "nem
   működik" - a hiba oka rejtve marad. Ez a függvény a már meglévő
   #geoStatus dobozba írja ki az állapotot, ami a képernyő alján
   látszik. Ha minden rendben, 4 másodperc után eltűnik.
   ------------------------------------------------------------ */
function allapotKiir(szoveg, hiba) {
    const doboz = document.getElementById('geoStatus');
    if (!doboz) return;
    doboz.textContent = szoveg;
    doboz.style.display = 'block';
    doboz.style.color = hiba ? '#fca5a5' : '';
    doboz.style.zIndex = '900';
    if (!hiba) {
        clearTimeout(allapotKiir._id);
        allapotKiir._id = setTimeout(() => { doboz.style.display = 'none'; }, 4000);
    }
}

function openTracksMenu() {
    try {
        const panel = document.getElementById('tracksPanel');
        if (!panel) {
            allapotKiir('HIBA: a #tracksPanel elem nincs az index.html-ben', true);
            return;
        }

        zarjMindentKiveve('tracks');
        buildTracksMenu();
        panel.classList.add('open');

        // Ellenőrizzük, hogy tényleg megtelt-e és tényleg nyitva van-e
        const body = document.getElementById('tracksPanelBody');
        const hossz = body ? body.innerHTML.length : 0;
        const nyitva = panel.classList.contains('open');
        const orszagDb = Object.keys(trackDatabase).length;
        let palyaDb = 0;
        for (const v of Object.values(trackDatabase)) palyaDb += v.length;

        if (hossz === 0) {
            allapotKiir('HIBA: a Pályák lista ÜRES maradt (' + orszagDb + ' ország, ' + palyaDb + ' pálya az adatban)', true);
        } else if (!nyitva) {
            allapotKiir('HIBA: a lista felépült, de a panel nem nyílt ki (CSS-gond?)', true);
        } else {
            allapotKiir('Pályák: ' + orszagDb + ' ország, ' + palyaDb + ' pálya betöltve', false);
        }
    } catch (err) {
        allapotKiir('HIBA a Pályák menüben: ' + (err && err.message ? err.message : err), true);
        console.error('[RC360] A Pályák menü megnyitása nem sikerült:', err);
    }
}
function closeTracksMenu() {
    const p = document.getElementById('tracksPanel');
    if (p) p.classList.remove('open');
}

// Egy konkrét pályára navigál: ha kell, előbb betölti az ország
// térképnézetét, majd rázoomol és megnyitja a felugró adatlapot.
function jumpToTrack(iso, idx, esemeny) {
    // A lista elemei valódi <a href> linkek (a keresőrobot miatt), de a
    // MEGSZOKOTT viselkedés az azonnali térképre ugrás, oldalbetöltés
    // nélkül. Ezért a kattintást itt elfogjuk.
    //
    // KIVÉTEL: ha a látogató szándékosan új lapon akarja megnyitni
    // (Ctrl/Cmd+kattintás, középső egérgomb, Shift), NEM avatkozunk be –
    // ilyenkor a böngésző a statikus adatlapot nyitja meg, ami helyes.
    if (esemeny) {
        const ujLap = esemeny.ctrlKey || esemeny.metaKey ||
                      esemeny.shiftKey || esemeny.button === 1;
        if (ujLap) return true;   // hagyjuk a böngészőre
        esemeny.preventDefault();
    }

    closeTracksMenu();
    const t = trackDatabase[iso][idx];

    const openIt = () => {
        if (!Number.isFinite(t.lat) || !Number.isFinite(t.lng)) return;
        if (!leafletMap || !markerLayerGroup) return;   // Leaflet nélkül nincs térkép
        leafletMap.setView([t.lat, t.lng], 12, { animate: true });
        markerLayerGroup.eachLayer(m => {
            const ll = m.getLatLng();
            if (Math.abs(ll.lat - t.lat) < 0.0001 && Math.abs(ll.lng - t.lng) < 0.0001) m.openPopup();
        });
    };

    if (currentIso === iso && document.getElementById('mapLayer').classList.contains('visible')) {
        openIt();
    } else {
        currentIso = iso;
        document.getElementById('filterContainer').classList.add('disabled');
        document.getElementById('instructionBar').style.opacity = '0';
        showMap(iso);
        setTimeout(openIt, 500);
    }
    return false;   // az onclick="return jumpToTrack(...)" így nem navigál
}

// ================================================================
// NAPPAL / ÉJSZAKA KAPCSOLÓ
// ================================================================
// A gomb a bal szélen, függőlegesen középen található.
// Az ikon a CÉLÁLLAPOTOT mutatja: nappal a holdat (arra lehet
// váltani), éjszaka a napot. A tooltip és az aria-label mindig
// kimondja a műveletet, hogy ne lehessen félreérteni.
// ================================================================

// A gomb megjelenésének szinkronizálása az állapottal.
// Külön függvény, hogy induláskor és váltáskor is ugyanaz fusson.
function syncDayNightButton() {
    const btn = document.getElementById('dayNightBtn');
    if (!btn) return;

    btn.dataset.mode = isNightMode ? 'night' : 'day';

    // A felirat MINDIG a műveletet írja le, nem az állapotot
    const label = isNightMode ? ui('toDay') : ui('toNight');
    btn.title = label;
    btn.setAttribute('aria-label', label);
}

function toggleDayNight() {
    isNightMode = !isNightMode;

    if (world) {
        world.globeImageUrl(pickGlobeTexture());
    }
    syncDayNightButton();
}

// A gomb csak a 3D földgömb nézetben látszik - a 2D térképen
// nincs mit váltani, ezért ott elrejtjük.
function setDayNightButtonVisible(visible) {
    const btn = document.getElementById('dayNightBtn');
    if (btn) btn.classList.toggle('hidden', !visible);
}

// Induláskor beállítjuk a gombot a helyi idő szerinti állapotra
syncDayNightButton();

// Indításkor ellenőrizzük a cookie-hozzájárulás állapotát
initCookieBanner();

// Indításkor megpróbáljuk automatikusan felismerni a látogató országát/nyelvét
detectAndSetLanguage();

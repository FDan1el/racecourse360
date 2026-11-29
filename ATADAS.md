# Racecourse360 – projektállapot

**Frissítve:** 2026-11-29 · **Adatbázis: 672 pálya / 33 ország**

> **Mire való ez a fájl.** Ebből tudja meg egy új beszélgetés, hol tartunk — nincs
> benne semmi, ami a korábbi csevegés kontextusa nélkül érthetetlen volna.
>
> **Ami kikerült belőle, és miért.** A korábbi változat azzal kezdődött, hogy „ezt a
> fájlt és az `app.js`-t tedd fel a projekt tudásbázisába", és közölte az `app.js`
> MD5-ét ellenőrzéshez. Mindkettő kárt okozott: a feltöltött `app.js`-másolat
> befagyott az augusztusi állapotban, és hónapokig ellentmondott az élő fájlnak,
> amíg 2026-11-29-én ki nem vettük. Az MD5 négy hónapja nem egyezett.
> **A tudásbázis a GitHub-szinkronból él, külön másolatot nem teszünk bele.**

---

## 1. HOL TARTUNK

| | |
|---|---|
| Pályák | **672** — 625 aktív · 20 bezárt · 16 időszakos/inaktív · 7 bizonytalan · 4 történelmi |
| Országok | **33** |
| Európa / Európán kívül | 473 / 199 |
| Kiemelt (nagyversenyes) pálya | 56 — arany peremes jelölő |
| Koordináta nélkül | 1 (Bečej, szándékosan — lásd 3.3) |

**Legnagyobbak (aktív/összes):** FRA 219/223 · AUS 108/111 · FIN 44/44 · USA 35/37 ·
SWE 33/33 · CAN 25/31 · ITA 21/27 · GBR 18/19 · DEU 13/15 · SRB 5/14

### Mezőnkénti kitöltöttség

| Mező | Kitöltve |
|---|---|
| `city` | **100%** (672) |
| `lat` / `lng` | **100%** (671 — a 672. szándékosan üres) |
| `direction` | 96% (648) |
| `operatorSite` | 81% (547) |
| `length` | 72% (485) |
| `note` | 58% (392) |
| `ownSite` | 37% (251) |
| `founded` | **26%** (177) ← a legnagyobb hiány |

---

## 2. AMI KÉSZ

### Az európai lefedettség LEZÁRVA (2026-11-28)

Részletesen: `claude/europai-hianyok.md`.

A UET 21 tagországa plusz a felfüggesztett Oroszország mind bent van, rajtuk kívül öt
UET-en kívüli ország is (Lengyelország, Szlovákia, Lettország, Románia, Ukrajna).
**Nincs több európai hiány.**

Az utolsó két tétel:

- **Portugália** (11-27, 5 pálya) — a 33. ország. Korábban tévesen kizártnak jelöltem,
  pedig a bizonyíték a saját gyűjtőlistánkon volt: a *Liga Portuguesa de Trote e
  Galope* nevében benne van a *trote*.
- **Szerbia** (11-28, 2 → 14 pálya) — a szövetség HTML-oldalai nem lekérhetők
  (https→http hurok), de a `/2026/upis/` alatti nevezési lapok igen, és azok hivatalos
  dokumentumok. Belgrád ügetőként `closed` lett: a pálya saját naptárában 2025-ben és
  2026-ban mind a 69 megnézett futam galopp volt. A „Srpski kasački derbi" vándorol
  (92–93. Szabadka, 98. Sombor, 99. Ada), ezért került ki Belgrádról.

### Státuszszabály eldöntve (2026-11-27)

Teljes leírás: `claude/statusz-szabaly.md`. A lényeg:

- `active` = évi **legalább két** versenynap a hivatalos naptárban
- `inactive` (narancs) = felfüggesztve **vagy időszakos** (évi kettőnél kevesebb nap)
  **vagy** szezonon kívül — *tudjuk, hogy fut, de nem érdemben*
- `unknown` (sárga) = *nem tudjuk, fut-e egyáltalán*
- `closed` / `historical` határvonala **kizárólag a dátum, 2010-es vágással** — nem az,
  hogy a pálya fizikailag megvan-e

### Technikai átvilágítás (2026-11-28)

Négy valós hiba javítva, részletesen a commit-üzenetben (`b706142c`):

1. **Az országhatárok semmihez sem voltak rögzítve.** A `data/countries.geojson`
   tartalék fájl nem létezett; a földgömb határai három idegen GitHub-másolaton
   múltak. Bemásolva, és most ez az első forrás.
2. **A földgömb-textúrák** a `three-globe` csomag `/example/` demómappájából jöttek,
   verzió nélkül. Saját kiszolgálásba kerültek (`assets/globe/`), változatlan
   felbontásban.
3. **A Leaflet hiánya megölte az egész oldalt.** A `markerLayerGroup` modulszinten,
   ellenőrzés nélkül jött létre; CDN-kiesésnél `L is not defined` állította meg a
   szkriptet, vagyis a keresés és az adatlapok is. Levédve, méréssel igazolva.
4. **A `dist/` mappa** (5552 fájl, 45 MB elavult build) élesben kiszolgálta a kivett
   japán, kínai és arab oldalakat, kikerülve a saját 301-es átirányításunkat. Törölve;
   a Worker és a `robots.txt` külön is tiltja.

A `globe.gl` verzióra rögzítve (2.46.2). A kontraszt a teljes kezdőlapon megfelel a
WCAG AA szintnek.

---

## 3. MI VAN HÁTRA

### 3.1 A három szekció oldalai nincsenek legenerálva

A főmenü hivatkozik a `/{nyelv}/history/`, `/{nyelv}/races/` és `/{nyelv}/breeding/`
címekre, de ezek **404-et adnak** — hét nyelven, 21 halott link. A szerkezetük a
`SZEKCIOK.md`-ben le van írva.

**A tartalom megvan**, Claude Docs dokumentumokként: mind a 33 ország ügetőtörténete,
plusz „Az ügető fajta története" a `breeding` szekcióhoz. A napló és a hivatkozások:
`claude/tortenetek-ellenorzese.md`. Csehországból két változat létezik, a kérdés
eldöntetlen — **ezt a tulajdonos külön beszélgetésben rendezi, itt nem nyúlunk hozzá.**

### 3.2 Franciaország: kb. 7 pálya, tudatosan kihagyva

A LeTrot hivatalos jegyzéke hét olyan pályát ad, ami nálunk nincs: Combrée, Issigeac,
Mamers, Marans, Saint-Ouen-des-Toits, Saint-Pierre-en-Auge, Vesoul. **Tulajdonosi
döntés: nem mennek fel.** A létezésük bizonyított, de a helyük nem: a Places ötnél
semmilyen pályát nem talált, Vesoulnál a megadott cím a versenytársaság irodája.
Jelölő a rossz helyen félrevezetőbb, mint a hiányzó jelölő.

A **francia naptár-összevetés** is hátravan a gyanús kispályákra: nincs olyan hivatalos
dokumentum, ami pályánként megadná az évi ügető versenynapokat. A kétnapos küszöb miatt
az érintettek **narancsok** lennének, nem sárgák.

### 3.3 Nyitott egyedi tételek

- **Bečej (SRB)** — van hivatalos 2026-os versenynapja, de a helye nem beazonosítható
  („a radarállomás melletti hipodrom"). Rekord megvan, pötty nincs.
- **Berck (FRA)** — a kézi lapon 50.523915/1.606323, én 50.402376/1.586595-re
  javítottam. Ha a kézi érték a helyes, vissza kell állítani.
- **Leskovac (SRB)** — van hivatalos versenynapja, de az értékelések szerint „elhagyatott
  telek". Egy év múlva újranézni.
- **Gröbming (AUT)** — aktív, de csak másodlagos forrásból.
- **Németország 11 üres `direction` mezője** — szándékosan üres, tulajdonosi döntésre vár.
- **Canberra (EPIC), Williams, Warwick** — túlélő Wikidata megszűnés-jelzés.
- **Horvátország** — van szövetség és állami támogatás, de egyetlen dokumentum sem jelöl
  ki pályát. A `uj_palyak.json`-ban vár.

### 3.4 Két hiányzó adatmező

Nincs `closedYear` és nincs `raceDaysPerYear`. Emiatt **sem a 2010-es szabály, sem a
kétnapos küszöb nem ellenőrizhető gépileg** — a dátum és a versenyszám ma csak a `note`
szövegében van. A `statusz.mjs` ezért csak az active/inactive/unknown tengelyen javasol.

### 3.5 Infrastruktúra

- **A `tile.openstreetmap.org` kereskedelmi korlátozása** nyitott kockázat; a kódban
  ott a figyelmeztetés. Reklámbevétel mellett saját csempeszolgáltató kell.
- **A kezdőlap első betöltése ~3,5 MB**, ebből 2,7 MB a földgömb-textúra. Tudatos
  döntés: a képminőséget nem rontjuk.

---

## 4. ADATSZABÁLYOK

1. **Koordinátát SOHA nem tippelünk.** Ha nincs megerősíthető pont, a rekord a
   gyűjtőlistán marad, vagy koordináta nélkül — de akkor nem látszik a térképen.
2. **Hivatalos forrásból egyetlen forrás is elég** (szövetségi oldal, fogadószolgáltató,
   versenynaptár, a pálya saját oldala, állami nyilvántartás). Nominatim/OSM, Wikidata,
   Wikipédia és sajtó esetén továbbra is két független forrás kell.
3. **A hivatalos sem egyenlő a pontossal.** Egy hivatalos jegyzék azt bizonyítja, hogy a
   pálya létezik — nem azt, hogy a megadott cím a tényleges helye. Igazolt eset a LeTrot
   és a HRA pályalistája is. Részletesen: `claude/forras-szabaly.md`.
4. **A `status` mezőt soha nem gépeljük automatikusan.** A gépi ellenőrzés javasol, nem ír.
5. **Semmit nem törlünk véglegesen.** Ami lekerül az élő adatbázisból, teljes tartalommal
   átmegy az `uj_palyak.json`-ba, indoklással és dátummal.
6. **Bezárt pályát nem törlünk** — történeti értéke van.
7. **Edzőpálya nem versenypálya.** Hivatalos versenynap nélkül nem megy a térképre.
8. **A gyomlálás szabálya:** akinek **nulla** versenynapja van a hivatalos naptárban, az
   kerül ki. Akinek van, bent marad — ha csak egy is, akkor narancsként.
9. **A bizonyíték hiánya nem a hiány bizonyítéka.** Ha egy forrás nem érhető el, abból
   nem következik, hogy a pálya megszűnt. (A `statusz.mjs` ezt a hibát követte el a
   Meltonnál, ami közben az A.G. Hunter Cup otthona.)
10. **Országos irányszabály NEM alkalmazható** Franciaországra, Németországra, Svájcra és
    Csehországra — ezeknél bizonyítottan vegyes az irány. Máshol, adat híján, balkéz.
11. **A szlug adatmező: egyszer születik, soha nem változik.**

---

## 5. ESZKÖZÖK

| Fájl | Mit tud |
|---|---|
| `tools/integritas.mjs` | **Újrafuttatható adatbázis-ellenőrzés**, hálózat nélkül: `node tools/integritas.mjs`. Dupla slug, közeli koordináták országon belül, országon kívüli pont, hiányzó mezők, érvénytelen status/direction. Ez találta meg az öt téves francia koordinátát és három duplikátumot. |
| `tools/statusz.mjs` | Státusz-ellenőrzés szövetségi naptárakból. Az `app.js`-t soha nem írja át. |
| `tools/verify.mjs` | Rekord-ellenőrzés. |
| `tools/generator.mjs` | A statikus oldalak generálása — **a gyökérbe ír, nem `dist/`-be.** |
| `.github/workflows/` | `generator.yml`, `havi-ellenorzes.yml`, `statusz-ellenorzes.yml`, `koordinata-gyujtes.yml`. **Az Actions az egyetlen hálózatképes környezet**, és az artifact-letöltés tiltott, ezért az eredményt a logba vagy a step-summary-ba kell írni. |

---

## 6. VISSZATÉRŐ HIBÁK — ERRE FIGYELJ

### 6.1 Az elavult másolat

Ez a projekt legmakacsabb hibatípusa. 2026-11-29-i átvilágításkor **hat helyen** adott
különböző választ ugyanarra a kérdésre, hogy mekkora az adatbázis: 393, 655, 660 és 672.
Amit tudni kell róla:

- **Ne tegyél adatfájlt a projekt tudásbázisába külön dokumentumként.** A GitHub-szinkron
  hozza a repót; a kézi másolat befagy.
- **Ha egy dokumentumban szám van, az elavul.** Változtatás után a `claude/` alatti
  dokumentumok számblokkjait is frissíteni kell, nem csak a kódot.
- **A `javaslatok.json` és az `uj_palyak.json` munkafájlok**, és ellentmondanak az élő
  adatbázisnak (142, illetve 118 ponton). Ez szándékos — de keresésnél úgy jöhetnek
  vissza, mintha tények volnának. Mindig az `app.js` dönt.

### 6.2 A válasz gyakran a saját adatunkban van

Háromszor fordult elő, hogy a hiányzó információ már nálunk volt, csak nem olvastuk ki:
a lazdijai jegyzet maga írta, hogy Litvániában két pálya fut; a Red Shores jegyzete maga
írta, hogy a szövetségi név Charlottetown Driving Park; a portugál tételek a *Liga
Portuguesa de Trote e Galope*-ra hivatkoztak, miközben Portugáliát kizártnak jelöltem.
**Új pálya keresése előtt fésüld át a gyűjtőlistát és a meglévő jegyzeteket.**

### 6.3 A szomszéd pontja

Hat francia koordináta volt téves, mind ugyanazzal a mintával: a kispálya megkapta a
nagyobb szomszédja pontját, miközben a szomszéd a sajátján maradt. Nem csere történt,
hanem kimaradt kitöltés, amit a szomszéd értékével pótoltak. A legdurvább Marseille
Borély volt, 292 km-rel elvetve — és **átment az integritás-ellenőrzésen is**, mert
Franciaország befoglaló téglalapja a tengerentúli megyék miatt nagyon bő.

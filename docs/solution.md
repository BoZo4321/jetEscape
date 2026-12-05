# Rešenje

## Početna ideja

ESCAPE.EXE – The Kodee Rescue je mobile-first ASCII escape room: igrač skenira QR kod na štandu i igra na svom telefonu, bez naloga i instalacije.
Igra prolazi fiksnim redom kroz četiri sobe: intro (JetBrains HQ, tutorijal) → forest → pond → cave, a u svakoj sobi rešava tri računara sa programerskim zagonetkama na dodir (kviz, binarna lozinka, call stack, regex, merge conflict, find & fix bug, Git rescue i završno teško Kotlin pitanje).
Ukupan skor se ne prikazuje do REBOOT SYSTEM na kraju pećine, kada se otkriva jedan od tri kraja: System Failure (< 60%), Survivor (60 – < 90%) ili Hero (≥ 90%, Kodee je spašen).
Posle početnog keširanja igra radi potpuno offline, a rezultat se šalje serveru idempotentno kad se veza vrati.
Zajednički ekran na štandu prikazuje attract mode, QR za ulazak i živu top listu (skor, pa aktivno vreme), a operater preko admin panela pokreće, resetuje i podešava događaj.

Izvor istine: `docs/brief.md`

## Dnevnik rada

### 2026-12-05 – back (logika igre) – core u `packages/shared` (grana `back/core`)
- Urađeno: tipovi; mapa (4 sobe, 9 kompjutera, 10 izazova, 27/30/43 = 100, placeholder sadržaj); skor u celim jedinicama (1 poen = 1000), zaključavanje na prvom odgovoru, skip = 0; krajevi (pragovi 60/90, podesivi); leaderboard poredak; čist reducer `gameReducer(state, action, { clock, random })` (START, OPEN_COMPUTER, SUBMIT, SKIP, CLOSE_FEEDBACK, EXIT_ROOM, REBOOT, SET_NICKNAME, SKIP_NICKNAME); rangirani tajmer; nadimak; payload za `POST /api/score` + `recomputeResult` za server; Zod `parseRunState` / `parseResultPayload`. Vitest u root-u, 140 testova u `tests/unit/shared`.
- Odluke i zašto: hint izbačen skroz (i iz payload-a), iako brief pominje; SUBMIT nosi sirov odgovor, evaluator u `shared` računa tačnost (server ne veruje klijentu); START vodi pravo u forest, intro je samo UI; završen kompjuter se ne otvara ponovo; tajmer ne broji feedback ni između Git i Kotlin; nadimak 1–16 znakova, rok 60 s od REBOOT-a, posle toga `Player 1000–99999`; payload nema skor ni kraj, server sve preračunava; nevažeća akcija vraća isti objekat stanja.
- Sledeći korak: front ugrađuje engine (UI na rok nadimka i posle restore-a šalje SKIP_NICKNAME ako je `isNicknameExpired`); server: `parseResultPayload` → `recomputeResult` → SQLite; back posle: prave mini igre/evaluatori soba po soba, determinističko mešanje, limit 15 min (Proposed).

### 2026-12-06 – front – port prototipa u `apps/web` (grana `front/core`)
- Urađeno: Vite + Canvas 2D ASCII engine (grid, kamera, kretanje, refleksije u vodi), pixel sprite-ovi (samuraj, Kodee, računari), sve 4 sobe (office, forest, pond, cave) sa HUD-om, popup-om i toast-ovima; sve mini igre (kviz, Binary Lock, Call Stack, Regex Firewall, Merge Conflict, Debugger, Git Rescue + Kotlin); REBOOT i tri kraja (hero: Kodee prati igrača i maše na izlazu; survivor: kavez tone u rupu; failure: igrača uvlači rupa); ekran rezultata sa nadimkom i top 10. 200 testova prolazi, typecheck čist.
- Odluke i zašto: front ne računa skor – sve ide kroz `gameReducer` iz `shared` (run store u `game/run.ts`), mini igre šalju `placeholder` odgovor (tačno/netačno) po objektivu; regex se nikad ne izvršava; Git je čist simulator (`gitsim.ts`); nadimak po `shared` (16 znakova, rok 60 s → SKIP_NICKNAME); leaderboard privremeno u localStorage `bb_lb3`, sort preko `compareRuns`, bez lažnih unosa; Regex kartica ne objašnjava regex simbole (odluka korisnika).
- Sledeći korak: back – pravi evaluatori sa parcijalnim bodovima (kviz, binary, call stack, regex 1,2 po kodu, merge 2/3 → 8,6) i premeštanje tekstova izazova u `shared` (sad u `apps/web/src/game/challenges.ts`); C10 – API umesto `bb_lb3`; offline snapshot/outbox (+ SKIP_NICKNAME posle restore-a); pre događaja `TEST = false` u `game/config.ts` (gasi `__setScore`, preskakanje soba i „Test: fill answer”).

### 2026-12-06 – front – leaderboard API, offline outbox i booth ekran (grana `front/core`)
- Urađeno: `src/api/` (klijent sa `VITE_API_URL`, outbox u localStorage `bb_pending` – po `runId`, šalje na startu i kad se vrati mreža, backoff do 60 s, briše tek posle uspeha ili trajne greške); ekran rezultata šalje run preko outbox-a i prikazuje top 10 sa servera, a bez mreže lokalnu listu (`bb_lb3`) sa oznakom „offline”; „Booth view” – veliki top 10, brojači, QR placeholder, polling `/api/booth` na 2,5 s, novi redovi istaknuti 3 s, „stale” kad nema veze; mock server `tests/mock-server.ts` (`npm run mock`, localhost:8787, Vite proxy `/api`). 222 testa prolaze.
- Odluke i zašto: umesto `POST /api/runs {score, ending}` iz zadatka koristi se `POST /api/score` sa `RunResultPayload` iz `shared` (server preračunava skor – brief §11, AGENTS); polling umesto Socket.IO i `node:http` umesto Express-a (brief, bez novih zavisnosti); runovi sa `__setScore` se ne šalju. **Proposed – back da potvrdi:** `POST /api/score` → `{ runId, rank }`; `GET /api/leaderboard?limit=` → `[{ nickname, score (poeni), timeMs, ending, createdAt (ISO) }]`; `GET /api/booth` → `{ leaderboard, completedRuns, rescues }`; tačan retry vraća isti rezultat, drugačiji payload za isti `runId` → 409, nevalidan run → 400/422.
- Sledeći korak: back – pravi server po ovom ugovoru (mock pokazuje ponašanje); front – `eventId` iz `GET /api/config` (sad `"local"`), zasebna `/booth` stranica bez engine-a, attract mode, najave rekorda/spasavanja, pravi QR.

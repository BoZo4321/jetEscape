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

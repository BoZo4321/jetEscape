# Rešenje

## Početna ideja

ESCAPE.EXE – The Kodee Rescue je mobile-first ASCII escape room: igrač skenira QR kod na štandu i igra na svom telefonu, bez naloga i instalacije.
Igra prolazi fiksnim redom kroz četiri sobe: intro (JetBrains HQ, tutorijal) → forest → pond → cave, a u svakoj sobi rešava tri računara sa programerskim zagonetkama na dodir (kviz, binarna lozinka, call stack, regex, merge conflict, find & fix bug, Git rescue i završno teško Kotlin pitanje).
Ukupan skor se ne prikazuje do REBOOT SYSTEM na kraju pećine, kada se otkriva jedan od tri kraja: System Failure (< 60%), Survivor (60 – < 90%) ili Hero (≥ 90%, Kodee je spašen).
Posle početnog keširanja igra radi potpuno offline, a rezultat se šalje serveru idempotentno kad se veza vrati.
Zajednički ekran na štandu prikazuje attract mode, QR za ulazak i živu top listu (skor, pa aktivno vreme), a operater preko admin panela pokreće, resetuje i podešava događaj.

Izvor istine: `docs/brief.md`

## Dnevnik rada

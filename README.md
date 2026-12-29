# Dosarul Casei (`dosarulcasei`)

Proiect AMVI Solution pentru audit rapid de risc, estimare orientativă a conținutului locuinței și export PDF.

## Rulare rapidă (previzualizare locală)
Pentru ca `fetch()` să încarce fișierele JSON fără restricții CORS / `file://`, servește din **rădăcina repo-ului** (`dosarulcasei/`):

```bash
python3 -m http.server 8080
```

Apoi deschide în browser:
- Pagina principală: `http://localhost:8080/src/index.html`
- Ghid & Barometru PAD: `http://localhost:8080/src/polite/pad.html`

## Actualizare Barometru PAD (`/data/pad-barometru.json`)
- Fișierul sursă versionat este `data/pad-barometru.json` (oglindit și în `src/data/pad-barometru.json` pentru servire statică din `src/`).
- Actualizează câmpul `exportedAt` (`YYYY-MM-DD`), eventual `eurRateReference` (curs orientativ de referință, nu live FX) și valorile `activePolicies`, `totalHomes`, `claimsRon` pentru fiecare județ din `counties`.
- Păstrează `null` pentru județele fără export verificat; interfața afișează automat `În așteptare / import necesar`.
- După editarea `data/pad-barometru.json`, copiază-l în `src/data/pad-barometru.json`:

```bash
cp data/pad-barometru.json src/data/pad-barometru.json
```

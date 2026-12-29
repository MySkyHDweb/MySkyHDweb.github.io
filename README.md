# My Sky HD Web
## Pubblicare su GitHub Pages
1. Crea un repository e carica **il contenuto** di questa cartella (index.html nella radice).
2. Settings → Pages → Deploy from a branch → `main` / `(root)`.

## In locale
`python3 -m http.server 8000`, poi apri http://localhost:8000. Nessuna installazione (HLS.js e dash.js arrivano da CDN; MPD solo senza DRM).

## Tasti
Su telefono e tablet compare il telecomando a schermo. Su PC: frecce, Invio (OK), Esc (indietro), Spazio (play/pausa), R G Y B (tasti colorati), M muto, S stop, cifre per il numero canale. A tutto schermo R registra.

## Limiti
- Su GitHub Pages (HTTPS) i flussi e gli URL `http://` vengono bloccati dal browser; alcuni server bloccano anche per CORS.
- Gli impianti sciistici aperti non sono forniti da Open-Meteo. Icone meteo sostitutive (emoji).
- Non ancora ricostruiti: procedura guidata iniziale, Parental, popup di registrazione, animazioni.
- Uso personale: font e loghi Sky sono di proprietà dei rispettivi titolari.

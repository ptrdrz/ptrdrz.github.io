# Sito portfolio — pietrodorazi.it

Sito **statico**: nessun server, database o build. Basta caricare questa cartella su un hosting statico e puntare il dominio.

## Contenuto

```
index.html     pagina unica (template + meta SEO)
app.js         logica del sito (navigazione, lingua IT/EN, lightbox)
styles.css     stili + font self-hosted
fonts/         Inter Tight, JetBrains Mono (woff2, nessuna chiamata a Google)
img/           tutte le immagini dei progetti
og.jpg         anteprima per social/WhatsApp (1200x630)
robots.txt, sitemap.xml
```

I contenuti (testi, immagini) vengono disegnati da `app.js` nel browser. La navigazione usa l'hash (`/#/p/<progetto>`, `/#/s/<sezione>`): **non servono regole di rewrite**, funziona su qualsiasi hosting statico, e i link diretti ai progetti sono condivisibili.

## 1. Mettere online (consigliato: Cloudflare Pages, gratis)

Alternative equivalenti: Netlify, GitHub Pages, Vercel.

1. Crea un account su Cloudflare → *Workers & Pages* → *Create* → *Pages* → *Upload assets*.
2. Carica **l'intera cartella** (index.html alla radice, non dentro una sottocartella). Deploy.
3. *Custom domains* → aggiungi `pietrodorazi.it` e `www.pietrodorazi.it`. HTTPS (certificato) è automatico.

## 2. DNS su Register

Due strade:

- **A (più semplice con Cloudflare):** nel pannello Register cambia i *nameserver* di `pietrodorazi.it` con quelli indicati da Cloudflare. La gestione DNS passa a Cloudflare.
- **B (si resta su Register):** nella zona DNS crea
  - `CNAME` `www` → `<progetto>.pages.dev` (o il valore indicato dall'hosting)
  - per il dominio nudo (`@`/apex) usa il record ALIAS/ANAME se Register lo offre, altrimenti i record `A` indicati dall'hosting. Se non è possibile, impostare il redirect `pietrodorazi.it` → `www.pietrodorazi.it` e usare `www` come principale.

Propagazione: da pochi minuti a 24–48 ore. Dopo, verificare che sia `http://` sia `www.` portino a `https://pietrodorazi.it/` (redirect e HTTPS forzato nelle impostazioni dell'hosting).

## 3. Email

Il sito non gestisce email. Se Pietro usa Gmail, non cambia nulla. Se si vuole un indirizzo `@pietrodorazi.it`, basta un inoltro (alias) dal pannello Register/Cloudflare verso Gmail: occhio a non toccare i record MX esistenti senza motivo.

## 4. Checklist SEO / qualità

- [x] `title`, `description`, canonical, Open Graph e Twitter card in `index.html` (anteprima `og.jpg`)
- [x] `robots.txt` e `sitemap.xml` (un solo URL: il sito è a pagina unica)
- [x] Font self-hosted (niente dipendenze esterne, niente cookie → **nessun cookie banner necessario**)
- [ ] Dopo il deploy: registrare il sito su Google Search Console e inviare `sitemap.xml`
- [ ] Testare l'anteprima del link su WhatsApp/LinkedIn (`og.jpg`) e con PageSpeed Insights
- [ ] Opzionale: convertire le immagini in WebP/AVIF e ridimensionarle (oggi sono JPG/PNG originali, la cartella `img/` è la parte più pesante)
- [ ] Opzionale: se si aggiungono analytics (es. Plausible, GA), servono informativa privacy e, con GA, cookie banner
- [ ] Opzionale: pagina `404.html` e redirect www → non-www

## 5. Aggiornare i contenuti

Questa cartella è il **risultato** di un export dal design fatto in Claude Design (fonte unica dei testi e delle immagini). Per modificare testi o progetti conviene rifare le modifiche lì e rigenerare l'export, invece di modificare a mano `index.html`; così design e sito online restano allineati. Modifiche piccole (titoli, meta, link) si possono fare direttamente in `index.html`/`app.js`.

Nota: le immagini sono in `img/<codice>.<estensione>`; i codici non sono parlanti.

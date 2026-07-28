# Reseller Ledger

Registro tascabile per chi vende a peso: scorta, vendite, debiti e profitti.
Mobile-first PWA — funziona offline, i dati restano sul telefono (localStorage), nessun account.

## Sviluppo

```bash
npm install
npm run dev
```

## Build

```bash
npm run build     # output in dist/
npm run icons     # rigenera le icone PWA
```

Ogni push su `main` viene pubblicato automaticamente su GitHub Pages.

## Note

- I dati sono salvati solo nel browser del dispositivo: nessun server, nessun login.
- Backup/ripristino via file JSON dalla scheda **Backup**.

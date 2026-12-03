# Diario di Progetto – EventLab

Documento di tracciamento delle attività svolte, delle decisioni tecniche e della gestione dei rischi conforme alla Sezione 18 della guida operativa *Project Work Java 21 & Spring Boot 3 (70 ore)*.

*(Nota: verifica ed integra le date delle prime fasi o delle singole giornate di lavoro in base al calendario del tuo project work prima della consegna finale.)*

---

## 1. Attività e avanzamento (70 ore complessive)

| Fase / Data | Ore | Attività svolta | Output / Commit | Problemi e decisioni |
| :--- | :--- | :--- | :--- | :--- |
| **Fase 1–2** *(Analisi e Backlog — da completare / fino al 2026-11-26)* | 9 | Analisi dello scenario applicativo, definizione dei ruoli (Visitatore / Operatore), regole di dominio e user story prioritarie. | Elenco requisiti funzionali e flusso utente minimo (`evento -> prenotazione -> posti residui -> annullamento`); allineamento `5791e0d` (2026-11-26). | Scelta di mantenere il flusso essenziale senza gateway, message broker o sistemi di pagamento come indicato dalla guida. |
| **Fase 3–4** *(Architettura, DB e Git — 2026-11-26)* | 11 | Allineamento modelli/file alle specifiche, configurazione `.env` / `.env.example` e merge dei primi rami feature. | `5791e0d`, `c0533e8` (PR #3), `256de37` (PR #4), `40504ab`, `88ba515` (2026-11-26). | Separazione delle configurazioni tramite `.env` e `.env.example` (con `.env` ignorato su Git) per evitare dati sensibili nel repository. |
| **Fase 5** *(Sviluppo Event Service — 2026-11-30 / 2026-12-01 / 2026-12-03)* | 11 | Implementazione e consolidamento di `event-service` (`:8081`) con validazioni (`title`, `eventDate` futura, `maxSeats > 0`), eliminazione coordinata e modifica evento con controllo prenotazioni attive. | `ff87fca` (2026-11-30), `7a21e1d`, `7545b19` (2026-12-01), `54cbf48`, `8da635a` (PR #9, 2026-12-03). | Blocco della modifica in `PUT /api/events/{id}` (`400 Bad Request`) se `maxSeats` è inferiore alle prenotazioni attive su `booking-service` (`GET /api/bookings/event/{id}/count`). |
| **Fase 6–7** *(Booking Service e Integrazione — 2026-12-01)* | 16 | Implementazione e integrazione di `booking-service` (`:8082`), chiamata REST verso `event-service`, endpoint di conteggio prenotazioni per evento, blocco duplicati e calcolo posti residui. | `6ef5e4d`, `2f71ae3`, `09779cf`, `5403873` (PR #6, 2026-12-01). | Calcolo dinamico dei posti disponibili senza duplicare contatori sul DB e gestione coerente degli errori REST e CORS. |
| **Fase 8** *(Frontend Web — 2026-11-27 / 2026-11-30 / 2026-12-01 / 2026-12-03)* | 7 | Sviluppo interfaccia web in HTML, CSS e Vanilla JS (`index.html`, `app.js`, `style.css`): elenco eventi, creazione, visualizzazione/annullamento prenotazioni, eliminazione, feedback e modale di modifica con icona in alto a destra. | `e2cef57`, `4bdd679` (2026-11-27); `bec5fee`, `2ac59e7`, `221384c`, `6d63c5e`, `deccce2` (2026-11-30); `8bce8db`, `3111fed` (2026-12-01); `54cbf48` (2026-12-03). | Risolti problemi su `app.js` (`deleteBtn`), messaggi di feedback stilizzati e posizione del pulsante di modifica in alto a destra nella card. |
| **Fase 9** *(Sicurezza di base e CORS — 2026-11-27 / 2026-11-30 / 2026-12-01)* | 4 | Configurazione HTTP Basic Auth per le operazioni operatore e regole CORS per l'esecuzione locale e su Docker. | `4bdd679` (2026-11-27), `bec5fee` (2026-11-30), `2f71ae3` (2026-12-01). | Verifica degli accessi con e senza credenziali e allineamento CORS sia per ambiente locale sia per container Docker (`:8080`). |
| **Fase 10** *(Docker e avvio coordinato — 2026-12-02)* | 5 | Configurazione container Docker e Compose per database, microservizi e frontend con verifica dell'avvio coordinato dello stack. | `b57fd27`, `9a2415e` (PR #8, 2026-12-02). | Documentata la gestione delle porte host già occupate (`3306`, `8080`, `8081`, `8082`) e verificato il funzionamento end-to-end su Docker. |
| **Fase 11** *(Test JUnit 5 e refactoring — 2026-11-27 / 2026-12-01 / 2026-12-02)* | 4 | Scrittura ed esecuzione dei test automatici JUnit 5 su `booking-service` e `event-service` (incluso `MockRestServiceServer` sulla modifica evento) e pulizia file tracciati. | `aa91657`, `81c6890` (2026-11-27); `2709bb8`, `31cb945` (PR #7, 2026-12-01 / 2026-12-02). | Rimossa classe di test compilata tracciata per errore (`81c6890`) e allineato il mock JSON `{"eventId":...,"count":...}` in `EventServiceTest`. |
| **Fase 12** *(Documentazione e demo — 2026-12-03)* | 3 | Aggiornamento di `README.md` (credenziali test, modifica eventi, risoluzione porte già in uso), diario di progetto e preparazione della demo finale. | `8da635a` (2026-12-03) + aggiornamento `README.md` e `docs/diario-progetto.md`. | Verifica finale di riproducibilità e allineamento della documentazione alle ultime modifiche. |

---

## 2. Rischi e azioni preventive

| Rischio | Probabilità | Impatto | Azione preventiva / correttiva | Responsabile |
| :--- | :--- | :--- | :--- | :--- |
| Conflitto di porte sull'host (es. `3306`, `8080`, `8081`, `8082` già occupate) durante `docker compose up` o avvio locale | Media | Medio | Documentato nel `README.md` come modificare il mapping delle porte host in `docker-compose.yml` / `.env` o la porta del servizio in locale. | Team di sviluppo |
| Disallineamento tra schema SQL, payload JSON o risposte REST tra microservizi | Media | Medio | Verificati endpoint e integrazione REST tra `event-service` e `booking-service` (incluso il formato JSON del conteggio prenotazioni) e testati con JUnit 5 e browser. | Sviluppatore Backend / Tester |
| Riduzione della capienza di un evento al di sotto delle prenotazioni già attive | Bassa | Alto | Blocco della modifica lato `EventService` (`400 Bad Request`) previa verifica del numero di prenotazioni attive su `booking-service`, coperto da test JUnit 5. | Sviluppatore Event Service |
| Superamento capienza massima o doppia prenotazione con la stessa e-mail | Bassa | Alto | Controlli lato `booking-service` su esistenza evento, posti residui e univocità prenotazione per evento, verificati con test JUnit 5. | Sviluppatore Booking Service |
| Esposizione di file di configurazione sensibili o artefatti compilati nel repository Git | Bassa | Medio | Utilizzo di `.env.example` con `.env` ignorato, pulizia file compilati tracciati (`81c6890`) e verifica credenziali dimostrative. | Tutto il gruppo |
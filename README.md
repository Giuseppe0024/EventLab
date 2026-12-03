# EventLab

Mini piattaforma web per la gestione di eventi gratuiti e prenotazioni, realizzata con architettura a due microservizi **Java 21 / Spring Boot 3.x**, database relazionale **MySQL 8.x** e interfaccia web in **HTML, CSS e Vanilla JavaScript**, orchestrata tramite **Docker Compose**.

## Finalità del progetto
EventLab consente a un'organizzazione di pubblicare incontri, seminari e workshop gratuiti, tenere traccia della capienza e dei posti disponibili in tempo reale e permettere ai partecipanti di prenotarsi senza superare i posti massimi o duplicare la prenotazione per lo stesso evento.

- **Event Service** (`:8081`): gestisce gli eventi (`id`, `title`, `description`, `eventDate`, `location`, `maxSeats`) con consultazione pubblica e operazioni riservate all'operatore tramite Basic Auth.
- **Booking Service** (`:8082`): gestisce le prenotazioni (`id`, `eventId`, `participantName`, `participantEmail`, `createdAt`), verifica l'evento tramite chiamata REST verso `event-service`, controlla duplicati e posti disponibili e consente l'annullamento.
- **Frontend Web** (`:8080` su Docker / Live Server in locale): pagina web essenziale in HTML, CSS e JavaScript per consultare eventi, prenotare posti e gestire eventi/prenotazioni.
- **MySQL** (`:3306`): database relazionale con schemi dedicati (`eventlab_events` e `eventlab_bookings`) e persistenza tramite volume Docker.


ATTENZIONE!

Se una delle porte esposte sull'host (`3306`, `8080`, `8081`, `8082`) è già occupata da un altro processo o servizio locale, Docker Compose o l'avvio locale possono restituire un errore di bind/porta già in uso. In questo caso:
- **Con Docker Compose:** modifica il mapping della porta host nel file `docker-compose.yml` (ad esempio `"8088:8080"` o `"3307:3306"`) lasciando invariata la porta interna del container, oppure imposta la variabile corrispondente se prevista dal file `.env`.
- **In locale:** avvia il singolo servizio su una porta libera tramite configurazione o variabile d'ambiente (es. `server.port` in Spring Boot) e aggiorna di conseguenza `EVENTS_API_URL` / `BOOKINGS_API_URL` in `app.js` (e l'eventuale URL di `booking-service` usato da `event-service`).

## Prerequisiti
- **Docker** e **Docker Compose** (per l'avvio coordinato di database, servizi e frontend).
- In alternativa, per l'esecuzione locale senza container: **Java 21**, **Maven** (o wrapper `./mvnw`), **MySQL 8.x** e un server statico locale (es. VS Code Live Server).

## Porte e servizi
| Servizio | Porta host | Ruolo / Note |
| --- | --- | --- |
| `mysql` | `3306` | MySQL 8.4 con inizializzazione schemi da `./database/` |
| `event-service` | `8081` | API REST eventi (`eventlab_events`) |
| `booking-service` | `8082` | API REST prenotazioni (`eventlab_bookings`) |
| `frontend` | `8080` | Interfaccia web servita tramite Nginx |

## Avvio con Docker Compose
Dalla cartella principale del progetto:

```bash
docker compose up --build
```

Per avviare in background:

```bash
docker compose up -d --build
```

Per arrestare i container (mantenendo i dati nel volume `mysql_data`):

```bash
docker compose down
```

### Avvio in locale (alternativa)
1. Avvia MySQL 8.x e assicurati che esistano i database/tabelle per eventi e prenotazioni.
2. Avvia `event-service` (`:8081`) e `booking-service` (`:8082`) tramite Maven/IDE impostando le variabili di ambiente per database e URL dei servizi.
3. Apri il frontend tramite Live Server o un server HTTP statico puntando a `http://localhost:8081` e `http://localhost:8082`.

## Dati dimostrativi e credenziali di accesso
- **Credenziali dimostrative operatore (HTTP Basic Auth):**
  - Username: `operator`
  - Password: `password12345`
- **Inizializzazione database:** all'avvio del container MySQL vengono eseguiti gli script in `./database/` (`eventlab_events.sql` e `eventlab_bookings.sql`), con tabelle `events` e `bookings`.


ATTENZIONE!

All'interno di app.js, nella cartella frontend, le credenziali presenti const OPERATOR_USERNAME e const OPERATOR_PASSWORD sono pensate per l'ambiente di test/demo locale (non per produzione) e puoi modificare queste credenziali. Nel caso della modifica, assicurati che anche in event-service e booking-service i file application.properties e .env (necessario se non è stato ancora creato) contengano le giuste configurazioni.

Il file .env.example è presente per aiutare nella configurazione.


## Endpoint REST principali
*(Adatta i path se nel tuo controller sono configurati con un prefisso differente.)*

### Event Service (`http://localhost:8081`)
- `GET /api/events` — Elenco eventi disponibili.
- `GET /api/events/{id}` — Dettaglio e capienza di un evento.
- `POST /api/events` — Creazione evento (richiede Basic Auth operatore).
- `PUT /api/events/{id}` — Aggiornamento evento (richiede Basic Auth operatore).
- `DELETE /api/events/{id}` — Eliminazione evento (richiede Basic Auth operatore).

Esempio payload `POST /api/events`:
```json
{
  "title": "Workshop Spring Boot & Docker",
  "description": "Sessione pratica su microservizi e contenitori",
  "eventDate": "2027-05-15T10:00:00",
  "location": "Aula Magna",
  "maxSeats": 30
}
```

### Booking Service (`http://localhost:8082`)
- `GET /api/bookings` — Elenco prenotazioni.
- `GET /api/bookings/event/{eventId}` — Elenco prenotazioni di un evento.
- `GET /api/bookings/event/{eventId}/count` — Numero prenotazioni attive per l'evento.
- `POST /api/bookings` — Crea una prenotazione verificando evento, capienza e assenza di duplicati.
- `DELETE /api/bookings/{id}` — Annulla una prenotazione e libera il posto.

Esempio payload `POST /api/bookings`:
```json
{
  "eventId": 1,
  "participantName": "Mario Rossi",
  "participantEmail": "mario.rossi@example.com"
}
```

## Flusso completo di prova
1. Avvia lo stack con `docker compose up --build` e apri `http://localhost:8080`.
2. Verifica la consultazione pubblica degli eventi.
3. Autenticati come operatore e crea un evento con data futura e capienza nota.
4. Effettua una prenotazione indicando nome, e-mail, evento e verifica l'aggiornamento dei posti disponibili.
5. Prova a reinserire la stessa e-mail sullo stesso evento o a prenotare oltre la capienza per verificare il rifiuto della richiesta.
6. Prova a modificare un evento con e senza prenotazioni presenti per verificare le avvenute modifiche.
7. Annulla una prenotazione e verifica che i posti disponibili tornino a salire.

## Limitazioni e note
- Non sono inclusi sistemi di pagamento, registrazione utenti multi-ruolo o invio automatico di e-mail.
- Assicurati di non aver aggiunto alcun dato sensibile nel repository.
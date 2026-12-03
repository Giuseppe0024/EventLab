# Relazione sull'uso responsabile degli strumenti AI – Progetto EventLab

## 1. Premessa e metodologia adottata

Durante lo sviluppo del Project Work **EventLab**, gli strumenti di intelligenza artificiale sono stati impiegati esclusivamente come supporto all'analisi, alla configurazione dell'ambiente containerizzato e alla verifica dei flussi applicativi. Ogni suggerimento ricevuto è stato letto, compreso, adattato all'architettura del progetto (Java 21, Spring Boot 3.x, MySQL 8.4 e Vanilla HTML/CSS/JS) e verificato tramite test manuali e automatici prima di essere integrato nel repository.

---

## 2. Schede degli utilizzi significativi

### Caso 1 – Analisi codice per Docker, containerizzazione del frontend e orchestrazione con Docker Compose


**Strumento utilizzato** Google Gemini
**Obiettivo** Analizzare problematiche legate al codice e integrare l'interfaccia web statica (HTML, CSS, Vanilla JS) all'interno dell'ambiente Docker Compose accanto a `mysql`, `event-service` e `booking-service`, così da rendere l'intera applicazione avviabile con un unico comando (`docker compose up --build`).
**Prompt** *"Analizzami `docker-compose.yml`, individua anomalie, aggiornami il file e aggiungiamo il servizio frontend in Vanilla JS/HTML/CSS"* (allegando il file `docker-compose.yml` esistente).
**Verifica** Eseguito `docker compose up --build` da terminale; verificato il build dell'immagine basata su `nginx:alpine`, lo stato `Healthy` di MySQL e l'accesso all'interfaccia web su `http://localhost:8080`, testando creazione evento, prenotazione e annullamento direttamente dal browser.
**Modifiche** Aggiunto `frontend/Dockerfile` con immagine leggera `nginx:alpine`, configurata la porta `8080:80` e il `depends_on` verso `event-service` e `booking-service`, corretta l'indentazione YAML delle liste sotto `ports` e `volumes` e verificata l'origine `http://localhost:8080` nella configurazione CORS dei microservizi. 
**Valutazione critica** **Utilità:** ha velocizzato la configurazione del container Nginx e l'allineamento delle dipendenze tra servizi. 
**Limiti/accortezze:** l'AI non conosceva a priori la struttura esatta delle cartelle locali né le origini già autorizzate nel CORS di Spring Boot, rendendo necessario il controllo manuale delle rotte e il test end-to-end da browser.

---

### Caso 2 – Allineamento dei payload JSON e verifica end-to-end delle API REST


**Strumento utilizzato** Google Gemini |
**Obiettivo** Allineare i payload JSON delle richieste `POST` verso `booking-service` (`:8082`) con lo schema della tabella `bookings` su MySQL e verificare il corretto flusso di comunicazione tra `booking-service`, `event-service` (`:8081`) e database.
**Prompt** *"La tabella bookings è fatta così"* (con riferimento alle colonne `id`, `event_id`, `participant_name`, `participant_email`, `created_at`) seguito dalla verifica delle chiamate `fetch` dal frontend.
**Verifica** Eseguite richieste `GET` e `POST` su Postman verso `http://localhost:8082/api/bookings` e `http://localhost:8081/api/events` (con autenticazione HTTP Basic), controllando i codici di stato HTTP e la persistenza dei record sulle tabelle MySQL.
**Modifiche** Mappati correttamente i campi in camelCase (`eventId`, `participantName`, `participantEmail`) nel body JSON delle richieste REST lasciando la generazione di `id` e `created_at` al backend/database, e verificata la gestione degli errori per evento inesistente, capienza esaurita ed e-mail duplicata.
**Valutazione critica** **Utilità:** ha chiarito rapidamente la corrispondenza tra colonne SQL in `snake_case` e DTO Java/JSON in `camelCase`, facilitando i test su Postman e l'integrazione con `app.js`. 
**Limiti/accortezze:** il comportamento effettivo delle validazioni e dei vincoli di dominio richiede sempre verifica diretta sui controller e nei test JUnit 5 per evitare discrepanze tra contratto API e logica backend.

## 3. Conclusioni sull'uso dell'AI

L'impiego guidato dell'intelligenza artificiale si è rivelato efficace per accelerare il debugging infrastrutturale, strutturare file di configurazione e organizzare la documentazione. Restano indispensabili il controllo critico da parte dello sviluppatore, il rispetto della semplicità richiesta dal progetto (evitando sovrastrutture non necessarie) e la verifica sistematica tramite test JUnit 5 e prove dirette sull'ambiente Docker.
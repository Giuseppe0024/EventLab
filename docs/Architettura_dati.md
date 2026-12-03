# Architettura, Modello Dati e API – EventLab

Documento tecnico di riferimento per l'architettura, il modello dati e le API REST di **EventLab** (Java 21, Spring Boot 3.x, MySQL 8.x, HTML/CSS/Vanilla JS, Docker Compose).

---

## 1. Architettura logica

EventLab adotta un'architettura semplificata basata su due microservizi Spring Boot indipendenti, un frontend web statico e un'istanza MySQL con schemi separati per dominio (senza service discovery, message broker o API gateway):

```text
[Frontend Web: HTML / CSS / Vanilla JS] (:8080 su Docker / Live Server)
        |                             |
        | REST / JSON                 | REST / JSON
        v                             v
[Event Service :8081] <-------> [Booking Service :8082]
        |                             |
        v                             v
[MySQL 8.x :3306 - schema: eventlab_events]   [schema: eventlab_bookings]
```

## 2. Modello dati

I due servizi non condividono relazioni SQL dirette tra schemi: i riferimenti all'evento lato prenotazioni avvengono tramite `eventId` e verifiche REST/query sul rispettivo database.

### Entità `Event` (schema `eventlab_events`, tabella `events`)
| Campo | Tipo logico | Vincoli e regole |
| :--- | :--- | :--- |
| `id` | Identificativo numerico | Generato automaticamente (chiave primaria) |
| `title` | Stringa | Obbligatorio, max 100 caratteri |
| `description` | Stringa | Facoltativa, descrizione breve |
| `event_date` | Data / ora | Obbligatoria, data futura per i nuovi eventi |
| `location` | Stringa | Luogo / indicazione descrittiva dell'evento |
| `max_seats` | Intero | Obbligatorio, maggiore di zero (`> 0`) |

### Entità `Booking` (schema `eventlab_bookings`, tabella `bookings`)
| Campo | Tipo logico | Vincoli e regole |
| :--- | :--- | :--- |
| `id` | Identificativo numerico | Generato automaticamente (chiave primaria) |
| `event_id` | Identificativo numerico | Obbligatorio, riferimento logico all'evento |
| `participant_name` | Stringa | Obbligatorio, nome del partecipante |
| `participant_email` | Stringa | Obbligatorio, formato e-mail valido; unica per singolo `eventId` |
| `created_at` | Timestamp / data-ora | Registrata alla creazione della prenotazione |
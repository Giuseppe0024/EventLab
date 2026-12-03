package com.eventlab.event_service.service;

import com.eventlab.event_service.dto.EventDTO;
import com.eventlab.event_service.entity.Event;
import com.eventlab.event_service.exception.EventNotFoundException;
import com.eventlab.event_service.repository.EventRepository;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;

@Service
public class EventService {

    private final EventRepository eventRepository;
    private final RestClient bookingRestClient;

    private record BookingCountResponse(Long eventId, Long count) {}

    public EventService(EventRepository eventRepository, RestClient.Builder restClientBuilder, @Value("${booking.service.url:http://localhost:8082}") String bookingServiceUrl) {
        this.eventRepository = eventRepository;
        this.bookingRestClient = restClientBuilder
                .baseUrl(bookingServiceUrl)
                .build();
    }

    public List<EventDTO> getAllEvents() {
        return eventRepository.findAll()
                .stream()
                .map(this::toDTO)
                .toList();
    }

    public EventDTO getEventById(Long id) {
        Event event = findEventOrThrow(id);
        return toDTO(event);
    }

    @Transactional
    public EventDTO createEvent(EventDTO dto) {
        validateEventDTO(dto);
        Event entity = toEntity(dto);
        Event saved = eventRepository.save(entity);
        return toDTO(saved);
    }

    @Transactional
    public EventDTO updateEvent(Long id, EventDTO dto) {
        Event existing = findEventOrThrow(id);
        validateEventDTO(dto);

        long activeBookingsCount = getActiveBookingsCount(id);
        if (dto.getMaxSeats() < activeBookingsCount) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "La capienza massima (" + dto.getMaxSeats() +
                            ") non può essere inferiore alle prenotazioni già presenti (" + activeBookingsCount + ")"
            );
        }

        existing.setTitle(dto.getTitle().trim());
        existing.setDescription(normalizeDescription(dto.getDescription()));
        existing.setEventDate(dto.getEventDate());
        existing.setLocation(dto.getLocation().trim());
        existing.setMaxSeats(dto.getMaxSeats());

        Event updated = eventRepository.save(existing);
        return toDTO(updated);
    }

    @Transactional
    public void deleteEvent(Long id) {
        Event event = findEventOrThrow(id);

        try {
            bookingRestClient.delete()
                    .uri("/api/bookings/event/{eventId}", id)
                    .retrieve()
                    .toBodilessEntity();
        } catch (RestClientException ex) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "Impossibile eliminare le prenotazioni associate all'evento su booking-service",
                    ex
            );
        }

        eventRepository.delete(event);
    }

    private Event findEventOrThrow(Long id) {
        return eventRepository.findById(id)
                .orElseThrow(() -> new EventNotFoundException(id));
    }

    private void validateEventDTO(EventDTO dto) {
        if (dto == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Dati evento mancanti");
        }
        if (dto.getTitle() == null || dto.getTitle().trim().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Il titolo è obbligatorio");
        }
        if (dto.getTitle().trim().length() > 100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Il titolo non può superare i 100 caratteri");
        }
        if (dto.getEventDate() == null || !dto.getEventDate().isAfter(LocalDateTime.now())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La data dell'evento deve essere futura");
        }
        if (dto.getLocation() == null || dto.getLocation().trim().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Il luogo è obbligatorio");
        }
        if (dto.getMaxSeats() == null || dto.getMaxSeats() <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La capienza massima deve essere maggiore di zero");
        }
    }

    private String normalizeDescription(String description) {
        if (description == null) {
            return null;
        }
        String trimmed = description.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private EventDTO toDTO(Event event) {
        EventDTO dto = new EventDTO();
        dto.setId(event.getId());
        dto.setTitle(event.getTitle());
        dto.setDescription(event.getDescription());
        dto.setEventDate(event.getEventDate());
        dto.setLocation(event.getLocation());
        dto.setMaxSeats(event.getMaxSeats());
        return dto;
    }

    private Event toEntity(EventDTO dto) {
        Event event = new Event();
        event.setTitle(dto.getTitle().trim());
        event.setDescription(normalizeDescription(dto.getDescription()));
        event.setEventDate(dto.getEventDate());
        event.setLocation(dto.getLocation().trim());
        event.setMaxSeats(dto.getMaxSeats());
        return event;
    }

    private long getActiveBookingsCount(Long eventId) {
        try {
            BookingCountResponse response = bookingRestClient.get()
                    .uri("/api/bookings/event/{eventId}/count", eventId)
                    .retrieve()
                    .body(BookingCountResponse.class);
            return (response != null && response.count() != null) ? response.count() : 0L;
        } catch (RestClientException ex) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "Impossibile verificare le prenotazioni attive su booking-service",
                    ex
            );
        }
    }
}
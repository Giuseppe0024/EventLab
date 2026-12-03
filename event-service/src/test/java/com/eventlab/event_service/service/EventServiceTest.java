package com.eventlab.event_service.service;

import com.eventlab.event_service.dto.EventDTO;
import com.eventlab.event_service.entity.Event;
import com.eventlab.event_service.exception.EventNotFoundException;
import com.eventlab.event_service.repository.EventRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

@ExtendWith(MockitoExtension.class)
class EventServiceTest {

    @Mock
    private EventRepository eventRepository;

    private MockRestServiceServer mockServer;
    private EventService eventService;

    @BeforeEach
    void setUp() {
        RestClient.Builder builder = RestClient.builder()
                .baseUrl("http://localhost:8082");
        mockServer = MockRestServiceServer.bindTo(builder).build();
        eventService = new EventService(eventRepository, builder, "http://localhost:8082");
    }

    private EventDTO validDto() {
        EventDTO dto = new EventDTO();
        dto.setTitle("  Workshop Spring Boot  ");
        dto.setDescription("   ");
        dto.setEventDate(LocalDateTime.now().plusDays(5));
        dto.setLocation("  Palermo  ");
        dto.setMaxSeats(25);
        return dto;
    }

    @Test
    void getAllEvents_shouldReturnMappedDTOs() {
        Event e1 = new Event();
        e1.setId(1L);
        e1.setTitle("Evento 1");
        e1.setEventDate(LocalDateTime.now().plusDays(2));
        e1.setLocation("Palermo");
        e1.setMaxSeats(10);

        Event e2 = new Event();
        e2.setId(2L);
        e2.setTitle("Evento 2");
        e2.setEventDate(LocalDateTime.now().plusDays(4));
        e2.setLocation("Sciacca");
        e2.setMaxSeats(20);

        when(eventRepository.findAll()).thenReturn(List.of(e1, e2));

        List<EventDTO> result = eventService.getAllEvents();

        assertEquals(2, result.size());
        assertEquals("Evento 1", result.get(0).getTitle());
        assertEquals("Evento 2", result.get(1).getTitle());
        verify(eventRepository, times(1)).findAll();
    }

    @Test
    void getEventById_shouldReturnDTO_whenEventExists() {
        Event event = new Event();
        event.setId(1L);
        event.setTitle("Seminario Java 21");
        event.setEventDate(LocalDateTime.now().plusDays(3));
        event.setLocation("Palermo");
        event.setMaxSeats(30);

        when(eventRepository.findById(1L)).thenReturn(Optional.of(event));

        EventDTO result = eventService.getEventById(1L);

        assertEquals(1L, result.getId());
        assertEquals("Seminario Java 21", result.getTitle());
        assertEquals(30, result.getMaxSeats());
    }

    @Test
    void getEventById_shouldThrowEventNotFoundException_whenMissing() {
        when(eventRepository.findById(99L)).thenReturn(Optional.empty());

        assertThrows(EventNotFoundException.class, () -> eventService.getEventById(99L));
    }

    @Test
    void createEvent_shouldTrimFieldsAndNormalizeBlankDescription() {
        EventDTO input = validDto();

        when(eventRepository.save(any(Event.class))).thenAnswer(invocation -> {
            Event saved = invocation.getArgument(0);
            saved.setId(10L);
            return saved;
        });

        EventDTO created = eventService.createEvent(input);

        assertEquals(10L, created.getId());
        assertEquals("Workshop Spring Boot", created.getTitle());
        assertNull(created.getDescription());
        assertEquals("Palermo", created.getLocation());
        assertEquals(25, created.getMaxSeats());
        verify(eventRepository, times(1)).save(any(Event.class));
    }

    @Test
    void createEvent_shouldThrowBadRequest_whenDateIsNotInFuture() {
        EventDTO input = validDto();
        input.setEventDate(LocalDateTime.now().minusHours(1));

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> eventService.createEvent(input)
        );

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
        verify(eventRepository, never()).save(any());
    }

    @Test
    void createEvent_shouldThrowBadRequest_whenTitleIsBlank() {
        EventDTO input = validDto();
        input.setTitle("   ");

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> eventService.createEvent(input)
        );

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
        verify(eventRepository, never()).save(any());
    }

    @Test
    void createEvent_shouldThrowBadRequest_whenMaxSeatsIsZeroOrNegative() {
        EventDTO input = validDto();
        input.setMaxSeats(0);

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> eventService.createEvent(input)
        );

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
        verify(eventRepository, never()).save(any());
    }

    @Test
    void updateEvent_shouldUpdateExistingEvent_whenValidAndMaxSeatsNotBelowActiveBookings() {
        Event existing = new Event();
        existing.setId(4L);
        existing.setTitle("Vecchio titolo");
        existing.setDescription("Vecchia desc");
        existing.setEventDate(LocalDateTime.now().plusDays(2));
        existing.setLocation("Palermo");
        existing.setMaxSeats(20);

        EventDTO updateDto = new EventDTO();
        updateDto.setTitle("Nuovo titolo");
        updateDto.setDescription("Nuova desc");
        updateDto.setEventDate(LocalDateTime.now().plusDays(8));
        updateDto.setLocation("Palermo");
        updateDto.setMaxSeats(15);

        when(eventRepository.findById(4L)).thenReturn(Optional.of(existing));
        when(eventRepository.save(any(Event.class))).thenAnswer(invocation -> invocation.getArgument(0));

        mockServer.expect(requestTo("http://localhost:8082/api/bookings/event/4/count"))
                .andExpect(method(HttpMethod.GET))
                .andRespond(withSuccess("{\"eventId\":4,\"count\":10}", MediaType.APPLICATION_JSON));

        EventDTO updated = eventService.updateEvent(4L, updateDto);

        assertEquals(4L, updated.getId());
        assertEquals("Nuovo titolo", updated.getTitle());
        assertEquals("Nuova desc", updated.getDescription());
        assertEquals(15, updated.getMaxSeats());
        mockServer.verify();
        verify(eventRepository, times(1)).save(existing);
    }

    @Test
    void updateEvent_shouldThrowBadRequest_whenMaxSeatsIsBelowActiveBookings() {
        Event existing = new Event();
        existing.setId(4L);
        existing.setTitle("Evento con prenotazioni");
        existing.setEventDate(LocalDateTime.now().plusDays(5));
        existing.setLocation("Palermo");
        existing.setMaxSeats(20);

        EventDTO updateDto = new EventDTO();
        updateDto.setTitle("Evento con prenotazioni");
        updateDto.setEventDate(LocalDateTime.now().plusDays(5));
        updateDto.setLocation("Palermo");
        updateDto.setMaxSeats(5);

        when(eventRepository.findById(4L)).thenReturn(Optional.of(existing));

        mockServer.expect(requestTo("http://localhost:8082/api/bookings/event/4/count"))
                .andExpect(method(HttpMethod.GET))
                .andRespond(withSuccess("{\"eventId\":4,\"count\":8}", MediaType.APPLICATION_JSON));

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> eventService.updateEvent(4L, updateDto)
        );

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
        verify(eventRepository, never()).save(any());
        mockServer.verify();
    }

    @Test
    void updateEvent_shouldThrowBadGateway_whenBookingServiceCountFails() {
        Event existing = new Event();
        existing.setId(4L);
        existing.setTitle("Evento");
        existing.setEventDate(LocalDateTime.now().plusDays(5));
        existing.setLocation("Palermo");
        existing.setMaxSeats(20);

        EventDTO updateDto = new EventDTO();
        updateDto.setTitle("Evento");
        updateDto.setEventDate(LocalDateTime.now().plusDays(5));
        updateDto.setLocation("Palermo");
        updateDto.setMaxSeats(10);

        when(eventRepository.findById(4L)).thenReturn(Optional.of(existing));

        mockServer.expect(requestTo("http://localhost:8082/api/bookings/event/4/count"))
                .andExpect(method(HttpMethod.GET))
                .andRespond(withStatus(HttpStatus.INTERNAL_SERVER_ERROR));

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> eventService.updateEvent(4L, updateDto)
        );

        assertEquals(HttpStatus.BAD_GATEWAY, ex.getStatusCode());
        verify(eventRepository, never()).save(any());
        mockServer.verify();
    }

    @Test
    void deleteEvent_shouldDeleteBookingsAndEvent_whenBookingServiceSucceeds() {
        Event event = new Event();
        event.setId(7L);
        event.setTitle("Evento da eliminare");
        event.setEventDate(LocalDateTime.now().plusDays(5));
        event.setLocation("Palermo");
        event.setMaxSeats(15);

        when(eventRepository.findById(7L)).thenReturn(Optional.of(event));

        mockServer.expect(requestTo("http://localhost:8082/api/bookings/event/7"))
                .andExpect(method(HttpMethod.DELETE))
                .andRespond(withStatus(HttpStatus.NO_CONTENT));

        eventService.deleteEvent(7L);

        mockServer.verify();
        verify(eventRepository, times(1)).delete(event);
    }

    @Test
    void deleteEvent_shouldThrowBadGatewayAndNotDeleteEvent_whenBookingServiceFails() {
        Event event = new Event();
        event.setId(7L);
        when(eventRepository.findById(7L)).thenReturn(Optional.of(event));

        mockServer.expect(requestTo("http://localhost:8082/api/bookings/event/7"))
                .andExpect(method(HttpMethod.DELETE))
                .andRespond(withStatus(HttpStatus.INTERNAL_SERVER_ERROR));

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> eventService.deleteEvent(7L)
        );

        assertEquals(HttpStatus.BAD_GATEWAY, ex.getStatusCode());
        verify(eventRepository, never()).delete(any());
        mockServer.verify();
    }
}
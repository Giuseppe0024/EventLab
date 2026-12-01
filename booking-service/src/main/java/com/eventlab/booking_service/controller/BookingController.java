package com.eventlab.booking_service.controller;

import com.eventlab.booking_service.dto.BookingRequestDTO;
import com.eventlab.booking_service.dto.BookingResponseDTO;
import com.eventlab.booking_service.service.BookingService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/bookings")
@CrossOrigin(origins = {"http://127.0.0.1:5500", "http://localhost:5500"})
public class BookingController {

    private final BookingService bookingService;

    public BookingController(BookingService bookingService) {
        this.bookingService = bookingService;
    }

    @PostMapping
    public ResponseEntity<BookingResponseDTO> createBooking(@Valid @RequestBody BookingRequestDTO request) {
        BookingResponseDTO createdBooking = bookingService.createBooking(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(createdBooking);
    }

    @GetMapping
    public ResponseEntity<List<BookingResponseDTO>> getAllBookings() {
        return ResponseEntity.ok(bookingService.getAllBookings());
    }

    @GetMapping("/event/{eventId}")
    public ResponseEntity<List<BookingResponseDTO>> getBookingsByEventId(@PathVariable Long eventId) {
        return ResponseEntity.ok(bookingService.getBookingsByEventId(eventId));
    }

    @GetMapping("/event/{eventId}/count")
    public ResponseEntity<Map<String, Long>> countBookingsByEventId(@PathVariable Long eventId) {
        long count = bookingService.countBookingsByEventId(eventId);
        return ResponseEntity.ok(Map.of("eventId", eventId, "count", count));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteBooking(@PathVariable Long id) {
        bookingService.deleteBooking(id);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/event/{eventId}")
    public ResponseEntity<Void> deleteBookingsByEventId(@PathVariable Long eventId) {
        bookingService.deleteBookingsByEventId(eventId);
        return ResponseEntity.noContent().build();
    }
}
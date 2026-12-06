// API eventi e prenotazioni
const EVENTS_API_URL = "http://localhost:8081/api";
const BOOKINGS_API_URL = "http://localhost:8082/api";

// PER TEST, se vuoi modificare, controlla anche l'autenticazione su event-service e booking-service
// assicurati che nei tuoi application.properties e file .env sia tutto ben configurato
const OPERATOR_USERNAME = "operator";
const OPERATOR_PASSWORD = "password12345";

// DOM
const eventsList = document.getElementById("eventsList");
const eventsCounter = document.getElementById("eventsCounter");
const eventSearchInput = document.getElementById("eventSearchInput");
const onlyAvailableCheckbox = document.getElementById("onlyAvailableCheckbox");

const bookingEventSelect = document.getElementById("bookingEventSelect");
const bookingForm = document.getElementById("bookingForm");
const participantName = document.getElementById("userName");
const participantEmail = document.getElementById("userEmail");
const feedbackMessage = document.getElementById("feedbackMessage");

const createEventForm = document.getElementById("createEventForm");
const eventTitleInput = document.getElementById("eventTitle");
const eventDescriptionInput = document.getElementById("eventDescription");
const eventDateInput = document.getElementById("eventDate");
const eventLocationInput = document.getElementById("eventLocation");
const eventMaxSeatsInput = document.getElementById("eventMaxSeats");

const editEventSection = document.getElementById("editEventSection");
const closeEditEventBtn = document.getElementById("closeEditEventBtn");
const cancelEditEventBtn = document.getElementById("cancelEditEventBtn");
const editEventForm = document.getElementById("editEventForm");
const editEventIdInput = document.getElementById("editEventId");
const editEventTitleInput = document.getElementById("editEventTitle");
const editEventDescriptionInput = document.getElementById("editEventDescription");
const editEventDateInput = document.getElementById("editEventDate");
const editEventLocationInput = document.getElementById("editEventLocation");
const editEventMaxSeatsInput = document.getElementById("editEventMaxSeats");
const editActiveBookingsHint = document.getElementById("editActiveBookingsHint");

const selectedEventBookingsTitle = document.getElementById("selectedEventBookingsTitle");
const eventBookingsList = document.getElementById("eventBookingsList");
const eventBookingsSection = document.getElementById("eventBookingsSection");
const closeBookingsBtn = document.getElementById("closeBookingsBtn");

const userModeBtn = document.getElementById("userModeBtn");
const operatorModeBtn = document.getElementById("operatorModeBtn");
const operatorPanel = document.getElementById("operatorPanel");

// Stato applicativo
let events = [];
let bookings = [];
let isOperatorMode = false;
let feedbackTimeoutId = null;

function getOperatorBasicAuthHeader() {
  return "Basic " + btoa(`${OPERATOR_USERNAME}:${OPERATOR_PASSWORD}`);
}

function setOperatorMode(enabled) {
  isOperatorMode = enabled;

  if (operatorPanel) {
    operatorPanel.hidden = !enabled;
  }

  if (userModeBtn && operatorModeBtn) {
    userModeBtn.classList.toggle("active", !enabled);
    userModeBtn.setAttribute("aria-pressed", String(!enabled));
    operatorModeBtn.classList.toggle("active", enabled);
    operatorModeBtn.setAttribute("aria-pressed", String(enabled));
  }

  renderEvents();
}

function showFeedback(message, type = "info") {
  if (!feedbackMessage) return;

  if (feedbackTimeoutId) {
    clearTimeout(feedbackTimeoutId);
  }

  feedbackMessage.textContent = message;
  feedbackMessage.className = `feedbackMessage ${type}`;
  feedbackMessage.hidden = false;

  feedbackTimeoutId = setTimeout(() => {
    hideFeedback();
  }, 5000);
}

function hideFeedback() {
  if (!feedbackMessage) return;
  feedbackMessage.hidden = true;
  feedbackMessage.textContent = "";
}

function getBookingEventId(booking) {
  return Number(booking.eventId ?? booking.event_id);
}

function isCancelledBooking(booking) {
  return booking.status === "Cancellato" || booking.status === "CANCELLED";
}

function getActiveBookingsCount(eventId) {
  return bookings.filter(
    (curBooking) =>
      getBookingEventId(curBooking) === Number(eventId) &&
      !isCancelledBooking(curBooking),
  ).length;
}

function getAvailableSeats(event) {
  const activeBookings = getActiveBookingsCount(event.id);
  return Math.max(0, Number(event.maxSeats) - activeBookings);
}

function formatDate(isoString) {
  if (!isoString) return "Data da definire";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return date.toLocaleString("it-IT", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function toDatetimeLocalValue(isoString) {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return String(isoString).slice(0, 16);
  }
  const offsetMs = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

function hasActiveBookingForEvent(eventId, email) {
  const currentEmail = (email ?? "").trim().toLowerCase();
  if (!eventId || !currentEmail) return false;

  return bookings.some((booking) => {
    const sameEvent = getBookingEventId(booking) === Number(eventId);
    const sameEmail =
      String(booking.participantEmail ?? booking.participant_email ?? "")
        .trim()
        .toLowerCase() === currentEmail;

    return sameEvent && sameEmail && !isCancelledBooking(booking);
  });
}

function eventDate(rawValue) {
  if (!rawValue) return null;
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(rawValue)) {
    return `${rawValue}:00`;
  }
  return rawValue;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

async function extractErrorMessage(response, fallbackMessage) {
  const errorText = await response.text();
  if (!errorText) return fallbackMessage;
  try {
    const errData = JSON.parse(errorText);
    return errData?.message || errorText;
  } catch (_) {
    return errorText;
  }
}

function populateEventSelect() {
  if (!bookingEventSelect) return;
  const previousValue = bookingEventSelect.value;
  bookingEventSelect.innerHTML = '<option value="">Seleziona Evento</option>';

  events.forEach((event) => {
    const availableSeats = getAvailableSeats(event);
    const noSeats = availableSeats === 0;
    const option = document.createElement("option");
    option.value = String(event.id);
    option.disabled = noSeats;
    option.textContent = noSeats
      ? `${event.title} (${event.location}) — Evento al completo`
      : `${event.title} (${event.location}) — ${availableSeats} posti`;
    bookingEventSelect.appendChild(option);
  });

  if (previousValue) {
    bookingEventSelect.value = previousValue;
  }
}

function getFilteredEvents() {
  const query = (eventSearchInput?.value ?? "").trim().toLowerCase();
  const onlyAvailable = Boolean(onlyAvailableCheckbox?.checked);

  return events.filter((event) => {
    const matchesQuery =
      !query ||
      String(event.title ?? "").toLowerCase().includes(query) ||
      String(event.location ?? "").toLowerCase().includes(query) ||
      String(event.description ?? "").toLowerCase().includes(query);

    const matchesAvailability = !onlyAvailable || getAvailableSeats(event) > 0;

    return matchesQuery && matchesAvailability;
  });
}

function renderEvents() {
  if (!eventsList) return;

  populateEventSelect();
  const filteredEvents = getFilteredEvents();

  if (eventsCounter) {
    eventsCounter.textContent =
      filteredEvents.length === 1 ? "1 evento" : `${filteredEvents.length} eventi`;
  }

  eventsList.innerHTML = "";

  if (events.length === 0) {
    eventsList.innerHTML =
      '<p class="empty-state">Nessun evento disponibile al momento. Attiva la <strong>Modalità Operatore</strong> per crearne uno.</p>';
    return;
  }

  if (filteredEvents.length === 0) {
    eventsList.innerHTML =
      '<p class="empty-state">Nessun evento corrisponde ai filtri selezionati.</p>';
    return;
  }

  filteredEvents.forEach((event) => {
    const card = document.createElement("article");
    const maxSeats = Math.max(1, Number(event.maxSeats) || 1);
    const availableSeats = getAvailableSeats(event);
    const activeBookings = getActiveBookingsCount(event.id);
    const occupancyPct = Math.min(100, Math.round((activeBookings / maxSeats) * 100));

    const noSeats = availableSeats === 0;
    const isLow = !noSeats && availableSeats / maxSeats <= 0.25;

    let statusClass = "available";
    let statusLabel = "Disponibile";
    if (noSeats) {
      statusClass = "full";
      statusLabel = "Sold Out";
    } else if (isLow) {
      statusClass = "low";
      statusLabel = "Ultimi posti";
    }

    card.className = `event-item ${noSeats ? "sold-out" : ""}`;

    card.innerHTML = `
      <div class="eventCard">
        <div class="event-card-top">
          <div class="event-header-row">
            <h3 class="event-title">${escapeHtml(event.title)}</h3>
            <div class="event-header-right">
              <span class="status-pill ${statusClass}">${statusLabel}</span>
              ${
                isOperatorMode
                  ? `<button
                      type="button"
                      class="btnEditEvent"
                      data-event-id="${escapeHtml(event.id)}"
                    >
                      Modifica
                    </button>`
                  : ""
              }
            </div>
          </div>

          ${
            event.description
              ? `<p class="event-description">${escapeHtml(event.description)}</p>`
              : ""
          }

          <div class="event-meta">
            <div class="meta-row">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                <line x1="16" y1="2" x2="16" y2="6"></line>
                <line x1="8" y1="2" x2="8" y2="6"></line>
                <line x1="3" y1="10" x2="21" y2="10"></line>
              </svg>
              <span>${escapeHtml(formatDate(event.eventDate))}</span>
            </div>

            <div class="meta-row">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
                <circle cx="12" cy="10" r="3"></circle>
              </svg>
              <span>${escapeHtml(event.location)}</span>
            </div>
          </div>
        </div>

        <div class="seats-meter">
          <div class="seats-labels">
            <span>Posti disponibili</span>
            <span>${noSeats ? "Evento al completo" : `${escapeHtml(availableSeats)} / ${escapeHtml(maxSeats)}`}</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill ${noSeats ? "full" : isLow ? "low" : ""}" style="width: ${occupancyPct}%"></div>
          </div>
        </div>

        <div class="event-actions">
          <button
            type="button"
            class="btn-card btnQuickBook"
            data-event-id="${escapeHtml(event.id)}"
            ${noSeats ? "disabled" : ""}
          >
            ${noSeats ? "Completo" : "Prenota"}
          </button>

          <button
            type="button"
            class="btn-card btnBookingList"
            data-event-id="${escapeHtml(event.id)}"
          >
            Prenotazioni (${activeBookings})
          </button>

          ${
            isOperatorMode
              ? `<button
                  type="button"
                  class="btn-card btnDeleteEvent"
                  data-event-id="${escapeHtml(event.id)}"
                >
                  Elimina
                </button>`
              : ""
          }
        </div>
      </div>
    `;

    const quickBookBtn = card.querySelector(".btnQuickBook");
    if (quickBookBtn && !noSeats) {
      quickBookBtn.addEventListener("click", () => {
        if (bookingEventSelect) {
          bookingEventSelect.value = String(event.id);
        }
        participantName?.focus();
        bookingForm?.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    }

    const viewBookingsBtn = card.querySelector(".btnBookingList");
    if (viewBookingsBtn) {
      viewBookingsBtn.addEventListener("click", () => {
        loadEventBookings(event);
      });
    }

    const editBtn = card.querySelector(".btnEditEvent");
    if (editBtn) {
      editBtn.addEventListener("click", () => {
        openEditEventModal(event);
      });
    }

    const deleteBtn = card.querySelector(".btnDeleteEvent");
    if (deleteBtn) {
      deleteBtn.addEventListener("click", () => {
        deleteEvent(event.id, deleteBtn, event);
      });
    }

    eventsList.appendChild(card);
  });
}

async function fetchBookings() {
  try {
    const response = await fetch(`${BOOKINGS_API_URL}/bookings`);
    if (!response.ok) {
      throw new Error(`Errore HTTP ${response.status}`);
    }
    const data = await response.json();
    bookings = Array.isArray(data) ? data : [];
  } catch (error) {
    console.warn("Impossibile recuperare le prenotazioni:", error);
    bookings = [];
  }
}

async function fetchEvents() {
  if (eventsList && events.length === 0) {
    eventsList.innerHTML = `
      <div class="skeleton-card"></div>
      <div class="skeleton-card"></div>
    `;
  }

  try {
    const [eventsResponse] = await Promise.all([
      fetch(`${EVENTS_API_URL}/events`),
      fetchBookings(),
    ]);

    if (!eventsResponse.ok) {
      throw new Error(`Errore HTTP ${eventsResponse.status}`);
    }

    const data = await eventsResponse.json();
    events = Array.isArray(data) ? data : [];
    renderEvents();
  } catch (error) {
    console.error("Errore nel recupero degli eventi:", error);
    if (eventsList) {
      eventsList.innerHTML =
        '<p class="error-state">Impossibile caricare gli eventi dal server.</p>';
    }
    showFeedback(
      "Impossibile collegarsi a event-service su http://localhost:8081. Verifica che il servizio sia avviato e che CORS sia attivo.",
      "error",
    );
  }
}

if (bookingForm) {
  bookingForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    hideFeedback();

    const selectedEventId = Number(bookingEventSelect?.value);
    const nameValue = participantName?.value.trim();
    const emailValue = participantEmail?.value.trim();

    if (hasActiveBookingForEvent(selectedEventId, emailValue)) {
      showFeedback(
        "ATTENZIONE! Risulta già una prenotazione attiva con questa e-mail per l'evento selezionato.",
        "error",
      );
      return;
    }

    const payload = {
      eventId: selectedEventId,
      participantName: nameValue,
      participantEmail: emailValue,
    };

    try {
      const response = await fetch(`${BOOKINGS_API_URL}/bookings`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(errorText || `Errore HTTP ${response.status}`);
      }

      showFeedback("Prenotazione effettuata con successo!", "success");

      bookingForm.reset();
      await fetchEvents();
    } catch (error) {
      console.error("Errore invio prenotazione:", error);
      showFeedback(
        error.message || "Errore durante l'invio della prenotazione.",
        "error",
      );
    }
  });
}

if (createEventForm) {
  createEventForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    hideFeedback();

    const payload = {
      title: eventTitleInput?.value.trim(),
      description: eventDescriptionInput?.value.trim() || null,
      eventDate: eventDate(eventDateInput?.value),
      location: eventLocationInput?.value.trim(),
      maxSeats: Number(eventMaxSeatsInput?.value),
    };

    try {
      const response = await fetch(`${EVENTS_API_URL}/events`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: getOperatorBasicAuthHeader(),
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorMsg = await extractErrorMessage(
          response,
          `Errore creazione evento (${response.status})`,
        );
        throw new Error(errorMsg);
      }

      showFeedback(`Evento "${payload.title}" creato con successo!`, "success");

      createEventForm.reset();
      await fetchEvents();
    } catch (error) {
      console.error("Errore creazione evento:", error);
      showFeedback(error.message || "Impossibile creare l'evento.", "error");
    }
  });
}

// Modifica evento
function openEditEventModal(event) {
  if (!editEventSection || !editEventForm) return;

  const activeBookings = getActiveBookingsCount(event.id);
  const minSeats = Math.max(1, activeBookings);

  editEventIdInput.value = String(event.id);
  editEventTitleInput.value = event.title ?? "";
  editEventDescriptionInput.value = event.description ?? "";
  editEventDateInput.value = toDatetimeLocalValue(event.eventDate);
  editEventLocationInput.value = event.location ?? "";
  editEventMaxSeatsInput.min = String(minSeats);
  editEventMaxSeatsInput.value = String(event.maxSeats ?? minSeats);

  if (editActiveBookingsHint) {
    editActiveBookingsHint.textContent = `Prenotazioni attive: ${activeBookings} (capienza minima consentita: ${minSeats})`;
  }

  editEventSection.hidden = false;
  document.body.style.overflow = "hidden";
}

function closeEditEventModal() {
  if (!editEventSection) return;
  editEventSection.hidden = true;
  document.body.style.overflow = "";
}

if (closeEditEventBtn) {
  closeEditEventBtn.addEventListener("click", closeEditEventModal);
}

if (cancelEditEventBtn) {
  cancelEditEventBtn.addEventListener("click", closeEditEventModal);
}

if (editEventSection) {
  editEventSection.addEventListener("click", (e) => {
    if (e.target === editEventSection) {
      closeEditEventModal();
    }
  });
}

if (editEventForm) {
  editEventForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    hideFeedback();

    const eventId = Number(editEventIdInput?.value);
    const activeBookings = getActiveBookingsCount(eventId);
    const newMaxSeats = Number(editEventMaxSeatsInput?.value);

    if (newMaxSeats < activeBookings) {
      showFeedback(
        `Impossibile impostare una capienza (${newMaxSeats}) inferiore alle prenotazioni già presenti (${activeBookings}).`,
        "error",
      );
      return;
    }

    const payload = {
      title: editEventTitleInput?.value.trim(),
      description: editEventDescriptionInput?.value.trim() || null,
      eventDate: eventDate(editEventDateInput?.value),
      location: editEventLocationInput?.value.trim(),
      maxSeats: newMaxSeats,
    };

    try {
      const response = await fetch(`${EVENTS_API_URL}/events/${eventId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: getOperatorBasicAuthHeader(),
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorMsg = await extractErrorMessage(
          response,
          `Errore aggiornamento evento (${response.status})`,
        );
        throw new Error(errorMsg);
      }

      closeEditEventModal();
      await fetchEvents();
      showFeedback(
        `Evento "${payload.title}" aggiornato con successo!`,
        "success",
      );
    } catch (error) {
      console.error("Errore aggiornamento evento:", error);
      showFeedback(
        error.message || "Impossibile aggiornare l'evento.",
        "error",
      );
    }
  });
}

// Caricamento liste prenotazioni evento
async function loadEventBookings(event) {
  if (!eventBookingsList || !selectedEventBookingsTitle) return;

  openBookingsModal();
  selectedEventBookingsTitle.textContent = `Prenotazioni per: ${event.title}`;
  eventBookingsList.innerHTML = "<li>Caricamento prenotazioni...</li>";

  try {
    const response = await fetch(
      `${BOOKINGS_API_URL}/bookings/event/${event.id}`,
    );
    if (!response.ok) {
      throw new Error(`Errore HTTP ${response.status}`);
    }

    const eventBookings = await response.json();
    renderEventBookings(
      event,
      Array.isArray(eventBookings) ? eventBookings : [],
    );
  } catch (error) {
    console.error("Errore caricamento prenotazioni evento:", error);
    eventBookingsList.innerHTML =
      "<li>Impossibile caricare le prenotazioni per questo evento.</li>";
  }
}

function renderEventBookings(event, eventBookings) {
  if (!eventBookingsList) return;
  eventBookingsList.innerHTML = "";

  if (eventBookings.length === 0) {
    eventBookingsList.innerHTML =
      "<li>Nessuna prenotazione per questo evento.</li>";
    return;
  }

  eventBookings.forEach((booking) => {
    const li = document.createElement("li");
    const name = escapeHtml(
      booking.participantName ?? booking.participant_name ?? "",
    );
    const email = escapeHtml(
      booking.participantEmail ?? booking.participant_email ?? "",
    );
    const status = booking.status ?? "ATTIVA";
    const isCancelled = status === "Cancellato" || status === "CANCELLED";

    li.innerHTML = `
      <div class="booking-participant">
        <strong>${name}</strong>
        <span>${email}</span>
      </div>
      <div class="booking-right">
        <span class="booking-status-badge ${isCancelled ? "cancelled" : ""}">
          ${escapeHtml(status)}
        </span>
        ${
          !isCancelled && isOperatorMode
            ? `<button type="button" class="cancelBookingBtn" data-booking-id="${escapeHtml(booking.id)}">Annulla</button>`
            : ""
        }
      </div>
    `;

    const cancelBtn = li.querySelector(".cancelBookingBtn");
    if (cancelBtn) {
      cancelBtn.addEventListener("click", async () => {
        await cancelBooking(booking.id, event);
      });
    }

    eventBookingsList.appendChild(li);
  });
}

// Cancellazione evento
async function deleteEvent(eventId, btnEl, eventObj) {
  const confirmed = window.confirm(
    `Vuoi davvero eliminare l'evento "${eventObj?.title ?? eventId}"?`,
  );
  if (!confirmed) return;

  if (btnEl) btnEl.disabled = true;

  try {
    const response = await fetch(`${EVENTS_API_URL}/events/${eventId}`, {
      method: "DELETE",
      headers: {
        Authorization: getOperatorBasicAuthHeader(),
      },
    });

    if (!response.ok) {
      const errorMsg = await extractErrorMessage(
        response,
        `Errore durante l'eliminazione (${response.status})`,
      );
      throw new Error(errorMsg);
    }

    if (
      eventBookingsSection &&
      !eventBookingsSection.hidden &&
      selectedEventBookingsTitle?.textContent ===
        `Prenotazioni per: ${eventObj?.title}`
    ) {
      closeBookingsModal();
    }

    await fetchEvents();
    showFeedback("Evento eliminato con successo.", "success");
  } catch (err) {
    console.error("Errore eliminazione evento:", err);
    showFeedback(err.message || "Impossibile eliminare l'evento.", "error");
  } finally {
    if (btnEl) btnEl.disabled = false;
  }
}

// Annullamento prenotazione
async function cancelBooking(bookingId, event) {
  hideFeedback();

  try {
    const response = await fetch(`${BOOKINGS_API_URL}/bookings/${bookingId}`, {
      method: "DELETE",
      headers: {
        Authorization: getOperatorBasicAuthHeader(),
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(
        errorText || `Errore annullamento prenotazione (${response.status})`,
      );
    }

    showFeedback(
      "Prenotazione annullata: il posto è di nuovo disponibile.",
      "success",
    );

    await fetchEvents();
    await loadEventBookings(event);
  } catch (error) {
    console.error("Errore annullamento prenotazione:", error);
    showFeedback(
      error.message || "Impossibile annullare la prenotazione.",
      "error",
    );
  }
}

// Event listeners UI
userModeBtn?.addEventListener("click", () => setOperatorMode(false));
operatorModeBtn?.addEventListener("click", () => setOperatorMode(true));
eventSearchInput?.addEventListener("input", renderEvents);
onlyAvailableCheckbox?.addEventListener("change", renderEvents);

document.addEventListener("DOMContentLoaded", () => {
  fetchEvents();
});

function openBookingsModal() {
  if (!eventBookingsSection) return;
  eventBookingsSection.hidden = false;
  document.body.style.overflow = "hidden";
}

function closeBookingsModal() {
  if (!eventBookingsSection) return;
  eventBookingsSection.hidden = true;
  document.body.style.overflow = "";
}

if (closeBookingsBtn) {
  closeBookingsBtn.addEventListener("click", closeBookingsModal);
}

if (eventBookingsSection) {
  eventBookingsSection.addEventListener("click", (e) => {
    if (e.target === eventBookingsSection) {
      closeBookingsModal();
    }
  });
}

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (eventBookingsSection && !eventBookingsSection.hidden) {
      closeBookingsModal();
    }
    if (editEventSection && !editEventSection.hidden) {
      closeEditEventModal();
    }
  }
});

// Get today's date in Indonesia

export const today = () => {
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Jakarta",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).format(new Date());
};


// Add days to a date

export const addDays = (d, n) => {
    const t = new Date(d + "T12:00:00Z");

    t.setUTCDate(t.getUTCDate() + n);

    return t.toISOString().slice(0, 10);
};


// Convert time into minutes

export const minutes = (t) => {
    const hours = Number(t.slice(0, 2));
    const mins = Number(t.slice(3));

    return hours * 60 + mins;
};


// Validate time format

export const validTime = (t) => {
    return (
        typeof t === "string" &&
        /^([01]\d|2[0-3]):[0-5]\d$/.test(t)
    );
};


// Validate date format

export const validDate = (d) => {
    return (
        typeof d === "string" &&
        /^\d{4}-\d{2}-\d{2}$/.test(d) &&
        !Number.isNaN(Date.parse(d)) &&
        new Date(d + "T12:00:00Z")
            .toISOString()
            .slice(0, 10) === d
    );
};


// Convert date and time into a Date object

export const moment = (d, t) => {
    return new Date(`${d}T${t}:00+07:00`);
};


// Check whether two booking slots overlap

export const overlap = (a, b) => {
    return a.start < b.end && a.end > b.start;
};


// Validate booking date and time slot

export const slotError = (d, s, e) => {

    if (
        !validDate(d) ||
        !validTime(s) ||
        !validTime(e) ||
        s >= e
    ) {
        return "Enter a valid date and time range.";
    }

    if (moment(d, s) <= new Date()) {
        return "Choose a future time.";
    }

    return null;
};


// Validate booking request

export function bookingError(b, f) {

    const error = slotError(b.date, b.start, b.end);

    if (error) {
        return error;
    }


    // Check facility availability

    if (f.status !== "Available") {
        return "Facility is not available.";
    }


    // Check booking window

    if (b.date > addDays(today(), f.bookingWindow)) {
        return "Outside the booking window.";
    }


    // Check facility opening hours

    if (
        b.start < f.openTime ||
        b.end > f.closeTime
    ) {
        return "Outside facility opening hours.";
    }


    // Check maximum booking duration

    const duration = minutes(b.end) - minutes(b.start);

    if (duration > f.maxDuration * 60) {
        return "Maximum duration exceeded.";
    }


    // Check facility capacity

    if (
        !Number.isInteger(b.attendees) ||
        b.attendees < 1 ||
        b.attendees > f.capacity
    ) {
        return "Attendees must be within facility capacity.";
    }


    // Check booking purpose

    if (!b.purpose?.trim()) {
        return "Purpose is required.";
    }


    return null;
}
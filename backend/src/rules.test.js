import test from "node:test";
import assert from "node:assert/strict";

import {
    overlap,
    validDate,
    validTime,
    bookingError,
    addDays,
    today
} from "./rules.js";


// Test overlapping and adjacent booking slots

test("overlap and adjacent slots", () => {

    assert.equal(
        overlap(
            { start: "09:00", end: "10:00" },
            { start: "09:30", end: "11:00" }
        ),
        true
    );

    assert.equal(
        overlap(
            { start: "09:00", end: "10:00" },
            { start: "10:00", end: "11:00" }
        ),
        false
    );

});


// Test date and time validation

test("date and time validation", () => {

    assert.equal(
        validDate("2026-02-30"),
        false
    );

    assert.equal(
        validDate("2028-02-29"),
        true
    );

    assert.equal(
        validTime("24:00"),
        false
    );

});


// Test booking capacity, duration and booking window

test("booking capacity, duration and window", () => {

    const f = {
        status: "Available",
        capacity: 20,
        maxDuration: 4,
        bookingWindow: 30,
        openTime: "08:00",
        closeTime: "18:00"
    };

    const b = {
        date: addDays(today(), 1),
        start: "09:00",
        end: "10:00",
        attendees: 10,
        purpose: "Study"
    };


    // Valid booking

    assert.equal(
        bookingError(b, f),
        null
    );


    // Attendees exceeding facility capacity

    assert.match(
        bookingError({ ...b, attendees: 21 }, f),
        /capacity/
    );


    // Booking exceeding maximum duration

    assert.match(
        bookingError({ ...b, end: "15:00" }, f),
        /duration/
    );


    // Booking outside the allowed booking window

    assert.match(
        bookingError({
            ...b,
            date: addDays(today(), 31)
        }, f),
        /window/
    );

});
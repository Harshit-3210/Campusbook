import React, { useState } from "react";

import {
    Link,
    useNavigate,
    useParams,
    useSearchParams
} from "react-router-dom";

import {
    MapPin,
    Users,
    Search,
    Calendar,
    ArrowRight,
    ChevronLeft,
    ChevronRight,
    Bookmark
} from "lucide-react";

import { api, today, plus } from "./api";

import {
    Page,
    Panel,
    Field,
    Button,
    Status,
    Empty,
    Loading,
    FacilityArt,
    Feedback,
    useLoad,
    useAction,
    set,
    readFile
} from "./ui";


// Facility Types

const types = [
    "",
    "Classroom",
    "Laboratory",
    "Hall",
    "Meeting room"
];


// Initial Search Filters

const init = {
    search: "",
    type: "",
    capacity: "",
    equipment: "",
    date: "",
    start: "",
    end: ""
};


// Convert Filters into URL Query Parameters

const query = f => {

    return new URLSearchParams(
        Object.entries(f).filter(([k, v]) => v)
    ).toString();
};


// UC-04: Search Facilities

export function Facilities() {

    const [f, S] = useState(init);
    const [applied, A] = useState(init);
    const [name, N] = useState("");
    const [page, P] = useState(1);

    const list = useLoad(
        "/facilities?" + query(applied)
    );

    const saved = useLoad("/saved-searches");

    const a = useAction();

    return (

        <Page
            eyebrow="UC-04 / DISCOVER"
            title="Find facilities"
            description="Find the right space for your next class, meeting or event."
        >

            {/* Facility Search Form */}

            <Panel>

                <form
                    className="search-form"
                    onSubmit={e => {

                        e.preventDefault();

                        A({ ...f });
                        P(1);

                    }}
                >

                    <div className="grid3">

                        <Field
                            label="Search facilities"
                            value={f.search}
                            onChange={set(S, "search")}
                            placeholder="Room, building, type…"
                        />

                        <Field
                            label="Facility type"
                            value={f.type}
                            onChange={set(S, "type")}
                            options={types}
                        />

                        <Field
                            label="Minimum capacity"
                            type="number"
                            min="1"
                            value={f.capacity}
                            onChange={set(S, "capacity")}
                        />

                        <Field
                            label="Equipment"
                            value={f.equipment}
                            onChange={set(S, "equipment")}
                            placeholder="Projector, Wi-Fi…"
                        />

                        <Field
                            label="Date"
                            type="date"
                            min={today()}
                            value={f.date}
                            onChange={set(S, "date")}
                        />

                        <div className="grid2">

                            <Field
                                label="Start"
                                type="time"
                                value={f.start}
                                onChange={set(S, "start")}
                            />

                            <Field
                                label="End"
                                type="time"
                                value={f.end}
                                onChange={set(S, "end")}
                            />

                        </div>

                    </div>

                    <div className="actions">

                        <Button>
                            <Search size={16} />
                            Search facilities
                        </Button>

                        <Button
                            type="button"
                            secondary
                            onClick={() => {

                                S(init);
                                A(init);
                                P(1);

                            }}
                        >
                            Clear filters
                        </Button>

                    </div>

                </form>

            </Panel>


            {/* Saved Search Insert Form */}

            <Panel
                title="Saved searches"
                subtitle="Save your current search filters to reuse later (UC-04 extension)."
            >

                <Feedback action={a} />

                <form
                    className="inline-form"
                    onSubmit={e => {

                        e.preventDefault();

                        a.run(async () => {

                            await api(
                                "/saved-searches",
                                "POST",
                                {
                                    name,
                                    filters: f
                                }
                            );

                            N("");

                            saved.reload();

                            a.setMessage(
                                "Search saved to MongoDB."
                            );

                        });

                    }}
                >

                    <Field
                        label="Search name"
                        value={name}
                        onChange={N}
                        required
                        placeholder="e.g. Projector rooms"
                    />

                    <Button busy={a.busy}>
                        <Bookmark size={16} />
                        Save search
                    </Button>

                </form>


                {/* Display Saved Searches */}

                <div className="chips">

                    {saved.data?.map(s => (

                        <span
                            className="chip"
                            key={s._id}
                        >

                            <button
                                className="link"
                                onClick={() => {

                                    S({
                                        ...init,
                                        ...s.filters
                                    });

                                    A({
                                        ...init,
                                        ...s.filters
                                    });

                                    P(1);

                                }}
                            >
                                {s.name}
                            </button>

                            <button
                                className="link"
                                title="Remove"
                                onClick={() => {

                                    a.run(async () => {

                                        await api(
                                            "/saved-searches/" + s._id,
                                            "DELETE"
                                        );

                                        saved.reload();

                                    });

                                }}
                            >
                                ×
                            </button>

                        </span>

                    ))}

                </div>

            </Panel>


            {/* Facility Search Results */}

            <div className="section-heading">

                <h2>Available spaces</h2>

                <span>
                    {list.data?.length ?? 0} matches
                </span>

            </div>

            <Loading {...list}>

                {list.data?.length ? (

                    <>

                        <div className="facility-grid">

                            {list.data
                                .slice((page - 1) * 12, page * 12)
                                .map(x => (

                                    <article
                                        className="facility-card"
                                        key={x._id}
                                    >

                                        <FacilityArt facility={x} />

                                        <div className="facility-body">

                                            <div className="between">

                                                <span className="eyebrow">
                                                    {x.type}
                                                </span>

                                                <Status
                                                    value={
                                                        x.slotStatus ||
                                                        x.status
                                                    }
                                                />

                                            </div>

                                            <h2>{x.name}</h2>

                                            <p>
                                                <MapPin size={15} />
                                                {x.building}
                                            </p>

                                            <p>
                                                <Users size={15} />
                                                {x.capacity} people
                                            </p>

                                            <div className="chips">

                                                {x.equipment
                                                    .slice(0, 4)
                                                    .map(t => (

                                                        <span
                                                            className="chip"
                                                            key={t}
                                                        >
                                                            {t}
                                                        </span>

                                                    ))}

                                            </div>

                                            <Link
                                                className="btn secondary full"
                                                to={
                                                    "/facilities/" +
                                                    x._id +
                                                    "?" +
                                                    query({
                                                        date: applied.date,
                                                        start: applied.start,
                                                        end: applied.end
                                                    })
                                                }
                                            >
                                                View availability
                                                <ArrowRight size={16} />
                                            </Link>

                                        </div>

                                    </article>

                                ))}

                        </div>


                        {/* Pagination */}

                        <div className="actions">

                            <Button
                                secondary
                                disabled={page === 1}
                                onClick={() => P(page - 1)}
                            >
                                Previous
                            </Button>

                            <span>
                                Page {page} of{" "}
                                {Math.ceil(list.data.length / 12)}
                            </span>

                            <Button
                                secondary
                                disabled={
                                    page * 12 >= list.data.length
                                }
                                onClick={() => P(page + 1)}
                            >
                                Next
                            </Button>

                        </div>

                    </>

                ) : (

                    <Empty text="No matching facilities. Clear filters or try another date." />

                )}

            </Loading>

        </Page>

    );
}


// UC-05: View Facility Availability

export function Availability({ user }) {

    const { id } = useParams();

    const [params] = useSearchParams();

    const [week, W] = useState(
        params.get("date") || today()
    );

    const [slot, S] = useState({
        date: params.get("date") || today(),
        start: params.get("start") || "09:00",
        end: params.get("end") || "10:00"
    });

    const x = useLoad(
        "/facilities/" + id + "?week=" + week
    );

    const nav = useNavigate();

    const f = x.data?.facility;


    // Check Availability of a Time Slot

    function status(d, start, end) {

        if (
            f.status !== "Available" ||
            d > plus(today(), f.bookingWindow) ||
            new Date(`${d}T${start}:00+07:00`) <= new Date() ||
            start < f.openTime ||
            end > f.closeTime
        ) {
            return "Unavailable";
        }

        const matches = x.data.slots.filter(s =>

            s.date === d &&
            s.start < end &&
            s.end > start

        );

        return matches.some(s =>
            ["Approved", "Booked"].includes(s.status)
        )
            ? "Booked"
            : matches.length
                ? "Pending"
                : "Free";
    }


    // Determine Selected Slot Status

    const state =
        f &&
        slot.date >= week &&
        slot.date <= plus(week, 6)

            ? status(
                slot.date,
                slot.start,
                slot.end
            )

            : "Unavailable";


    return (

        <Page
            eyebrow="UC-05 / FACILITY DETAILS"
            title={f?.name || "Facility availability"}
            description="Select a time slot and submit your reservation."
        >

            <Link
                className="back"
                to="/facilities"
            >
                <ChevronLeft size={17} />
                Back to facilities
            </Link>

            <Loading {...x}>

                {f && (

                    <>

                        <div className="detail-grid">

                            {/* Facility Details View */}

                            <Panel>

                                <FacilityArt facility={f} />

                                <div className="between">

                                    <h2>{f.name}</h2>

                                    <Status value={f.status} />

                                </div>

                                <p>
                                    {f.building} · {f.location || "Campus"}
                                </p>

                                <p>
                                    Capacity: {f.capacity} · {f.type}
                                </p>

                                <div className="chips">

                                    {f.equipment.map(t => (

                                        <span
                                            className="chip"
                                            key={t}
                                        >
                                            {t}
                                        </span>

                                    ))}

                                </div>

                                <h3>Usage rules</h3>

                                <p>
                                    {f.rules || "Follow campus facility rules."}
                                </p>

                            </Panel>


                            {/* Booking Information */}

                            <Panel title="Booking information">

                                <div className="key-values">

                                    <span>Opening hours</span>

                                    <strong>
                                        {f.openTime} – {f.closeTime}
                                    </strong>

                                    <span>Maximum duration</span>

                                    <strong>
                                        {f.maxDuration} hours
                                    </strong>

                                    <span>Advance booking</span>

                                    <strong>
                                        {f.bookingWindow} days
                                    </strong>

                                    <span>Approval</span>

                                    <strong>
                                        {f.approvalRequired
                                            ? "Administrator review"
                                            : "Automatic approval"}
                                    </strong>

                                </div>


                                {/* Select Booking Date and Time */}

                                <form
                                    onSubmit={e => {

                                        e.preventDefault();

                                        nav(
                                            "/bookings/new?" +
                                            query({
                                                ...slot,
                                                facility: id
                                            })
                                        );

                                    }}
                                >

                                    <div className="grid3">

                                        <Field
                                            label="Date"
                                            type="date"
                                            value={slot.date}
                                            onChange={v => {

                                                S(p => ({
                                                    ...p,
                                                    date: v
                                                }));

                                                W(v);

                                            }}
                                            min={today()}
                                            max={
                                                plus(
                                                    today(),
                                                    f.bookingWindow
                                                )
                                            }
                                            required
                                        />

                                        <Field
                                            label="Start"
                                            type="time"
                                            value={slot.start}
                                            onChange={set(S, "start")}
                                            required
                                        />

                                        <Field
                                            label="End"
                                            type="time"
                                            value={slot.end}
                                            onChange={set(S, "end")}
                                            required
                                        />

                                    </div>

                                    <Status value={state} />

                                    {state === "Pending" && (

                                        <p className="muted">
                                            Another request is pending;
                                            approval is not guaranteed.
                                        </p>

                                    )}

                                    <div className="actions">

                                        <Button
                                            disabled={
                                                !["Student", "Lecturer"]
                                                    .includes(user.role) ||

                                                !["Free", "Pending"]
                                                    .includes(state) ||

                                                slot.start >= slot.end
                                            }
                                        >
                                            Request booking
                                            <ArrowRight size={16} />
                                        </Button>

                                    </div>

                                </form>

                            </Panel>

                        </div>


                        {/* Weekly Availability Calendar */}

                        <Panel
                            title="Weekly availability"
                            subtitle="Campus time · WIB (UTC+7)"
                        >

                            <div className="between calendar-controls">

                                <Button
                                    secondary
                                    onClick={() => W(plus(week, -7))}
                                >
                                    <ChevronLeft size={18} />
                                    Previous
                                </Button>

                                <strong>
                                    {week} — {plus(week, 6)}
                                </strong>

                                <Button
                                    secondary
                                    onClick={() => W(plus(week, 7))}
                                >
                                    Next
                                    <ChevronRight size={18} />
                                </Button>

                            </div>


                            {/* Availability Status Legend */}

                            <div className="chips">

                                <Status value="Free" />

                                <Status value="Pending" />

                                <Status value="Booked" />

                                <Status value="Unavailable" />

                            </div>


                            {/* Weekly Calendar Table */}

                            <div className="table-scroll">

                                <table className="calendar">

                                    <thead>

                                        <tr>

                                            <th>Time</th>

                                            {Array.from(
                                                { length: 7 },
                                                (_, i) => (

                                                    <th key={i}>
                                                        {plus(week, i).slice(5)}
                                                    </th>

                                                )
                                            )}

                                        </tr>

                                    </thead>

                                    <tbody>

                                        {Array.from(
                                            { length: 14 },
                                            (_, i) => i + 7
                                        ).map(h => {

                                            const start =
                                                String(h)
                                                    .padStart(2, "0") +
                                                ":00";

                                            const end =
                                                String(h + 1)
                                                    .padStart(2, "0") +
                                                ":00";

                                            return (

                                                <tr key={h}>

                                                    <th>{start}</th>

                                                    {Array.from(
                                                        { length: 7 },
                                                        (_, i) => {

                                                            const d = plus(
                                                                week,
                                                                i
                                                            );

                                                            const v = status(
                                                                d,
                                                                start,
                                                                end
                                                            );

                                                            return (

                                                                <td key={d}>

                                                                    <button
                                                                        disabled={
                                                                            [
                                                                                "Booked",
                                                                                "Unavailable"
                                                                            ].includes(v)
                                                                        }

                                                                        className={
                                                                            "slot " +
                                                                            v.toLowerCase() +
                                                                            (
                                                                                slot.date === d &&
                                                                                slot.start === start
                                                                                    ? " selected"
                                                                                    : ""
                                                                            )
                                                                        }

                                                                        onClick={() => {

                                                                            S({
                                                                                date: d,
                                                                                start,
                                                                                end
                                                                            });

                                                                        }}
                                                                    >
                                                                        {v}
                                                                    </button>

                                                                </td>

                                                            );

                                                        }
                                                    )}

                                                </tr>

                                            );

                                        })}

                                    </tbody>

                                </table>

                            </div>

                        </Panel>

                    </>

                )}

            </Loading>

        </Page>

    );
}


// UC-06: Submit Booking Request

export function BookingForm({ user }) {

    const [p] = useSearchParams();

    const nav = useNavigate();

    const editing = p.get("edit");

    const mine = useLoad(
        editing || p.get("copy")
            ? "/bookings/mine"
            : null
    );

    const list = useLoad("/facilities");


    // Initial Booking Form Data

    const [f, S] = useState({
        facility: p.get("facility") || "",
        date: p.get("date") || plus(today(), 1),
        start: p.get("start") || "09:00",
        end: p.get("end") || "10:00",
        attendees: 1,
        purpose: "",
        needs: "",
        repeatUntil: ""
    });

    const [file, F] = useState(null);

    const a = useAction();


    // Load Existing Booking for Edit or Re-book

    React.useEffect(() => {

        const old = mine.data?.find(
            b => b._id === (editing || p.get("copy"))
        );

        if (old) {

            S({
                ...old,

                facility: old.facility?._id,

                date: editing
                    ? old.date
                    : plus(today(), 1),

                repeatUntil: ""
            });

        }

    }, [mine.data, editing]);


    // Find Selected Facility

    const selected = list.data?.find(
        x => x._id === f.facility
    );


    return (

        <Page
            eyebrow={
                editing
                    ? "UC-07 / EDIT REQUEST"
                    : "UC-06 / INSERT FORM"
            }

            title={
                editing
                    ? "Edit booking request"
                    : p.get("copy")
                        ? "Re-book a facility"
                        : "New booking request"
            }

            description="Complete the reservation details. Your request will be checked before saving."
        >

            <div className="detail-grid">

                {/* Booking Request Insert Form */}

                <Panel title="Reservation details">

                    <Feedback action={a} />

                    <form
                        onSubmit={e => {

                            e.preventDefault();

                            a.run(async () => {

                                const b = {
                                    ...f,

                                    attendees: Number(f.attendees),

                                    ...(file
                                        ? {
                                            document: await readFile(file)
                                        }
                                        : {})
                                };


                                // Insert or Update Booking

                                const x = await api(
                                    editing
                                        ? "/bookings/" + editing
                                        : "/bookings",

                                    editing
                                        ? "PATCH"
                                        : "POST",

                                    b
                                );


                                // Display Conflicting Recurring Dates

                                if (x.skipped?.length) {

                                    alert(
                                        "Skipped conflicting dates: " +
                                        x.skipped.join(", ")
                                    );

                                }


                                // Redirect to My Bookings

                                nav("/bookings", {
                                    state: {
                                        message: editing
                                            ? "Booking updated."
                                            : "Booking saved successfully."
                                    }
                                });

                            });

                        }}
                    >

                        <Field
                            label="Facility"
                            options={[
                                {
                                    value: "",
                                    label: "Select a facility"
                                },

                                ...(list.data || []).map(x => ({
                                    value: x._id,
                                    label: x.name
                                }))
                            ]}
                            value={f.facility}
                            onChange={set(S, "facility")}
                            required
                            disabled={Boolean(editing)}
                        />


                        {/* Booking Date and Time */}

                        <div className="grid3">

                            <Field
                                label="Date"
                                type="date"
                                value={f.date}
                                onChange={set(S, "date")}
                                min={today()}
                                max={
                                    selected
                                        ? plus(
                                            today(),
                                            selected.bookingWindow
                                        )
                                        : undefined
                                }
                                required
                            />

                            <Field
                                label="Start time"
                                type="time"
                                value={f.start}
                                onChange={set(S, "start")}
                                required
                            />

                            <Field
                                label="End time"
                                type="time"
                                value={f.end}
                                onChange={set(S, "end")}
                                required
                            />

                        </div>


                        {/* Attendees and Booking Purpose */}

                        <Field
                            label="Number of attendees"
                            type="number"
                            value={f.attendees}
                            onChange={set(S, "attendees")}
                            min={1}
                            max={selected?.capacity}
                            required
                        />

                        <Field
                            label="Purpose"
                            type="textarea"
                            value={f.purpose}
                            onChange={set(S, "purpose")}
                            required
                            placeholder="Describe your class, event or meeting"
                        />

                        <Field
                            label="Additional needs"
                            type="textarea"
                            value={f.needs}
                            onChange={set(S, "needs")}
                        />


                        {/* Supporting Document */}

                        <Field
                            label="Supporting document (optional)"
                            type="file"
                            placeholder="application/pdf,image/png,image/jpeg"
                            onChange={F}
                        />


                        {/* Recurring Bookings for Lecturers */}

                        {user.role === "Lecturer" && !editing && (

                            <Field
                                label="Repeat weekly until (optional)"
                                type="date"
                                value={f.repeatUntil}
                                onChange={set(S, "repeatUntil")}
                                min={f.date}
                            />

                        )}


                        {/* Submit and Cancel Buttons */}

                        <div className="actions">

                            <Button busy={a.busy}>

                                {editing
                                    ? "Save changes"
                                    : "Submit booking request"}

                            </Button>

                            <Link
                                className="btn secondary"
                                to="/bookings"
                            >
                                Cancel
                            </Link>

                        </div>

                    </form>

                </Panel>


                {/* Live Booking Summary */}

                <Panel title="Booking summary">

                    <h2>
                        {selected?.name || "Select a facility"}
                    </h2>

                    <div className="key-values">

                        <span>Date</span>

                        <strong>
                            {f.date}
                        </strong>

                        <span>Time</span>

                        <strong>
                            {f.start} – {f.end}
                        </strong>

                        <span>Attendees</span>

                        <strong>
                            {f.attendees}
                        </strong>

                        <span>Capacity</span>

                        <strong>
                            {selected?.capacity || "—"}
                        </strong>

                        <span>Approval</span>

                        <strong>

                            {selected
                                ? selected.approvalRequired
                                    ? "Required"
                                    : "Automatic"
                                : "—"}

                        </strong>

                    </div>

                    <p className="muted">
                        Approved bookings and blocked slots cannot
                        overlap your request. All times are in WIB.
                    </p>

                </Panel>

            </div>

        </Page>

    );
}
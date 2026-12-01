import React, { useState } from "react";

import {
    Link,
    useLocation
} from "react-router-dom";

import {
    Plus,
    RefreshCw
} from "lucide-react";

import { api, today } from "./api";

import {
    Page,
    Panel,
    Field,
    Button,
    Status,
    Empty,
    Loading,
    Feedback,
    useLoad,
    useAction,
    set,
    Table
} from "./ui";


// UC-07: Manage My Bookings

export function MyBookings() {

    const [status, S] = useState("");
    const [selected, D] = useState(null);

    const list = useLoad(
        "/bookings/mine" +
        (status ? "?status=" + status : "")
    );

    const a = useAction();

    const location = useLocation();

    return (

        <Page
            eyebrow="UC-07 / YOUR RESERVATIONS"
            title="My bookings"
            description="Track, edit, cancel and re-book your reservations."
            action={
                <Link
                    to="/bookings/new"
                    className="btn"
                >
                    <Plus size={18} />
                    New booking
                </Link>
            }
        >

            {/* Booking Success Message */}

            {location.state?.message && (

                <div className="notice success">

                    {location.state.message}

                </div>

            )}


            {/* Booking History View */}

            <Panel>

                <div className="between">

                    <Field
                        label="Filter by status"
                        options={[
                            "",
                            "Pending",
                            "Approved",
                            "Rejected",
                            "Cancelled"
                        ]}
                        value={status}
                        onChange={S}
                    />

                    <Button
                        secondary
                        onClick={list.reload}
                    >
                        <RefreshCw size={16} />
                        Refresh
                    </Button>

                </div>

                <Feedback action={a} />

                <Loading {...list}>

                    {list.data?.length ? (

                        <Table
                            headers={[
                                "Facility",
                                "Date / time",
                                "Purpose",
                                "Status",
                                "Actions"
                            ]}
                        >

                            {list.data.map(b => (

                                <tr key={b._id}>

                                    <td>
                                        <strong>
                                            {b.facility?.name || "Facility"}
                                        </strong>
                                    </td>

                                    <td>

                                        {b.date}

                                        <small>
                                            {b.start} – {b.end}
                                        </small>

                                    </td>

                                    <td>
                                        {b.purpose}
                                    </td>

                                    <td>
                                        <Status value={b.status} />
                                    </td>

                                    <td>

                                        <div className="actions compact">

                                            {/* View Booking Details */}

                                            <button
                                                className="link"
                                                onClick={() => D(b)}
                                            >
                                                Details
                                            </button>


                                            {/* Edit Pending Booking */}

                                            {b.status === "Pending" && (

                                                <Link
                                                    to={
                                                        "/bookings/new?edit=" +
                                                        b._id
                                                    }
                                                >
                                                    Edit
                                                </Link>

                                            )}


                                            {/* Cancel Booking */}

                                            {["Pending", "Approved"]
                                                .includes(b.status) &&

                                                new Date(
                                                    `${b.date}T${b.start}:00+07:00`
                                                ) > new Date() && (

                                                    <button
                                                        className="link red"

                                                        onClick={() => {

                                                            if (confirm(
                                                                "Cancel this booking?"
                                                            )) {

                                                                a.run(async () => {

                                                                    await api(
                                                                        "/bookings/" +
                                                                        b._id +
                                                                        "/cancel",
                                                                        "POST",
                                                                        {}
                                                                    );

                                                                    D(null);

                                                                    list.reload();

                                                                    a.setMessage(
                                                                        "Booking cancelled."
                                                                    );

                                                                });

                                                            }

                                                        }}
                                                    >
                                                        Cancel
                                                    </button>

                                                )}


                                            {/* Create Booking from Previous Booking */}

                                            <Link
                                                to={
                                                    "/bookings/new?copy=" +
                                                    b._id
                                                }
                                            >
                                                Re-book
                                            </Link>

                                        </div>

                                    </td>

                                </tr>

                            ))}

                        </Table>

                    ) : (

                        <Empty text="No bookings match this status." />

                    )}

                </Loading>

            </Panel>


            {/* Selected Booking Details */}

            {selected && (

                <Panel title="Booking details">

                    <div className="key-values">

                        <span>Facility</span>

                        <strong>
                            {selected.facility?.name}
                        </strong>


                        <span>Time</span>

                        <strong>
                            {selected.date} · {selected.start}–{selected.end}
                        </strong>


                        <span>Attendees</span>

                        <strong>
                            {selected.attendees}
                        </strong>


                        <span>Purpose</span>

                        <strong>
                            {selected.purpose}
                        </strong>


                        <span>Needs</span>

                        <strong>
                            {selected.needs || "None"}
                        </strong>


                        <span>Decision reason</span>

                        <strong>
                            {selected.reason || "—"}
                        </strong>


                        <span>Alternative</span>

                        <strong>
                            {selected.alternative || "—"}
                        </strong>

                    </div>


                    {/* Download Supporting Document */}

                    {selected.document?.data && (

                        <a
                            href={selected.document.data}
                            download={selected.document.name}
                        >
                            Download supporting document
                        </a>

                    )}


                    <Button
                        secondary
                        onClick={() => D(null)}
                    >
                        Close details
                    </Button>

                </Panel>

            )}

        </Page>

    );
}


// UC-08: Review Booking Requests

export function Approvals() {

    const [status, S] = useState("Pending");

    const [selected, D] = useState(null);

    const [form, F] = useState({
        decision: "Approved",
        reason: "",
        alternative: ""
    });

    const list = useLoad(
        "/approvals?status=" + status
    );

    const a = useAction();

    return (

        <Page
            eyebrow="UC-08 / FACILITY ADMINISTRATION"
            title="Approval queue"
            description="Review reservation requests and prevent conflicting bookings."
        >

            <div className="detail-grid">

                {/* Booking Requests View */}

                <Panel title="Booking requests">

                    <Field
                        label="Status"

                        options={[
                            "Pending",
                            "Approved",
                            "Rejected",
                            "Cancelled"
                        ]}

                        value={status}

                        onChange={v => {

                            S(v);

                            D(null);

                        }}
                    />

                    <Loading {...list}>

                        {list.data?.length ? (

                            <div className="request-list">

                                {list.data.map(b => (

                                    <button
                                        key={b._id}

                                        className={
                                            "request " +
                                            (
                                                selected?._id === b._id
                                                    ? "active"
                                                    : ""
                                            )
                                        }

                                        onClick={() => {

                                            D(b);

                                            F({
                                                decision: "Approved",
                                                reason: "",
                                                alternative: ""
                                            });

                                        }}
                                    >

                                        <div className="between">

                                            <strong>
                                                {b.facility?.name}
                                            </strong>

                                            <Status value={b.status} />

                                        </div>

                                        <span>
                                            {b.user?.name} · {b.date} · {b.start}–{b.end}
                                        </span>

                                        <span>
                                            {b.purpose}
                                        </span>


                                        {/* Booking Conflict Warning */}

                                        {b.conflict &&
                                            b.status === "Pending" && (

                                                <span className="red">
                                                    Conflict detected
                                                </span>

                                            )}

                                    </button>

                                ))}

                            </div>

                        ) : (

                            <Empty text="No requests in this queue." />

                        )}

                    </Loading>

                </Panel>


                {/* Booking Review Form */}

                <Panel title="Review request">

                    <Feedback action={a} />

                    {selected ? (

                        <>

                            <h2>
                                {selected.facility?.name}
                            </h2>


                            {/* Requester and Booking Information */}

                            <div className="key-values">

                                <span>Requester</span>

                                <strong>
                                    {selected.user?.name}
                                </strong>


                                <span>Campus email</span>

                                <strong>
                                    {selected.user?.email}
                                </strong>


                                <span>Date</span>

                                <strong>
                                    {selected.date}
                                </strong>


                                <span>Time</span>

                                <strong>
                                    {selected.start} – {selected.end}
                                </strong>


                                <span>Attendees</span>

                                <strong>
                                    {selected.attendees}
                                </strong>


                                <span>Purpose</span>

                                <strong>
                                    {selected.purpose}
                                </strong>


                                <span>Needs</span>

                                <strong>
                                    {selected.needs || "None"}
                                </strong>

                            </div>


                            {/* Download Supporting Document */}

                            {selected.document?.data && (

                                <a
                                    href={selected.document.data}
                                    download={selected.document.name}
                                >
                                    Download supporting document
                                </a>

                            )}


                            {/* Approve or Reject Pending Booking */}

                            {selected.status === "Pending" ? (

                                <form
                                    onSubmit={e => {

                                        e.preventDefault();

                                        a.run(async () => {

                                            await api(
                                                "/approvals/" + selected._id,
                                                "POST",
                                                form
                                            );

                                            D(null);

                                            list.reload();

                                            a.setMessage(
                                                "Decision saved and requester notified."
                                            );

                                        });

                                    }}
                                >

                                    {selected.conflict && (

                                        <div className="notice error">

                                            This slot conflicts with an approved
                                            booking or blocked slot.

                                        </div>

                                    )}


                                    {/* Decision Field */}

                                    <Field
                                        label="Decision"

                                        options={[
                                            "Approved",
                                            "Rejected"
                                        ]}

                                        value={form.decision}

                                        onChange={set(F, "decision")}
                                    />


                                    {/* Rejection Reason */}

                                    <Field
                                        label="Reason"
                                        type="textarea"
                                        value={form.reason}
                                        onChange={set(F, "reason")}
                                        required={
                                            form.decision === "Rejected"
                                        }
                                    />


                                    {/* Alternative Facility or Time */}

                                    <Field
                                        label="Suggested alternative (optional)"
                                        value={form.alternative}
                                        onChange={set(F, "alternative")}
                                    />


                                    {/* Save Administrator Decision */}

                                    <Button
                                        busy={a.busy}

                                        disabled={
                                            form.decision === "Approved" &&
                                            selected.conflict
                                        }
                                    >
                                        Save decision
                                    </Button>

                                </form>

                            ) : (

                                <p>
                                    {selected.reason || "Decision recorded."}
                                </p>

                            )}

                        </>

                    ) : (

                        <Empty text="Select a request to view its details." />

                    )}

                </Panel>

            </div>

        </Page>

    );
}
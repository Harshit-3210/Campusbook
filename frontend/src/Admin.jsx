import React, { useState } from "react";

import { api, today, plus, stamp } from "./api";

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
    Table,
    readFile
} from "./ui";


// Initial Facility Form Data

const initial = {
    name: "",
    building: "",
    location: "",
    type: "Classroom",
    capacity: 30,
    equipment: "",
    rules: "",
    photo: "",
    approvalRequired: true,
    maxDuration: 4,
    bookingWindow: 30,
    openTime: "08:00",
    closeTime: "18:00",
    status: "Available"
};


// Available User Roles

const roleOptions = [
    "Student",
    "Lecturer",
    "Facility Administrator",
    "System Administrator"
];


// UC-09: Manage Facilities

export function ManageFacilities() {

    const list = useLoad("/facilities?manage=true");
    const blocks = useLoad("/blocks");

    const [f, S] = useState(initial);
    const [id, I] = useState("");

    const [b, B] = useState({
        facility: "",
        date: plus(today(), 1),
        start: "09:00",
        end: "10:00",
        reason: ""
    });

    const a = useAction();
    const ba = useAction();

    return (

        <Page
            eyebrow="UC-09 / FACILITY ADMINISTRATION"
            title="Manage facilities"
            description="Create spaces, update their booking rules and block unavailable time."
        >

            <div className="detail-grid">

                {/* Facility View Page */}

                <Panel title="Facility catalogue">

                    <Loading {...list}>

                        {list.data?.length ? (

                            <Table
                                headers={[
                                    "Facility",
                                    "Capacity",
                                    "Status",
                                    "Action"
                                ]}
                            >

                                {list.data.map(x => (

                                    <tr key={x._id}>

                                        <td>

                                            <strong>
                                                {x.name}
                                            </strong>

                                            <small>
                                                {x.building} · {x.type}
                                            </small>

                                        </td>

                                        <td>
                                            {x.capacity}
                                        </td>

                                        <td>
                                            <Status value={x.status} />
                                        </td>

                                        <td>

                                            <button
                                                className="link"
                                                onClick={() => {

                                                    I(x._id);

                                                    S({
                                                        ...x,
                                                        equipment: x.equipment.join(", ")
                                                    });

                                                    B(p => ({
                                                        ...p,
                                                        facility: x._id
                                                    }));

                                                }}
                                            >
                                                Edit
                                            </button>

                                        </td>

                                    </tr>

                                ))}

                            </Table>

                        ) : (

                            <Empty />

                        )}

                    </Loading>

                </Panel>


                {/* Facility Insert and Update Form */}

                <Panel
                    title={id ? "Edit facility" : "Add facility"}
                    subtitle="Facility insert form"
                >

                    <Feedback action={a} />

                    <form
                        onSubmit={e => {

                            e.preventDefault();

                            a.run(async () => {

                                const body = {
                                    ...f,

                                    confirmMaintenance:
                                        f.status === "Maintenance" &&
                                        confirm(
                                            "Confirm maintenance? Existing approved bookings remain unchanged."
                                        )
                                };

                                await api(
                                    id ? "/facilities/" + id : "/facilities",
                                    id ? "PATCH" : "POST",
                                    body
                                );

                                a.setMessage(
                                    id
                                        ? "Facility updated."
                                        : "Facility inserted into MongoDB."
                                );

                                I("");
                                S(initial);

                                list.reload();

                            });
                        }}
                    >

                        <div className="grid2">

                            {["name", "building", "location"].map(k => (

                                <Field
                                    key={k}
                                    label={k[0].toUpperCase() + k.slice(1)}
                                    value={f[k]}
                                    onChange={set(S, k)}
                                    required={k !== "location"}
                                />

                            ))}

                            <Field
                                label="Type"
                                value={f.type}
                                onChange={set(S, "type")}
                                options={[
                                    "Classroom",
                                    "Laboratory",
                                    "Hall",
                                    "Meeting room"
                                ]}
                            />

                            <Field
                                label="Capacity"
                                type="number"
                                value={f.capacity}
                                onChange={set(S, "capacity")}
                                min={1}
                                required
                            />

                            <Field
                                label="Max duration (hours)"
                                type="number"
                                value={f.maxDuration}
                                onChange={set(S, "maxDuration")}
                                min={1}
                                max={12}
                            />

                            <Field
                                label="Booking window (days)"
                                type="number"
                                value={f.bookingWindow}
                                onChange={set(S, "bookingWindow")}
                                min={1}
                                max={365}
                            />

                            <Field
                                label="Status"
                                options={
                                    id
                                        ? [
                                            "Available",
                                            "Maintenance",
                                            "Inactive"
                                        ]
                                        : ["Available"]
                                }
                                value={f.status}
                                onChange={set(S, "status")}
                            />

                            <Field
                                label="Opening time"
                                type="time"
                                value={f.openTime}
                                onChange={set(S, "openTime")}
                            />

                            <Field
                                label="Closing time"
                                type="time"
                                value={f.closeTime}
                                onChange={set(S, "closeTime")}
                            />

                        </div>

                        <Field
                            label="Equipment (comma separated)"
                            value={f.equipment}
                            onChange={set(S, "equipment")}
                        />

                        <Field
                            label="Usage rules"
                            type="textarea"
                            value={f.rules}
                            onChange={set(S, "rules")}
                        />

                        <Field
                            label="Photo URL (optional)"
                            value={
                                f.photo?.startsWith("data:")
                                    ? ""
                                    : f.photo
                            }
                            onChange={set(S, "photo")}
                        />

                        <Field
                            label="Upload photo"
                            type="file"
                            placeholder="image/png,image/jpeg"
                            onChange={file => {

                                a.run(async () => {

                                    const x = await readFile(file);

                                    if (x) {

                                        S(p => ({
                                            ...p,
                                            photo: x.data
                                        }));

                                    }

                                });
                            }}
                        />

                        <label className="check">

                            <input
                                type="checkbox"
                                checked={f.approvalRequired}
                                onChange={e => {

                                    S(p => ({
                                        ...p,
                                        approvalRequired: e.target.checked
                                    }));

                                }}
                            />

                            Require administrator approval

                        </label>

                        <div className="actions">

                            <Button busy={a.busy}>

                                {id ? "Save changes" : "Add facility"}

                            </Button>

                            <Button
                                type="button"
                                secondary
                                onClick={() => {

                                    I("");
                                    S(initial);

                                }}
                            >
                                New form
                            </Button>

                        </div>

                    </form>

                </Panel>

            </div>


            <div className="detail-grid">

                {/* Block Time Slot Insert Form */}

                <Panel title="Block time slot">

                    <Feedback action={ba} />

                    <form
                        onSubmit={e => {

                            e.preventDefault();

                            ba.run(async () => {

                                await api(
                                    "/blocks",
                                    "POST",
                                    b
                                );

                                B(p => ({
                                    ...p,
                                    reason: ""
                                }));

                                blocks.reload();

                                ba.setMessage("Blocked slot created.");

                            });
                        }}
                    >

                        <Field
                            label="Facility"
                            options={[
                                {
                                    value: "",
                                    label: "Select facility"
                                },

                                ...(list.data || []).map(x => ({
                                    value: x._id,
                                    label: x.name
                                }))
                            ]}
                            value={b.facility}
                            onChange={set(B, "facility")}
                            required
                        />

                        <div className="grid3">

                            <Field
                                label="Date"
                                type="date"
                                value={b.date}
                                onChange={set(B, "date")}
                                min={today()}
                                required
                            />

                            <Field
                                label="Start"
                                type="time"
                                value={b.start}
                                onChange={set(B, "start")}
                                required
                            />

                            <Field
                                label="End"
                                type="time"
                                value={b.end}
                                onChange={set(B, "end")}
                                required
                            />

                        </div>

                        <Field
                            label="Reason"
                            value={b.reason}
                            onChange={set(B, "reason")}
                            required
                        />

                        <Button busy={ba.busy}>
                            Block slot
                        </Button>

                    </form>

                </Panel>


                {/* Blocked Slots View Page */}

                <Panel title="Blocked slots">

                    <Loading {...blocks}>

                        {blocks.data?.length ? (

                            <Table
                                headers={[
                                    "Facility",
                                    "Slot",
                                    "Reason",
                                    "Action"
                                ]}
                            >

                                {blocks.data.map(x => (

                                    <tr key={x._id}>

                                        <td>
                                            {x.facility?.name}
                                        </td>

                                        <td>

                                            {x.date}

                                            <small>
                                                {x.start}–{x.end}
                                            </small>

                                        </td>

                                        <td>
                                            {x.reason}
                                        </td>

                                        <td>

                                            <button
                                                className="link red"
                                                onClick={() => {

                                                    ba.run(async () => {

                                                        await api(
                                                            "/blocks/" + x._id,
                                                            "DELETE"
                                                        );

                                                        blocks.reload();

                                                        ba.setMessage(
                                                            "Block removed."
                                                        );

                                                    });
                                                }}
                                            >
                                                Remove
                                            </button>

                                        </td>

                                    </tr>

                                ))}

                            </Table>

                        ) : (

                            <Empty />

                        )}

                    </Loading>

                </Panel>

            </div>

        </Page>

    );
}


// UC-10: Manage User Accounts

export function ManageUsers({ user }) {

    const list = useLoad("/users");
    const fac = useLoad("/facilities?manage=true");

    const [search, Q] = useState("");
    const [role, R] = useState("");
    const [status, T] = useState("");

    const [f, S] = useState({
        role: "Student",
        password: ""
    });

    const [assigned, A] = useState(null);
    const [ids, I] = useState([]);

    const a = useAction();


    // Filter Users

    const filtered = list.data?.filter(x =>

        `${x.name} ${x.email} ${x.nrp}`
            .toLowerCase()
            .includes(search.toLowerCase())

        &&

        (!role || x.role === role)

        &&

        (
            !status ||
            (x.active ? "Active" : "Inactive") === status
        )

    );


    return (

        <Page
            eyebrow="UC-10 / SYSTEM ADMINISTRATION"
            title="Manage users"
            description="Create accounts, manage roles and assign facility administrators."
        >

            <div className="detail-grid">

                {/* User View Page */}

                <Panel title="User directory">

                    <Feedback action={a} />

                    <Field
                        label="Search accounts"
                        value={search}
                        onChange={Q}
                    />

                    <div className="grid2">

                        <Field
                            label="Role"
                            options={["", ...roleOptions]}
                            value={role}
                            onChange={R}
                        />

                        <Field
                            label="Status"
                            options={["", "Active", "Inactive"]}
                            value={status}
                            onChange={T}
                        />

                    </div>

                    <Loading {...list}>

                        {filtered?.length ? (

                            <Table
                                headers={[
                                    "User",
                                    "Role",
                                    "Status",
                                    "Actions"
                                ]}
                            >

                                {filtered.map(x => (

                                    <tr key={x._id}>

                                        <td>

                                            <strong>
                                                {x.name}
                                            </strong>

                                            <small>

                                                {x.email}

                                                <br />

                                                {x.nrp}

                                            </small>

                                        </td>


                                        {/* Change User Role */}

                                        <td>

                                            <select
                                                disabled={x._id === user.id}
                                                value={x.role}
                                                onChange={e => {

                                                    const value = e.target.value;

                                                    if (confirm("Change this role?")) {

                                                        a.run(async () => {

                                                            await api(
                                                                "/users/" + x._id,
                                                                "PATCH",
                                                                {
                                                                    role: value
                                                                }
                                                            );

                                                            list.reload();

                                                        });

                                                    }

                                                }}
                                            >

                                                {roleOptions.map(r => (

                                                    <option key={r}>
                                                        {r}
                                                    </option>

                                                ))}

                                            </select>

                                        </td>

                                        <td>

                                            <Status
                                                value={
                                                    x.active
                                                        ? "Active"
                                                        : "Inactive"
                                                }
                                            />

                                        </td>

                                        <td>

                                            <div className="actions compact">

                                                {/* Activate or Deactivate User */}

                                                <button
                                                    disabled={x._id === user.id}
                                                    className="link"
                                                    onClick={() => {

                                                        if (confirm("Change account status?")) {

                                                            a.run(async () => {

                                                                await api(
                                                                    "/users/" + x._id,
                                                                    "PATCH",
                                                                    {
                                                                        active: !x.active
                                                                    }
                                                                );

                                                                list.reload();

                                                            });

                                                        }

                                                    }}
                                                >

                                                    {x.active
                                                        ? "Deactivate"
                                                        : "Activate"
                                                    }

                                                </button>


                                                {/* Assign Facility Administrator */}

                                                {x.role === "Facility Administrator" && (

                                                    <button
                                                        className="link"
                                                        onClick={() => {

                                                            A(x);

                                                            I(
                                                                (fac.data || [])
                                                                    .filter(y =>
                                                                        y.admins.includes(x._id)
                                                                    )
                                                                    .map(y => y._id)
                                                            );

                                                        }}
                                                    >
                                                        Assign
                                                    </button>

                                                )}

                                            </div>

                                        </td>

                                    </tr>

                                ))}

                            </Table>

                        ) : (

                            <Empty />

                        )}

                    </Loading>

                </Panel>


                {/* User Account Insert Form */}

                <Panel title="Create account">

                    <form
                        onSubmit={e => {

                            e.preventDefault();

                            a.run(async () => {

                                await api(
                                    "/users",
                                    "POST",
                                    f
                                );

                                S({
                                    role: "Student",
                                    password: ""
                                });

                                list.reload();

                                a.setMessage(
                                    "Account inserted. User must change temporary password."
                                );

                            });
                        }}
                    >

                        <Field
                            label="Full name"
                            value={f.name}
                            onChange={set(S, "name")}
                            required
                        />

                        <Field
                            label="Campus email"
                            type="email"
                            value={f.email}
                            onChange={set(S, "email")}
                            required
                        />

                        <Field
                            label="NRP / NIP"
                            value={f.nrp}
                            onChange={set(S, "nrp")}
                            required
                        />

                        <Field
                            label="Role"
                            options={roleOptions}
                            value={f.role}
                            onChange={set(S, "role")}
                        />

                        <Field
                            label="Temporary password"
                            type="password"
                            value={f.password}
                            onChange={set(S, "password")}
                            required
                        />

                        <Button busy={a.busy}>
                            Create account
                        </Button>

                    </form>

                </Panel>

            </div>


            {/* Facility Assignment Form */}

            {assigned && (

                <Panel
                    title={"Assign facilities to " + assigned.name}
                >

                    <form
                        onSubmit={e => {

                            e.preventDefault();

                            a.run(async () => {

                                await api(
                                    "/users/" + assigned._id + "/assign",
                                    "POST",
                                    {
                                        facilities: ids
                                    }
                                );

                                fac.reload();

                                A(null);

                                a.setMessage("Assignments saved.");

                            });
                        }}
                    >

                        {fac.data?.map(x => (

                            <label
                                key={x._id}
                                className="check"
                            >

                                <input
                                    type="checkbox"
                                    checked={ids.includes(x._id)}
                                    onChange={e => {

                                        I(p =>
                                            e.target.checked
                                                ? [...p, x._id]
                                                : p.filter(i => i !== x._id)
                                        );

                                    }}
                                />

                                {x.name}

                            </label>

                        ))}

                        <Button busy={a.busy}>
                            Save assignments
                        </Button>

                    </form>

                </Panel>

            )}

        </Page>

    );
}


// UC-10: View Audit Logs

export function AuditLog() {

    const [from, F] = useState("");
    const [to, T] = useState("");
    const [filter, S] = useState("");
    const [search, Q] = useState("");

    const x = useLoad("/audit?" + filter);

    return (

        <Page
            eyebrow="UC-10 / AUDIT"
            title="Audit log"
            description="Read-only history of booking and administration events."
        >

            <Panel>

                {/* Audit Log Filter Form */}

                <form
                    className="inline-form"
                    onSubmit={e => {

                        e.preventDefault();

                        S(
                            new URLSearchParams(
                                Object.entries({
                                    from,
                                    to
                                }).filter(([k, v]) => v)
                            ).toString()
                        );

                    }}
                >

                    <Field
                        label="From"
                        type="date"
                        value={from}
                        onChange={F}
                    />

                    <Field
                        label="To"
                        type="date"
                        value={to}
                        onChange={T}
                    />

                    <Field
                        label="Search action, actor or booking"
                        value={search}
                        onChange={Q}
                    />

                    <Button>
                        Apply filters
                    </Button>

                </form>


                {/* Audit Log View Table */}

                <Loading {...x}>

                    {x.data?.length ? (

                        <Table
                            headers={[
                                "Timestamp",
                                "Actor",
                                "Action",
                                "Booking",
                                "Details"
                            ]}
                        >

                            {x.data

                                .filter(y =>
                                    `${y.action} ${y.actor?.name} ${y.booking} ${y.details}`
                                        .toLowerCase()
                                        .includes(search.toLowerCase())
                                )

                                .map(y => (

                                    <tr key={y._id}>

                                        <td>
                                            {stamp(y.createdAt)}
                                        </td>

                                        <td>
                                            {y.actor?.name || "System"}
                                        </td>

                                        <td>
                                            {y.action}
                                        </td>

                                        <td>
                                            {y.booking || "—"}
                                        </td>

                                        <td>
                                            {y.details}
                                        </td>

                                    </tr>

                                ))
                            }

                        </Table>

                    ) : (

                        <Empty />

                    )}

                </Loading>

            </Panel>

        </Page>

    );
}
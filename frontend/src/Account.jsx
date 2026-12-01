import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Bell, CheckCheck } from "lucide-react";

import { api, stamp } from "./api";

import {
    Page,
    Panel,
    Field,
    Button,
    Empty,
    Loading,
    Feedback,
    useLoad,
    useAction,
    set,
    readFile
} from "./ui";


// UC-03: Manage Profile and Password

export function Profile({ user, onLogin }) {

    const [f, S] = useState(user);
    const [p, P] = useState({});

    const a = useAction();
    const pa = useAction();

    return (

        <Page
            eyebrow="UC-03 / ACCOUNT"
            title="Profile and security"
            description="Manage your campus profile and password."
        >

            {user.forcePassword && (
                <div className="notice error">
                    Change your temporary password before using other pages.
                </div>
            )}

            <div className="detail-grid">

                <Panel title="Personal information">

                    <Feedback action={a} />

                    <form
                        onSubmit={e => {

                            e.preventDefault();

                            a.run(async () => {

                                const u = await api(
                                    "/me",
                                    "PATCH",
                                    f
                                );

                                onLogin({ user: u });

                                a.setMessage("Profile saved.");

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
                            value={f.email}
                            disabled
                        />

                        <Field
                            label="NRP / NIP"
                            value={f.nrp}
                            disabled
                        />

                        <Field
                            label="Role"
                            value={f.role}
                            disabled
                        />

                        <Field
                            label="Department"
                            value={f.department}
                            onChange={set(S, "department")}
                        />

                        <Field
                            label="Phone"
                            value={f.phone}
                            onChange={set(S, "phone")}
                        />

                        <Field
                            label="Profile photo"
                            type="file"
                            placeholder="image/png,image/jpeg"
                            onChange={file => {

                                a.run(async () => {

                                    if (file?.size > 2 * 1024 * 1024) {
                                        throw Error(
                                            "Profile image must be under 2 MB."
                                        );
                                    }

                                    const x = await readFile(file);

                                    if (x) {

                                        S(y => ({
                                            ...y,
                                            photo: x.data
                                        }));

                                    }

                                });
                            }}
                        />

                        {f.photo && (

                            <img
                                className="avatar-preview"
                                src={f.photo}
                                alt="Profile"
                            />

                        )}

                        <Button
                            busy={a.busy}
                            disabled={user.forcePassword}
                        >
                            Save profile
                        </Button>

                    </form>

                </Panel>


                <Panel title="Change password">

                    <Feedback action={pa} />

                    <form
                        onSubmit={e => {

                            e.preventDefault();

                            pa.run(async () => {

                                if (p.password !== p.confirm) {

                                    throw Error(
                                        "Passwords do not match."
                                    );

                                }

                                const x = await api(
                                    "/me/password",
                                    "POST",
                                    p
                                );

                                onLogin(x);

                                P({});

                                pa.setMessage(
                                    "Password changed; other sessions are invalidated."
                                );

                            });
                        }}
                    >

                        <Field
                            label="Current password"
                            type="password"
                            value={p.current}
                            onChange={set(P, "current")}
                            required
                        />

                        <Field
                            label="New password"
                            type="password"
                            value={p.password}
                            onChange={set(P, "password")}
                            required
                        />

                        <Field
                            label="Confirm password"
                            type="password"
                            value={p.confirm}
                            onChange={set(P, "confirm")}
                            required
                        />

                        <Button busy={pa.busy}>
                            Change password
                        </Button>

                    </form>

                </Panel>

            </div>

        </Page>

    );
}


// UC-11: Receive Notifications

export function Notifications({ user, onRefresh }) {

    const list = useLoad("/notifications");

    const a = useAction();

    return (

        <Page
            eyebrow="UC-11 / NOTIFICATION CENTER"
            title="Notifications"
            description="Stay informed about booking requests, decisions and upcoming reservations."

            action={

                <Button
                    secondary
                    onClick={() => {

                        a.run(async () => {

                            await api(
                                "/notifications/read-all",
                                "POST",
                                {}
                            );

                            list.reload();

                            onRefresh();

                        });
                    }}
                >

                    <CheckCheck size={18} />

                    Mark all read

                </Button>

            }
        >

            <Feedback action={a} />

            <Panel>

                <Loading {...list}>

                    {list.data?.length ? (

                        list.data.map(x => (

                            <article
                                className={
                                    "notification " +
                                    (!x.read ? "unread" : "")
                                }
                                key={x._id}
                            >

                                <div className="notification-icon">

                                    <Bell size={20} />

                                </div>

                                <div>

                                    <strong>
                                        {x.kind}
                                    </strong>

                                    <p>
                                        {x.message}
                                    </p>

                                    <small>
                                        {stamp(x.createdAt)} · Email: {x.emailStatus}
                                    </small>

                                    <div className="actions compact">

                                        {!x.read && (

                                            <button
                                                className="link"
                                                onClick={() => {

                                                    a.run(async () => {

                                                        await api(
                                                            "/notifications/" + x._id,
                                                            "PATCH",
                                                            {}
                                                        );

                                                        list.reload();

                                                        onRefresh();

                                                    });
                                                }}
                                            >
                                                Mark read
                                            </button>

                                        )}

                                        {x.booking && (

                                            <Link
                                                to={
                                                    ["Student", "Lecturer"]
                                                        .includes(user.role)
                                                        ? "/bookings"
                                                        : "/approvals"
                                                }

                                                onClick={() => {

                                                    a.run(async () => {

                                                        await api(
                                                            "/notifications/" + x._id,
                                                            "PATCH",
                                                            {}
                                                        );

                                                        onRefresh();

                                                    });
                                                }}
                                            >

                                                Open bookings

                                            </Link>

                                        )}

                                    </div>

                                </div>

                            </article>

                        ))

                    ) : (

                        <Empty text="You have no notifications yet." />

                    )}

                </Loading>

            </Panel>

        </Page>

    );
}
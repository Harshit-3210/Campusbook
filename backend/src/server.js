import express from "express";
import cors from "cors";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "node:crypto";
import mongoose from "mongoose";
import nodemailer from "nodemailer";
import ExcelJS from "exceljs";
import PDFDocument from "pdfkit";
import path from "node:path";
import { fileURLToPath } from "node:url";
import fs from "node:fs";

import { connect, demo } from "./config.js";

import {
    User,
    Facility,
    Booking,
    Block,
    Audit,
    Notification,
    SavedSearch,
    Report,
    roles
} from "./models.js";

import {
    today,
    addDays,
    validDate,
    validTime,
    minutes,
    moment,
    slotError,
    bookingError
} from "./rules.js";


// Server Configuration

const app = express();
const api = express.Router();

const secret = process.env.JWT_SECRET;

const url = process.env.FRONTEND_URL || "http://localhost:5173";

const smtp = process.env.SMTP_HOST
    ? nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: Number(process.env.SMTP_PORT) === 465,
        auth: process.env.SMTP_USER
            ? {
                user: process.env.SMTP_USER,
                pass: process.env.SMTP_PASS
            }
            : undefined
    })
    : null;

app.use(cors({ origin: url }));

app.use(express.json({ limit: "9mb" }));

app.use("/api", api);


// Helper Functions

const wrap = (f) => (req, res, next) => {
    return Promise.resolve(f(req, res, next)).catch(next);
};

const fail = (msg, status = 400) => {
    throw Object.assign(new Error(msg), { status });
};

const assert = (ok, msg, status) => {
    if (!ok) {
        fail(msg, status);
    }
};

const hash = (t) => {
    return crypto
        .createHash("sha256")
        .update(t)
        .digest("hex");
};

const token = () => {
    return crypto.randomBytes(32).toString("hex");
};

const clean = (u) => ({
    id: u._id,
    name: u.name,
    email: u.email,
    nrp: u.nrp,
    role: u.role,
    department: u.department || "",
    phone: u.phone || "",
    photo: u.photo || "",
    forcePassword: u.forcePassword
});

const sign = (u) => {
    return jwt.sign(
        {
            sub: String(u._id),
            v: u.tokenVersion
        },
        secret,
        {
            expiresIn: "12h"
        }
    );
};


// Email Validation

const emailOK = (e) => {
    return (
        typeof e === "string" &&
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) &&
        (process.env.CAMPUS_DOMAINS || "its.ac.id")
            .split(",")
            .map(x => x.trim().toLowerCase())
            .includes(e.split("@")[1].toLowerCase())
    );
};


// Password Validation

const passOK = (p) => {
    return (
        typeof p === "string" &&
        p.length >= 8 &&
        p.length <= 72 &&
        /[A-Za-z]/.test(p) &&
        /\d/.test(p)
    );
};


// User Roles

const requester = [
    "Student",
    "Lecturer"
];

const admins = [
    "Facility Administrator",
    "System Administrator"
];

const scope = (u) => {
    return u.role === "Facility Administrator"
        ? { admins: u._id }
        : {};
};


// Audit Log

const audit = (actor, action, details, booking, session) => {
    return Audit.create(
        [
            {
                actor,
                action,
                details,
                booking
            }
        ],
        {
            session
        }
    );
};


// Email Service

async function mail(to, subject, message) {

    if (!smtp) {
        return false;
    }

    try {

        await smtp.sendMail({
            from: process.env.SMTP_FROM,
            to,
            subject,
            text: message
        });

        return true;

    } catch (e) {

        console.error("Email delivery failed:", e.message);

        return false;
    }
}


// Create Notification

async function notify(user, booking, message, kind, session) {

    await Notification.create(
        [
            {
                user,
                booking,
                message,
                kind
            }
        ],
        {
            session
        }
    );
}


// Deliver Pending Notifications

async function deliver() {

    if (!smtp) {
        return;
    }

    const pending = await Notification.find({
        emailStatus: "Queued"
    })
        .limit(30)
        .populate("user", "email");

    for (const n of pending) {

        if (
            n.user &&
            await mail(
                n.user.email,
                "CampusBook notification",
                n.message
            )
        ) {

            await Notification.updateOne(
                {
                    _id: n._id
                },
                {
                    $set: {
                        emailStatus: "Sent"
                    }
                }
            );
        }
    }
}


// Authentication Middleware

async function auth(req, res, next) {

    try {

        const t = jwt.verify(
            (req.headers.authorization || "")
                .replace(/^Bearer /, ""),
            secret
        );

        const u = await User.findById(t.sub);

        assert(
            u?.active && u.tokenVersion === t.v,
            "Session expired or account inactive.",
            401
        );

        req.user = u;

        if (
            u.forcePassword &&
            !["/me", "/me/password"].includes(req.path)
        ) {
            fail(
                "Change your temporary password first.",
                403
            );
        }

        next();

    } catch (e) {

        next(
            Object.assign(
                new Error(
                    e.status
                        ? e.message
                        : "Please sign in again."
                ),
                {
                    status: e.status || 401
                }
            )
        );
    }
}


// Role-Based Authorization

const allow = (...r) => (req, res, next) => {

    if (r.includes(req.user.role)) {
        return next();
    }

    return next(
        Object.assign(
            Error("You do not have access to this action."),
            {
                status: 403
            }
        )
    );
};


// MongoDB Transaction

async function transaction(fn) {

    const s = await mongoose.startSession();

    try {

        return await s.withTransaction(() => fn(s));

    } finally {

        await s.endSession();
    }
}


// Lock Facility During Booking Operation

async function lockedFacility(id, s, u) {

    const f = await Facility.findOneAndUpdate(
        {
            _id: id,
            ...(u ? scope(u) : {})
        },
        {
            $inc: {
                revision: 1
            }
        },
        {
            new: true,
            session: s
        }
    );

    assert(
        f,
        "Facility not found or not assigned.",
        404
    );

    return f;
}


// Booking Time Interval

const interval = (b) => ({
    facility: b.facility,
    date: b.date,
    start: {
        $lt: b.end
    },
    end: {
        $gt: b.start
    }
});


// Check Booking Conflicts

async function conflict(b, s, exclude) {

    const q = interval(b);

    return Boolean(
        await Booking.exists({
            ...q,
            status: "Approved",
            ...(exclude
                ? { _id: { $ne: exclude } }
                : {})
        }).session(s)

        ||

        await Block.exists(q).session(s)
    );
}


// Populate Booking Details

const populate = (q) => {

    return q
        .populate(
            "facility",
            "name building capacity type"
        )
        .populate(
            "user",
            "name email nrp role"
        );
};


// Booking Request Data

function data(b) {

    return {
        facility: b.facility,
        date: b.date,
        start: b.start,
        end: b.end,
        attendees: Number(b.attendees),
        purpose: String(b.purpose || "").trim(),
        needs: String(b.needs || ""),
        document: b.document || undefined
    };
}


// Supporting Document Validation

function docOK(d) {

    return (
        !d ||
        (
            typeof d.name === "string" &&
            typeof d.data === "string" &&
            /^data:(application\/pdf|image\/(png|jpeg));base64,[A-Za-z0-9+/=]+$/
                .test(d.data) &&
            d.data.length <= 7_000_000
        )
    );
}


// Create User Account

async function createUser(b, by) {

    assert(
        String(b.name || "").trim() &&
        String(b.nrp || "").trim() &&
        emailOK(b.email),
        "Name, NRP/NIP and campus email are required."
    );

    assert(
        passOK(b.password),
        "Password needs 8–72 characters, a letter and a number."
    );

    assert(
        (by ? roles : requester).includes(b.role),
        "Invalid role."
    );

    const v = token();

    const active = Boolean(by || demo);

    const u = await User.create({
        name: b.name,
        email: b.email,
        nrp: b.nrp,
        role: b.role,
        passwordHash: await bcrypt.hash(b.password, 12),
        active,
        forcePassword: Boolean(by),
        verifyHash: active ? undefined : hash(v),
        verifyUntil: active
            ? undefined
            : new Date(Date.now() + 86400000)
    });

    await audit(
        by?._id || u._id,
        "Account created",
        u.email
    );

    if (!active) {

        await mail(
            u.email,
            "Verify CampusBook",
            `${url}/verify?token=${v}`
        );
    }

    if (by) {

        await mail(
            u.email,
            "CampusBook account",
            `Temporary password: ${b.password}. Change it after signing in.`
        );
    }

    return u;
}


// Health Check API

api.get("/health", (q, r) => {

    r.json({
        ok: true,
        database: mongoose.connection.readyState === 1,
        demo
    });
});


// UC-01: Register Account

api.post("/auth/register", wrap(async (q, r) => {

    const u = await createUser(q.body);

    r.status(201).json({
        message: u.active
            ? "Account created. You can sign in."
            : "Account created. Check campus email or request another verification link."
    });
}));


// UC-02: Login

api.post("/auth/login", wrap(async (q, r) => {

    const identifier = String(
        q.body.identifier || ""
    ).trim();

    const u = await User.findOne({
        $or: [
            {
                email: identifier.toLowerCase()
            },
            {
                nrp: identifier
            }
        ]
    }).select("+passwordHash");

    assert(
        u &&
        typeof q.body.password === "string" &&
        await bcrypt.compare(
            q.body.password,
            u.passwordHash
        ),
        "Invalid credentials.",
        401
    );

    assert(
        u.active,
        "Account inactive. Verify your email or contact the administrator.",
        403
    );

    r.json({
        token: sign(u),
        user: clean(u)
    });
}));


// Verify Email Address

api.post("/auth/verify", wrap(async (q, r) => {

    const u = await User.findOneAndUpdate(
        {
            verifyHash: hash(String(q.body.token || "")),
            verifyUntil: {
                $gt: new Date()
            },
            active: false
        },
        {
            $set: {
                active: true
            },
            $unset: {
                verifyHash: 1,
                verifyUntil: 1
            }
        },
        {
            new: true
        }
    );

    assert(
        u,
        "Invalid or expired verification link."
    );

    await audit(
        u._id,
        "Account activated",
        u.email
    );

    r.json({
        message: "Account verified. Sign in."
    });
}));


// Resend Verification Email

api.post("/auth/resend", wrap(async (q, r) => {

    const u = await User.findOne({
        email: String(q.body.email || "").toLowerCase(),
        active: false
    });

    if (u) {

        const v = token();

        await User.updateOne(
            {
                _id: u._id
            },
            {
                $set: {
                    verifyHash: hash(v),
                    verifyUntil: new Date(
                        Date.now() + 86400000
                    )
                }
            }
        );

        await mail(
            u.email,
            "Verify CampusBook",
            `${url}/verify?token=${v}`
        );
    }

    r.json({
        message: "If an inactive account exists, a verification link will be sent."
    });
}));


// Forgot Password

api.post("/auth/forgot", wrap(async (q, r) => {

    const u = await User.findOne({
        email: String(q.body.email || "").toLowerCase(),
        active: true
    });

    let demoLink;

    if (u) {

        const v = token();

        await User.updateOne(
            {
                _id: u._id
            },
            {
                $set: {
                    resetHash: hash(v),
                    resetUntil: new Date(
                        Date.now() + 3600000
                    )
                }
            }
        );

        const link = `${url}/reset?token=${v}`;

        await mail(
            u.email,
            "Reset CampusBook password",
            link
        );

        if (demo) {
            demoLink = link;
        }
    }

    r.json({
        message: "If an active account exists, a reset link will be sent.",
        ...(demoLink ? { demoLink } : {})
    });
}));


// Reset Password

api.post("/auth/reset", wrap(async (q, r) => {

    assert(
        passOK(q.body.password),
        "Use a stronger password."
    );

    const u = await User.findOneAndUpdate(
        {
            active: true,
            resetHash: hash(String(q.body.token || "")),
            resetUntil: {
                $gt: new Date()
            }
        },
        {
            $set: {
                passwordHash: await bcrypt.hash(
                    q.body.password,
                    12
                ),
                forcePassword: false
            },
            $inc: {
                tokenVersion: 1
            },
            $unset: {
                resetHash: 1,
                resetUntil: 1
            }
        },
        {
            new: true
        }
    );

    assert(
        u,
        "Invalid or expired reset link."
    );

    await audit(
        u._id,
        "Password reset",
        ""
    );

    r.json({
        message: "Password updated."
    });
}));


// Protect All Routes Below

api.use(auth);


// UC-03: View User Profile

api.get("/me", (q, r) => {

    r.json(clean(q.user));
});


// Update User Profile

api.patch("/me", wrap(async (q, r) => {

    const {
        name,
        department,
        phone,
        photo
    } = q.body;

    assert(
        String(name || "").trim(),
        "Name required."
    );

    assert(
        !photo ||
        /^data:image\/(png|jpeg);base64,/.test(photo) &&
        photo.length < 3_000_000 ||
        /^https?:\/\//.test(photo),
        "Invalid photo."
    );

    q.user.set({
        name,
        department,
        phone,
        photo
    });

    await q.user.save();

    await audit(
        q.user._id,
        "Profile updated",
        ""
    );

    r.json(clean(q.user));
}));


// Change Password

api.post("/me/password", wrap(async (q, r) => {

    const u = await User.findById(
        q.user._id
    ).select("+passwordHash");

    assert(
        typeof q.body.current === "string" &&
        await bcrypt.compare(
            q.body.current,
            u.passwordHash
        ),
        "Current password incorrect."
    );

    assert(
        passOK(q.body.password) &&
        q.body.password !== q.body.current,
        "Use a different strong password."
    );

    u.passwordHash = await bcrypt.hash(
        q.body.password,
        12
    );

    u.tokenVersion++;

    u.forcePassword = false;

    await u.save();

    await audit(
        u._id,
        "Password changed",
        ""
    );

    await mail(
        u.email,
        "Password changed",
        "Your CampusBook password was changed."
    );

    r.json({
        token: sign(u),
        user: clean(u)
    });
}));


// UC-04: Search Facilities

api.get("/facilities", wrap(async (q, r) => {

    const a = q.query;

    const filter = {
        ...(
            admins.includes(q.user.role) &&
            a.manage === "true"
                ? scope(q.user)
                : {}
        ),

        ...(
            a.manage === "true" &&
            admins.includes(q.user.role)
                ? {}
                : {
                    status: {
                        $ne: "Inactive"
                    }
                }
        )
    };

    let rows = await Facility.find(filter)
        .sort("name")
        .lean();

    const s = String(
        a.search || ""
    ).toLowerCase();

    rows = rows.filter(f =>

        (
            !s ||
            `${f.name} ${f.building} ${f.type}`
                .toLowerCase()
                .includes(s)
        )

        &&

        (
            !a.type ||
            f.type === a.type
        )

        &&

        (
            !a.capacity ||
            f.capacity >= Number(a.capacity)
        )

        &&

        (
            !a.equipment ||
            f.equipment.join(" ")
                .toLowerCase()
                .includes(
                    String(a.equipment).toLowerCase()
                )
        )
    );

    if (a.date || a.start || a.end) {

        assert(
            validDate(a.date) &&
            validTime(a.start) &&
            validTime(a.end) &&
            a.start < a.end &&
            a.date >= today(),
            "Provide valid search date and times."
        );

        rows = await Promise.all(

            rows.map(async (f) => {

                const b = {
                    facility: f._id,
                    date: a.date,
                    start: a.start,
                    end: a.end
                };

                const booked =
                    f.status !== "Available" ||
                    a.date > addDays(
                        today(),
                        f.bookingWindow
                    ) ||
                    a.start < f.openTime ||
                    a.end > f.closeTime ||
                    await conflict(b, null);

                const pending =
                    !booked &&
                    await Booking.exists({
                        ...interval(b),
                        status: "Pending"
                    });

                return {
                    ...f,
                    slotStatus: booked
                        ? "Booked"
                        : pending
                            ? "Pending"
                            : "Free"
                };
            })
        );
    }

    r.json(rows);
}));


// UC-05: View Facility Availability

api.get("/facilities/:id", wrap(async (q, r) => {

    const f = await Facility.findById(q.params.id);

    assert(
        f && f.status !== "Inactive",
        "Facility not found.",
        404
    );

    const start = q.query.week || today();

    assert(
        validDate(start),
        "Invalid date."
    );

    const filter = {
        facility: f._id,
        date: {
            $gte: start,
            $lte: addDays(start, 6)
        }
    };

    const [bookings, blocks] = await Promise.all([

        Booking.find({
            ...filter,
            status: {
                $in: ["Pending", "Approved"]
            }
        }).select("date start end status -_id"),

        Block.find(filter)
            .select("date start end -_id")

    ]);

    r.json({
        facility: f,
        slots: [
            ...bookings.map(b => b.toObject()),

            ...blocks.map(b => ({
                ...b.toObject(),
                status: "Booked"
            }))
        ]
    });
}));


// View Saved Searches

api.get("/saved-searches", wrap(async (q, r) => {

    const searches = await SavedSearch.find({
        user: q.user._id
    }).sort("-createdAt");

    r.json(searches);
}));


// Insert Saved Search

api.post("/saved-searches", wrap(async (q, r) => {

    assert(
        String(q.body.name || "").trim(),
        "Search name required."
    );

    const search = await SavedSearch.create({
        user: q.user._id,
        name: q.body.name,
        filters: q.body.filters || {}
    });

    r.status(201).json(search);
}));


// Delete Saved Search

api.delete("/saved-searches/:id", wrap(async (q, r) => {

    await SavedSearch.deleteOne({
        _id: q.params.id,
        user: q.user._id
    });

    r.json({
        ok: true
    });
}));


// UC-06: Submit Booking Request

api.post(
    "/bookings",
    allow(...requester),
    wrap(async (q, r) => {

        const b = data(q.body);

        assert(
            docOK(b.document),
            "Supporting file must be PDF, PNG or JPEG under 5 MB."
        );

        const repeat = q.body.repeatUntil;

        assert(
            !repeat ||
            (
                q.user.role === "Lecturer" &&
                validDate(repeat) &&
                validDate(b.date) &&
                repeat >= b.date
            ),
            "Only lecturers can create valid recurring bookings."
        );

        const result = await transaction(async (s) => {

            const f = await lockedFacility(
                b.facility,
                s
            );

            assert(
                !bookingError(b, f),
                bookingError(b, f)
            );

            if (repeat) {

                assert(
                    repeat <= addDays(
                        today(),
                        f.bookingWindow
                    ),
                    "Repeat exceeds booking window."
                );
            }

            const dates = [b.date];

            if (repeat) {

                for (
                    let d = addDays(b.date, 7);
                    d <= repeat;
                    d = addDays(d, 7)
                ) {
                    dates.push(d);
                }
            }

            const saved = [];
            const skipped = [];

            const series = repeat
                ? token()
                : undefined;

            for (const date of dates) {

                const v = {
                    ...b,
                    date
                };

                const error = bookingError(v, f);

                const dupe = await Booking.exists({
                    ...interval(v),
                    user: q.user._id,
                    status: "Pending"
                }).session(s);

                if (
                    error ||
                    dupe ||
                    await conflict(v, s)
                ) {

                    if (repeat) {

                        skipped.push(date);

                        continue;
                    }

                    fail(
                        error ||
                        "This slot overlaps a booking, block or your pending request.",
                        409
                    );
                }

                const [item] = await Booking.create(
                    [
                        {
                            ...v,
                            user: q.user._id,
                            status: f.approvalRequired
                                ? "Pending"
                                : "Approved",
                            series
                        }
                    ],
                    {
                        session: s
                    }
                );

                saved.push(item);

                await audit(
                    q.user._id,
                    item.status,
                    "Booking submitted",
                    item._id,
                    s
                );

                await notify(
                    q.user._id,
                    item._id,
                    `${f.name}: booking ${item.status.toLowerCase()} for ${date}.`,
                    "Booking",
                    s
                );

                for (const id of f.admins) {

                    await notify(
                        id,
                        item._id,
                        `New ${item.status.toLowerCase()} booking for ${f.name} on ${date}.`,
                        "Booking",
                        s
                    );
                }
            }

            assert(
                saved.length,
                "No available dates in the requested series.",
                409
            );

            return {
                saved,
                skipped
            };
        });

        r.status(201).json(result);
    })
);


// UC-07: View My Bookings

api.get(
    "/bookings/mine",
    allow(...requester),
    wrap(async (q, r) => {

        const bookings = await populate(
            Booking.find({
                user: q.user._id,

                ...(q.query.status
                    ? { status: q.query.status }
                    : {})
            })
        ).sort("-createdAt");

        r.json(bookings);
    })
);


// Edit Pending Booking

api.patch(
    "/bookings/:id",
    allow(...requester),
    wrap(async (q, r) => {

        const item = await transaction(async (s) => {

            const b = await Booking.findOne({
                _id: q.params.id,
                user: q.user._id
            }).session(s);

            assert(
                b && b.status === "Pending",
                "Only pending bookings can be edited.",
                409
            );

            const v = data({
                ...b.toObject(),
                ...q.body,
                facility: String(b.facility)
            });

            const f = await lockedFacility(
                b.facility,
                s
            );

            assert(
                !bookingError(v, f),
                bookingError(v, f)
            );

            assert(
                docOK(v.document),
                "Invalid attachment."
            );

            assert(
                !await conflict(v, s, b._id),
                "Slot conflicts with another booking.",
                409
            );

            assert(
                !await Booking.exists({
                    ...interval(v),
                    user: q.user._id,
                    status: "Pending",
                    _id: {
                        $ne: b._id
                    }
                }).session(s),
                "Duplicate pending request.",
                409
            );

            b.set(v);

            await b.save({
                session: s
            });

            await audit(
                q.user._id,
                "Booking edited",
                "",
                b._id,
                s
            );

            return b;
        });

        r.json(item);
    })
);


// Cancel Booking

api.post(
    "/bookings/:id/cancel",
    allow(...requester),
    wrap(async (q, r) => {

        await transaction(async (s) => {

            const b = await Booking.findOne({
                _id: q.params.id,
                user: q.user._id
            }).session(s);

            assert(
                b &&
                ["Pending", "Approved"].includes(b.status) &&
                moment(b.date, b.start) > new Date(),
                "Booking cannot be cancelled.",
                409
            );

            const f = await lockedFacility(
                b.facility,
                s
            );

            b.status = "Cancelled";

            await b.save({
                session: s
            });

            await audit(
                q.user._id,
                "Cancelled",
                "Requester cancelled",
                b._id,
                s
            );

            await notify(
                q.user._id,
                b._id,
                "Your booking was cancelled.",
                "Booking",
                s
            );

            for (const id of f.admins) {

                await notify(
                    id,
                    b._id,
                    `Booking for ${f.name} cancelled.`,
                    "Booking",
                    s
                );
            }
        });

        r.json({
            ok: true
        });
    })
);


// UC-08: View Approval Queue

api.get(
    "/approvals",
    allow(...admins),
    wrap(async (q, r) => {

        const ids = await Facility.find(
            scope(q.user)
        ).distinct("_id");

        const list = await populate(
            Booking.find({
                facility: {
                    $in: ids
                },
                status: q.query.status || "Pending"
            })
        )
            .sort("createdAt")
            .lean();

        const result = await Promise.all(

            list.map(async (b) => ({
                ...b,
                conflict: await conflict(
                    {
                        ...b,
                        facility: b.facility._id
                    },
                    null,
                    b._id
                )
            }))
        );

        r.json(result);
    })
);


// Approve or Reject Booking Request

api.post(
    "/approvals/:id",
    allow(...admins),
    wrap(async (q, r) => {

        const {
            decision,
            reason,
            alternative
        } = q.body;

        assert(
            ["Approved", "Rejected"].includes(decision),
            "Choose a decision."
        );

        assert(
            decision !== "Rejected" ||
            String(reason || "").trim(),
            "Rejection reason is required."
        );

        const b = await transaction(async (s) => {

            const b = await Booking.findById(
                q.params.id
            ).session(s);

            assert(
                b?.status === "Pending",
                "Request is no longer pending.",
                409
            );

            const f = await lockedFacility(
                b.facility,
                s,
                q.user
            );

            if (decision === "Approved") {

                assert(
                    !bookingError(b, f),
                    bookingError(b, f)
                );

                assert(
                    !await conflict(b, s, b._id),
                    "Cannot approve an overlapping booking.",
                    409
                );
            }

            b.set({
                status: decision,
                reason,
                alternative,
                decisionBy: q.user._id
            });

            await b.save({
                session: s
            });

            await audit(
                q.user._id,
                decision,
                reason || "Booking approved",
                b._id,
                s
            );

            await notify(
                b.user,
                b._id,
                `Booking ${decision.toLowerCase()} for ${f.name}. ${reason || ""} ${alternative || ""}`,
                "Decision",
                s
            );

            return b;
        });

        r.json(b);
    })
);


// UC-09: Facility Data Validation

function facilityData(b) {

    const v = {
        name: String(b.name || "").trim(),

        building: String(b.building || "").trim(),

        location: b.location,

        type: b.type,

        capacity: Number(b.capacity),

        equipment: Array.isArray(b.equipment)
            ? b.equipment
            : String(b.equipment || "")
                .split(",")
                .map(x => x.trim())
                .filter(Boolean),

        rules: b.rules,

        photo: b.photo,

        approvalRequired: b.approvalRequired !== false,

        maxDuration: Number(b.maxDuration || 4),

        bookingWindow: Number(b.bookingWindow || 30),

        openTime: b.openTime || "08:00",

        closeTime: b.closeTime || "18:00",

        status: b.status || "Available"
    };

    assert(
        !v.photo ||
        typeof v.photo === "string" &&
        (
            /^https?:\/\//.test(v.photo) ||
            /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/
                .test(v.photo) &&
            v.photo.length <= 7_000_000
        ),
        "Photo must be a valid image URL or PNG/JPEG under 5 MB."
    );

    assert(
        v.name &&
        v.building &&
        Number.isInteger(v.capacity) &&
        v.capacity > 0 &&
        validTime(v.openTime) &&
        validTime(v.closeTime) &&
        v.openTime < v.closeTime,
        "Invalid facility details."
    );

    return v;
}


// Insert New Facility

api.post(
    "/facilities",
    allow(...admins),
    wrap(async (q, r) => {

        const f = await Facility.create({
            ...facilityData(q.body),

            status: "Available",

            admins: q.user.role === "Facility Administrator"
                ? [q.user._id]
                : []
        });

        await audit(
            q.user._id,
            "Facility created",
            f.name
        );

        r.status(201).json(f);
    })
);


// Update Facility

api.patch(
    "/facilities/:id",
    allow(...admins),
    wrap(async (q, r) => {

        const f = await transaction(async (s) => {

            const f = await lockedFacility(
                q.params.id,
                s,
                q.user
            );

            const v = facilityData({
                ...f.toObject(),
                ...q.body
            });

            const future = (

                await Booking.find({
                    facility: f._id,
                    status: "Approved",
                    date: {
                        $gte: today()
                    }
                }).session(s)

            ).filter(
                b => moment(b.date, b.end) > new Date()
            );

            assert(
                v.status !== "Inactive" ||
                !future.length,
                "Future approved bookings prevent deactivation."
            );

            assert(
                !future.some(
                    b => b.attendees > v.capacity
                ),
                "Capacity below an approved booking."
            );

            assert(
                v.status !== "Maintenance" ||
                f.status === "Maintenance" ||
                !future.length ||
                q.body.confirmMaintenance,
                "Future bookings exist; confirm maintenance."
            );

            f.set(v);

            await f.save({
                session: s
            });

            await audit(
                q.user._id,
                "Facility updated",
                f.name,
                undefined,
                s
            );

            return f;
        });

        r.json(f);
    })
);


// View Blocked Time Slots

api.get(
    "/blocks",
    allow(...admins),
    wrap(async (q, r) => {

        const ids = await Facility.find(
            scope(q.user)
        ).distinct("_id");

        const blocks = await Block.find({
            facility: {
                $in: ids
            }
        })
            .populate("facility", "name")
            .sort("date start");

        r.json(blocks);
    })
);


// Create Blocked Time Slot

api.post(
    "/blocks",
    allow(...admins),
    wrap(async (q, r) => {

        const b = q.body;

        assert(
            !slotError(b.date, b.start, b.end),
            slotError(b.date, b.start, b.end)
        );

        assert(
            String(b.reason || "").trim(),
            "Reason required."
        );

        const item = await transaction(async (s) => {

            const facility = await lockedFacility(
                b.facility,
                s,
                q.user
            );

            assert(
                b.start >= facility.openTime &&
                b.end <= facility.closeTime,
                "Block must be inside facility opening hours."
            );

            assert(
                !await conflict(b, s),
                "Time overlaps an approved booking or block.",
                409
            );

            const [v] = await Block.create(
                [
                    {
                        facility: b.facility,
                        date: b.date,
                        start: b.start,
                        end: b.end,
                        reason: b.reason
                    }
                ],
                {
                    session: s
                }
            );

            await audit(
                q.user._id,
                "Blocked slot created",
                b.reason,
                undefined,
                s
            );

            return v;
        });

        r.status(201).json(item);
    })
);


// Remove Blocked Time Slot

api.delete(
    "/blocks/:id",
    allow(...admins),
    wrap(async (q, r) => {

        await transaction(async (s) => {

            const b = await Block.findById(
                q.params.id
            ).session(s);

            assert(
                b,
                "Block not found.",
                404
            );

            await lockedFacility(
                b.facility,
                s,
                q.user
            );

            await b.deleteOne({
                session: s
            });

            await audit(
                q.user._id,
                "Block removed",
                b.reason,
                undefined,
                s
            );
        });

        r.json({
            ok: true
        });
    })
);


// UC-10: View User Accounts

api.get(
    "/users",
    allow("System Administrator"),
    wrap(async (q, r) => {

        const users = await User.find()
            .select("name email nrp role active createdAt")
            .sort("name");

        r.json(users);
    })
);


// Create User Account by Administrator

api.post(
    "/users",
    allow("System Administrator"),
    wrap(async (q, r) => {

        const user = await createUser(
            q.body,
            q.user
        );

        r.status(201).json(
            clean(user)
        );
    })
);


// Update User Role and Account Status

api.patch(
    "/users/:id",
    allow("System Administrator"),
    wrap(async (q, r) => {

        assert(
            String(q.user._id) !== q.params.id,
            "Cannot change your own access."
        );

        const u = await User.findById(q.params.id);

        assert(
            u,
            "User not found.",
            404
        );

        if (q.body.role) {

            assert(
                roles.includes(q.body.role),
                "Invalid role."
            );

            u.role = q.body.role;
        }

        if (typeof q.body.active === "boolean") {

            u.active = q.body.active;
        }

        u.tokenVersion++;

        await u.save();

        if (u.role !== "Facility Administrator") {

            await Facility.updateMany(
                {
                    admins: u._id
                },
                {
                    $pull: {
                        admins: u._id
                    }
                }
            );
        }

        await audit(
            q.user._id,
            "User access changed",
            u.email
        );

        r.json(clean(u));
    })
);


// Assign Facilities to Administrator

api.post(
    "/users/:id/assign",
    allow("System Administrator"),
    wrap(async (q, r) => {

        const u = await User.findById(q.params.id);

        assert(
            u?.role === "Facility Administrator",
            "Select a facility administrator."
        );

        const ids = q.body.facilities;

        assert(
            Array.isArray(ids) &&
            await Facility.countDocuments({
                _id: {
                    $in: ids
                }
            }) === ids.length,
            "Invalid facilities."
        );

        await Facility.updateMany(
            {
                admins: u._id
            },
            {
                $pull: {
                    admins: u._id
                }
            }
        );

        await Facility.updateMany(
            {
                _id: {
                    $in: ids
                }
            },
            {
                $addToSet: {
                    admins: u._id
                }
            }
        );

        await audit(
            q.user._id,
            "Facilities assigned",
            u.email
        );

        r.json({
            ok: true
        });
    })
);


// View Audit Logs

api.get(
    "/audit",
    allow("System Administrator"),
    wrap(async (q, r) => {

        const filter = {};

        if (q.query.from || q.query.to) {

            filter.createdAt = {};

            if (q.query.from) {

                filter.createdAt.$gte = moment(
                    q.query.from,
                    "00:00"
                );
            }

            if (q.query.to) {

                filter.createdAt.$lt = moment(
                    addDays(q.query.to, 1),
                    "00:00"
                );
            }
        }

        const logs = await Audit.find(filter)
            .populate("actor", "name email")
            .sort("-createdAt")
            .limit(500);

        r.json(logs);
    })
);


// UC-11: View Notifications

api.get("/notifications", wrap(async (q, r) => {

    const notifications = await Notification.find({
        user: q.user._id
    }).sort("-createdAt");

    r.json(notifications);
}));


// Mark Notification as Read

api.patch("/notifications/:id", wrap(async (q, r) => {

    await Notification.updateOne(
        {
            _id: q.params.id,
            user: q.user._id
        },
        {
            $set: {
                read: true
            }
        }
    );

    r.json({
        ok: true
    });
}));


// Mark All Notifications as Read

api.post(
    "/notifications/read-all",
    wrap(async (q, r) => {

        await Notification.updateMany(
            {
                user: q.user._id
            },
            {
                $set: {
                    read: true
                }
            }
        );

        r.json({
            ok: true
        });
    })
);


// UC-12: Generate Usage Report

async function report(q, b) {

    const {
        from,
        to,
        facilities
    } = b;

    assert(
        validDate(from) &&
        validDate(to) &&
        from <= to &&
        to <= addDays(from, 365),
        "Choose a valid period of at most 12 months."
    );

    assert(
        Array.isArray(facilities) &&
        facilities.length,
        "Select facilities."
    );

    const f = await Facility.find({
        ...scope(q.user),
        _id: {
            $in: facilities
        }
    });

    assert(
        f.length === facilities.length,
        "Facility not authorised."
    );

    const filter = {
        facility: {
            $in: facilities
        },
        date: {
            $gte: from,
            $lte: to
        }
    };

    const [bookings, blocks] = await Promise.all([
        Booking.find(filter).lean(),
        Block.find(filter).lean()
    ]);

    const days = Math.round(
        (Date.parse(to) - Date.parse(from)) / 86400000
    ) + 1;

    const peaks = Array.from(
        {
            length: 24
        },
        (_, hour) => ({
            hour,
            hours: 0
        })
    );

    const rows = f.map(x => {

        const list = bookings.filter(
            y => String(y.facility) === String(x._id)
        );

        const approved = list.filter(
            y => y.status === "Approved"
        );

        const rejected = list.filter(
            y => y.status === "Rejected"
        ).length;

        let used = 0;

        for (const y of approved) {

            used += (
                minutes(y.end) - minutes(y.start)
            ) / 60;

            for (const p of peaks) {

                p.hours += Math.max(
                    0,
                    Math.min(
                        minutes(y.end),
                        (p.hour + 1) * 60
                    ) -
                    Math.max(
                        minutes(y.start),
                        p.hour * 60
                    )
                ) / 60;
            }
        }

        const blocked = blocks

            .filter(
                y => String(y.facility) === String(x._id)
            )

            .reduce(
                (sum, y) => sum + Math.max(
                    0,
                    Math.min(
                        minutes(x.closeTime),
                        minutes(y.end)
                    ) -
                    Math.max(
                        minutes(x.openTime),
                        minutes(y.start)
                    )
                ) / 60,
                0
            );

        const available = Math.max(
            0,
            days * (
                minutes(x.closeTime) -
                minutes(x.openTime)
            ) / 60 - blocked
        );

        return {
            name: x.name,

            status: x.status,

            total: list.length,

            approved: approved.length,

            rejected,

            cancelled: list.filter(
                y => y.status === "Cancelled"
            ).length,

            pending: list.filter(
                y => y.status === "Pending"
            ).length,

            used,

            available,

            approval: approved.length + rejected
                ? approved.length /
                    (approved.length + rejected) * 100
                : null,

            utilization: available
                ? used / available * 100
                : null
        };
    });

    const totals = rows.reduce(
        (a, x) => {

            for (const k of [
                "total",
                "approved",
                "rejected",
                "cancelled",
                "pending",
                "used",
                "available"
            ]) {

                a[k] += x[k];
            }

            return a;
        },
        {
            total: 0,
            approved: 0,
            rejected: 0,
            cancelled: 0,
            pending: 0,
            used: 0,
            available: 0
        }
    );

    totals.approval = totals.approved + totals.rejected
        ? totals.approved /
            (totals.approved + totals.rejected) * 100
        : null;

    totals.utilization = totals.available
        ? totals.used / totals.available * 100
        : null;

    return {
        from,
        to,
        rows,
        totals,
        peaks,
        generatedAt: new Date().toISOString()
    };
}


// Generate Report API

api.post(
    "/reports/generate",
    allow(...admins),
    wrap(async (q, r) => {

        const result = await report(q, q.body);

        r.json(result);
    })
);


// View Saved Reports

api.get(
    "/reports",
    allow(...admins),
    wrap(async (q, r) => {

        const reports = await Report.find({
            user: q.user._id
        }).sort("-createdAt");

        r.json(reports);
    })
);


// Save Report into MongoDB

api.post(
    "/reports",
    allow(...admins),
    wrap(async (q, r) => {

        assert(
            String(q.body.name || "").trim(),
            "Report name required."
        );

        const result = await report(q, q.body);

        const savedReport = await Report.create({
            user: q.user._id,
            name: q.body.name,
            filters: {
                from: q.body.from,
                to: q.body.to,
                facilities: q.body.facilities
            },
            result
        });

        r.status(201).json(savedReport);
    })
);


// Export Reports as PDF or Excel

api.get(
    "/reports/:id/export/:format",
    allow(...admins),
    wrap(async (q, r) => {

        const record = await Report.findOne({
            _id: q.params.id,
            user: q.user._id
        });

        assert(
            record,
            "Saved report not found.",
            404
        );

        assert(
            await Facility.countDocuments({
                ...scope(q.user),
                _id: {
                    $in: record.filters.facilities
                }
            }) === record.filters.facilities.length,
            "Report no longer authorised.",
            403
        );

        const d = record.result;

        const percent = (n) => {
            return n == null
                ? "N/A"
                : `${n.toFixed(1)}%`;
        };

        const headings = [
            "Facility",
            "Total",
            "Approved",
            "Rejected",
            "Cancelled",
            "Pending",
            "Approval",
            "Utilization"
        ];

        const rows = d.rows.map(x => [
            x.name,
            x.total,
            x.approved,
            x.rejected,
            x.cancelled,
            x.pending,
            percent(x.approval),
            percent(x.utilization)
        ]);

        rows.push([
            "TOTAL",
            d.totals.total,
            d.totals.approved,
            d.totals.rejected,
            d.totals.cancelled,
            d.totals.pending,
            percent(d.totals.approval),
            percent(d.totals.utilization)
        ]);


        // Excel Export

        if (q.params.format === "xlsx") {

            const w = new ExcelJS.Workbook();

            const sh = w.addWorksheet("Usage");

            sh.addRow([
                `CampusBook | ${d.from} to ${d.to}`
            ]);

            sh.addRow(headings);

            rows.forEach(x => sh.addRow(x));

            sh.columns.forEach(
                (c, i) => c.width = i === 0 ? 30 : 15
            );

            sh.getRow(2).font = {
                bold: true
            };

            const peak = w.addWorksheet("Peak hours");

            peak.addRow([
                "Hour",
                "Approved hours"
            ]);

            d.peaks.forEach(
                x => peak.addRow([
                    x.hour,
                    x.hours
                ])
            );

            r.attachment("campusbook-report.xlsx");

            await w.xlsx.write(r);

            r.end();

        }


        // PDF Export

        else if (q.params.format === "pdf") {

            r.attachment("campusbook-report.pdf");

            const doc = new PDFDocument({
                margin: 40,
                size: "A4",
                layout: "landscape"
            });

            doc.pipe(r);

            doc.fontSize(22)
                .text("CampusBook — Usage Report");

            doc.fontSize(12)
                .text(
                    `${d.from} to ${d.to} | Generated ${d.generatedAt}`
                );

            doc.moveDown();

            doc.fontSize(10)
                .text(headings.join("     |     "));

            rows.forEach(
                x => doc.text(x.join("     |     "))
            );

            doc.moveDown()
                .fontSize(14)
                .text("Peak usage hours");

            doc.fontSize(10);

            d.peaks

                .filter(x => x.hours > 0)

                .forEach(
                    x => doc.text(
                        `${x.hour}:00  |  ${x.hours.toFixed(2)} booked hours`
                    )
                );

            doc.end();

        } else {

            fail("Unsupported format.");
        }
    })
);


// Serve Frontend Production Build

const dist = fileURLToPath(
    new URL(
        "../../frontend/dist/",
        import.meta.url
    )
);

if (fs.existsSync(dist)) {

    app.use(express.static(dist));

    app.get("*", (q, r) => {

        r.sendFile(
            path.join(dist, "index.html")
        );
    });
}


// Global Error Handling Middleware

app.use((e, q, r, next) => {

    if (r.headersSent) {
        return next(e);
    }

    const status = e.status ||

        (
            e.code === 11000
                ? 409
                : ["ValidationError", "CastError"].includes(e.name)
                    ? 400
                    : 500
        );

    if (status === 500) {

        console.error(e);
    }

    r.status(status).json({

        message: e.code === 11000

            ? "A record with these details already exists."

            : status === 500

                ? "Server error. Check backend logs."

                : e.message
    });
});


// Booking Reminder Service

async function reminders() {

    const now = new Date();

    const soon = new Date(+now + 3600000);

    const rows = await Booking.find({

        status: "Approved",

        reminded: false,

        date: {
            $in: [
                today(),
                addDays(today(), 1)
            ]
        }

    }).populate("facility", "name");

    for (const b of rows) {

        const start = moment(
            b.date,
            b.start
        );

        if (start > now && start <= soon) {

            await transaction(async (s) => {

                const found = await Booking.findOneAndUpdate(
                    {
                        _id: b._id,
                        reminded: false,
                        status: "Approved"
                    },
                    {
                        $set: {
                            reminded: true
                        }
                    },
                    {
                        session: s
                    }
                );

                if (found) {

                    await notify(
                        b.user,
                        b._id,
                        `Reminder: ${b.facility.name} starts at ${b.start}.`,
                        "Reminder",
                        s
                    );
                }
            });
        }
    }

    await deliver();
}


// Connect MongoDB and Start Server

try {

    assert(
        secret?.length >= 32,
        "JWT_SECRET needs at least 32 characters."
    );

    await connect();

    await Promise.all([
        User.init(),
        Facility.init(),
        Booking.init()
    ]);

    app.listen(
        Number(process.env.PORT || 8000),
        () => {

            console.log(
                "CampusBook API running on port " +
                (process.env.PORT || 8000)
            );
        }
    );

    let busy = false;

    setInterval(async () => {

        if (busy) {
            return;
        }

        busy = true;

        try {

            await reminders();

        } catch (e) {

            console.error(
                "Reminder job:",
                e.message
            );

        } finally {

            busy = false;
        }

    }, 60000);

} catch (e) {

    console.error(e.message);

    process.exit(1);
}
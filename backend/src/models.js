import mongoose from "mongoose";

const { Schema, model } = mongoose;

const ref = (name, required = true) => ({
    type: Schema.Types.ObjectId,
    ref: name,
    required
});

const opts = {
    timestamps: true
};

export const roles = [
    "Student",
    "Lecturer",
    "Facility Administrator",
    "System Administrator"
];


// User Schema

const userSchema = new Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true
        },

        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true
        },

        nrp: {
            type: String,
            required: true,
            unique: true,
            trim: true
        },

        role: {
            type: String,
            enum: roles,
            required: true
        },

        passwordHash: {
            type: String,
            required: true,
            select: false
        },

        active: {
            type: Boolean,
            default: false
        },

        department: String,

        phone: String,

        photo: String,

        tokenVersion: {
            type: Number,
            default: 0
        },

        verifyHash: {
            type: String,
            select: false
        },

        verifyUntil: Date,

        resetHash: {
            type: String,
            select: false
        },

        resetUntil: Date,

        forcePassword: {
            type: Boolean,
            default: false
        }
    },
    opts
);

export const User = model("User", userSchema);


// Facility Schema

const facilitySchema = new Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true
        },

        building: {
            type: String,
            required: true,
            trim: true
        },

        location: String,

        type: {
            type: String,
            enum: [
                "Classroom",
                "Laboratory",
                "Hall",
                "Meeting room"
            ],
            required: true
        },

        capacity: {
            type: Number,
            required: true,
            min: 1
        },

        equipment: [String],

        rules: String,

        photo: String,

        approvalRequired: {
            type: Boolean,
            default: true
        },

        status: {
            type: String,
            enum: [
                "Available",
                "Maintenance",
                "Inactive"
            ],
            default: "Available"
        },

        maxDuration: {
            type: Number,
            default: 4,
            min: 1,
            max: 12
        },

        bookingWindow: {
            type: Number,
            default: 30,
            min: 1,
            max: 365
        },

        openTime: {
            type: String,
            default: "08:00"
        },

        closeTime: {
            type: String,
            default: "18:00"
        },

        admins: [
            ref("User", false)
        ],

        revision: {
            type: Number,
            default: 0
        }
    },
    opts
);

facilitySchema.index(
    {
        name: 1,
        building: 1
    },
    {
        unique: true
    }
);

export const Facility = model("Facility", facilitySchema);


// Booking Schema

const bookingSchema = new Schema(
    {
        user: ref("User"),

        facility: ref("Facility"),

        date: {
            type: String,
            required: true
        },

        start: {
            type: String,
            required: true
        },

        end: {
            type: String,
            required: true
        },

        attendees: {
            type: Number,
            required: true,
            min: 1
        },

        purpose: {
            type: String,
            required: true
        },

        needs: String,

        document: {
            name: String,
            data: String
        },

        status: {
            type: String,
            enum: [
                "Pending",
                "Approved",
                "Rejected",
                "Cancelled"
            ],
            default: "Pending"
        },

        reason: String,

        alternative: String,

        series: String,

        reminded: {
            type: Boolean,
            default: false
        },

        decisionBy: ref("User", false)
    },
    opts
);

bookingSchema.index({
    facility: 1,
    date: 1,
    status: 1,
    start: 1,
    end: 1
});

export const Booking = model("Booking", bookingSchema);


// Blocked Slot Schema

const blockedSlotSchema = new Schema(
    {
        facility: ref("Facility"),

        date: String,

        start: String,

        end: String,

        reason: {
            type: String,
            required: true
        }
    },
    opts
);

export const Block = model(
    "BlockedSlot",
    blockedSlotSchema
);


// Audit Log Schema

const auditSchema = new Schema(
    {
        actor: ref("User", false),

        booking: ref("Booking", false),

        action: String,

        details: String
    },
    opts
);

export const Audit = model(
    "AuditLogEntry",
    auditSchema
);


// Notification Schema

const notificationSchema = new Schema(
    {
        user: ref("User"),

        booking: ref("Booking", false),

        message: String,

        read: {
            type: Boolean,
            default: false
        },

        emailStatus: {
            type: String,
            default: "Queued"
        },

        kind: String
    },
    opts
);

export const Notification = model(
    "Notification",
    notificationSchema
);


// Saved Search Schema

const savedSearchSchema = new Schema(
    {
        user: ref("User"),

        name: {
            type: String,
            required: true
        },

        filters: Schema.Types.Mixed
    },
    opts
);

export const SavedSearch = model(
    "SavedSearch",
    savedSearchSchema
);


// Report Schema

const reportSchema = new Schema(
    {
        user: ref("User"),

        name: {
            type: String,
            required: true
        },

        filters: Schema.Types.Mixed,

        result: Schema.Types.Mixed
    },
    opts
);

export const Report = model(
    "Report",
    reportSchema
);
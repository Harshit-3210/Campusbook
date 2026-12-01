import { connect, demo } from "./config.js";
import { User, Facility } from "./models.js";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";

try {

    if (!demo) {
        throw Error("Seed requires DEMO_MODE=true");
    }

    await connect();

    const password = process.env.DEMO_PASSWORD || "CampusDemo123!";
    const hash = await bcrypt.hash(password, 12);

    const roles = [
        "Student",
        "Lecturer",
        "Facility Administrator",
        "System Administrator"
    ];

    const usernames = [
        "student",
        "lecturer",
        "facility",
        "admin"
    ];

    const names = [
        "Demo Student",
        "Demo Lecturer",
        "Facility Manager",
        "System Admin"
    ];

    const ids = [];


    // Create demo user accounts

    for (const [i, role] of roles.entries()) {

        const email = usernames[i] + "@its.ac.id";

        const user = await User.findOneAndUpdate(
            {
                email: email
            },
            {
                $setOnInsert: {
                    name: names[i],
                    nrp: "DEMO00" + i,
                    role: role,
                    active: true,
                    passwordHash: hash,
                    department: "Information Systems"
                }
            },
            {
                upsert: true,
                new: true
            }
        );

        ids.push(user._id);

        console.log(role, email);
    }


    // Sample facility data

    const facilities = [
        {
            name: "Innovation Lab",
            building: "Information Systems",
            location: "Floor 2",
            type: "Laboratory",
            capacity: 32,
            equipment: [
                "Computers",
                "Projector",
                "Wi-Fi"
            ],
            rules: "No food or drinks. Leave workstations clean."
        },

        {
            name: "Seminar Hall",
            building: "Central Campus",
            location: "Ground floor",
            type: "Hall",
            capacity: 120,
            equipment: [
                "Projector",
                "Sound system",
                "Microphone"
            ],
            rules: "Return all equipment after use."
        },

        {
            name: "Classroom A-201",
            building: "Information Systems",
            location: "Floor 2",
            type: "Classroom",
            capacity: 45,
            equipment: [
                "Whiteboard",
                "Projector",
                "AC"
            ],
            rules: "Keep the room clean.",
            approvalRequired: false
        },

        {
            name: "Discussion Room B",
            building: "Library",
            location: "Floor 1",
            type: "Meeting room",
            capacity: 12,
            equipment: [
                "Wi-Fi",
                "Whiteboard"
            ],
            rules: "Quiet discussions only.",
            approvalRequired: false
        }
    ];


    // Insert sample facilities into MongoDB

    for (const facility of facilities) {

        await Facility.updateOne(
            {
                name: facility.name,
                building: facility.building
            },
            {
                $setOnInsert: {
                    ...facility,
                    admins: [ids[2]]
                }
            },
            {
                upsert: true
            }
        );

    }

    console.log(
        "Demo records ready. Existing data was not overwritten."
    );

} catch (error) {

    console.error(error.message);

    process.exitCode = 1;

} finally {

    await mongoose.disconnect();

}
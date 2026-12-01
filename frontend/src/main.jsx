import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";

import {
    BrowserRouter,
    Routes,
    Route,
    Navigate,
    NavLink,
    useNavigate,
    useLocation
} from "react-router-dom";

import {
    CalendarDays,
    Building2,
    ClipboardList,
    ClipboardCheck,
    Users,
    ShieldCheck,
    BarChart3,
    Bell,
    UserRound,
    LogOut,
    Menu,
    BookOpen
} from "lucide-react";

import Auth from "./Auth";

import {
    Facilities,
    Availability,
    BookingForm
} from "./Facilities";

import {
    MyBookings,
    Approvals
} from "./Bookings";

import {
    ManageFacilities,
    ManageUsers,
    AuditLog
} from "./Admin";

import {
    Profile,
    Notifications
} from "./Account";

import Reports from "./Reports";

import { api } from "./api";

import "./style.css";


// User Roles

const requesters = [
    "Student",
    "Lecturer"
];

const admins = [
    "Facility Administrator",
    "System Administrator"
];


// Sidebar Navigation Items

const navItems = [
    [
        "/facilities",
        "Find facilities",
        Building2,
        requesters
    ],
    [
        "/bookings",
        "My bookings",
        CalendarDays,
        requesters
    ],
    [
        "/bookings/new",
        "New booking",
        BookOpen,
        requesters
    ],
    [
        "/approvals",
        "Approval queue",
        ClipboardCheck,
        admins
    ],
    [
        "/manage/facilities",
        "Manage facilities",
        Building2,
        admins
    ],
    [
        "/manage/users",
        "Manage users",
        Users,
        ["System Administrator"]
    ],
    [
        "/audit",
        "Audit log",
        ShieldCheck,
        ["System Administrator"]
    ],
    [
        "/reports",
        "Usage reports",
        BarChart3,
        admins
    ],
    [
        "/notifications",
        "Notifications",
        Bell,
        null
    ],
    [
        "/profile",
        "Profile & security",
        UserRound,
        null
    ]
];


// Main Application Component

function App() {

    const [user, U] = useState(null);
    const [loading, L] = useState(true);
    const [unread, N] = useState(0);
    const [mobile, M] = useState(false);

    const location = useLocation();
    const nav = useNavigate();


    // Handle Successful Login

    function onLogin(x) {

        if (x.token) {

            localStorage.setItem(
                "campusToken",
                x.token
            );

        }

        U(x.user);
    }


    // Handle User Logout

    function logout() {

        localStorage.removeItem("campusToken");

        U(null);
        N(0);

        nav("/login", {
            replace: true
        });
    }


    // Check Existing Authentication Session

    useEffect(() => {

        const fn = () => {

            U(null);
            N(0);
            L(false);

        };

        window.addEventListener(
            "campus-logout",
            fn
        );

        if (localStorage.getItem("campusToken")) {

            api("/me")
                .then(U)
                .catch(fn)
                .finally(() => L(false));

        } else {

            L(false);

        }

        return () => {

            window.removeEventListener(
                "campus-logout",
                fn
            );

        };

    }, []);


    // Refresh Unread Notification Count

    const refresh = () => {

        if (user && !user.forcePassword) {

            api("/notifications")

                .then(x => {

                    N(
                        x.filter(n => !n.read).length
                    );

                })

                .catch(() => {});

        }
    };


    // Refresh Notifications Every 30 Seconds

    useEffect(() => {

        refresh();

        const id = setInterval(
            refresh,
            30000
        );

        return () => clearInterval(id);

    }, [user, location.pathname]);


    // Close Mobile Sidebar When Route Changes

    useEffect(() => {

        M(false);

    }, [location.pathname]);


    // Application Loading Screen

    if (loading) {

        return (

            <div className="loading-screen">

                Loading CampusBook…

            </div>

        );
    }


    // Public Authentication Routes

    if (!user) {

        return (

            <Routes>

                {[
                    "login",
                    "register",
                    "forgot",
                    "reset",
                    "verify"
                ].map(mode => (

                    <Route
                        key={mode}
                        path={"/" + mode}
                        element={
                            <Auth
                                key={mode}
                                mode={mode}
                                onLogin={onLogin}
                            />
                        }
                    />

                ))}

                <Route
                    path="*"
                    element={
                        <Navigate
                            to="/login"
                            replace
                        />
                    }
                />

            </Routes>

        );
    }


    // Determine Home Page According to User Role

    const home = user.forcePassword

        ? "/profile"

        : requesters.includes(user.role)

            ? "/facilities"

            : user.role === "Facility Administrator"

                ? "/approvals"

                : "/manage/users";


    // Role-Based Route Protection

    const guard = (roles, el) => {

        return (
            !user.forcePassword &&
            roles.includes(user.role)
        )

            ? el

            : <Navigate to={home} replace />;
    };


    return (

        <div className="layout">

            {/* Sidebar Navigation */}

            <aside
                className={
                    "sidebar " +
                    (mobile ? "open" : "")
                }
            >

                {/* Website Branding */}

                <div className="brand">

                    <span className="brand-icon">

                        <CalendarDays size={24} />

                    </span>

                    <span>

                        CampusBook

                        <small>
                            FACILITY RESERVATIONS
                        </small>

                    </span>

                </div>


                {/* Current User Role */}

                <div className="sidebar-role">

                    <span>WORKSPACE</span>

                    <strong>
                        {user.role}
                    </strong>

                </div>


                {/* Navigation Menu */}

                <nav>

                    {navItems

                        .filter(([p, l, i, r]) =>

                            (!r || r.includes(user.role)) &&

                            (
                                !user.forcePassword ||
                                p === "/profile"
                            )

                        )

                        .map(([p, l, Icon]) => (

                            <NavLink
                                end={
                                    p === "/bookings" ||
                                    p === "/facilities"
                                }
                                key={p}
                                to={p}
                            >

                                <Icon size={19} />

                                <span>
                                    {l}
                                </span>


                                {/* Unread Notification Badge */}

                                {p === "/notifications" &&
                                    unread > 0 && (

                                        <b className="count">
                                            {unread}
                                        </b>

                                    )}

                            </NavLink>

                        ))}

                </nav>


                {/* Sidebar User Information */}

                <div className="sidebar-bottom">

                    <div className="person">

                        <span className="avatar">

                            {user.photo ? (

                                <img
                                    src={user.photo}
                                    alt=""
                                />

                            ) : (

                                user.name
                                    .slice(0, 1)
                                    .toUpperCase()

                            )}

                        </span>

                        <div>

                            <strong>
                                {user.name}
                            </strong>

                            <small>
                                {user.role}
                            </small>

                        </div>

                    </div>


                    {/* Logout Button */}

                    <button onClick={logout}>

                        <LogOut size={18} />

                        Sign out

                    </button>

                </div>

            </aside>


            {/* Main Workspace */}

            <div className="workspace">

                {/* Top Navigation Bar */}

                <header className="topbar">

                    <button
                        className="mobile-toggle"
                        onClick={() => M(!mobile)}
                        aria-label="Menu"
                    >

                        <Menu />

                    </button>


                    {/* Breadcrumb */}

                    <div className="breadcrumb">

                        CampusBook <span>/</span> Workspace

                    </div>


                    {/* Top Navigation Actions */}

                    <div className="top-right">

                        <span className="timezone">

                            Campus time · WIB

                        </span>


                        {/* Notification Icon */}

                        {!user.forcePassword && (

                            <NavLink
                                to="/notifications"
                                className="bell"
                                aria-label="Notifications"
                            >

                                <Bell size={21} />

                                {unread > 0 && <i />}

                            </NavLink>

                        )}


                        {/* Profile Avatar */}

                        <NavLink
                            to="/profile"
                            className="top-avatar"
                        >

                            {user.name
                                .slice(0, 1)
                                .toUpperCase()}

                        </NavLink>

                    </div>

                </header>


                {/* Main Page Content */}

                <main className="content">

                    <Routes>

                        {/* UC-04: Search Facilities */}

                        <Route
                            path="/facilities"
                            element={
                                guard(
                                    requesters,
                                    <Facilities />
                                )
                            }
                        />


                        {/* UC-05: View Facility Availability */}

                        <Route
                            path="/facilities/:id"
                            element={
                                guard(
                                    requesters,
                                    <Availability user={user} />
                                )
                            }
                        />


                        {/* UC-06: Submit Booking Request */}

                        <Route
                            path="/bookings/new"
                            element={
                                guard(
                                    requesters,
                                    <BookingForm
                                        key={location.search}
                                        user={user}
                                    />
                                )
                            }
                        />


                        {/* UC-07: Manage My Bookings */}

                        <Route
                            path="/bookings"
                            element={
                                guard(
                                    requesters,
                                    <MyBookings />
                                )
                            }
                        />


                        {/* UC-08: Review Booking Requests */}

                        <Route
                            path="/approvals"
                            element={
                                guard(
                                    admins,
                                    <Approvals />
                                )
                            }
                        />


                        {/* UC-09: Manage Facilities */}

                        <Route
                            path="/manage/facilities"
                            element={
                                guard(
                                    admins,
                                    <ManageFacilities />
                                )
                            }
                        />


                        {/* UC-10: Manage User Accounts */}

                        <Route
                            path="/manage/users"
                            element={
                                guard(
                                    ["System Administrator"],
                                    <ManageUsers user={user} />
                                )
                            }
                        />


                        {/* UC-10: View Audit Logs */}

                        <Route
                            path="/audit"
                            element={
                                guard(
                                    ["System Administrator"],
                                    <AuditLog />
                                )
                            }
                        />


                        {/* UC-12: Generate Usage Reports */}

                        <Route
                            path="/reports"
                            element={
                                guard(
                                    admins,
                                    <Reports />
                                )
                            }
                        />


                        {/* UC-11: Receive Notifications */}

                        <Route
                            path="/notifications"
                            element={
                                user.forcePassword

                                    ? <Navigate to="/profile" />

                                    : <Notifications
                                        user={user}
                                        onRefresh={refresh}
                                    />
                            }
                        />


                        {/* UC-03: Manage Profile and Password */}

                        <Route
                            path="/profile"
                            element={
                                <Profile
                                    user={user}
                                    onLogin={onLogin}
                                />
                            }
                        />


                        {/* Redirect Unknown Routes */}

                        <Route
                            path="*"
                            element={
                                <Navigate
                                    to={home}
                                    replace
                                />
                            }
                        />

                    </Routes>


                    {/* Website Footer */}

                    <footer className="footer">

                        CampusBook · Information Systems · Group 1

                    </footer>

                </main>

            </div>

        </div>

    );
}


// Render React Application

createRoot(
    document.getElementById("root")
).render(

    <BrowserRouter>

        <App />

    </BrowserRouter>

);
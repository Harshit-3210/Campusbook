import React, { useState } from "react";

import {
    Link,
    useNavigate,
    useSearchParams
} from "react-router-dom";

import {
    CalendarDays,
    ArrowRight,
    ShieldCheck,
    Building2
} from "lucide-react";

import { api } from "./api";

import {
    Field,
    Button,
    Feedback,
    useAction,
    set
} from "./ui";


// Authentication Component

export default function Auth({ mode, onLogin }) {

    const [f, S] = useState({
        role: "Student"
    });

    const [demoLink, D] = useState("");

    const a = useAction();

    const nav = useNavigate();

    const [params] = useSearchParams();


    // Authentication Page Titles

    const titles = {
        login: "Welcome back",
        register: "Create your account",
        forgot: "Reset your password",
        reset: "Choose a new password",
        verify: "Verify your account"
    };


    // Handle Authentication Form Submission

    const submit = e => {

        e.preventDefault();

        a.run(async () => {


            // UC-02: User Login

            if (mode === "login") {

                const x = await api(
                    "/auth/login",
                    "POST",
                    f
                );

                onLogin(x);

                nav("/", {
                    replace: true
                });

            }


            // UC-01: User Registration

            else if (mode === "register") {

                if (f.password !== f.confirm) {

                    throw Error("Passwords do not match.");

                }

                const x = await api(
                    "/auth/register",
                    "POST",
                    f
                );

                a.setMessage(x.message);

            }


            // Forgot Password

            else if (mode === "forgot") {

                const x = await api(
                    "/auth/forgot",
                    "POST",
                    f
                );

                a.setMessage(x.message);

                D(x.demoLink || "");

            }


            // Reset Password

            else if (mode === "reset") {

                if (f.password !== f.confirm) {

                    throw Error("Passwords do not match.");

                }

                const x = await api(
                    "/auth/reset",
                    "POST",
                    {
                        token: params.get("token"),
                        password: f.password
                    }
                );

                a.setMessage(x.message);

            }


            // Verify Email

            else {

                const x = await api(
                    "/auth/verify",
                    "POST",
                    {
                        token: params.get("token")
                    }
                );

                a.setMessage(x.message);

            }

        });
    };


    return (

        <div className="auth-shell">

            {/* Left Side Branding Section */}

            <aside className="auth-aside">

                <div className="brand">

                    <span className="brand-icon">

                        <CalendarDays />

                    </span>

                    <span>

                        CampusBook

                        <small>
                            FACILITY RESERVATIONS
                        </small>

                    </span>

                </div>


                {/* Website Introduction */}

                <div className="auth-copy">

                    <div className="eyebrow">

                        SMARTER CAMPUS SPACES

                    </div>

                    <h1>

                        Make room for

                        <br />

                        great ideas.

                    </h1>

                    <p>

                        Find, reserve and manage campus
                        facilities in one connected workspace.

                    </p>

                    <div className="auth-feature">

                        <Building2 />

                        Classrooms, laboratories and halls

                    </div>

                    <div className="auth-feature">

                        <ShieldCheck />

                        Secure, role-based reservations

                    </div>

                </div>


                <footer>

                    Information Systems · Group 1 · CampusBook

                </footer>

            </aside>


            {/* Right Side Authentication Section */}

            <main className="auth-main">

                <div className="auth-form">

                    <div className="eyebrow">

                        CAMPUSBOOK / ACCOUNT

                    </div>

                    <h1>
                        {titles[mode]}
                    </h1>

                    <p>

                        {mode === "login"
                            ? "Sign in with your campus email or NRP/NIP."
                            : "Manage access to your campus booking workspace."}

                    </p>


                    {/* Authentication Form */}

                    <form onSubmit={submit}>

                        <Feedback action={a} />


                        {/* Registration Fields */}

                        {mode === "register" && (

                            <>

                                <Field
                                    label="Full name"
                                    value={f.name}
                                    onChange={set(S, "name")}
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
                                    value={f.role}
                                    onChange={set(S, "role")}
                                    options={[
                                        "Student",
                                        "Lecturer"
                                    ]}
                                />

                            </>

                        )}


                        {/* Campus Email Field */}

                        {["register", "forgot"].includes(mode) && (

                            <Field
                                label="Campus email"
                                type="email"
                                value={f.email}
                                onChange={set(S, "email")}
                                required
                            />

                        )}


                        {/* Login Identifier */}

                        {mode === "login" && (

                            <Field
                                label="Email or NRP/NIP"
                                value={f.identifier}
                                onChange={set(S, "identifier")}
                                required
                            />

                        )}


                        {/* Password Field */}

                        {["register", "login", "reset"].includes(mode) && (

                            <Field
                                label="Password"
                                type="password"
                                value={f.password}
                                onChange={set(S, "password")}
                                required
                            />

                        )}


                        {/* Confirm Password Field */}

                        {["register", "reset"].includes(mode) && (

                            <Field
                                label="Confirm password"
                                type="password"
                                value={f.confirm}
                                onChange={set(S, "confirm")}
                                required
                            />

                        )}


                        {/* Submit Button */}

                        <Button busy={a.busy}>

                            {mode === "login"
                                ? "Sign in"

                                : mode === "register"
                                    ? "Register"

                                    : mode === "forgot"
                                        ? "Send reset link"

                                        : mode === "reset"
                                            ? "Reset password"

                                            : "Verify email"}

                            <ArrowRight size={17} />

                        </Button>

                    </form>


                    {/* Demo Password Reset Link */}

                    {demoLink && (

                        <a href={demoLink}>

                            Open local demo reset link

                        </a>

                    )}


                    {/* Authentication Navigation Links */}

                    {mode === "login" ? (

                        <div className="auth-links">

                            <Link to="/forgot">

                                Forgot password?

                            </Link>

                            <Link to="/register">

                                Create account

                            </Link>

                        </div>

                    ) : (

                        <div className="auth-links">

                            <Link to="/login">

                                Back to sign in

                            </Link>


                            {/* Resend Verification Email */}

                            {mode === "register" && (

                                <button
                                    className="link"

                                    onClick={() => {

                                        a.run(async () => {

                                            const x = await api(
                                                "/auth/resend",
                                                "POST",
                                                {
                                                    email: f.email
                                                }
                                            );

                                            a.setMessage(x.message);

                                        });

                                    }}
                                >

                                    Resend verification

                                </button>

                            )}

                        </div>

                    )}

                </div>

            </main>

        </div>

    );
}
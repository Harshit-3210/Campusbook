import React, { useState, useEffect } from "react";

import { api } from "./api";

import {
    AlertCircle,
    CheckCircle2,
    Inbox,
    Loader2,
    Building2
} from "lucide-react";


// Custom Hook for Loading API Data

export function useLoad(path) {

    const [data, setData] = useState(null);
    const [error, setError] = useState("");
    const [tick, setTick] = useState(0);

    useEffect(() => {

        if (!path) {
            return;
        }

        let active = true;

        setError("");

        api(path)

            .then(x => {

                if (active) {
                    setData(x);
                }

            })

            .catch(e => {

                if (active) {
                    setError(e.message);
                }

            });

        return () => {
            active = false;
        };

    }, [path, tick]);

    return {
        data,
        error,
        reload: () => setTick(x => x + 1)
    };
}


// Custom Hook for Handling User Actions

export function useAction() {

    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [busy, setBusy] = useState(false);

    async function run(fn) {

        setError("");
        setMessage("");
        setBusy(true);

        try {

            return await fn();

        } catch (e) {

            setError(e.message);

        } finally {

            setBusy(false);

        }
    }

    return {
        run,
        error,
        message,
        setMessage,
        busy
    };
}


// Success and Error Feedback Component

export function Feedback({ action, error }) {

    const e = error || action?.error;

    return (

        <>

            {e && (

                <div className="notice error">

                    <AlertCircle size={18} />

                    {e}

                </div>

            )}

            {action?.message && (

                <div className="notice success">

                    <CheckCircle2 size={18} />

                    {action.message}

                </div>

            )}

        </>

    );
}


// Reusable Page Component

export function Page({
    eyebrow,
    title,
    description,
    children,
    action
}) {

    return (

        <>

            <header className="page-head">

                <div>

                    <div className="eyebrow">
                        {eyebrow}
                    </div>

                    <h1>
                        {title}
                    </h1>

                    <p>
                        {description}
                    </p>

                </div>

                {action}

            </header>

            {children}

        </>

    );
}


// Reusable Panel Component

export function Panel({
    title,
    subtitle,
    children,
    className = ""
}) {

    return (

        <section className={"panel " + className}>

            {title && (

                <div className="panel-head">

                    <h2>
                        {title}
                    </h2>

                    {subtitle && (

                        <p>
                            {subtitle}
                        </p>

                    )}

                </div>

            )}

            {children}

        </section>

    );
}


// Reusable Form Field Component

export function Field({
    label,
    value,
    onChange,
    type = "text",
    options,
    required = false,
    placeholder,
    disabled = false,
    min,
    max,
    step,
    children
}) {

    return (

        <label className="field">

            <span>

                {label}

                {required && (

                    <b className="required">
                        {" *"}
                    </b>

                )}

            </span>


            {/* Dropdown Select Field */}

            {options ? (

                <select
                    value={value ?? ""}
                    onChange={e => onChange(e.target.value)}
                    required={required}
                    disabled={disabled}
                >

                    {options.map(o =>

                        typeof o === "string" ? (

                            <option
                                key={o}
                                value={o}
                            >
                                {o || "All"}
                            </option>

                        ) : (

                            <option
                                key={o.value}
                                value={o.value}
                            >
                                {o.label}
                            </option>

                        )

                    )}

                </select>

            ) : type === "textarea" ? (


                /* Textarea Field */

                <textarea
                    value={value ?? ""}
                    onChange={e => onChange(e.target.value)}
                    required={required}
                    placeholder={placeholder}
                    rows={3}
                />

            ) : type === "file" ? (


                /* File Upload Field */

                <input
                    type="file"
                    accept={placeholder}
                    onChange={e => onChange(e.target.files[0])}
                />

            ) : (


                /* Standard Input Field */

                <input
                    type={type}
                    value={value ?? ""}
                    onChange={e => onChange?.(e.target.value)}
                    required={required}
                    placeholder={placeholder}
                    disabled={disabled}
                    min={min}
                    max={max}
                    step={step}
                />

            )}

            {children}

        </label>

    );
}


// Update Individual Form Fields

export const set = (setter, k) => v => {

    setter(p => ({
        ...p,
        [k]: v
    }));

};


// Reusable Button Component

export function Button({
    children,
    busy = false,
    secondary = false,
    danger = false,
    ...props
}) {

    return (

        <button
            className={`btn ${secondary ? "secondary" : ""} ${danger ? "danger" : ""}`}
            {...props}
            disabled={busy || props.disabled}
        >

            {busy && (

                <Loader2
                    size={16}
                    className="spin"
                />

            )}

            {children}

        </button>

    );
}


// Booking and Facility Status Component

export function Status({ value }) {

    return (

        <span
            className={
                "status " +
                String(value)
                    .toLowerCase()
                    .replaceAll(" ", "-")
            }
        >

            <i />

            {value}

        </span>

    );
}


// Empty Records Component

export function Empty({
    text = "No records yet."
}) {

    return (

        <div className="empty">

            <Inbox size={32} />

            <p>
                {text}
            </p>

        </div>

    );
}


// Loading State Component

export function Loading({
    data,
    error,
    children
}) {

    if (error) {

        return <Feedback error={error} />;

    }

    if (data === null) {

        return (

            <div className="empty">

                <Loader2 className="spin" />

                Loading records…

            </div>

        );
    }

    return children;
}


// Reusable Table Component

export function Table({
    headers,
    children
}) {

    return (

        <div className="table-scroll">

            <table>

                <thead>

                    <tr>

                        {headers.map(h => (

                            <th key={h}>
                                {h}
                            </th>

                        ))}

                    </tr>

                </thead>

                <tbody>

                    {children}

                </tbody>

            </table>

        </div>

    );
}


// Facility Image and Placeholder Component

export function FacilityArt({ facility }) {

    if (facility.photo) {

        return (

            <img
                className="facility-art"
                src={facility.photo}
                alt={facility.name}
            />

        );
    }

    return (

        <div
            className={
                "facility-art art-" +
                facility.type
                    ?.toLowerCase()
                    .replaceAll(" ", "-")
            }
        >

            <Building2 size={44} />

            <span>
                {facility.type}
            </span>

        </div>

    );
}


// Read Uploaded Files

export function readFile(file) {

    return new Promise((resolve, reject) => {

        if (!file) {

            return resolve(undefined);

        }


        // Validate Maximum File Size

        if (file.size > 5 * 1024 * 1024) {

            return reject(
                Error("File must be under 5 MB.")
            );

        }


        // Create FileReader Object

        const r = new FileReader();


        // Read File Successfully

        r.onload = () => {

            resolve({
                name: file.name,
                data: r.result
            });

        };


        // Handle File Reading Error

        r.onerror = () => {

            reject(
                Error("Cannot read file.")
            );

        };


        // Convert File into Base64 Data URL

        r.readAsDataURL(file);

    });
}
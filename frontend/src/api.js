// Send API requests to the backend

export async function api(
    path,
    method = "GET",
    body,
    download = false
) {
    const token = localStorage.getItem("campusToken");

    const res = await fetch("/api" + path, {
        method,

        headers: {
            ...(token
                ? { Authorization: `Bearer ${token}` }
                : {}),

            ...(body !== undefined
                ? { "Content-Type": "application/json" }
                : {})
        },

        ...(body !== undefined
            ? { body: JSON.stringify(body) }
            : {})
    });


    // Handle unsuccessful API requests

    if (!res.ok) {

        const error = await res.json().catch(() => ({
            message: "Backend is unavailable. Check that it is running."
        }));


        // Logout if the authentication token is invalid

        if (res.status === 401 && token) {

            localStorage.removeItem("campusToken");

            window.dispatchEvent(
                new Event("campus-logout")
            );
        }

        throw Error(error.message || "Request failed");
    }


    // Return downloaded file or JSON response

    return download ? res.blob() : res.json();
}


// Download PDF or Excel files

export function downloadBlob(blob, name) {

    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");

    a.href = url;
    a.download = name;

    a.click();

    setTimeout(() => {
        URL.revokeObjectURL(url);
    }, 1000);
}


// Get today's date using Jakarta timezone

export const today = () => {

    return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Jakarta",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).format(new Date());
};


// Add a specified number of days to a date

export const plus = (d, n) => {

    const t = new Date(d + "T12:00:00Z");

    t.setUTCDate(t.getUTCDate() + n);

    return t.toISOString().slice(0, 10);
};


// Format date and time

export const stamp = (x) => {

    return new Date(x).toLocaleString("en-GB", {
        timeZone: "Asia/Jakarta"
    });
};


// Format percentage values

export const pct = (x) => {

    if (x == null) {
        return "N/A";
    }

    return `${x.toFixed(1)}%`;
};
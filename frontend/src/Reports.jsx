import React, { useState } from "react";

import {
    Download,
    BarChart3
} from "lucide-react";

import {
    api,
    today,
    plus,
    pct,
    stamp,
    downloadBlob
} from "./api";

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
    Table
} from "./ui";


// UC-12: Generate Usage Reports

export default function Reports() {

    const facilities = useLoad("/facilities?manage=true");

    const saved = useLoad("/reports");


    // Report Form State

    const [f, S] = useState({
        from: plus(today(), -29),
        to: today(),
        facilities: []
    });

    const [result, R] = useState(null);

    const [record, D] = useState(null);

    const [name, N] = useState("");

    const a = useAction();


    // Generate Usage Report

    const generate = e => {

        e.preventDefault();

        a.run(async () => {

            const report = await api(
                "/reports/generate",
                "POST",
                f
            );

            R(report);

            D(null);

            a.setMessage("Report generated.");

        });
    };


    // Save Report into MongoDB

    const save = e => {

        e.preventDefault();

        a.run(async () => {

            const x = await api(
                "/reports",
                "POST",
                {
                    ...f,
                    name
                }
            );

            D(x);

            R(x.result);

            N("");

            saved.reload();

            a.setMessage(
                "Report snapshot inserted into MongoDB."
            );

        });
    };


    // Update Report Filters

    const change = (k, v) => {

        S(p => ({
            ...p,
            [k]: v
        }));

        R(null);

        D(null);
    };


    // Export Report as PDF or Excel

    const exportFile = format => {

        a.run(async () => {

            if (!record) {

                throw Error(
                    "Save the generated report first."
                );

            }

            const blob = await api(
                "/reports/" +
                record._id +
                "/export/" +
                format,

                "GET",

                undefined,

                true
            );

            downloadBlob(
                blob,
                "campusbook-report." + format
            );

        });
    };


    return (

        <Page
            eyebrow="UC-12 / ANALYTICS"
            title="Usage reports"
            description="Measure facility usage, approval rates and peak booking hours."
        >

            <Feedback action={a} />

            <div className="detail-grid">

                {/* Report Filter Form */}

                <Panel title="Report filters">

                    <form onSubmit={generate}>

                        <div className="grid2">

                            <Field
                                label="From"
                                type="date"
                                value={f.from}
                                onChange={v => change("from", v)}
                                required
                            />

                            <Field
                                label="To"
                                type="date"
                                value={f.to}
                                onChange={v => change("to", v)}
                                required
                            />

                        </div>


                        {/* Facility Selection */}

                        <div className="between">

                            <strong>
                                Facilities
                            </strong>

                            <button
                                type="button"
                                className="link"
                                onClick={() => {

                                    change(
                                        "facilities",
                                        (facilities.data || [])
                                            .map(x => x._id)
                                    );

                                }}
                            >
                                Select all
                            </button>

                        </div>


                        {/* Facility Checkboxes */}

                        {facilities.data?.map(x => (

                            <label
                                className="check"
                                key={x._id}
                            >

                                <input
                                    type="checkbox"

                                    checked={
                                        f.facilities.includes(x._id)
                                    }

                                    onChange={e => {

                                        change(
                                            "facilities",

                                            e.target.checked

                                                ? [
                                                    ...f.facilities,
                                                    x._id
                                                ]

                                                : f.facilities.filter(
                                                    i => i !== x._id
                                                )
                                        );

                                    }}
                                />

                                {x.name}

                            </label>

                        ))}


                        {/* Generate Report Button */}

                        <Button busy={a.busy}>

                            <BarChart3 size={18} />

                            Generate report

                        </Button>

                    </form>

                </Panel>


                {/* Saved Reports and Insert Form */}

                <Panel
                    title="Saved reports"
                    subtitle="Generate and save a report to create a persistent snapshot."
                >

                    <form
                        className="inline-form"
                        onSubmit={save}
                    >

                        <Field
                            label="Report name"
                            value={name}
                            onChange={N}
                            required
                            placeholder="e.g. Monthly summary"
                        />

                        <Button
                            busy={a.busy}
                            disabled={!result}
                        >
                            Save report
                        </Button>

                    </form>


                    {/* Display Previously Saved Reports */}

                    <Loading {...saved}>

                        {saved.data?.length ? (

                            saved.data.map(x => (

                                <button
                                    key={x._id}
                                    className="request"

                                    onClick={() => {

                                        D(x);

                                        R(x.result);

                                        S(x.filters);

                                    }}
                                >

                                    <strong>
                                        {x.name}
                                    </strong>

                                    <span>
                                        {x.filters.from} — {x.filters.to}
                                    </span>

                                </button>

                            ))

                        ) : (

                            <Empty />

                        )}

                    </Loading>

                </Panel>

            </div>


            {/* Display Generated Report */}

            {result && (

                <>

                    {/* Report Statistics */}

                    <div className="stats">

                        {[
                            [
                                "Total bookings",
                                result.totals.total
                            ],
                            [
                                "Approved",
                                result.totals.approved
                            ],
                            [
                                "Approval rate",
                                pct(result.totals.approval)
                            ],
                            [
                                "Utilization",
                                pct(result.totals.utilization)
                            ]

                        ].map(([label, n]) => (

                            <div
                                className="stat"
                                key={label}
                            >

                                <span>
                                    {label}
                                </span>

                                <strong>
                                    {n}
                                </strong>

                            </div>

                        ))}

                    </div>


                    {/* Facility Usage Report Table */}

                    <Panel
                        title="Facility usage"
                        subtitle={
                            `Generated ${stamp(result.generatedAt)} · ${result.from} to ${result.to}`
                        }
                    >

                        <Table
                            headers={[
                                "Facility",
                                "Bookings",
                                "Approved",
                                "Rejected",
                                "Cancelled",
                                "Approval rate",
                                "Utilization"
                            ]}
                        >

                            {result.rows.map(x => (

                                <tr key={x.name}>

                                    <td>

                                        {x.name}

                                        <small>
                                            {x.status}
                                        </small>

                                    </td>

                                    <td>
                                        {x.total}
                                    </td>

                                    <td>
                                        {x.approved}
                                    </td>

                                    <td>
                                        {x.rejected}
                                    </td>

                                    <td>
                                        {x.cancelled}
                                    </td>

                                    <td>
                                        {pct(x.approval)}
                                    </td>

                                    <td>
                                        {pct(x.utilization)}
                                    </td>

                                </tr>

                            ))}

                        </Table>


                        {/* Empty Report Message */}

                        {!result.totals.total && (

                            <Empty
                                text="No bookings in this period. Try a wider period."
                            />

                        )}


                        {/* Report Export Buttons */}

                        <div className="actions">

                            <Button
                                secondary
                                disabled={
                                    !record ||
                                    !result.totals.total
                                }
                                onClick={() => exportFile("pdf")}
                            >

                                <Download size={16} />

                                PDF

                            </Button>


                            <Button
                                secondary
                                disabled={
                                    !record ||
                                    !result.totals.total
                                }
                                onClick={() => exportFile("xlsx")}
                            >

                                <Download size={16} />

                                Excel

                            </Button>


                            {!record && (

                                <small>
                                    Save the report to enable downloads.
                                </small>

                            )}

                        </div>

                    </Panel>


                    {/* Report Analytics Charts */}

                    <div className="detail-grid">

                        {/* Bookings per Facility Chart */}

                        <Panel title="Bookings per facility">

                            {result.rows.map(x => (

                                <div
                                    className="bar-row"
                                    key={x.name}
                                >

                                    <span>
                                        {x.name}
                                    </span>

                                    <div className="bar-track">

                                        <div
                                            style={{
                                                width: `${
                                                    x.total /
                                                    Math.max(
                                                        1,
                                                        ...result.rows.map(
                                                            y => y.total
                                                        )
                                                    ) * 100
                                                }%`
                                            }}
                                        />

                                    </div>

                                    <strong>
                                        {x.total}
                                    </strong>

                                </div>

                            ))}

                        </Panel>


                        {/* Peak Usage Hours Chart */}

                        <Panel
                            title="Peak usage hours"
                            subtitle="Approved booking hours by local hour"
                        >

                            {result.peaks

                                .filter(
                                    x => x.hour >= 7 &&
                                    x.hour <= 20
                                )

                                .map(x => (

                                    <div
                                        className="bar-row"
                                        key={x.hour}
                                    >

                                        <span>
                                            {String(x.hour).padStart(2, "0")}:00
                                        </span>

                                        <div className="bar-track">

                                            <div
                                                style={{
                                                    width: `${
                                                        x.hours /
                                                        Math.max(
                                                            1,
                                                            ...result.peaks.map(
                                                                y => y.hours
                                                            )
                                                        ) * 100
                                                    }%`
                                                }}
                                            />

                                        </div>

                                        <strong>
                                            {x.hours.toFixed(1)}
                                        </strong>

                                    </div>

                                ))}

                        </Panel>

                    </div>

                </>

            )}

        </Page>

    );
}
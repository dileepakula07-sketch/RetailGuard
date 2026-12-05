
async function apiGet(path) {
    const response = await fetch(`${API_BASE}${path}`, {
        headers: {
            "Accept": "application/json"
        }
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.detail || "Request failed");
    }

    return data;
}

async function apiSend(method, path) {
    const response = await fetch(`${API_BASE}${path}`, {
        method,
        headers: {
            "Accept": "application/json"
        }
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.detail || "Request failed");
    }

    return data;
}

const pageContent = document.getElementById("pageContent");
const navButtons = [...document.querySelectorAll(".nav-item")];
const chartInstances = {};
const pageNames = {
  overview:"Overview",
  customers:"Customer 360",
  segmentation:"Customer Segmentation",
  rfm:"RFM Analysis",
  inactivity:"Customer Inactivity",
  clv:"Customer Lifetime Value",
  products:"Product Intelligence",
  returns:"Return Analytics",
  geography:"Geographic Analysis",
  financial:"Financial Impact",
  anomalies:"Anomaly Detection",
  investigation:"Investigation Center"
};
const money = v => Number(v || 0).toLocaleString("en-IN",{style:"currency",currency:"GBP",maximumFractionDigits:0});
const overviewMoney = v =>
    Number(v || 0).toLocaleString("en-GB", {
        style: "currency",
        currency: "GBP",
        maximumFractionDigits: 0
    });

const number = v => Number(v || 0).toLocaleString("en-IN",{maximumFractionDigits:0});
const pct = v => `${Number(v || 0).toFixed(1)}%`;
function formatDate(value) {
    if (!value) return "—";

    const date = new Date(value);

    if (isNaN(date.getTime())) return value;

    return date.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric"
    });
}
const esc = s => String(s ?? "—").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const first = (obj, keys, fallback=0) => { for(const k of keys) if(obj && obj[k] !== undefined && obj[k] !== null) return obj[k]; return fallback; };
const arr = d => {
    if (Array.isArray(d)) return d;

    return (
        d?.data ||
        d?.results ||
        d?.items ||
        d?.customers ||
        d?.products ||
        d?.orders ||
        d?.Investigation ||
        d?.purchase_history ||
        d?.PurchaseHistory ||
        d?.monthly_sales ||
        d?.top_products ||
        d?.country_sales ||
        []
    );
};

function toast(msg){const t=document.getElementById("toast");t.textContent=msg;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2600)}
function heading(title,desc,action=""){return `<div class="page-heading"><div><div class="eyebrow">RETAILGUARD ANALYTICS</div><h1>${title}</h1><p>${desc}</p></div>${action}</div>`}
function metric(label,value,icon,note="From your retail database"){return `<div class="metric-card"><div class="metric-top"><span>${label}</span><span class="metric-icon"><i class="fa-solid ${icon}"></i></span></div><div class="metric-value">${value}</div><div class="metric-note">${note}</div></div>`}
function panel(title,subtitle,body,action=""){return `<section class="panel"><div class="panel-head"><div><div class="panel-title">${title}</div><div class="panel-subtitle">${subtitle||""}</div></div>${action}</div>${body}</section>`}
function table(headers,rows){if(!rows.length)return `<div class="empty-state"><i class="fa-regular fa-folder-open"></i><div>No records available for this view.</div></div>`;return `<div class="table-wrap"><table><thead><tr>${headers.map(h=>`<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></div>`}
function row(cells){return `<tr>${cells.map((v,i)=>`<td class="${i===0?'table-primary':''}">${v}</td>`).join("")}</tr>`}
function chart(id,type,labels,datasets,opts={}){return `<div class="chart-wrap ${opts.small?'small':''}"><canvas id="${id}"></canvas></div>`}
function drawChart(id,type,labels,datasets,options={}){const el=document.getElementById(id);if(!el||!window.Chart)return;if(chartInstances[id])chartInstances[id].destroy();chartInstances[id]=new Chart(el,{type,data:{labels,datasets:datasets.map((d,i)=>({label:d.label||`Series ${i+1}`,data:d.data,backgroundColor:d.backgroundColor|| (type==="line"?"rgba(53,106,230,.12)":["#356ae6","#19a89b","#8b9cf4","#efb45f","#d78a9c","#7aabc2"]),borderColor:d.borderColor||(type==="line"?"#356ae6":undefined),borderWidth:type==="line"?2:0,fill:type==="line",tension:.35,pointRadius:type==="line"?2:0,borderRadius:type==="bar"?6:0}))},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:datasets.length>1||type==="doughnut",position:"bottom",labels:{usePointStyle:true,boxWidth:7,font:{size:10},color:"#8190a4"}},tooltip:{backgroundColor:"#20334f",padding:10}},scales:type==="doughnut"?{}:{x:{grid:{display:false},ticks:{color:"#94a0b0",font:{size:9}}},y:{grid:{color:"#f0f3f7"},ticks:{color:"#94a0b0",font:{size:9}}}},...options}})}
function errorBox(e){return `<div class="error-panel"><strong>Could not load this information.</strong><br>${esc(e.message)}<br><small>Check that FastAPI is running at ${API_BASE} and that the endpoint is available.</small></div>`}
function loading(title,desc){pageContent.innerHTML=heading(title,desc)+`<div class="loading-panel"><span class="loader"></span> Loading data from RetailGuard API…</div>`}
function setActive(page){navButtons.forEach(b=>b.classList.toggle("active",b.dataset.page===page));document.getElementById("breadcrumbPage").textContent=pageNames[page]||"Overview"}
function render(page) {
    setActive(page);

    if (page === "overview") return overview();
    if (page === "customers") return customers();
    if (page === "segmentation") return segmentation();
    if (page === "rfm") return rfm();
    if (page === "inactivity") return inactivity();
    if (page === "clv") return clv();
    if (page === "products") return products();
    if (page === "lifecycle") return lifecycle();
    if (page === "returns") return returnAnalytics();
    if (page === "geography") return geography();
    if (page === "financial") return financial();
    if (page === "anomalies") return anomalies();
    if (page === "investigation") return investigation();
}

async function overview() {
    loading(
        "Business overview",
        "Your retail business performance, sales and customer activity in one place."
    );

    try {
        const [o, r, m, t, c] = await Promise.allSettled([
            apiGet("/analytics/overview"),
            apiGet("/analytics/revenue"),
            apiGet("/analytics/monthly-sales"),
            apiGet("/analytics/top-products"),
            apiGet("/analytics/country-sales")
        ]);

        const overviewData = o.status === "fulfilled" ? o.value : {};
        const revenue = r.status === "fulfilled" ? r.value : {};
        const monthly = m.status === "fulfilled" ? arr(m.value) : [];
        const top = t.status === "fulfilled" ? arr(t.value) : [];
        const countries = c.status === "fulfilled" ? arr(c.value) : [];

        const totalRevenue = first(
            overviewData,
            ["total_revenue", "revenue", "TotalRevenue"],
            first(revenue, ["total_revenue", "revenue", "TotalRevenue"])
        );

        const orders = first(
            overviewData,
            ["total_orders", "orders", "TotalOrders"]
        );

        const customersCount = first(
            overviewData,
            ["total_customers", "customers", "TotalCustomers"]
        );

        const productsCount = first(
            overviewData,
            ["total_products", "products", "TotalProducts"]
        );

        pageContent.innerHTML =
            heading(
                "Business overview",
                "Your retail business performance, sales and customer activity in one place.",
                `<button class="btn btn-outline" id="refreshButton">
                    <i class="fa-solid fa-rotate"></i> Refresh data
                </button>`
            ) +

            `<div class="metric-grid">
                ${metric(
                    "Total recorded revenue",
                    overviewMoney(totalRevenue),
                    "fa-sterling-sign",
                    "Revenue from recorded sales"
                )}

                ${metric(
                    "Total orders",
                    number(orders),
                    "fa-receipt",
                    "All recorded orders"
                )}

                ${metric(
                    "Identified customers",
                    number(customersCount),
                    "fa-users",
                    "Customers with available IDs"
                )}

                ${metric(
                    "Products in catalogue",
                    number(productsCount),
                    "fa-box",
                    "Unique products recorded"
                )}
            </div>` +

            `<div class="content-grid">
                ${panel(
                    "Monthly revenue trend",
                    "Revenue generated in each month",
                    chart("revenueChart", "line", [], [])
                )}

                ${panel(
                    "Revenue by country",
                    "Countries generating sales",
                    chart("countryChart", "doughnut", [], [], { small: true })
                )}
            </div>` +

            `<div class="content-grid equal">
                ${panel(
                    "Best-selling products",
                    "Products ranked by total revenue",
                    table(
                        ["Product name", "Total revenue"],
                        top.slice(0, 6).map(x =>
                            row([
                                esc(first(x, [
                                    "Description",
                                    "description",
                                    "StockCode",
                                    "stock_code"
                                ])),
                                overviewMoney(first(x, [
                                    "Revenue",
                                    "revenue",
                                    "TotalRevenue"
                                ]))
                            ])
                        )
                    )
                )}

                ${panel(
                    "Data coverage",
                    "Available business information",
                    `<div class="detail-grid">
                        ${detail(
                            "Sales records",
                            r.status === "fulfilled" ? "Available" : "Unavailable"
                        )}

                        ${detail(
                            "Monthly sales history",
                            monthly.length ? `${monthly.length} months` : "No data"
                        )}

                        ${detail(
                            "Countries covered",
                            countries.length ? `${countries.length} countries` : "No data"
                        )}
                    </div>

                    <div class="notice" style="margin-top:14px">
                        Explore sales performance, customer activity, product
                        performance, business risks and financial impact
                        using the navigation.
                    </div>`
                )}
            </div>`;

        const monthlyData = monthly.map(x => ({
            label: first(x, [
                "YearMonth",
                "month",
                "Month",
                "period"
            ], ""),
            value: first(x, [
                "Revenue",
                "revenue",
                "TotalRevenue"
            ])
        }));

        drawChart(
            "revenueChart",
            "line",
            monthlyData.map(x => x.label),
            [{
                label: "Monthly revenue",
                data: monthlyData.map(x => x.value)
            }]
        );

        drawChart(
            "countryChart",
            "doughnut",
            countries.slice(0, 7).map(x =>
                first(x, ["Country", "country"])
            ),
            [{
                label: "Revenue",
                data: countries.slice(0, 7).map(x =>
                    first(x, ["Revenue", "revenue", "TotalRevenue"])
                )
            }]
        );

        document
            .getElementById("refreshButton")
            ?.addEventListener("click", overview);

    } catch (e) {
        pageContent.innerHTML =
            heading(
                "Business overview",
                "Your retail business performance, sales and customer activity in one place."
            ) + errorBox(e);
    }
}

function detail(k,v){return `<div class="detail-item"><small>${esc(k)}</small><strong>${esc(v)}</strong></div>`}



async function customers() {
    const formatDate = value => {
        if (!value) return "—";

        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return esc(value);

        return date.toLocaleString("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "numeric",
            minute: "2-digit"
        });
    };

    const formatMoney = value =>
        Number(value || 0).toLocaleString("en-GB", {
            style: "currency",
            currency: "GBP",
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });

    const profileLabels = {
        CustomerID: "Customer ID",
        TotalOrders: "Total orders",
        UniqueProducts: "Different products purchased",
        TotalSpend: "Total amount spent",
        TotalQuantity: "Total items purchased",
        FirstPurchase: "First purchase date",
        LastPurchase: "Most recent purchase",
        Countries: "Countries purchased from"
    };

    const formatProfileValue = (key, value) => {
        if (key === "TotalSpend") return formatMoney(value);

        if (["TotalOrders", "UniqueProducts", "TotalQuantity", "Countries"].includes(key)) {
            return number(value);
        }

        if (["FirstPurchase", "LastPurchase"].includes(key)) {
            return formatDate(value);
        }

        return value;
    };

    pageContent.innerHTML =
        heading(
            "Customer 360",
            "View a customer's profile, purchase history and available return information."
        ) +
        `<section class="panel">
            <div class="search-row">
                <input class="field" id="customerId"
                    placeholder="Enter customer ID">
                <button class="btn btn-primary" id="customerSearch">
                    <i class="fa-solid fa-magnifying-glass"></i> Find customer
                </button>
            </div>

            <div id="customerResult" class="empty-state">
                Enter a customer ID to view their profile and purchase history.
            </div>
        </section>`;

    document.getElementById("customerSearch").onclick = async () => {
        const id = document.getElementById("customerId").value.trim();

        if (!id) return toast("Please enter a customer ID.");

        const box = document.getElementById("customerResult");

        box.innerHTML =
            `<span class="loader"></span> Loading customer information...`;

        try {
            const [profileResult, ordersResult, returnsResult] =
                await Promise.allSettled([
                    apiGet(`/customers/${encodeURIComponent(id)}/360`),
                    apiGet(`/customers/${encodeURIComponent(id)}/orders`),
                    apiGet(`/customers/${encodeURIComponent(id)}/returns`)
                ]);

            if (profileResult.status === "rejected") {
                throw profileResult.reason;
            }

            const d = profileResult.value;
            const profile = d.customer || d;

            const orders = ordersResult.status === "fulfilled"
                ? arr(
                    ordersResult.value.Orders ||
                    ordersResult.value.orders ||
                    ordersResult.value.Investigation ||
                    ordersResult.value.data ||
                    []
                )
                : [];

            // Customer profile with readable labels
            const profileHTML = Object.entries(profile)
                .filter(([key, value]) =>
                    typeof value !== "object" && value !== null
                )
                .map(([key, value]) =>
                    detail(
                        profileLabels[key] || key,
                        formatProfileValue(key, value)
                    )
                )
                .join("");

            // Customer return information
            let returnSection = "";

            if (returnsResult.status === "fulfilled") {
                const r = returnsResult.value;
                const events = arr(r.Events);

                if (r.ReturnDataAvailable && events.length) {
                    returnSection =
                        `<div class="section-label">
                            CUSTOMER RETURN HISTORY
                        </div>

                        <div class="metric-grid">
                            ${metric(
                                "Return events",
                                number(r.TotalReturnEvents),
                                "fa-rotate-left"
                            )}
                            ${metric(
                                "Quantity in return-related records",
                                number(r.TotalReturnQuantity),
                                "fa-box-open"
                            )}
                        </div>` +
                        table(
                            [
                                "Invoice",
                                "Product",
                                "Date",
                                "Quantity",
                                "Unit price"
                            ],
                            events.map(x => row([
                                esc(x.InvoiceNo),
                                esc(x.StockCode),
                                formatDate(x.ReturnDate),
                                number(x.ReturnQuantity),
                                formatMoney(x.UnitPrice)
                            ]))
                        );
                } else {
                    returnSection =
                        `<div class="section-label">
                            CUSTOMER RETURN HISTORY
                        </div>
                        <div class="notice">
                            Customer-linked return information is not available.
                            The imported negative-quantity records do not contain
                            matching customer IDs, so they cannot be reliably
                            linked to this customer.
                        </div>`;
                }
            } else {
                returnSection =
                    `<div class="section-label">
                        CUSTOMER RETURN HISTORY
                    </div>
                    <div class="notice">
                        Return information could not be loaded.
                        ${esc(returnsResult.reason?.message || "Please try again.")}
                    </div>`;
            }

            // Purchase history rows with expandable invoices
            const purchaseRows = orders.map((x, index) => `
                <tr>
                    <td class="table-primary">
                        <button
                            class="btn btn-outline invoice-toggle"
                            data-invoice="${esc(x.InvoiceNo)}"
                            data-index="${index}">
                            <i class="fa-solid fa-chevron-down"></i>
                            ${esc(x.InvoiceNo)}
                        </button>
                    </td>
                    <td>${formatDate(x.InvoiceDate)}</td>
                    <td>${esc(x.Country)}</td>
                    <td>${`<span class="pill ${
    String(x.OrderStatus).toUpperCase() === "COMPLETED"
        ? "success"
        : String(x.OrderStatus).toUpperCase() === "CANCELLED"
            ? "bad"
            : "warn"
}">
    ${esc(x.OrderStatus)}
</span>`}</td>
                    <td>${formatMoney(x.TotalRevenue)}</td>
                </tr>
            `).join("");

            box.innerHTML =
                `<div class="section-label">CUSTOMER PROFILE</div>

                <div class="detail-grid">
                    ${profileHTML}
                </div>

                <div class="section-label">PURCHASE HISTORY</div>` +

                (
                    ordersResult.status === "rejected"
                        ? `<div class="notice">
                            Purchase history could not be loaded:
                            ${esc(ordersResult.reason?.message || "Please try again.")}
                           </div>`
                        : orders.length
                            ? `<div class="notice">
                                Select an invoice number to see the items
                                purchased in that order.
                                ${number(orders.length)} invoices available.
                               </div>

                               <div class="table-wrap">
                                   <table>
                                       <thead>
                                           <tr>
                                               <th>Invoice</th>
                                               <th>Date</th>
                                               <th>Country</th>
                                               <th>Order status</th>
                                               <th>Order value</th>
                                           </tr>
                                       </thead>
                                       <tbody>${purchaseRows}</tbody>
                                   </table>
                               </div>`
                            : `<div class="empty-state">
                                No purchase records available.
                               </div>`
                ) +
                returnSection;

            // Expand invoice to show purchased items
            box.querySelectorAll(".invoice-toggle").forEach(button => {
                button.addEventListener("click", async () => {
                    const invoice = button.dataset.invoice;
                    const existing = button.closest("tr").nextElementSibling;

                    if (existing?.classList.contains("invoice-items-row")) {
                        existing.remove();

                        button.innerHTML =
                            `<i class="fa-solid fa-chevron-down"></i> ${esc(invoice)}`;
                        return;
                    }

                    box.querySelectorAll(".invoice-items-row").forEach(r => r.remove());

                    const parentRow = button.closest("tr");
                    const detailRow = document.createElement("tr");

                    detailRow.className = "invoice-items-row";

                    detailRow.innerHTML =
                        `<td colspan="5">
                            <div class="notice">
                                <span class="loader"></span>
                                Loading purchased items...
                            </div>
                        </td>`;

                    parentRow.after(detailRow);

                    button.innerHTML =
                        `<i class="fa-solid fa-chevron-up"></i> ${esc(invoice)}`;

                    try {
                        const result = await apiGet(
                            `/customers/${encodeURIComponent(id)}/orders/${encodeURIComponent(invoice)}/items`
                        );

                        const items = arr(result.Items);

                        detailRow.innerHTML =
                            `<td colspan="5">
                                <div class="section-label">
                                    ITEMS IN ORDER ${esc(invoice)}
                                </div>

                                <div class="notice">
                                    ${number(result.TotalItems ?? items.length)}
                                    purchased items
                                </div>

                                ${table(
                                    [
                                        "Product code",
                                        "Product name",
                                        "Quantity",
                                        "Unit price",
                                        "Item total"
                                    ],
                                    items.map(item => row([
                                        esc(item.StockCode),
                                        esc(item.Description),
                                        number(item.Quantity),
                                        formatMoney(item.UnitPrice),
                                        formatMoney(item.Revenue)
                                    ]))
                                )}
                            </td>`;

                    } catch (e) {
                        detailRow.innerHTML =
                            `<td colspan="5">
                                <div class="error-panel">
                                    Could not load purchased items:
                                    ${esc(e.message)}
                                </div>
                            </td>`;
                    }
                });
            });

        } catch (e) {
            box.innerHTML = errorBox(e);
        }
    };
}




async function segmentation() {
    loading(
        "Customer segmentation",
        "Explore customer groups based on purchasing behaviour."
    );

    try {
        const d = await apiGet("/analytics/customer-segmentation");
        const segments = d.Segments || [];

        pageContent.innerHTML =
            heading(
                "Customer segmentation",
                "Understand the different customer groups in your retail base."
            ) +

            `<div class="notice">
                Customers are grouped according to their purchasing behaviour.
                Search for a customer to discover their purchasing group.
            </div>

            <div class="metric-grid">
                ${metric(
                    "Customers analysed",
                    number(d.TotalCustomers),
                    "fa-users"
                )}
                ${metric(
                    "Customer groups",
                    number(segments.length),
                    "fa-layer-group"
                )}
                ${metric(
                    "Largest customer group",
                    segments.length
                        ? number(Math.max(...segments.map(s => s.CustomerCount)))
                        : "0",
                    "fa-chart-pie"
                )}
            </div>

            <div class="content-grid">
                ${panel(
                    "Customer group distribution",
                    "Number of customers in each group",
                    chart("segmentDistributionChart", "bar", [], [])
                )}

                ${panel(
                    "Customer group composition",
                    "Share of customers in each group",
                    chart("segmentShareChart", "doughnut", [], [], {small:true})
                )}
            </div>

            ${panel(
                "Customer group summary",
                "Spending and purchasing behaviour by group",
                table(
                    [
                        "Group",
                        "Customer group",
                        "Customers",
                        "Average spend",
                        "Average orders",
                        "Purchase frequency"
                    ],
                    segments.map(s => row([
                        esc(s.Cluster),
                        esc(s.CustomerSegment),
                        number(s.CustomerCount),
                        money(s.AverageSpend),
                        number(s.AverageOrders),
                        Number(s.AveragePurchaseFrequency).toFixed(4)
                    ]))
                )
            )}

            <section class="panel" style="margin-top:17px">
                <div class="panel-head">
                    <div>
                        <div class="panel-title">Find a customer's group</div>
                        <div class="panel-subtitle">
                            Discover which purchasing group a customer belongs to.
                        </div>
                    </div>
                </div>

                <div class="search-row">
                    <input
                        class="field"
                        id="segId"
                        placeholder="Enter Customer ID"
                    >
                    <button class="btn btn-primary" id="segSearch">
                        Find customer group
                    </button>
                </div>

                <div id="segResult" class="empty-state">
                    Enter a customer ID to view their purchasing group.
                </div>
            </section>

            ${panel(
                "How customer groups are created",
                "Customer purchasing behaviour",
                `<div class="detail-grid">
                    ${detail("Grouping method", "Purchasing behaviour analysis")}
                    ${detail("Number of groups", segments.length)}
                    ${detail("Customers analysed", number(d.TotalCustomers))}
                </div>`
            )}`;

        // Customer group distribution chart
        drawChart(
            "segmentDistributionChart",
            "bar",
            segments.map(s => `Group ${s.Cluster}`),
            [{
                label: "Customers",
                data: segments.map(s => s.CustomerCount)
            }]
        );

        // Customer group composition chart
        drawChart(
            "segmentShareChart",
            "doughnut",
            segments.map(s => s.CustomerSegment),
            [{
                label: "Customers",
                data: segments.map(s => s.CustomerCount)
            }]
        );

        // Individual customer lookup
        document.getElementById("segSearch").onclick = async () => {
            const id = document.getElementById("segId").value.trim();

            if (!id) return toast("Enter a Customer ID.");

            const box = document.getElementById("segResult");

            box.innerHTML =
                `<span class="loader"></span> Analysing customer purchasing behaviour...`;

            try {
                const p = await apiGet(
                    `/ml/customer-segmentation/${encodeURIComponent(id)}`
                );

                const prediction = p.Prediction || {};
                const features = p.Features || {};

                const featureLabels = {
                    TotalSpend: "Total customer spending",
                    TotalOrders: "Total orders",
                    TotalQuantity: "Total quantity purchased",
                    AverageOrderValue: "Average spending per order",
                    UniqueProducts: "Different products purchased",
                    DaysSinceLastPurchase: "Days since last purchase",
                    CustomerLifetimeDays: "Customer activity period (days)",
                    PurchaseFrequency: "Purchase frequency"
                };

                box.innerHTML =
                    `<div class="section-label">
                        CUSTOMER GROUP RESULT
                    </div>

                    <div class="detail-grid">
                        ${detail("Customer ID", p.CustomerID)}
                        ${detail("Customer group", prediction.CustomerSegment || "Not available")}
                        ${Object.entries(features).map(([k, v]) =>
                            detail(
                                featureLabels[k] || k,
                                typeof v === "number"
                                    ? v.toLocaleString("en-IN", {
                                        maximumFractionDigits: 2
                                    })
                                    : v
                            )
                        ).join("")}
                    </div>`;

            } catch (e) {
                box.innerHTML = errorBox(e);
            }
        };

    } catch (e) {
        pageContent.innerHTML =
            heading(
                "Customer segmentation",
                "Understand the different customer groups in your retail base."
            ) +
            errorBox(e);
    }
}




async function rfm() {
    loading(
        "RFM analysis",
        "Understand customer behaviour through recency, frequency and monetary value."
    );

    try {
        const d = await apiGet("/analytics/rfm");
        const a = arr(d);

        const segmentKeys = [
            "RFM_Segment",
            "CustomerSegment",
            "Segment",
            "segment"
        ];

        const formatMoneyRFM = value =>
            Number(value || 0).toLocaleString("en-GB", {
                style: "currency",
                currency: "GBP",
                minimumFractionDigits: 2,
                maximumFractionDigits: 2
            });

        // Descriptions for all nine RFM customer segments
        const segmentDescriptions = {
            "Champions":
                "Your best customers who purchase recently, frequently and spend well.",

            "Loyal Customers":
                "Customers who purchase regularly and show consistent loyalty.",

            "Potential Loyalists":
                "Recent customers with the potential to become regular buyers.",

            "Recent Customers":
                "Customers who have purchased recently but have limited purchase history.",

            "Potential High Value":
                "Customers showing signs of becoming valuable long-term buyers.",

            "At Risk":
                "Previously active customers whose purchases have become less recent.",

            "At Risk - High Value":
                "Previously valuable customers whose purchasing activity has declined.",

            "At Risk – High Value":
                "Previously valuable customers whose purchasing activity has declined.",

            "Lost Customers":
                "Customers who have not purchased for a long time.",

            "Other Customers":
                "Customers who do not clearly fit into the other defined segments."
        };

        function getSegmentDescription(segment) {
            const key = String(segment || "").trim();

            return segmentDescriptions[key]
                || "Customers grouped according to their RFM purchasing behaviour.";
        }

        const segmentGuide = [
            {
                name: "Champions",
                description: segmentDescriptions["Champions"]
            },
            {
                name: "Loyal Customers",
                description: segmentDescriptions["Loyal Customers"]
            },
            {
                name: "Potential Loyalists",
                description: segmentDescriptions["Potential Loyalists"]
            },
            {
                name: "Recent Customers",
                description: segmentDescriptions["Recent Customers"]
            },
            {
                name: "Potential High Value",
                description: segmentDescriptions["Potential High Value"]
            },
            {
                name: "At Risk",
                description: segmentDescriptions["At Risk"]
            },
            {
                name: "At Risk – High Value",
                description: segmentDescriptions["At Risk – High Value"]
            },
            {
                name: "Lost Customers",
                description: segmentDescriptions["Lost Customers"]
            },
            {
                name: "Other Customers",
                description: segmentDescriptions["Other Customers"]
            }
        ];

        const groups = {};

        a.forEach(x => {
            const segment = first(x, segmentKeys, "Unclassified");
            groups[segment] = (groups[segment] || 0) + 1;
        });

        const sortedGroups = Object.entries(groups)
            .sort((x, y) => y[1] - x[1]);

        const topSegment = sortedGroups[0]?.[0] || "—";

        const atRiskCount = a.filter(x =>
            String(first(x, segmentKeys, ""))
                .toLowerCase()
                .includes("at risk")
        ).length;

        const lostCount = a.filter(x =>
            String(first(x, segmentKeys, ""))
                .toLowerCase()
                .includes("lost")
        ).length;

        // Segment name with a short explanation underneath
        const segmentBadge = segment =>
    `<span class="pill">${esc(segment)}</span>`;

        const renderRecords = records =>
            table(
                [
                    "Customer ID",
                    "Recency (days)",
                    "Completed orders",
                    "Total spending",
                    "RFM score",
                    "Customer segment"
                ],
                records.slice(0, 100).map(x => row([
                    esc(x.CustomerID),
                    number(x.Recency),
                    number(x.Frequency),
                    formatMoneyRFM(x.Monetary),
                    esc(x.RFM_TotalScore),
                    segmentBadge(first(x, segmentKeys, "—"))
                ]))
            );

        pageContent.innerHTML =
            heading(
                "RFM analysis",
                "Understand customer behaviour and identify your most valuable and inactive customer groups."
            ) +

            `<div class="notice">
                RFM analysis evaluates customers using three dimensions:
                how recently they purchased, how frequently they purchased,
                and how much they spent.
            </div>

            <div class="metric-grid">
                ${metric(
                    "Customers analysed",
                    number(a.length),
                    "fa-users",
                    "Customers included in RFM analysis"
                )}

                ${metric(
                    "Customer segments",
                    number(sortedGroups.length),
                    "fa-layer-group",
                    "Distinct RFM groups identified"
                )}

                ${metric(
                    "Largest customer group",
                    esc(topSegment),
                    "fa-award",
                    number(sortedGroups[0]?.[1] || 0) + " customers"
                )}

                ${metric(
                    "At-risk customers",
                    number(atRiskCount),
                    "fa-clock",
                    "Customers classified as at risk"
                )}
            </div>

            <div class="content-grid">
                ${panel(
                    "Customer distribution",
                    "Number of customers in each RFM segment",
                    chart("rfmChart", "bar", [], [])
                )}

                ${panel(
                    "Segment composition",
                    "Proportion of customers across RFM groups",
                    chart("rfmShareChart", "doughnut", [], [], {
                        small: true
                    })
                )}
            </div>

            ${panel(
                "Understanding Customer Segments",
                "What each customer group means for your business",

                `<div style="overflow-x:auto;">
                    <table style="width:100%;border-collapse:collapse;">
                        <thead>
                            <tr>
                                <th style="text-align:left;padding:12px;">Customer segment</th>
                                <th style="text-align:left;padding:12px;">Meaning</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${segmentGuide.map((segment, index) => `
                                <tr>
                                    <td style="
                                        padding:12px;
                                        border-top:1px solid var(--border-color, #e8edf2);
                                        vertical-align:top;
                                        font-weight:600;
                                        white-space:nowrap;
                                    ">
                                        ${esc(segment.name)}
                                    </td>
                                    <td style="
                                        padding:12px;
                                        border-top:1px solid var(--border-color, #e8edf2);
                                        color:var(--text-secondary, #8993a4);
                                        line-height:1.6;
                                    ">
                                        ${esc(segment.description)}
                                    </td>
                                </tr>
                            `).join("")}
                        </tbody>
                    </table>
                </div>`
            )}

            <div class="content-grid equal">
                ${panel(
                    "Understanding RFM scoring",
                    "The three dimensions used to evaluate customers",
                    `<div class="detail-grid">
                        ${detail(
                            "Recency",
                            "Days since the customer's last purchase"
                        )}

                        ${detail(
                            "Frequency",
                            "Number of completed orders"
                        )}

                        ${detail(
                            "Monetary value",
                            "Total amount spent by the customer"
                        )}

                        ${detail(
                            "RFM score",
                            "Combined recency, frequency and monetary score"
                        )}
                    </div>`
                )}

                ${panel(
                    "Customer risk overview",
                    "Distribution of customers requiring attention",
                    `<div class="detail-grid">
                        ${detail(
                            "At-risk customers",
                            number(atRiskCount)
                        )}

                        ${detail(
                            "Lost customers",
                            number(lostCount)
                        )}

                        ${detail(
                            "Total customers analysed",
                            number(a.length)
                        )}
                    </div>

                    <div class="notice" style="margin-top:15px">
                        At-risk and lost customer groups can help identify
                        customers who may need further attention.
                    </div>`
                )}
            </div>

            ${panel(
                "Customer RFM records",
                "Explore individual customer behaviour and understand their RFM segment",

                `<div class="search-row" style="margin-bottom:15px">
                    <input
                        class="field"
                        id="rfmSearch"
                        placeholder="Search by Customer ID"
                    >

                    <button
                        class="btn btn-outline"
                        id="rfmReset">
                        <i class="fa-solid fa-rotate-left"></i>
                        Reset
                    </button>
                </div>

                <div id="rfmTable">
                    ${renderRecords(a)}
                </div>`
            )}`;

        // Customer distribution chart
        drawChart(
            "rfmChart",
            "bar",
            sortedGroups.map(x => x[0]),
            [{
                label: "Customers",
                data: sortedGroups.map(x => x[1])
            }]
        );

        // Segment composition chart
        drawChart(
            "rfmShareChart",
            "doughnut",
            sortedGroups.map(x => x[0]),
            [{
                label: "Customers",
                data: sortedGroups.map(x => x[1])
            }]
        );

        // Customer search
        const searchInput = document.getElementById("rfmSearch");
        const tableBox = document.getElementById("rfmTable");

        function renderRfmTable(search = "") {
            const filtered = a.filter(x =>
                String(x.CustomerID ?? "")
                    .toLowerCase()
                    .includes(search.trim().toLowerCase())
            );

            tableBox.innerHTML = renderRecords(filtered);
        }

        searchInput.addEventListener("input", () => {
            renderRfmTable(searchInput.value);
        });

        document.getElementById("rfmReset").onclick = () => {
            searchInput.value = "";
            renderRfmTable();
        };

    } catch (e) {
        pageContent.innerHTML =
            heading(
                "RFM analysis",
                "Understand customer behaviour through recency, frequency and monetary value."
            ) +
            errorBox(e);
    }
}


async function inactivity() {
    loading(
        "Customer activity",
        "See how recently customers have purchased from your business."
    );

    try {
        const d = await apiGet("/analytics/customer-inactivity");
        const a = arr(d);

        const statusOf = x => x.InactivityStatus || "Unknown";

        const groups = {
            Active: 0,
            "At Risk": 0,
            Inactive: 0,
            Dormant: 0,
            Unknown: 0
        };

        a.forEach(x => {
            const status = statusOf(x);
            groups[status] = (groups[status] || 0) + 1;
        });

        const atRiskTotal = groups["At Risk"] + groups.Inactive;

        pageContent.innerHTML =
            heading(
                "Customer activity",
                "Understand which customers are active and which may be drifting away."
            ) +

            `<div class="notice">
                Customers are grouped by how long it has been since their last completed purchase.
            </div>

            <div class="metric-grid">
                ${metric("Customers checked", number(a.length), "fa-users")}
                ${metric("Recently active customers", number(groups.Active), "fa-user-check")}
                ${metric("Customers at risk of leaving", number(atRiskTotal), "fa-clock")}
                ${metric("Long-inactive customers", number(groups.Dormant), "fa-user-clock")}
            </div>

            <div class="content-grid">
                ${panel(
                    "Customer activity overview",
                    "Number of customers in each activity group",
                    chart("inactiveChart", "doughnut", [], [], {small:true})
                )}

                ${panel(
                    "Activity groups explained",
                    "Customer groups based on time since last purchase",
                    `<div class="detail-grid">
                        ${detail("Active", "0–30 days")}
                        ${detail("At Risk", "31–90 days")}
                        ${detail("Inactive", "91–180 days")}
                        ${detail("Dormant", "More than 180 days")}
                    </div>`
                )}
            </div>

            <div class="content-grid equal">
                ${panel(
                    "Customers to follow up with",
                    "Customers who may need attention",
                    `<div class="detail-grid">
                        ${detail("At Risk", number(groups["At Risk"]))}
                        ${detail("Inactive", number(groups.Inactive))}
                        ${detail("Dormant", number(groups.Dormant))}
                        ${detail("Total needing attention", number(
                            groups["At Risk"] + groups.Inactive + groups.Dormant
                        ))}
                    </div>`
                )}

                ${panel(
                    "How this analysis works",
                    "Customer activity tracking",
                    `<div class="detail-grid">
                        ${detail("Data stored in", "MySQL database")}
                        ${detail("Grouping method", "Time since last purchase")}
                        ${detail("Customers checked", number(a.length))}
                    </div>`
                )}
            </div>

            ${panel(
                "Customer activity records",
                "Search for a customer to check their recent activity",
                `<div class="search-row" style="margin-bottom:15px">
                    <input class="field" id="inactiveSearch" placeholder="Search Customer ID">
                    <button class="btn btn-outline" id="inactiveReset">Reset</button>
                </div>
                <div id="inactiveTable"></div>`
            )}`;

        // Customer activity distribution chart
        drawChart(
            "inactiveChart",
            "doughnut",
            Object.keys(groups).filter(k => groups[k] > 0),
            [{
                label: "Customers",
                data: Object.keys(groups)
                    .filter(k => groups[k] > 0)
                    .map(k => groups[k])
            }]
        );

        // Customer records and search
        const searchInput = document.getElementById("inactiveSearch");
        const tableBox = document.getElementById("inactiveTable");

        function renderInactiveTable(search = "") {
            const filtered = a.filter(x =>
                String(x.CustomerID).includes(search.trim())
            );

            tableBox.innerHTML = table(
                [
                    "Customer ID",
                    "Last purchase",
                    "Days since last purchase",
                    "Activity group"
                ],
                filtered.slice(0, 100).map(x => {
                    const status = statusOf(x);

                    return row([
                        esc(x.CustomerID),
                        esc(formatDate(x.LastPurchaseDate)),
                        number(x.DaysSinceLastPurchase),
                        `<span class="pill ${
                            status === "Active" ? "" :
                            status === "Dormant" ? "bad" : "warn"
                        }">${esc(status)}</span>`
                    ]);
                })
            );
        }

        renderInactiveTable();

        searchInput.addEventListener("input", () => {
            renderInactiveTable(searchInput.value);
        });

        document.getElementById("inactiveReset").onclick = () => {
            searchInput.value = "";
            renderInactiveTable();
        };

    } catch (e) {
        pageContent.innerHTML =
            heading(
                "Customer activity",
                "Understand which customers are active and which may be drifting away."
            ) +
            errorBox(e);
    }
}




async function clv() {
    loading(
        "Customer value",
        "Explore how much value customers have generated through recorded purchases."
    );

    try {
        const d = await apiGet("/analytics/clv");
        const a = d.customers || [];

        const tierKeys = ["CLVSegment"];
        const valueKeys = ["HistoricalCLV"];

        const groups = {};

        a.forEach(x => {
            const tier = first(x, tierKeys, "Unclassified");
            groups[tier] = (groups[tier] || 0) + 1;
        });

        const sortedGroups = Object.entries(groups)
            .sort((x, y) => y[1] - x[1]);

        const totalValue = a.reduce(
            (sum, x) => sum + Number(first(x, valueKeys, 0)),
            0
        );

        const highestValueTier =
            sortedGroups.find(x => /vip|high/i.test(x[0]))?.[0]
            || sortedGroups[0]?.[0]
            || "—";

        pageContent.innerHTML =
            heading(
                "Customer value",
                "Understand how much value each customer has generated through recorded purchases."
            ) +

            `<div class="notice">
                This dashboard shows customer value calculated from past purchases.
                It does not predict how much customers may spend in the future.
            </div>

            <div class="metric-grid">
                ${metric("Customers evaluated", number(a.length), "fa-users")}
                ${metric("Total customer spending", money(totalValue), "fa-coins")}
                ${metric("Customer value groups", number(sortedGroups.length), "fa-layer-group")}
                ${metric("Highest-value customer group", esc(highestValueTier), "fa-crown")}
            </div>

            <div class="content-grid">
                ${panel(
                    "Customer distribution by value",
                    "Number of customers in each value group",
                    chart("clvChart", "bar", [], [])
                )}

                ${panel(
                    "Customer value group composition",
                    "Share of customers in each value group",
                    chart("clvShareChart", "doughnut", [], [], {small:true})
                )}
            </div>

            ${panel(
                "Understanding Customer Value Groups",
                "What each group tells us about customer spending",
                `<div class="detail-grid">
                    ${detail(
                        "VIP",
                        "Customers with the highest historical spending and strongest overall value to the business."
                    )}

                    ${detail(
                        "High Value",
                        "Customers who generate substantial revenue and have the potential to become VIP customers."
                    )}

                    ${detail(
                        "Medium Value",
                        "Customers with moderate historical spending who could grow into high-value customers."
                    )}

                    ${detail(
                        "Low Value",
                        "Customers with relatively low historical spending or limited purchase activity."
                    )}
                </div>

                <div class="notice" style="margin-top:15px">
                    Customer groups are based on historical customer value.
                    These descriptions explain the groups; they are not separate predictions.
                </div>`
            )}

            ${panel(
                "Individual customer value records",
                "Search for a customer to view their total spending",
                `<div class="search-row" style="margin-bottom:15px">
                    <input class="field" id="clvSearch" placeholder="Search Customer ID">
                    <button class="btn btn-outline" id="clvReset">Reset</button>
                </div>
                <div id="clvTable"></div>`
            )}`;

        // Customer distribution chart
        drawChart(
            "clvChart",
            "bar",
            sortedGroups.map(x => x[0]),
            [{
                label: "Customers",
                data: sortedGroups.map(x => x[1])
            }]
        );

        // Customer value group composition chart
        drawChart(
            "clvShareChart",
            "doughnut",
            sortedGroups.map(x => x[0]),
            [{
                label: "Customers",
                data: sortedGroups.map(x => x[1])
            }]
        );

        // Customer records and search
        const searchInput = document.getElementById("clvSearch");
        const tableBox = document.getElementById("clvTable");

        function renderClvTable(search = "") {
            const filtered = a.filter(x =>
                String(x.CustomerID ?? "").includes(search.trim())
            );

            tableBox.innerHTML = table(
                [
                    "Customer ID",
                    "Total spending",
                    "Customer value group"
                ],
                filtered.slice(0, 100).map(x => row([
                    esc(x.CustomerID),
                    money(x.HistoricalCLV),
                    `<span class="pill">${esc(x.CLVSegment)}</span>`
                ]))
            );
        }

        renderClvTable();

        searchInput.addEventListener("input", () =>
            renderClvTable(searchInput.value)
        );

        document.getElementById("clvReset").onclick = () => {
            searchInput.value = "";
            renderClvTable();
        };

    } catch (e) {
        pageContent.innerHTML =
            heading(
                "Customer value",
                "Explore customer value based on recorded purchases."
            ) +
            errorBox(e);
    }
}

async function products() {
    pageContent.innerHTML =
        heading(
            "Product intelligence",
            "Explore product details, sales performance and inventory activity."
        ) +
        `<section class="panel">
            <div class="search-row">
                <input class="field" id="productSearch" placeholder="Enter product name or StockCode">
                <button class="btn btn-primary" id="productFind">
                    <i class="fa-solid fa-magnifying-glass"></i> Search product
                </button>
            </div>
            <div id="productResult" class="empty-state">
                Search for a product to explore its details and performance.
            </div>
        </section>`;

    document.getElementById("productFind").onclick = async () => {
        const q = document.getElementById("productSearch").value.trim();

        if (!q) return toast("Enter a product name or StockCode.");

        const box = document.getElementById("productResult");
        box.innerHTML = `<span class="loader"></span> Loading product information...`;

        try {
            let d;

            try {
                d = await apiGet(`/products/${encodeURIComponent(q)}`);
            } catch (_) {
                d = await apiGet(`/products/search/${encodeURIComponent(q)}`);
            }

            const list = Array.isArray(d) ? d : arr(d).length ? arr(d) : [d];

            if (!list.length) {
                box.innerHTML = `<div class="empty-state">No matching products found.</div>`;
                return;
            }

            const product = list[0];
            const stock = first(product, ["StockCode", "stock_code"], q);

            let performanceHTML = "";
            let returnsHTML = "";

            // PRODUCT SALES PERFORMANCE
            try {
                const p = await apiGet(
                    `/products/${encodeURIComponent(stock)}/performance`
                );

                performanceHTML =
                    `<div class="section-label">PRODUCT SALES PERFORMANCE</div>
                    <div class="detail-grid">
                        ${detail("Stock code", p.StockCode)}
                        ${detail("Product description", p.Description)}
                        ${detail("Total quantity sold", number(p.TotalQuantitySold))}
                        ${detail("Total sales revenue", money(p.TotalRevenue))}
                        ${detail("Completed orders", number(p.TotalOrders))}
                    </div>`;
            } catch (e) {
                performanceHTML =
                    `<div class="notice">Product sales information is unavailable: ${esc(e.message)}</div>`;
            }

            // NEGATIVE-QUANTITY INVENTORY EVENTS
            try {
                const r = await apiGet(
                    `/products/${encodeURIComponent(stock)}/returns`
                );

                const events = arr(r.Events);
                const categories = arr(r.CategoryBreakdown);

                const categoryNames = {
                    "DAMAGED_OR_DISPOSED": "Damaged / disposed",
                    "CUSTOMER_RETURN": "Customer return evidence",
                    "OTHER_ADJUSTMENT": "Other inventory adjustment",
                    "UNCLASSIFIED": "Unclassified"
                };

                const categoryTotals = {};

                categories.forEach(c => {
                    categoryTotals[c.EventCategory] = {
                        count: Number(c.EventCount || 0),
                        quantity: Number(c.TotalQuantity || 0)
                    };
                });

                const categoryCard = (key, icon) => {
                    const item = categoryTotals[key] || {
                        count: 0,
                        quantity: 0
                    };

                    return metric(
                        categoryNames[key],
                        number(item.quantity),
                        icon,
                        `${number(item.count)} recorded events`
                    );
                };

                const ratio = Number(r.ReturnLikeRate || 0);

                returnsHTML =
                    `<div class="section-label">NEGATIVE-QUANTITY INVENTORY EVENTS</div>

                    <div class="notice">
                        This section displays recorded negative-quantity transactions.
                        These may represent damaged goods, disposal or inventory adjustments.
                        They are not automatically verified customer returns.
                    </div>

                    <div class="metric-grid">
                        ${metric(
                            "Negative quantity / sales ratio",
                            pct(ratio),
                            "fa-chart-pie",
                            "Negative quantity compared with positive quantity sold"
                        )}
                        ${metric(
                            "Total negative quantity",
                            number(r.TotalNegativeQuantity),
                            "fa-box-open",
                            `${number(r.TotalEvents)} recorded events`
                        )}
                    </div>

                    <div class="notice">
                        The negative quantity / sales ratio is not a customer return rate.
                        It compares recorded negative quantities with positive quantities sold.
                    </div>

                    <div class="section-label">EVENT CATEGORY SUMMARY</div>

                    <div class="metric-grid">
                        ${categoryCard("DAMAGED_OR_DISPOSED", "fa-box-open")}
                        ${categoryCard("CUSTOMER_RETURN", "fa-rotate-left")}
                        ${categoryCard("OTHER_ADJUSTMENT", "fa-arrows-rotate")}
                        ${categoryCard("UNCLASSIFIED", "fa-circle-question")}
                    </div>

                    <div class="section-label">INVENTORY EVENT BREAKDOWN</div>` +
                    table(
                        ["Event category", "Recorded events", "Total quantity"],
                        categories.map(c => row([
                            esc(categoryNames[c.EventCategory] || c.EventCategory),
                            number(c.EventCount),
                            number(c.TotalQuantity)
                        ]))
                    ) +
                    `<div class="section-label">RECORDED EVENT HISTORY</div>` +
                    table(
                        ["Invoice", "Date", "Quantity", "Recorded unit price", "Customer ID", "Event category"],
                        events.map(x => row([
                            esc(x.InvoiceNo),
                            esc(x.ReturnDate),
                            number(x.ReturnQuantity),
                            money(x.UnitPrice),
                            esc(x.CustomerID),
                            `<span class="pill">${esc(categoryNames[x.EventCategory] || x.EventCategory || "Unclassified")}</span>`
                        ]))
                    ) +
                    `<div class="notice">
                        Source data note: Unit prices are displayed as recorded in the dataset.
                        A recorded unit price of £0 does not establish that a customer received
                        a £0 refund or that a sale occurred at that price.
                        Customer IDs are displayed only when available in the source data.
                    </div>`;

            } catch (e) {
                returnsHTML =
                    `<div class="section-label">NEGATIVE-QUANTITY INVENTORY EVENTS</div>
                    <div class="notice">
                        Inventory event information could not be loaded.
                        ${esc(e.message)}
                    </div>`;
            }

            box.innerHTML =
                `<div class="section-label">PRODUCT DETAILS</div>
                <div class="detail-grid">
                    ${Object.entries(product)
                        .filter(([k, v]) => typeof v !== "object")
                        .map(([k, v]) => detail(k, v))
                        .join("")}
                </div>` +
                performanceHTML +
                returnsHTML;

        } catch (e) {
            box.innerHTML = errorBox(e);
        }
    };
}




async function returnAnalytics(page = 1) {
    const state = returnAnalytics.state || {
        search: "",
        category: "",
        start_date: "",
        end_date: "",
        page_size: 10
    };

    returnAnalytics.state = state;

    loading(
        "Negative-quantity event analysis",
        "Explore recorded negative-quantity transactions, their classifications and affected products."
    );

    try {
        const params = new URLSearchParams({
            limit: "10",
            page: String(page),
            page_size: String(state.page_size)
        });

        if (state.search) params.set("search", state.search);
        if (state.category) params.set("category", state.category);
        if (state.start_date) params.set("start_date", state.start_date);
        if (state.end_date) params.set("end_date", state.end_date);

        const d = await apiGet(`/analytics/returns?${params.toString()}`);

        const summary = d.Summary || {};
        const categories = d.CategoryBreakdown || [];
        const products = d.TopAffectedProducts || [];
        const events = d.RecentEvents || [];
        const pagination = d.Pagination || {};

        const currentPage = Number(pagination.CurrentPage || page);
        const totalPages = Number(pagination.TotalPages || 0);
        const totalRecords = Number(pagination.TotalRecords || 0);

        const categoryNames = {
            "DAMAGED_OR_DISPOSED": "Damaged / disposed",
            "CUSTOMER_RETURN": "Customer return evidence",
            "OTHER_ADJUSTMENT": "Other inventory adjustment",
            "UNCLASSIFIED": "Unclassified"
        };

        const categoryLabels = categories.map(
            x => categoryNames[x.EventCategory] || x.EventCategory
        );

        const categoryQuantities = categories.map(
            x => Number(x.TotalQuantity || 0)
        );

        const totalCategoryQuantity = categoryQuantities.reduce(
            (sum, quantity) => sum + quantity,
            0
        );

        pageContent.innerHTML =
            heading(
                "Negative-quantity event analysis",
                "Monitor recorded negative-quantity transactions and inventory-related activity.",
                `<button class="btn btn-outline" id="refreshReturns">
                    <i class="fa-solid fa-rotate"></i> Refresh
                </button>`
            ) +

            `<div class="notice">
                <strong>About this analysis:</strong>
                This dashboard analyses negative-quantity transactions
                recorded in the source dataset. These transactions may
                represent damaged goods, disposal or inventory adjustments.
                They are not automatically verified customer returns.
                Customer-linked information is displayed only when a
                Customer ID is available in the source data.
            </div>

            <div class="metric-grid">
                ${metric(
                    "Total negative-quantity events",
                    number(summary.TotalEvents),
                    "fa-file-invoice",
                    "Recorded transaction events"
                )}

                ${metric(
                    "Total negative quantity",
                    number(summary.TotalNegativeQuantity),
                    "fa-box-open",
                    "Absolute quantity across recorded events"
                )}

                ${metric(
                    "Affected products",
                    number(summary.AffectedProducts),
                    "fa-boxes-stacked",
                    "Unique products involved"
                )}

                ${metric(
                    "Events with Customer ID",
                    number(summary.CustomerLinkedEvents),
                    "fa-users",
                    "Events with an available customer identifier"
                )}
            </div>

            ${panel(
                "Search negative-quantity events",
                "Find records using a product code, description or invoice number",
                `<div class="filter-grid">

                    <div class="filter-field">
                        <label for="returnSearch">Search records</label>
                        <input
                            class="field"
                            id="returnSearch"
                            type="text"
                            placeholder="Product code, description or invoice"
                            value="${esc(state.search)}"
                        >
                    </div>

                    <div class="filter-field">
                        <label for="returnCategory">Event category</label>
                        <select class="field" id="returnCategory">
                            <option value="">All categories</option>
                            <option value="UNCLASSIFIED">Unclassified</option>
                            <option value="DAMAGED_OR_DISPOSED">Damaged / disposed</option>
                            <option value="CUSTOMER_RETURN">Customer return evidence</option>
                            <option value="OTHER_ADJUSTMENT">Other inventory adjustment</option>
                        </select>
                    </div>

                    <div class="filter-field">
                        <label for="returnStartDate">Start date</label>
                        <input
                            class="field"
                            id="returnStartDate"
                            type="date"
                            value="${esc(state.start_date)}"
                        >
                    </div>

                    <div class="filter-field">
                        <label for="returnEndDate">End date</label>
                        <input
                            class="field"
                            id="returnEndDate"
                            type="date"
                            value="${esc(state.end_date)}"
                        >
                    </div>

                    <div class="filter-field">
                        <label for="returnPageSize">Records per page</label>
                        <select class="field" id="returnPageSize">
                            <option value="5">5</option>
                            <option value="10">10</option>
                            <option value="20">20</option>
                            <option value="50">50</option>
                            <option value="100">100</option>
                        </select>
                    </div>

                    <div class="filter-actions">
                        <button class="btn btn-primary" id="applyReturnFilters">
                            <i class="fa-solid fa-filter"></i> Apply filters
                        </button>

                        <button class="btn btn-outline" id="resetReturnFilters">
                            Reset
                        </button>
                    </div>
                </div>`
            )}

            <div class="content-grid">

                ${panel(
                    "Negative quantity by category",
                    "Distribution of recorded negative quantity across event categories",
                    chart("returnCategoryChart", "doughnut", [], [], {small:true})
                )}

                ${panel(
                    "Event category breakdown",
                    "Compare event counts and negative quantities across categories",
                    `<div style="overflow-x:auto">
                        ${table(
                            [
                                "Event category",
                                "Events",
                                "Negative quantity",
                                "Share of total negative quantity (%)"
                            ],
                            categories.map(x => {
                                const quantity = Number(x.TotalQuantity || 0);

                                const share = totalCategoryQuantity > 0
                                    ? (quantity / totalCategoryQuantity) * 100
                                    : 0;

                                return row([
                                    esc(
                                        categoryNames[x.EventCategory] ||
                                        x.EventCategory
                                    ),
                                    number(x.EventCount),
                                    number(quantity),
                                    pct(share)
                                ]);
                            })
                        )}
                    </div>`
                )}

            </div>

            ${panel(
                "Most affected products",
                "Products with the highest recorded negative quantities",
                `<div style="overflow-x:auto">
                    ${table(
                        [
                            "Stock code",
                            "Product description",
                            "Events",
                            "Negative quantity",
                            "Unique invoices"
                        ],
                        products.map(x => row([
                            esc(x.StockCode),
                            esc(x.Description),
                            number(x.TotalEvents),
                            number(x.TotalNegativeQuantity),
                            number(x.TotalInvoices)
                        ]))
                    )}
                </div>`
            )}

            ${panel(
                "Negative-quantity event history",
                "Explore individual transactions matching your selected filters",

                `<div class="pagination-info">
                    Showing ${number(events.length)} records
                    out of ${number(totalRecords)} matching records.
                </div>

                <div class="notice">
                    Quantities represent the absolute magnitude of recorded
                    negative quantities. Unit prices are displayed as recorded
                    in the source dataset. They do not establish whether a
                    customer received a refund.
                </div>

                <div style="overflow-x:auto">
                    ${table(
                        [
                            "Invoice",
                            "Stock code",
                            "Product description",
                            "Date",
                            "Negative quantity",
                            "Recorded unit price",
                            "Customer ID",
                            "Event category"
                        ],

                        events.map(x => row([
                            esc(x.InvoiceNo),
                            esc(x.StockCode),
                            esc(x.Description),
                            esc(x.ReturnDate),
                            number(x.ReturnQuantity),
                            money(x.UnitPrice),
                            esc(x.CustomerID),
                            `<span class="pill">${
                                esc(
                                    categoryNames[x.EventCategory] ||
                                    x.EventCategory ||
                                    "Unclassified"
                                )
                            }</span>`
                        ]))
                    )}
                </div>

                <div class="pagination-controls">
                    <button
                        class="btn btn-outline"
                        id="previousReturnPage"
                        ${currentPage <= 1 ? "disabled" : ""}
                    >
                        <i class="fa-solid fa-chevron-left"></i> Previous
                    </button>

                    <span class="pagination-info">
                        Page ${totalPages === 0 ? 0 : currentPage}
                        of ${totalPages}
                    </span>

                    <button
                        class="btn btn-outline"
                        id="nextReturnPage"
                        ${currentPage >= totalPages ? "disabled" : ""}
                    >
                        Next <i class="fa-solid fa-chevron-right"></i>
                    </button>
                </div>`
            )}`;

        // Restore selected filters.
        document.getElementById("returnCategory").value = state.category;
        document.getElementById("returnPageSize").value =
            String(state.page_size);

        // Draw event category distribution.
        drawChart(
            "returnCategoryChart",
            "doughnut",
            categoryLabels,
            [{
                label: "Negative quantity",
                data: categoryQuantities
            }]
        );

        // Apply filters.
        document.getElementById("applyReturnFilters")
            .addEventListener("click", () => {

                state.search =
                    document.getElementById("returnSearch").value.trim();

                state.category =
                    document.getElementById("returnCategory").value;

                state.start_date =
                    document.getElementById("returnStartDate").value;

                state.end_date =
                    document.getElementById("returnEndDate").value;

                state.page_size =
                    Number(document.getElementById("returnPageSize").value);

                if (
                    state.start_date &&
                    state.end_date &&
                    state.start_date > state.end_date
                ) {
                    toast("Start date cannot be after end date.");
                    return;
                }

                returnAnalytics(1);
            });

        // Reset all filters.
        document.getElementById("resetReturnFilters")
            .addEventListener("click", () => {

                state.search = "";
                state.category = "";
                state.start_date = "";
                state.end_date = "";
                state.page_size = 10;

                returnAnalytics(1);
            });

        // Refresh current results.
        document.getElementById("refreshReturns")
            ?.addEventListener("click", () => {
                returnAnalytics(currentPage);
            });

        // Previous page.
        document.getElementById("previousReturnPage")
            ?.addEventListener("click", () => {
                if (currentPage > 1) {
                    returnAnalytics(currentPage - 1);
                }
            });

        // Next page.
        document.getElementById("nextReturnPage")
            ?.addEventListener("click", () => {
                if (currentPage < totalPages) {
                    returnAnalytics(currentPage + 1);
                }
            });

    } catch (e) {
        pageContent.innerHTML =
            heading(
                "Negative-quantity event analysis",
                "Analyse recorded negative-quantity transactions."
            ) + errorBox(e);
    }
}



async function geography() {
    loading(
        "Geographic sales analysis",
        "Explore revenue performance across countries."
    );

    try {
        const d = await apiGet("/analytics/country-sales");
        const a = d.country_sales || arr(d);

        const topCountry = a.length
            ? first(a[0], ["Country", "country"], "—")
            : "—";

        const topRevenue = a.length
            ? first(a[0], ["TotalRevenue", "total_revenue"], 0)
            : 0;

        const topCountries = a.slice(0, 8);

        pageContent.innerHTML =
            heading(
                "Geographic sales analysis",
                "Compare revenue and identify the strongest-performing countries."
            ) +

            `<div class="notice">
                This dashboard presents sales revenue grouped by country.
                It helps identify the leading markets and compare the
                contribution of different countries to overall sales.
            </div>

            <div class="metric-grid">
                ${metric(
                    "Countries with sales",
                    number(a.length),
                    "fa-globe",
                    "Countries represented in your sales data"
                )}

                ${metric(
                    "Highest-revenue country",
                    esc(topCountry),
                    "fa-location-dot",
                    "Country with the highest recorded revenue"
                )}

                ${metric(
                    "Highest country revenue",
                    money(topRevenue),
                    "fa-coins",
                    "Revenue generated by the leading country"
                )}

                ${metric(
                    "Analysis view",
                    "Country sales",
                    "fa-chart-column",
                    "Revenue comparison by country"
                )}
            </div>

            <div class="content-grid">
                ${panel(
                    "Revenue distribution by country",
                    "Top 8 countries ranked by total sales revenue",
                    chart("geoChart", "bar", [], [])
                )}

                ${panel(
                    "Top-performing countries",
                    "Revenue comparison across the 10 leading countries",
                    `<div style="overflow-x:auto">
                        ${table(
                            ["Country", "Total revenue"],
                            a.slice(0, 10).map(x =>
                                row([
                                    esc(first(x, ["Country", "country"])),
                                    money(first(x, ["TotalRevenue", "total_revenue"]))
                                ])
                            )
                        )}
                    </div>`
                )}
            </div>

            ${panel(
                "Complete country sales ranking",
                "All countries ranked by their recorded sales revenue",
                `<div style="overflow-x:auto">
                    ${table(
                        ["Country", "Total revenue"],
                        a.map((x, index) =>
                            row([
                                esc(first(x, ["Country", "country"])),
                                money(first(x, ["TotalRevenue", "total_revenue"]))
                            ])
                        )
                    )}
                </div>`
            )}`;

        // Revenue comparison chart.
        drawChart(
            "geoChart",
            "bar",
            topCountries.map(x =>
                first(x, ["Country", "country"])
            ),
            [{
                label: "Total revenue",
                data: topCountries.map(x =>
                    Number(
                        first(x, ["TotalRevenue", "total_revenue"], 0)
                    )
                )
            }]
        );

    } catch (e) {
        pageContent.innerHTML =
            heading(
                "Geographic sales analysis",
                "Explore revenue performance across countries."
            ) + errorBox(e);
    }
}


async function financial() {
    loading(
        "Financial impact",
        "Review completed sales and cancellation-related revenue impact."
    );

    try {
        const d = await apiGet("/analytics/financial-impact");
        const obj = Array.isArray(d) ? d[0] || {} : d;

        // Financial values
        const completedRevenue = Number(first(obj, [
            "CompletedRevenue",
            "completed_revenue",
            "revenue"
        ], 0));

        const cancelledRevenue = Number(first(obj, [
            "CancelledRevenue",
            "cancelled_revenue",
            "cancellation_value"
        ], 0));

        const netRevenue = Number(first(obj, [
            "NetRevenueAfterCancellations",
            "NetRevenue",
            "net_revenue"
        ], completedRevenue - cancelledRevenue));

        // Order counts
        const completedOrders = Number(first(obj, [
            "CompletedOrders",
            "completed_orders"
        ], 0));

        const cancelledOrders = Number(first(obj, [
            "CancelledOrders",
            "cancelled_orders"
        ], 0));

        const totalOrders = Number(first(obj, [
            "TotalOrders",
            "total_orders"
        ], completedOrders + cancelledOrders));

        // Calculate the precise cancellation rate when counts are available
        const apiRate = Number(first(obj, [
            "CancellationRate",
            "cancellation_rate"
        ], 0));

        const cancellationRate = totalOrders > 0
            ? (cancelledOrders / totalOrders) * 100
            : apiRate;

        const completedShare = totalOrders > 0
            ? (completedOrders / totalOrders) * 100
            : 0;

        const cancelledShare = totalOrders > 0
            ? (cancelledOrders / totalOrders) * 100
            : 0;

        pageContent.innerHTML =
            heading(
                "Financial impact",
                "Understand completed sales and cancellation-related revenue impact."
            ) +

            `<div class="notice">
                This analysis compares revenue from completed orders with the
                gross order value associated with cancelled orders.
                Cancelled value is not necessarily an actual cash loss.
            </div>

            <div class="metric-grid">
                ${metric(
                    "Completed revenue",
                    money(completedRevenue),
                    "fa-circle-check"
                )}

                ${metric(
                    "Cancelled order value",
                    money(cancelledRevenue),
                    "fa-ban"
                )}

                ${metric(
                    "Net revenue",
                    money(netRevenue),
                    "fa-scale-balanced"
                )}

                ${metric(
                    "Cancellation rate",
                    pct(cancellationRate),
                    "fa-chart-pie"
                )}
            </div>

            <div class="content-grid">
                ${panel(
                    "Order status breakdown",
                    "Distribution of completed and cancelled orders",
                    chart("financialOrderChart", "doughnut", [], [], {small:true})
                )}

                ${panel(
                    "Order statistics",
                    "Number of orders by status",
                    `<div class="detail-grid">
                        ${detail("Total orders", number(totalOrders))}
                        ${detail("Completed orders", number(completedOrders))}
                        ${detail("Cancelled orders", number(cancelledOrders))}
                        ${detail("Completed order share", pct(completedShare))}
                        ${detail("Cancelled order share", pct(cancelledShare))}
                    </div>`
                )}
            </div>

            ${panel(
                "Revenue breakdown",
                "How completed and cancelled order values contribute to the overall figures",
                `<div class="detail-grid">
                    ${detail("Revenue from completed orders", money(completedRevenue))}
                    ${detail("Gross value of cancelled orders", money(cancelledRevenue))}
                    ${detail("Revenue after cancellations", money(netRevenue))}
                    ${detail("Cancellation rate", pct(cancellationRate))}
                </div>`
            )}

            <div class="notice">
                <strong>How to interpret these figures:</strong>
                Completed revenue represents sales from completed orders.
                Cancelled order value represents the gross value associated
                with cancelled orders. Net revenue is completed revenue after
                accounting for cancelled order value in this analysis.
            </div>`;

        drawChart(
            "financialOrderChart",
            "doughnut",
            ["Completed orders", "Cancelled orders"],
            [{
                label: "Orders",
                data: [completedOrders, cancelledOrders]
            }]
        );

    } catch (e) {
        pageContent.innerHTML =
            heading(
                "Financial impact",
                "Review completed sales and cancellation-related revenue impact."
            ) + errorBox(e);
    }
}



async function anomalies() {
    pageContent.innerHTML =
        heading(
            "Anomaly detection",
            "Identify unusual customer behaviour and manage investigation records."
        ) +

        `<div class="content-grid equal">

            <section class="panel">
                <div class="panel-title">Customer anomaly detection</div>
                <div class="panel-subtitle">
                    Analyse a customer or manually add them to the investigation database.
                </div>

                <div class="search-row" style="margin-top:15px">
                    <input class="field" id="anomalyCustomer"
                        placeholder="Enter Customer ID">

                    <button class="btn btn-primary" id="checkCustomer">
                        Analyse customer
                    </button>

                    <button class="btn btn-primary" id="addAnomalyInvestigation">
                        Add to Anomaly Customers
                    </button>
                </div>

                <div id="customerAnomalyResult" class="empty-state">
                    Enter a Customer ID to analyse.
                </div>
            </section>

            <section class="panel">
                <div class="panel-title">Transaction anomaly detection</div>
                <div class="panel-subtitle">
                    Analyse an invoice for unusual transaction patterns.
                </div>

                <div class="search-row" style="margin-top:15px">
                    <input class="field" id="anomalyInvoice"
                        placeholder="Enter Invoice Number">

                    <button class="btn btn-primary" id="checkInvoice">
                        Analyse transaction
                    </button>
                </div>

                <div id="transactionAnomalyResult" class="empty-state">
                    Enter an invoice number to analyse.
                </div>
            </section>

        </div>

        <section class="panel" style="margin-top:22px">
            <div class="panel-head">
                <div>
                    <div class="panel-title">Anomaly investigation records</div>
                    <div class="panel-subtitle">
                        View, search, update and delete saved customer investigations.
                    </div>
                </div>

                <button class="btn btn-outline" id="refreshAnomalies">
                    <i class="fa-solid fa-rotate"></i> Refresh
                </button>
            </div>

            <div class="search-row" style="margin-bottom:18px">
                <input class="field" id="anomalySearch"
                    placeholder="Search Customer ID, status or notes">

                <button class="btn btn-primary" id="searchAnomalies">
                    Search
                </button>
            </div>

            <div id="anomalyRecordsTable">
                <span class="loader"></span> Loading records...
            </div>
        </section>`;

    // CUSTOMER ANALYSIS
    document.getElementById("checkCustomer").onclick = () => {
        const id = document.getElementById("anomalyCustomer").value.trim();

        if (!id) {
            toast("Enter a Customer ID.");
            return;
        }

        runPrediction(
            "customerAnomalyResult",
            `/ml/customer-anomaly/${encodeURIComponent(id)}`,
            id
        );
    };

    // CREATE
    document.getElementById("addAnomalyInvestigation").onclick =
        async () => {
            const id =
                document.getElementById("anomalyCustomer").value.trim();

            if (!id || !/^\d+$/.test(id) || Number(id) <= 0) {
                toast("Enter a valid Customer ID.");
                return;
            }

            const button =
                document.getElementById("addAnomalyInvestigation");

            button.disabled = true;
            button.textContent = "Saving...";

            try {
                const result = await apiSend(
                    "POST",
                    `/anomaly-customers?customer_id=${encodeURIComponent(id)}`
                );

                toast(result.message || "Customer added successfully.");

                await loadAnomalyRecords();

            } catch (e) {
                toast(e.message);
            } finally {
                button.disabled = false;
                button.innerHTML =
                    `<i class="fa-solid fa-clipboard-check"></i>
                     Add to Anomaly Customers`;
            }
        };

    // TRANSACTION ANALYSIS
    document.getElementById("checkInvoice").onclick = () => {
        const invoice =
            document.getElementById("anomalyInvoice").value.trim();

        if (!invoice) {
            toast("Enter an invoice number.");
            return;
        }

        runPrediction(
            "transactionAnomalyResult",
            `/ml/transaction-anomaly/${encodeURIComponent(invoice)}`
        );
    };

    // READ / SEARCH
    document.getElementById("searchAnomalies").onclick = () => {
        loadAnomalyRecords(
            document.getElementById("anomalySearch").value.trim()
        );
    };

    document.getElementById("anomalySearch").addEventListener(
        "keydown",
        event => {
            if (event.key === "Enter") {
                loadAnomalyRecords(
                    document.getElementById("anomalySearch").value.trim()
                );
            }
        }
    );

    document.getElementById("refreshAnomalies").onclick = () => {
        document.getElementById("anomalySearch").value = "";
        loadAnomalyRecords();
    };

    await loadAnomalyRecords();
}


// READ: LOAD AND DISPLAY SAVED RECORDS
async function loadAnomalyRecords(search = "") {
    const box = document.getElementById("anomalyRecordsTable");

    if (!box) return;

    box.innerHTML = `<span class="loader"></span> Loading records...`;

    try {
        const path = search
            ? `/anomaly-customers?search=${encodeURIComponent(search)}`
            : "/anomaly-customers";

        const data = await apiGet(path);
        const records = data.anomaly_customers || [];

        if (!records.length) {
            box.innerHTML = `
                <div class="empty-state">
                    No anomaly investigation records found.
                </div>`;
            return;
        }

        box.innerHTML = `
            <div class="table-wrap">
                <table>
                    <thead>
                        <tr>
                            <th>Anomaly ID</th>
                            <th>Customer ID</th>
                            <th>Detection Date</th>
                            <th>Status</th>
                            <th>Notes</th>
                            <th>Actions</th>
                        </tr>
                    </thead>

                    <tbody>
                        ${records.map(record => `
                            <tr>
                                <td>${esc(record.AnomalyID)}</td>
                                <td>${esc(record.CustomerID)}</td>
                                <td>${esc(record.DetectionDate || "—")}</td>

                                <td>
                                    <select class="field"
                                        id="anomalyStatus-${record.AnomalyID}">
                                        <option value="OPEN"
                                            ${record.AnomalyStatus === "OPEN" ? "selected" : ""}>
                                            OPEN
                                        </option>

                                        <option value="UNDER REVIEW"
                                            ${record.AnomalyStatus === "UNDER REVIEW" ? "selected" : ""}>
                                            UNDER REVIEW
                                        </option>

                                        <option value="RESOLVED"
                                            ${record.AnomalyStatus === "RESOLVED" ? "selected" : ""}>
                                            RESOLVED
                                        </option>
                                    </select>
                                </td>

                                <td>
                                    <input class="field"
                                        id="anomalyNotes-${record.AnomalyID}"
                                        value="${esc(record.Notes || "")}"
                                        placeholder="Add notes">
                                </td>

                                <td>
                                    <button class="btn btn-primary"
                                        data-save-anomaly="${record.AnomalyID}">
                                        Save
                                    </button>

                                    <button class="btn btn-outline"
                                        data-delete-anomaly="${record.AnomalyID}">
                                        Delete
                                    </button>
                                </td>
                            </tr>
                        `).join("")}
                    </tbody>
                </table>
            </div>
            <div class="panel-subtitle" style="margin-top:12px">
                ${records.length} investigation record(s)
            </div>
        `;

        // UPDATE BUTTONS
        box.querySelectorAll("[data-save-anomaly]").forEach(button => {
            button.onclick = async () => {
                const id = button.dataset.saveAnomaly;

                const status =
                    document.getElementById(`anomalyStatus-${id}`).value;

                const notes =
                    document.getElementById(`anomalyNotes-${id}`).value;

                button.disabled = true;
                button.textContent = "Saving...";

                try {
                    await apiSend(
                        "PUT",
                        `/anomaly-customers/${id}` +
                        `?status=${encodeURIComponent(status)}` +
                        `&notes=${encodeURIComponent(notes)}`
                    );

                    toast("Investigation record updated.");
                    await loadAnomalyRecords(
                        document.getElementById("anomalySearch").value.trim()
                    );

                } catch (e) {
                    toast(e.message);
                    button.disabled = false;
                    button.textContent = "Save";
                }
            };
        });

        // DELETE BUTTONS
        box.querySelectorAll("[data-delete-anomaly]").forEach(button => {
            button.onclick = async () => {
                const id = button.dataset.deleteAnomaly;

                if (!confirm(
                    `Are you sure you want to delete investigation record ${id}?`
                )) {
                    return;
                }

                button.disabled = true;

                try {
                    await apiSend(
                        "DELETE",
                        `/anomaly-customers/${id}`
                    );

                    toast("Investigation record deleted.");

                    await loadAnomalyRecords(
                        document.getElementById("anomalySearch").value.trim()
                    );

                } catch (e) {
                    toast(e.message);
                    button.disabled = false;
                }
            };
        });

    } catch (e) {
        box.innerHTML = errorBox(e);
    }
}





async function runPrediction(target, path, customerId = null) {
    const box = document.getElementById(target);
    box.innerHTML = `<span class="loader"></span> Analysing...`;

    try {
        const d = await apiGet(path);

        let html = `<div class="section-label">ANALYSIS RESULTS</div>
                    <div class="detail-grid">`;

        for (const [key, value] of Object.entries(d)) {
            if (value !== null && typeof value === "object") {
                const entries = Array.isArray(value)
                    ? value.map((v, i) => [i + 1, v])
                    : Object.entries(value);

                html += `
                    </div>
                    ${panel(
                        key,
                        "Model analysis details",
                        table(
                            ["Parameter", "Value"],
                            entries.map(([k, v]) => row([
                                esc(k),
                                esc(typeof v === "object" && v !== null
                                    ? JSON.stringify(v) : v)
                            ]))
                        )
                    )}
                    <div class="detail-grid">`;
            } else {
                html += detail(key, value === null ? "N/A" : String(value));
            }
        }

        html += `</div>`;
        box.innerHTML = html;

        // Always show the manual save button for customer analysis
        if (target === "customerAnomalyResult") {

            const selectedCustomer =
                customerId ||
                document.getElementById("anomalyCustomer")?.value.trim();

            if (selectedCustomer) {
                const button = document.createElement("button");

                button.className = "btn btn-primary";
                button.innerHTML =
                    `<i class="fa-solid fa-clipboard-check"></i>
                     Add to Anomaly Customers`;

                button.style.marginTop = "18px";

                box.appendChild(button);

                button.onclick = async () => {
                    button.disabled = true;
                    button.textContent = "Saving...";

                    try {
                        const result = await apiSend(
                            "POST",
                            `/anomaly-customers?customer_id=${encodeURIComponent(selectedCustomer)}`
                   );

                        toast(result.message || "Customer saved successfully.");
                        button.textContent = "Added to Anomaly Customers";

                    } catch (e) {
                        toast(e.message);
                        button.disabled = false;
                        button.textContent = "Add to Anomaly Customers";
                    }
                };
            }
        }

    } catch (e) {
        box.innerHTML = errorBox(e);
    }
}


async function investigation() {
    pageContent.innerHTML =
        heading(
            "Investigation center",
            "Explore customer and product records to understand sales activity and identify unusual patterns."
        ) +
        `<section class="panel">
            <div class="panel-head">
                <div>
                    <div class="panel-title">Start an investigation</div>
                    <div class="panel-subtitle">
                        Search using a customer ID or product stock code
                    </div>
                </div>
            </div>

            <div class="search-row">
                <select class="field" id="investigationType">
                    <option value="customer">Customer ID</option>
                    <option value="product">Product StockCode</option>
                </select>

                <input
                    class="field"
                    id="investigationId"
                    placeholder="Enter Customer ID"
                >

                <button class="btn btn-primary" id="investigate">
                    <i class="fa-solid fa-magnifying-glass"></i>
                    Investigate
                </button>
            </div>

            <div id="investigationResult" class="empty-state">
                Select an investigation type and enter an ID to begin.
            </div>
        </section>`;

    const typeInput = document.getElementById("investigationType");
    const idInput = document.getElementById("investigationId");
    const button = document.getElementById("investigate");
    const box = document.getElementById("investigationResult");

    // Update input placeholder based on investigation type
    typeInput.addEventListener("change", () => {
        idInput.value = "";
        idInput.placeholder =
            typeInput.value === "customer"
                ? "Enter Customer ID"
                : "Enter Product StockCode";
    });

    // Convert database field names into readable labels
    function readableLabel(key) {
        const labels = {
            CustomerID: "Customer ID",
            StockCode: "Product StockCode",
            InvoiceNo: "Invoice number",
            InvoiceDate: "Order date",
            OrderStatus: "Order status",
            TotalInvoices: "Total invoices",
            TotalOrders: "Total orders",
            TotalQuantity: "Total quantity",
            TotalRevenue: "Total revenue",
            TotalSpend: "Total spending",
            UniqueProducts: "Different products purchased",
            LineItems: "Number of line items",
            TotalItems: "Total items",
            TotalSold: "Total quantity sold",
            TotalNegativeQuantity: "Total negative quantity",
            TotalEvents: "Total events",
            ReturnQuantity: "Negative quantity",
            ReturnDate: "Event date",
            UnitPrice: "Unit price",
            Country: "Country",
            Description: "Product description",
            FirstPurchase: "First purchase",
            LastPurchase: "Last purchase",
            DaysSinceLastPurchase: "Days since last purchase",
            InactivityStatus: "Activity status",
            HistoricalCLV: "Historical customer value",
            CLVSegment: "Customer value tier"
        };

        if (labels[key]) return labels[key];

        return String(key)
            .replace(/([a-z])([A-Z])/g, "$1 $2")
            .replace(/_/g, " ")
            .replace(/\b\w/g, c => c.toUpperCase());
    }

    // Format values based on their field names
    function formatValue(key, value) {
        if (value === null || value === undefined || value === "") {
            return "—";
        }

        const lowerKey = String(key).toLowerCase();

        if (
            typeof value === "number" &&
            /(revenue|spend|amount|unitprice|historicalclv|value)/i.test(key)
        ) {
            return money(value);
        }

        if (
            typeof value === "number" &&
            /(quantity|orders|invoices|items|products|events|days|count|sold)/i.test(key)
        ) {
            return number(value);
        }

        if (typeof value === "number") {
            return Number(value).toLocaleString("en-IN", {
                maximumFractionDigits: 2
            });
        }

        if (typeof value === "boolean") {
            return value ? "Yes" : "No";
        }

        if (typeof value === "object") {
            return JSON.stringify(value);
        }

        return String(value);
    }

    // Display order status clearly
    function formatCell(key, value) {
        if (value === null || value === undefined) {
            return "—";
        }

        if (String(key).toLowerCase() === "orderstatus") {
            const status = String(value).toUpperCase();

            let cssClass = "";

            if (status === "CANCELLED") {
                cssClass = "bad";
            } else if (status === "COMPLETED") {
                cssClass = "";
            } else {
                cssClass = "warn";
            }

            return `<span class="pill ${cssClass}">
                ${esc(status)}
            </span>`;
        }

        return esc(formatValue(key, value));
    }

    // Render arrays of records as readable tables
    function renderRecords(title, records) {
        if (!Array.isArray(records) || records.length === 0) {
            return `
                <div class="section-label">${esc(readableLabel(title))}</div>
                <div class="notice">No records available in this section.</div>
            `;
        }

        const columns = [
            ...new Set(records.flatMap(item => Object.keys(item)))
        ];

        return `
            <div class="section-label">${esc(readableLabel(title))}</div>
            <div class="notice">
                ${number(records.length)} records found
            </div>
            ${table(
                columns.map(readableLabel),
                records.map(item =>
                    row(
                        columns.map(column =>
                            formatCell(column, item[column])
                        )
                    )
                )
            )}
        `;
    }

    // Render nested objects as readable detail cards
    function renderObject(title, obj) {
        const entries = Object.entries(obj);

        if (!entries.length) {
            return "";
        }

        return panel(
            readableLabel(title),
            "Additional investigation details",
            `<div class="detail-grid">
                ${entries.map(([key, value]) =>
                    detail(
                        readableLabel(key),
                        formatValue(key, value)
                    )
                ).join("")}
            </div>`
        );
    }

    async function runInvestigation() {
        const type = typeInput.value;
        const id = idInput.value.trim();

        if (!id) {
            toast("Enter an identifier.");
            return;
        }

        box.innerHTML =
            `<span class="loader"></span> Loading investigation records...`;

        button.disabled = true;

        try {
            const d = await apiGet(
                `/investigation/${type}/${encodeURIComponent(id)}`
            );

            if (!d || typeof d !== "object") {
                throw new Error("No investigation data was returned.");
            }

            let summaryHTML = "";
            let recordsHTML = "";
            let additionalHTML = "";

            for (const [key, value] of Object.entries(d)) {

                // Arrays of records
                if (Array.isArray(value)) {
                    recordsHTML += renderRecords(key, value);
                }

                // Nested objects
                else if (value !== null && typeof value === "object") {
                    additionalHTML += renderObject(key, value);
                }

                // Individual summary values
                else {
                    summaryHTML += detail(
                        readableLabel(key),
                        formatValue(key, value)
                    );
                }
            }

            box.innerHTML =
                `<div class="section-label">INVESTIGATION SUMMARY</div>

                <div class="detail-grid">
                    ${summaryHTML || "No summary information available."}
                </div>` +

                (recordsHTML
                    ? `<div style="margin-top:25px">${recordsHTML}</div>`
                    : "") +

                (additionalHTML
                    ? `<div style="margin-top:25px">${additionalHTML}</div>`
                    : "");

        } catch (e) {
            box.innerHTML = errorBox(e);
        } finally {
            button.disabled = false;
        }
    }

    button.onclick = runInvestigation;

    // Allow Enter key to start the investigation
    idInput.addEventListener("keydown", event => {
        if (event.key === "Enter") {
            runInvestigation();
        }
    });
}

async function checkConnection() {
    const dot = document.querySelector(".status-dot");
    const label = document.getElementById("connectionText");

    try {
        await apiGet("/health");

        dot.className = "status-dot online";
        label.textContent = "All systems operational";

    } catch (_) {
        dot.className = "status-dot offline";
        label.textContent = "Connection unavailable";
    }
}
navButtons.forEach(b=>b.addEventListener("click",()=>{render(b.dataset.page);document.getElementById("sidebar").classList.remove("open")}));
document.getElementById("mobileMenu").addEventListener("click",()=>document.getElementById("sidebar").classList.toggle("open"));
document.getElementById("todayLabel").textContent=new Date().toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"});
checkConnection();render("overview");

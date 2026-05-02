const auditButton = document.getElementById("auditButton");
const statusEl = document.getElementById("status");
const resultEl = document.getElementById("result");
const lcpEl = document.getElementById("lcp");
const clsEl = document.getElementById("cls");
const fidEl = document.getElementById("fid");
const suggestionList = document.getElementById("suggestionList");

const endpoint = "http://localhost:4000/api/audit";

async function updateStatus(text) {
    if (statusEl) statusEl.textContent = text;
}

async function fetchActiveTabUrl() {
    return new Promise((resolve) => {
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            resolve(tabs[0]?.url || "");
        });
    });
}

function formatValue(metric, value) {
    if (value === null || value === undefined) return "—";
    return metric === "cls" ? Number(value).toFixed(3) : `${Math.round(value)} ms`;
}

async function performAudit() {
    updateStatus("Loading active tab...");
    const url = await fetchActiveTabUrl();
    if (!url) {
        updateStatus("Unable to read the active tab URL.");
        return;
    }

    updateStatus(`Auditing ${url}`);
    try {
        const response = await fetch(`${endpoint}?url=${encodeURIComponent(url)}`);
        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(errorText || "Audit failed");
        }
        const data = await response.json();

        if (lcpEl) lcpEl.textContent = formatValue("lcp", data.metrics.lcp);
        if (clsEl) clsEl.textContent = formatValue("cls", data.metrics.cls);
        if (fidEl) fidEl.textContent = formatValue("fid", data.metrics.fid);

        if (suggestionList) {
            suggestionList.innerHTML = "";
            data.suggestions.forEach((suggestion) => {
                const item = document.createElement("li");
                item.textContent = suggestion;
                suggestionList.appendChild(item);
            });
        }

        if (resultEl) resultEl.classList.remove("hidden");
        updateStatus("Audit complete.");
    } catch (error) {
        updateStatus(`Error: ${error.message}`);
    }
}

if (auditButton) {
    auditButton.addEventListener("click", () => {
        performAudit();
    });
}

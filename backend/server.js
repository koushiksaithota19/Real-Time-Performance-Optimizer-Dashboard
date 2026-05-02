import express from "express";
import cors from "cors";
import { createServer } from "http";
import { WebSocketServer } from "ws";
import lighthouse from "lighthouse";
import { launch as launchChrome } from "chrome-launcher";
import { generateSuggestions } from "./utils/suggestions.js";

const app = express();
const port = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

app.get("/api/audit", async (req, res) => {
    const targetUrl = req.query.url;
    if (!targetUrl || typeof targetUrl !== "string") {
        return res.status(400).json({ error: "URL query parameter is required." });
    }

    let chrome;
    try {
        broadcast({ message: `Starting audit for ${targetUrl}` });
        chrome = await launchChrome({ chromeFlags: ["--headless", "--no-sandbox", "--disable-gpu"] });
        const options = { port: chrome.port, output: "json", onlyCategories: ["performance"] };
        const runnerResult = await lighthouse(targetUrl, options);
        const reportJson = runnerResult.lhr;

        const audits = reportJson.audits || {};
        const metrics = {
            lcp: audits["largest-contentful-paint"]?.numericValue ?? null,
            cls: audits["cumulative-layout-shift"]?.numericValue ?? null,
            fid: audits["first-input-delay"]?.numericValue ?? audits["max-potential-fid"]?.numericValue ?? null,
            ttfb: audits["server-response-time"]?.numericValue ?? audits["time-to-first-byte"]?.numericValue ?? null,
        };

        const score = (reportJson.categories?.performance?.score ?? 0) * 100;
        const suggestions = generateSuggestions(metrics, reportJson);
        const payload = {
            url: targetUrl,
            metrics,
            score,
            suggestions,
            timestamp: new Date().toISOString(),
        };

        broadcast({ message: `Audit complete for ${targetUrl}`, metrics: payload.metrics });
        res.json(payload);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Unable to complete audit. Ensure Chrome is installed and accessible." });
    } finally {
        if (chrome) {
            await chrome.kill();
        }
    }
});

const httpServer = createServer(app);
const wsServer = new WebSocketServer({ server: httpServer, path: "/live" });

function broadcast(payload) {
    const message = JSON.stringify(payload);
    wsServer.clients.forEach((client) => {
        if (client.readyState === client.OPEN) {
            client.send(message);
        }
    });
}

wsServer.on("connection", (socket) => {
    socket.send(JSON.stringify({ message: "Connected to the real-time performance engine." }));
    socket.on("message", (message) => {
        console.log("WebSocket received:", message.toString());
    });
});

setInterval(() => {
    broadcast({ message: "Backend live watch active", timestamp: new Date().toISOString() });
}, 10000);

httpServer.listen(port, () => {
    console.log(`Backend server listening on http://localhost:${port}`);
});

import express from "express";
import cors from "cors";
import fs from "fs";
import path from "path";
import { scrapeAll, getLatestSnapshot, compareProducts } from "./scraper.js";

const app = express();
app.use(cors());
const PORT = 4000;

const SNAPSHOT_DIR = path.join(process.cwd(), "snapshots");

// Function to delete older snapshot files if more than 5 exist
function deleteOldSnapshots() {
  const files = fs
    .readdirSync(SNAPSHOT_DIR)
    .filter((f) => f.startsWith("new_items_") && f.endsWith(".json"))
    .sort(); // Sort by filename (timestamp order)

  if (files.length > 5) {
    const filesToDelete = files.slice(0, files.length - 5); // Keep the 5 most recent
    filesToDelete.forEach((file) => {
      try {
        fs.unlinkSync(path.join(SNAPSHOT_DIR, file));
        console.log(`Deleted old snapshot: ${file}`);
      } catch (err) {
        console.error(`Error deleting ${file}:`, err.message);
      }
    });
  }
}

// API: отримати останні нові товари
app.get("/api/latest", (req, res) => {
  const latestFile = fs
    .readdirSync(SNAPSHOT_DIR)
    .filter((f) => f.startsWith("new_items_") && f.endsWith(".json"))
    .sort()
    .at(-1);

  if (!latestFile) return res.json({ products: [], timestamp: null });

  const data = JSON.parse(fs.readFileSync(path.join(SNAPSHOT_DIR, latestFile)));
  res.json({
    products: data,
    timestamp: latestFile.replace("new_items_", "").replace(".json", ""),
    count: data.length,
  });
});

// API: запустити парсинг вручну
app.post("/api/scrape", async (req, res) => {
  try {
    const products = await scrapeAll();

    const timestamp = new Date()
      .toISOString()
      .replace(/[:]/g, "-")
      .slice(0, 16);
    const filename = path.join(SNAPSHOT_DIR, `${timestamp}.json`);
    fs.writeFileSync(filename, JSON.stringify(products, null, 2));

    const latestFile = getLatestSnapshot();
    let newItems = [];
    if (latestFile && latestFile !== filename) {
      const oldProducts = JSON.parse(fs.readFileSync(latestFile, "utf-8"));
      newItems = compareProducts(oldProducts, products);

      if (newItems.length > 0) {
        const newFile = path.join(SNAPSHOT_DIR, `new_items_${timestamp}.json`);
        fs.writeFileSync(newFile, JSON.stringify(newItems, null, 2));
        deleteOldSnapshots(); // Delete older files after creating a new one
      }
    }

    res.json({
      success: true,
      count: newItems.length,
      timestamp,
      products: newItems,
    });
  } catch (err) {
    console.error("Scrape error:", err.message);
    res.status(500).json({
      success: false,
      error: "Не вдалося виконати парсинг. Спробуйте пізніше.",
    });
  }
});

app.listen(PORT, () =>
  console.log(`🚀 Backend запущено на http://localhost:${PORT}`)
);

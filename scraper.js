import axios from "axios";
import * as cheerio from "cheerio";
import fs from "fs";
import path from "path";

const BASE_URL =
  "https://technostock.com.ua/catalog-search-all/instrument/recency-order=desc/";
const HEADERS = { "User-Agent": "Mozilla/5.0" };
const SNAPSHOT_DIR = path.join(process.cwd(), "snapshots");

if (!fs.existsSync(SNAPSHOT_DIR)) {
  fs.mkdirSync(SNAPSHOT_DIR);
}

export async function getProducts(page = 1) {
  const url = `${BASE_URL}?page=${page}`;
  const { data } = await axios.get(url, { headers: HEADERS });
  const $ = cheerio.load(data);

  const products = [];
  $(".product-card").each((_, el) => {
    const title = $(el).find(".product-card__title").text().trim();

    // ціна
    const price = $(el).find(".product-card__price span").first().text().trim();

    // фото
    const img = $(el).find("img.product-card__img").first().attr("src") || null;

    // лінк
    const link = $(el).find("a").first().attr("href");
    const fullLink = link
      ? link.startsWith("http")
        ? link
        : `https://technostock.com.ua${link}`
      : null;

    products.push({
      title,
      price,
      img,
      link: fullLink,
    });
  });

  return products;
}

export async function scrapeAll() {
  let page = 1;
  let allProducts = [];
  while (true) {
    const products = await getProducts(page);
    if (products.length === 0) break;
    console.log(`Сторінка ${page}: знайдено ${products.length} товарів`);
    allProducts = allProducts.concat(products);
    page++;
  }
  return allProducts;
}

export function getLatestSnapshot() {
  const files = fs.readdirSync(SNAPSHOT_DIR).filter((f) => f.endsWith(".json"));
  if (files.length === 0) return null;
  files.sort();
  return path.join(SNAPSHOT_DIR, files.at(-1));
}

export function compareProducts(oldProducts, newProducts) {
  const oldLinks = new Set(oldProducts.map((p) => p.link));
  return newProducts.filter((p) => !oldLinks.has(p.link));
}

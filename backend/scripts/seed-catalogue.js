/**
 * Replaces the product catalogue with data/catalogue.js.
 *
 *   npm run seed:catalogue -- --dry-run     show what would change
 *   npm run seed:catalogue -- --confirm     apply it
 *
 * Existing products are archived (active: false), not deleted, so past
 * orders keep their references. Bags and wishlists from the previous
 * catalogue are cleared, because they point at products that are no
 * longer sold. Users and orders are never touched.
 */
require("dotenv").config();
const mongoose = require("mongoose");
const Product = require("../models/Product");
const Cart = require("../models/Cart");
const Wishlist = require("../models/Wishlist");
const catalogue = require("../data/catalogue");

async function main() {
  const confirm = process.argv.includes("--confirm");
  const dryRun = process.argv.includes("--dry-run");
  if (!confirm && !dryRun) {
    console.log("Nothing done. Pass --dry-run to preview or --confirm to apply.");
    return;
  }
  if (!process.env.MONGO_URI) throw new Error("MONGO_URI is not set");

  await mongoose.connect(process.env.MONGO_URI);
  const db = mongoose.connection.db;
  const slugs = catalogue.map((p) => p.slug);

  const toArchive = await Product.countDocuments({ slug: { $nin: slugs }, active: { $ne: false } });
  const legacyCarts = await db.collection("carts").countDocuments({ user: { $exists: false } });
  const legacyWishlists = await db.collection("wishlists").countDocuments({ user: { $exists: false } });
  console.log(`Catalogue: ${catalogue.length} products to upsert`);
  console.log(`Archive:   ${toArchive} products not in the new catalogue`);
  console.log(`Clear:     ${legacyCarts} legacy bags, ${legacyWishlists} legacy wishlists`);

  if (dryRun) return;

  // Legacy products have no slug; give each a unique one so the slug index can be built.
  await db.collection("products").updateMany({ slug: { $exists: false } }, [
    { $set: { slug: { $concat: ["legacy-", { $toString: "$_id" }] } } },
  ]);
  await Product.updateMany({ slug: { $nin: slugs } }, { $set: { active: false } });
  for (const product of catalogue) {
    await Product.findOneAndUpdate({ slug: product.slug }, { ...product, active: true }, { upsert: true, runValidators: true, setDefaultsOnInsert: true });
  }
  await db.collection("carts").deleteMany({ user: { $exists: false } });
  await db.collection("wishlists").deleteMany({ user: { $exists: false } });
  await Product.syncIndexes();
  await Cart.syncIndexes();
  await Wishlist.syncIndexes();
  console.log("Done.");
}

main()
  .catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());

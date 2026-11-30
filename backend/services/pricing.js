/**
 * The single place where money is calculated. Every total the customer
 * sees or pays comes from product prices in the database, never from
 * values sent by the browser.
 */
const Product = require("../models/Product");
const commerce = require("../config/commerce");

function shippingFor(subtotal) {
  if (subtotal === 0) return 0;
  return subtotal >= commerce.freeShippingThreshold ? 0 : commerce.shippingFee;
}

/**
 * Prices a list of `{ product, colour, size, qty }` selections.
 * Lines whose product, colour or size no longer exists, or which exceed
 * the stock left, are returned with an `issue` so the bag can explain it.
 */
async function priceItems(items) {
  const ids = [...new Set(items.map((item) => item.product.toString()))];
  const products = await Product.find({ _id: { $in: ids }, active: true });
  const byId = new Map(products.map((p) => [p.id, p]));

  const lines = items.map((item) => {
    const product = byId.get(item.product.toString());
    const base = { id: item._id?.toString(), productId: item.product.toString(), colour: item.colour, size: item.size, qty: item.qty };

    if (!product) return { ...base, issue: "unavailable", unitPrice: 0, lineTotal: 0 };

    const colour = product.colourBySlug(item.colour);
    const available = colour && product.sizes.includes(item.size) ? product.stockFor(item.colour, item.size) : 0;
    let issue;
    if (!colour || !product.sizes.includes(item.size)) issue = "unavailable";
    else if (available === 0) issue = "sold_out";
    else if (available < item.qty) issue = "insufficient_stock";

    return {
      ...base,
      slug: product.slug,
      name: product.name,
      colourName: colour?.name,
      image: colour?.image ?? product.image,
      unitPrice: product.price,
      lineTotal: product.price * item.qty,
      available,
      issue,
    };
  });

  const subtotal = lines.filter((l) => !l.issue).reduce((sum, l) => sum + l.lineTotal, 0);
  const shipping = shippingFor(subtotal);

  return {
    lines,
    itemCount: lines.reduce((sum, l) => sum + l.qty, 0),
    subtotal,
    shipping,
    total: subtotal + shipping,
    currency: commerce.currency,
    freeShippingThreshold: commerce.freeShippingThreshold,
    hasIssues: lines.some((l) => l.issue),
  };
}

module.exports = { priceItems, shippingFor };

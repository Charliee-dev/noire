const Product = require("../models/Product");

/**
 * Decrements stock for each line atomically: a line only succeeds if
 * enough stock is left at that moment, so two customers can never buy
 * the last item twice. If any line fails, earlier lines are restored.
 *
 * @returns {Promise<{ ok: boolean, failed?: object }>}
 */
async function decrementStock(lines) {
  const done = [];

  for (const line of lines) {
    const result = await Product.updateOne(
      { _id: line.product, inventory: { $elemMatch: { colour: line.colour, size: line.size, qty: { $gte: line.qty } } } },
      { $inc: { "inventory.$.qty": -line.qty } }
    );

    if (result.modifiedCount !== 1) {
      await restoreStock(done);
      return { ok: false, failed: line };
    }
    done.push(line);
  }

  return { ok: true };
}

async function restoreStock(lines) {
  for (const line of lines) {
    await Product.updateOne(
      { _id: line.product, "inventory.colour": line.colour, "inventory.size": line.size },
      { $inc: { "inventory.$[row].qty": line.qty } },
      { arrayFilters: [{ "row.colour": line.colour, "row.size": line.size }] }
    );
  }
}

module.exports = { decrementStock, restoreStock };

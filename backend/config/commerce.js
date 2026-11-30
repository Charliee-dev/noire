/**
 * Commerce rules shared by pricing, checkout and the storefront config
 * endpoint. Change them here and nowhere else.
 */
module.exports = Object.freeze({
  currency: "INR",
  freeShippingThreshold: 5000, // rupees, inclusive
  shippingFee: 149, // rupees, charged below the threshold
  maxQuantityPerLine: 10,
});

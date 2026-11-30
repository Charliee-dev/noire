/**
 * The NOIRE catalogue (v2): 8 products, 12 colourways.
 * Image paths are relative to the storefront root (served by the frontend).
 * Stock is listed per colour and size so the size selector can show
 * exactly what is left.
 */
const SHIRT_SIZES = ["XS", "S", "M", "L", "XL", "XXL"];
const WAIST_SIZES = ["28", "30", "32", "34", "36", "38"];

/** Builds inventory rows from a { colourSlug: [qty per size] } table. */
function stock(sizes, table) {
  return Object.entries(table).flatMap(([colour, counts]) =>
    sizes.map((size, i) => ({ colour, size, qty: counts[i] }))
  );
}

const img = (slug) => `images/products/${slug}.webp`;

module.exports = [
  {
    slug: "linen-camp-collar-shirt",
    name: "Linen Camp-Collar Shirt",
    category: "shirts",
    price: 3990,
    isNewArrival: true,
    sortOrder: 1,
    description:
      "A short-sleeved shirt in washed European linen with an open camp collar and a straight hem made to be worn untucked. The linen is pre-washed, so it arrives soft and keeps its size.",
    details: ["Relaxed, boxy fit with a dropped shoulder", "Body length 74 cm in size M", "Camp collar, horn-effect buttons", "Single chest pocket, side vents"],
    material: "100% European linen",
    care: "Machine wash cold on a gentle cycle, dry flat in the shade and steam rather than iron.",
    colours: [
      { name: "Sand", slug: "sand", hex: "#C9B89C", image: img("linen-camp-collar-shirt-sand") },
      { name: "Black", slug: "black", hex: "#1C1C1C", image: img("linen-camp-collar-shirt-black") },
    ],
    sizes: SHIRT_SIZES,
    inventory: stock(SHIRT_SIZES, { sand: [4, 9, 12, 10, 6, 0], black: [3, 7, 10, 9, 5, 2] }),
  },
  {
    slug: "rugby-stripe-polo",
    name: "Rugby Stripe Polo",
    category: "polos-knits",
    price: 3490,
    sortOrder: 2,
    description:
      "A short-sleeved rugby polo in heavyweight cotton jersey with bold block stripes, a white twill collar and a three-button placket.",
    details: ["Regular fit", "Body length 72 cm in size M", "Twill collar, rubber buttons", "Reinforced side seams"],
    material: "100% cotton jersey, 320 g/m²",
    care: "Machine wash at 30 °C inside out. Do not tumble dry.",
    colours: [
      { name: "Ivory / Navy", slug: "ivory-navy", hex: "#1F2A44", image: img("rugby-stripe-polo-ivory-navy") },
      { name: "Oxblood / Ivory", slug: "oxblood-ivory", hex: "#7A2A22", image: img("rugby-stripe-polo-oxblood-ivory") },
    ],
    sizes: SHIRT_SIZES,
    inventory: stock(SHIRT_SIZES, { "ivory-navy": [3, 8, 11, 9, 6, 3], "oxblood-ivory": [2, 6, 8, 8, 4, 2] }),
  },
  {
    slug: "corduroy-overshirt",
    name: "Corduroy Overshirt",
    category: "shirts",
    price: 4990,
    sortOrder: 3,
    description:
      "A long-sleeved overshirt in 14-wale cotton corduroy with two flap chest pockets and snap buttons. Heavy enough to wear as a light jacket.",
    details: ["Relaxed fit, designed to layer", "Body length 76 cm in size M", "Two flap chest pockets", "Tonal snap buttons"],
    material: "100% cotton corduroy, 14 wale",
    care: "Machine wash cold inside out. Dry flat.",
    colours: [
      { name: "Stone", slug: "stone", hex: "#CFC4B2", image: img("corduroy-overshirt-stone") },
      { name: "Tobacco", slug: "tobacco", hex: "#6B4226", image: img("corduroy-overshirt-tobacco") },
    ],
    sizes: SHIRT_SIZES,
    inventory: stock(SHIRT_SIZES, { stone: [2, 6, 9, 8, 5, 2], tobacco: [2, 5, 8, 7, 4, 1] }),
  },
  {
    slug: "pleated-wide-trousers",
    name: "Pleated Wide Trousers",
    category: "trousers",
    price: 4490,
    isNewArrival: true,
    sortOrder: 4,
    description:
      "Single-pleat trousers in a soft wool-blend flannel with a sharp centre crease and a wide, straight leg.",
    details: ["Mid rise, wide straight leg", "Inside leg 82 cm, unhemmed", "Single front pleats, belt loops", "Zip fly with hook-and-bar closure"],
    material: "60% wool, 40% polyester flannel",
    care: "Dry clean, or hand wash cold. Hang to dry.",
    colours: [{ name: "Charcoal", slug: "charcoal", hex: "#3E3E3E", image: img("pleated-wide-trousers-charcoal") }],
    sizes: WAIST_SIZES,
    inventory: stock(WAIST_SIZES, { charcoal: [3, 7, 10, 9, 5, 2] }),
  },
  {
    slug: "oxford-button-down",
    name: "Oxford Button-Down",
    category: "shirts",
    price: 3290,
    sortOrder: 5,
    description:
      "A classic long-sleeved shirt in brushed cotton Oxford with a soft button-down collar, a chest pocket and a curved hem.",
    details: ["Regular fit", "Body length 78 cm in size M", "Button-down collar", "Single chest pocket, box pleat at the back"],
    material: "100% cotton Oxford, brushed",
    care: "Machine wash at 30 °C. Iron while slightly damp.",
    colours: [
      { name: "White", slug: "white", hex: "#F4F3EF", image: img("oxford-button-down-white") },
      { name: "Pale Blue", slug: "pale-blue", hex: "#B9CDE6", image: img("oxford-button-down-pale-blue") },
    ],
    sizes: SHIRT_SIZES,
    inventory: stock(SHIRT_SIZES, { white: [4, 10, 14, 12, 8, 3], "pale-blue": [4, 9, 12, 11, 7, 3] }),
  },
  {
    slug: "resort-shirt",
    name: "Resort Shirt",
    category: "shirts",
    price: 3690,
    sortOrder: 6,
    description:
      "A short-sleeved shirt in a textured cotton-linen weave with a Cuban collar and a boxy, straight hem.",
    details: ["Boxy fit", "Body length 72 cm in size M", "Cuban collar", "Tonal buttons"],
    material: "55% linen, 45% cotton",
    care: "Machine wash cold on a gentle cycle. Dry flat in the shade.",
    colours: [{ name: "Olive", slug: "olive", hex: "#556043", image: img("resort-shirt-olive") }],
    sizes: SHIRT_SIZES,
    inventory: stock(SHIRT_SIZES, { olive: [2, 6, 9, 8, 5, 2] }),
  },
  {
    slug: "relaxed-linen-shirt",
    name: "Relaxed Linen Shirt",
    category: "shirts",
    price: 3890,
    sortOrder: 7,
    description:
      "A long-sleeved, slightly oversized shirt in garment-washed linen with mother-of-pearl buttons and a curved hem.",
    details: ["Relaxed fit", "Body length 78 cm in size M", "Point collar", "Mother-of-pearl buttons"],
    material: "100% linen, garment washed",
    care: "Machine wash cold on a gentle cycle, dry flat in the shade and steam rather than iron.",
    colours: [{ name: "Ecru", slug: "ecru", hex: "#EDE6D8", image: img("relaxed-linen-shirt-ecru") }],
    sizes: SHIRT_SIZES,
    inventory: stock(SHIRT_SIZES, { ecru: [3, 7, 10, 9, 6, 2] }),
  },
  {
    slug: "merino-knit-polo",
    name: "Merino Knit Polo",
    category: "polos-knits",
    price: 4290,
    sortOrder: 8,
    description:
      "A short-sleeved polo knitted from extra-fine merino wool, with a three-button knitted placket and ribbed cuffs and hem.",
    details: ["Regular fit", "Body length 68 cm in size M", "Knitted collar and placket", "Ribbed cuffs and hem"],
    material: "100% extra-fine merino wool",
    care: "Hand wash cold or use a wool cycle. Dry flat.",
    colours: [{ name: "Navy", slug: "navy", hex: "#1F2A44", image: img("merino-knit-polo-navy") }],
    sizes: SHIRT_SIZES,
    inventory: stock(SHIRT_SIZES, { navy: [3, 7, 9, 8, 5, 2] }),
  },
];

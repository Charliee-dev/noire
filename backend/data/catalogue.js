/**
 * The NOIRE catalogue (v3): 8 products, 12 colourways, matching the v3 Figma file.
 * Image paths are relative to the storefront root (served by the frontend).
 * Photography: Pexels (free to use); sources are listed in frontend/images/CREDITS.md.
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
      "A shirt in washed European linen with an open camp collar and a straight hem made to be worn untucked. The linen is pre-washed, so it arrives soft and keeps its size.",
    details: ["Relaxed, boxy fit with a dropped shoulder", "Body length 74 cm in size M", "Camp collar, horn-effect buttons", "Single chest pocket, side vents"],
    material: "100% European linen",
    care: "Machine wash cold on a gentle cycle, dry flat in the shade and steam rather than iron.",
    colours: [
      { name: "Chalk", slug: "chalk", hex: "#E9E4D8", image: img("linen-camp-collar-shirt-chalk") },
      { name: "Bone", slug: "bone", hex: "#D8CDB8", image: img("linen-camp-collar-shirt-bone") },
    ],
    sizes: SHIRT_SIZES,
    inventory: stock(SHIRT_SIZES, { chalk: [4, 9, 12, 10, 6, 0], bone: [3, 7, 10, 9, 5, 2] }),
  },
  {
    slug: "linen-utility-shirt",
    name: "Linen Utility Shirt",
    category: "shirts",
    price: 3490,
    sortOrder: 2,
    description:
      "A long-sleeved work shirt in midweight linen with two patch pockets and sleeves made to be rolled. Worn open over a tee or buttoned with a belted trouser.",
    details: ["Regular fit", "Body length 76 cm in size M", "Two patch chest pockets", "Button cuffs, curved hem"],
    material: "100% linen, 190 g/m²",
    care: "Machine wash cold on a gentle cycle. Dry flat in the shade.",
    colours: [
      { name: "Ecru", slug: "ecru", hex: "#EAE3D3", image: img("linen-utility-shirt-ecru") },
      { name: "Stone", slug: "stone", hex: "#CFC6B6", image: img("linen-utility-shirt-stone") },
    ],
    sizes: SHIRT_SIZES,
    inventory: stock(SHIRT_SIZES, { ecru: [3, 8, 11, 9, 6, 3], stone: [2, 6, 8, 8, 4, 2] }),
  },
  {
    slug: "tailored-sport-coat",
    name: "Tailored Sport Coat",
    category: "tailoring",
    price: 4990,
    sortOrder: 3,
    description:
      "A half-lined sport coat in brushed cotton corduroy with soft shoulders, notch lapels and patch pockets. Structured enough for a shirt and tie, relaxed enough for a knit.",
    details: ["Regular fit, soft shoulder", "Back length 76 cm in size M", "Notch lapels, two-button front", "Patch pockets, single back vent"],
    material: "100% cotton corduroy; half lined in cupro",
    care: "Dry clean only. Brush and air between wears.",
    colours: [
      { name: "Oat", slug: "oat", hex: "#B9A98C", image: img("tailored-sport-coat-oat") },
      { name: "Rust", slug: "rust", hex: "#9A4E25", image: img("tailored-sport-coat-rust") },
    ],
    sizes: SHIRT_SIZES,
    inventory: stock(SHIRT_SIZES, { oat: [2, 6, 9, 8, 5, 2], rust: [2, 5, 8, 7, 4, 1] }),
  },
  {
    slug: "pleated-wide-trousers",
    name: "Pleated Wide Trousers",
    category: "trousers",
    price: 4490,
    isNewArrival: true,
    sortOrder: 4,
    description:
      "Single-pleat trousers in a soft wool-blend twill with a sharp centre crease and a wide, straight leg.",
    details: ["High rise, wide straight leg", "Inside leg 82 cm, unhemmed", "Single front pleats, belt loops", "Zip fly with hook-and-bar closure"],
    material: "60% wool, 40% polyester twill",
    care: "Dry clean, or hand wash cold. Hang to dry.",
    colours: [{ name: "Stone", slug: "stone", hex: "#CFC4B2", image: img("pleated-wide-trousers-stone") }],
    sizes: WAIST_SIZES,
    inventory: stock(WAIST_SIZES, { stone: [3, 7, 10, 9, 5, 2] }),
  },
  {
    slug: "band-collar-linen-shirt",
    name: "Band-Collar Linen Shirt",
    category: "shirts",
    price: 3290,
    sortOrder: 5,
    description:
      "A long-sleeved shirt in slubby linen with a band collar, a short button placket and a curved hem.",
    details: ["Regular fit", "Body length 78 cm in size M", "Band collar, half placket", "Curved hem, side gussets"],
    material: "100% linen, slub weave",
    care: "Machine wash at 30 °C. Iron while slightly damp.",
    colours: [
      { name: "Ivory", slug: "ivory", hex: "#F1EDE3", image: img("band-collar-linen-shirt-ivory") },
      { name: "Natural", slug: "natural", hex: "#DDD3C0", image: img("band-collar-linen-shirt-natural") },
    ],
    sizes: SHIRT_SIZES,
    inventory: stock(SHIRT_SIZES, { ivory: [4, 10, 14, 12, 8, 3], natural: [4, 9, 12, 11, 7, 3] }),
  },
  {
    slug: "garment-dyed-linen-shirt",
    name: "Garment-Dyed Linen Shirt",
    category: "shirts",
    price: 3690,
    sortOrder: 6,
    description:
      "A long-sleeved shirt dyed after it is sewn, so the colour settles unevenly into the seams and softens with every wash.",
    details: ["Relaxed fit", "Body length 76 cm in size M", "Point collar", "Tonal buttons"],
    material: "100% linen, garment dyed",
    care: "Wash separately at first, cold on a gentle cycle. Dry flat in the shade.",
    colours: [{ name: "Sage", slug: "sage", hex: "#A9B8A0", image: img("garment-dyed-linen-shirt-sage") }],
    sizes: SHIRT_SIZES,
    inventory: stock(SHIRT_SIZES, { sage: [2, 6, 9, 8, 5, 2] }),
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
    colours: [{ name: "Celadon", slug: "celadon", hex: "#B7C9BA", image: img("relaxed-linen-shirt-celadon") }],
    sizes: SHIRT_SIZES,
    inventory: stock(SHIRT_SIZES, { celadon: [3, 7, 10, 9, 6, 2] }),
  },
  {
    slug: "unstructured-wool-blazer",
    name: "Unstructured Wool Blazer",
    category: "tailoring",
    price: 4290,
    sortOrder: 8,
    description:
      "An unlined blazer in a soft wool houndstooth, built without padding or canvas so it sits like a cardigan and packs flat.",
    details: ["Relaxed fit, natural shoulder", "Back length 75 cm in size M", "Notch lapels, two-button front", "Patch pockets, unlined"],
    material: "100% wool",
    care: "Dry clean only. Steam to refresh.",
    colours: [{ name: "Brown", slug: "brown", hex: "#4E4033", image: img("unstructured-wool-blazer-brown") }],
    sizes: SHIRT_SIZES,
    inventory: stock(SHIRT_SIZES, { brown: [3, 7, 9, 8, 5, 2] }),
  },
];

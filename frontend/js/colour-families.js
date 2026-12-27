/**
 * Colour families group colourways so the shop filter stays short.
 * When the catalogue gains a colour, add its slug here. A test checks that
 * every catalogue colour has a family; anything missed is listed as "Other"
 * so no product becomes impossible to find.
 */
const FAMILIES = {
  Neutrals: ["chalk", "bone", "ecru", "stone", "ivory", "natural", "oat"],
  Greens: ["sage", "celadon"],
  Browns: ["brown", "rust"],
};
const OTHER = "Other";

export const FAMILY_NAMES = [...Object.keys(FAMILIES), OTHER];

export const familyOf = (slug) => Object.keys(FAMILIES).find((name) => FAMILIES[name].includes(slug)) || OTHER;

export const inFamily = (product, family) => product.colours.some((c) => familyOf(c.slug) === family);

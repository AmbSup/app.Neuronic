// Produkte des Kromatic-Bedarfstests. Die IDs landen in kromatic_interest.product_id.
export type KromaticProduct = {
  id: string;
  name: string;
  cat: string;
  text: string;
  variants: string[];
};

export const KROMATIC_PRODUCTS: KromaticProduct[] = [
  { id: "tasche-grau", name: "Wolfstasche Silbergrau", cat: "Taschen", text: "Umhängetasche aus gealtertem Leder, Klappe mit grauem Kunstfell und Wolfsmedaillon.", variants: ["Grau"] },
  { id: "tasche-schwarz", name: "Federtasche Noir", cat: "Taschen", text: "Schwarze Ledertasche mit Federprägung, Kunstfellkante und schwerer Gliederkette.", variants: ["Schwarz"] },
  { id: "jacke", name: "Lederjacke mit Strickcape", cat: "Bekleidung", text: "Gesteppte Lederjacke in Braun mit abnehmbarem Strickcape und Kunstfellsaum.", variants: ["S", "M", "L", "XL"] },
  { id: "weste", name: "Wolfsweste Nadelstreif", cat: "Bekleidung", text: "Ärmellose Weste mit diagonalen Streifen in Anthrazit, grauem Kunstfellkragen und Wolfskopf-Anstecknadel.", variants: ["S", "M", "L", "XL"] },
  { id: "stiefel", name: "Schnallenstiefel Rot-Grün", cat: "Schuhe", text: "Schnallenstiefel mit Kunstfellbesatz, Streifen in Weinrot und Tannengrün.", variants: ["38", "39", "40", "41", "42", "43", "44", "45"] },
  { id: "stiefeletten", name: "Stiefeletten Oliv", cat: "Schuhe", text: "Schwarze Lederstiefeletten mit olivgrünem Velourschaft, Kunstfellrand und Riemen mit Zierschnalle.", variants: ["37", "38", "39", "40", "41", "42", "43", "44", "45"] },
  { id: "guertel-gruen", name: "Wolfsgürtel Samtgrün", cat: "Gürtel", text: "Ledergürtel mit grünem Samtband und massiver Wolfskopf-Schnalle.", variants: ["85 cm", "95 cm", "105 cm", "115 cm"] },
  { id: "schal", name: "Samtschal Bordeaux", cat: "Accessoires", text: "Wickelschal aus rotem Samt mit Kunstfellfutter, Nietenkante und Metallspitze.", variants: ["Einheitsgröße"] },
  { id: "tuch", name: "Rabentuch Bordeaux", cat: "Accessoires", text: "Quadratisches Tuch mit zwei Raben und Federn auf Creme, bordeauxroter Rautenrand und Metallecke.", variants: ["Einheitsgröße"] },
  { id: "guertel-rot", name: "Drachengürtel Rot", cat: "Gürtel", text: "Breiter Gürtel mit Schuppenprägung, Messingschnalle mit Klauen und Zierkette.", variants: ["85 cm", "95 cm", "105 cm", "115 cm"] },
];

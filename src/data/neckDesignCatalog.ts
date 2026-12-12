/**
 * Giriraj City Garments (GCG) — Official 168-Design Blouse Neck Catalogue
 *
 * Synced 1-to-1 with GCG_BLOUSE_NECK_DESIGN_CATALOGUE.pdf & /images/neck-designs/*.png
 * - FRONT: 54 designs (F001 - F054)
 * - BACK: 57 designs (B001 - B057)
 * - FRONT & BACK: 57 reversible designs (F001 - F057, file prefix FULL_F001 - FULL_F057)
 */

export type NeckDesignSection = 'FRONT' | 'BACK' | 'FRONT & BACK';

export interface NeckDesignCatalogItem {
  id: string;
  code: string;
  section: NeckDesignSection;
  name: string;
  image: string;
  tags: string[];
}

export interface BackDesignRecommendation {
  design: NeckDesignCatalogItem;
  reason: string;
  score: number;
}

export const NECK_DESIGN_CATALOG: readonly NeckDesignCatalogItem[] = [
  {
    "id": "F001",
    "code": "F001",
    "section": "FRONT",
    "name": "Princess Sweetheart Front",
    "image": "/images/neck-designs/F001.png",
    "tags": [
      "sweetheart"
    ]
  },
  {
    "id": "F002",
    "code": "F002",
    "section": "FRONT",
    "name": "Deep Plunge Corset Sweetheart Front",
    "image": "/images/neck-designs/F002.png",
    "tags": [
      "sweetheart"
    ]
  },
  {
    "id": "F003",
    "code": "F003",
    "section": "FRONT",
    "name": "Angrakha Crossover Surplice Front",
    "image": "/images/neck-designs/F003.png",
    "tags": [
      "v-neck"
    ]
  },
  {
    "id": "F004",
    "code": "F004",
    "section": "FRONT",
    "name": "Angrakha Side-Tie Wrap Front",
    "image": "/images/neck-designs/F004.png",
    "tags": [
      "v-neck",
      "dori"
    ]
  },
  {
    "id": "F005",
    "code": "F005",
    "section": "FRONT",
    "name": "Mandarin Collar with Front Slit",
    "image": "/images/neck-designs/F005.png",
    "tags": [
      "collar",
      "keyhole"
    ]
  },
  {
    "id": "F006",
    "code": "F006",
    "section": "FRONT",
    "name": "Mandarin Collar with Keyhole Front",
    "image": "/images/neck-designs/F006.png",
    "tags": [
      "collar",
      "keyhole"
    ]
  },
  {
    "id": "F007",
    "code": "F007",
    "section": "FRONT",
    "name": "Mandarin Collar with Diamond Window Front",
    "image": "/images/neck-designs/F007.png",
    "tags": [
      "collar",
      "keyhole",
      "diamond"
    ]
  },
  {
    "id": "F008",
    "code": "F008",
    "section": "FRONT",
    "name": "Shirt Collar Open-V Front",
    "image": "/images/neck-designs/F008.png",
    "tags": [
      "collar"
    ]
  },
  {
    "id": "F009",
    "code": "F009",
    "section": "FRONT",
    "name": "Peter Pan Rounded Collar Front",
    "image": "/images/neck-designs/F009.png",
    "tags": [
      "collar",
      "round"
    ]
  },
  {
    "id": "F010",
    "code": "F010",
    "section": "FRONT",
    "name": "Queen Anne Framed Collar Front",
    "image": "/images/neck-designs/F010.png",
    "tags": [
      "collar",
      "square"
    ]
  },
  {
    "id": "F011",
    "code": "F011",
    "section": "FRONT",
    "name": "Halter High-Neck Front",
    "image": "/images/neck-designs/F011.png",
    "tags": [
      "halter"
    ]
  },
  {
    "id": "F012",
    "code": "F012",
    "section": "FRONT",
    "name": "Halter Front with Teardrop Keyhole",
    "image": "/images/neck-designs/F012.png",
    "tags": [
      "halter",
      "keyhole"
    ]
  },
  {
    "id": "F013",
    "code": "F013",
    "section": "FRONT",
    "name": "Halter Plunge V-Slit Front",
    "image": "/images/neck-designs/F013.png",
    "tags": [
      "halter",
      "v-neck",
      "keyhole"
    ]
  },
  {
    "id": "F014",
    "code": "F014",
    "section": "FRONT",
    "name": "Halter Choker-Window Front",
    "image": "/images/neck-designs/F014.png",
    "tags": [
      "collar",
      "halter",
      "keyhole"
    ]
  },
  {
    "id": "F015",
    "code": "F015",
    "section": "FRONT",
    "name": "One-Shoulder Diagonal Asymmetric Front",
    "image": "/images/neck-designs/F015.png",
    "tags": [
      "asymmetric"
    ]
  },
  {
    "id": "F016",
    "code": "F016",
    "section": "FRONT",
    "name": "One-Shoulder with Slanted Cutout Front",
    "image": "/images/neck-designs/F016.png",
    "tags": [
      "keyhole",
      "asymmetric"
    ]
  },
  {
    "id": "F017",
    "code": "F017",
    "section": "FRONT",
    "name": "Asymmetric Left-Sweep V Front",
    "image": "/images/neck-designs/F017.png",
    "tags": [
      "asymmetric"
    ]
  },
  {
    "id": "F018",
    "code": "F018",
    "section": "FRONT",
    "name": "Asymmetric Right-Curve Scoop Front",
    "image": "/images/neck-designs/F018.png",
    "tags": [
      "asymmetric",
      "round"
    ]
  },
  {
    "id": "F019",
    "code": "F019",
    "section": "FRONT",
    "name": "Asymmetric Side-Notch Boat Front",
    "image": "/images/neck-designs/F019.png",
    "tags": [
      "boat",
      "asymmetric"
    ]
  },
  {
    "id": "F020",
    "code": "F020",
    "section": "FRONT",
    "name": "Front Button-Placket Round Neck",
    "image": "/images/neck-designs/F020.png",
    "tags": [
      "round"
    ]
  },
  {
    "id": "F021",
    "code": "F021",
    "section": "FRONT",
    "name": "Front Placket Deep-V with Loops",
    "image": "/images/neck-designs/F021.png",
    "tags": [
      "v-neck",
      "round"
    ]
  },
  {
    "id": "F022",
    "code": "F022",
    "section": "FRONT",
    "name": "Choker Band Sweetheart Window Front",
    "image": "/images/neck-designs/F022.png",
    "tags": [
      "sweetheart",
      "collar",
      "keyhole"
    ]
  },
  {
    "id": "F023",
    "code": "F023",
    "section": "FRONT",
    "name": "Choker Band Oval Cutout Front",
    "image": "/images/neck-designs/F023.png",
    "tags": [
      "collar",
      "keyhole"
    ]
  },
  {
    "id": "F024",
    "code": "F024",
    "section": "FRONT",
    "name": "Double-Choker Strap Front",
    "image": "/images/neck-designs/F024.png",
    "tags": [
      "collar",
      "strappy"
    ]
  },
  {
    "id": "F025",
    "code": "F025",
    "section": "FRONT",
    "name": "Scalloped Sweetheart Front",
    "image": "/images/neck-designs/F025.png",
    "tags": [
      "sweetheart",
      "scallop"
    ]
  },
  {
    "id": "F026",
    "code": "F026",
    "section": "FRONT",
    "name": "Square-Corner Geometric Sweetheart Front",
    "image": "/images/neck-designs/F026.png",
    "tags": [
      "sweetheart",
      "square"
    ]
  },
  {
    "id": "F027",
    "code": "F027",
    "section": "FRONT",
    "name": "Off-Shoulder Straight Bardot Front",
    "image": "/images/neck-designs/F027.png",
    "tags": [
      "boat",
      "strappy",
      "off-shoulder"
    ]
  },
  {
    "id": "F028",
    "code": "F028",
    "section": "FRONT",
    "name": "Off-Shoulder Sweetheart Front",
    "image": "/images/neck-designs/F028.png",
    "tags": [
      "sweetheart",
      "off-shoulder"
    ]
  },
  {
    "id": "F029",
    "code": "F029",
    "section": "FRONT",
    "name": "Off-Shoulder Bardot Keyhole Front",
    "image": "/images/neck-designs/F029.png",
    "tags": [
      "boat",
      "keyhole",
      "strappy",
      "off-shoulder"
    ]
  },
  {
    "id": "F030",
    "code": "F030",
    "section": "FRONT",
    "name": "Boat Neck with Triple-Drop Cutouts Front",
    "image": "/images/neck-designs/F030.png",
    "tags": [
      "boat",
      "keyhole"
    ]
  },
  {
    "id": "F031",
    "code": "F031",
    "section": "FRONT",
    "name": "Boat Neck with Twin-Diamond Cutouts Front",
    "image": "/images/neck-designs/F031.png",
    "tags": [
      "boat",
      "keyhole",
      "diamond"
    ]
  },
  {
    "id": "F032",
    "code": "F032",
    "section": "FRONT",
    "name": "High-Neck with Triple-Circle Front",
    "image": "/images/neck-designs/F032.png",
    "tags": [
      "round"
    ]
  },
  {
    "id": "F033",
    "code": "F033",
    "section": "FRONT",
    "name": "High-Neck with Cross-Slit Front",
    "image": "/images/neck-designs/F033.png",
    "tags": [
      "keyhole"
    ]
  },
  {
    "id": "F034",
    "code": "F034",
    "section": "FRONT",
    "name": "Overlap Tulip Petal Front",
    "image": "/images/neck-designs/F034.png",
    "tags": [
      "scallop",
      "round"
    ]
  },
  {
    "id": "F035",
    "code": "F035",
    "section": "FRONT",
    "name": "Double-Layer Framed V-Neck Front",
    "image": "/images/neck-designs/F035.png",
    "tags": [
      "v-neck",
      "square"
    ]
  },
  {
    "id": "F036",
    "code": "F036",
    "section": "FRONT",
    "name": "Front Tie-Up Keyhole Round Neck",
    "image": "/images/neck-designs/F036.png",
    "tags": [
      "keyhole",
      "dori",
      "round"
    ]
  },
  {
    "id": "F037",
    "code": "F037",
    "section": "FRONT",
    "name": "Front Tie-Up Plunge V Neck",
    "image": "/images/neck-designs/F037.png",
    "tags": [
      "v-neck",
      "dori"
    ]
  },
  {
    "id": "F038",
    "code": "F038",
    "section": "FRONT",
    "name": "Square Neck with Front Keyhole",
    "image": "/images/neck-designs/F038.png",
    "tags": [
      "square",
      "keyhole"
    ]
  },
  {
    "id": "F039",
    "code": "F039",
    "section": "FRONT",
    "name": "Square Neck with Twin Corner Slits Front",
    "image": "/images/neck-designs/F039.png",
    "tags": [
      "square",
      "keyhole"
    ]
  },
  {
    "id": "F040",
    "code": "F040",
    "section": "FRONT",
    "name": "Deep Plunge V with Center Strap Front",
    "image": "/images/neck-designs/F040.png",
    "tags": [
      "v-neck",
      "strappy"
    ]
  },
  {
    "id": "F041",
    "code": "F041",
    "section": "FRONT",
    "name": "Deep Plunge V with Criss-Cross Front",
    "image": "/images/neck-designs/F041.png",
    "tags": [
      "v-neck",
      "strappy"
    ]
  },
  {
    "id": "F042",
    "code": "F042",
    "section": "FRONT",
    "name": "Deep Plunge V with Triple Ladder Bars Front",
    "image": "/images/neck-designs/F042.png",
    "tags": [
      "v-neck",
      "strappy"
    ]
  },
  {
    "id": "F043",
    "code": "F043",
    "section": "FRONT",
    "name": "Sweetheart with Twin Shoulder Slits Front",
    "image": "/images/neck-designs/F043.png",
    "tags": [
      "sweetheart",
      "keyhole"
    ]
  },
  {
    "id": "F044",
    "code": "F044",
    "section": "FRONT",
    "name": "High-Neck with Front Heart Cutout",
    "image": "/images/neck-designs/F044.png",
    "tags": [
      "sweetheart",
      "keyhole"
    ]
  },
  {
    "id": "F045",
    "code": "F045",
    "section": "FRONT",
    "name": "High-Neck with Crescent Moon Cutout Front",
    "image": "/images/neck-designs/F045.png",
    "tags": [
      "keyhole"
    ]
  },
  {
    "id": "F046",
    "code": "F046",
    "section": "FRONT",
    "name": "High-Neck with Twin Angled Leaf Cutouts Front",
    "image": "/images/neck-designs/F046.png",
    "tags": [
      "keyhole"
    ]
  },
  {
    "id": "F047",
    "code": "F047",
    "section": "FRONT",
    "name": "Asymmetric Collar Diagonal Slit Front",
    "image": "/images/neck-designs/F047.png",
    "tags": [
      "collar",
      "keyhole",
      "asymmetric"
    ]
  },
  {
    "id": "F048",
    "code": "F048",
    "section": "FRONT",
    "name": "Shawl Collar Curved Lapel Front",
    "image": "/images/neck-designs/F048.png",
    "tags": [
      "collar"
    ]
  },
  {
    "id": "F049",
    "code": "F049",
    "section": "FRONT",
    "name": "Split Mandarin Collar with Tie Front",
    "image": "/images/neck-designs/F049.png",
    "tags": [
      "collar",
      "dori"
    ]
  },
  {
    "id": "F050",
    "code": "F050",
    "section": "FRONT",
    "name": "Draped Cowl Fold Front",
    "image": "/images/neck-designs/F050.png",
    "tags": [
      "round"
    ]
  },
  {
    "id": "F051",
    "code": "F051",
    "section": "FRONT",
    "name": "Twist-Strap Halter Front",
    "image": "/images/neck-designs/F051.png",
    "tags": [
      "halter",
      "strappy"
    ]
  },
  {
    "id": "F052",
    "code": "F052",
    "section": "FRONT",
    "name": "High-Neck with Front Triangle Window",
    "image": "/images/neck-designs/F052.png",
    "tags": [
      "keyhole",
      "diamond"
    ]
  },
  {
    "id": "F053",
    "code": "F053",
    "section": "FRONT",
    "name": "Scalloped One-Shoulder Asymmetric Front",
    "image": "/images/neck-designs/F053.png",
    "tags": [
      "scallop",
      "asymmetric"
    ]
  },
  {
    "id": "F054",
    "code": "F054",
    "section": "FRONT",
    "name": "Collar Teardrop with Twin Bars Front",
    "image": "/images/neck-designs/F054.png",
    "tags": [
      "collar",
      "keyhole",
      "strappy"
    ]
  },
  {
    "id": "B001",
    "code": "B001",
    "section": "BACK",
    "name": "Deep U-Back with Top Dori Bow",
    "image": "/images/neck-designs/B001.png",
    "tags": [
      "dori",
      "round"
    ]
  },
  {
    "id": "B002",
    "code": "B002",
    "section": "BACK",
    "name": "Deep V-Back with Top Dori Bow",
    "image": "/images/neck-designs/B002.png",
    "tags": [
      "v-neck",
      "dori"
    ]
  },
  {
    "id": "B003",
    "code": "B003",
    "section": "BACK",
    "name": "Circular Keyhole Back with Bow",
    "image": "/images/neck-designs/B003.png",
    "tags": [
      "keyhole",
      "dori"
    ]
  },
  {
    "id": "B004",
    "code": "B004",
    "section": "BACK",
    "name": "Large Heart Cutout Back",
    "image": "/images/neck-designs/B004.png",
    "tags": [
      "sweetheart",
      "keyhole"
    ]
  },
  {
    "id": "B005",
    "code": "B005",
    "section": "BACK",
    "name": "Inverted Heart Spade Cutout Back",
    "image": "/images/neck-designs/B005.png",
    "tags": [
      "sweetheart",
      "keyhole"
    ]
  },
  {
    "id": "B006",
    "code": "B006",
    "section": "BACK",
    "name": "Large Diamond Window Back",
    "image": "/images/neck-designs/B006.png",
    "tags": [
      "keyhole",
      "diamond"
    ]
  },
  {
    "id": "B007",
    "code": "B007",
    "section": "BACK",
    "name": "Double-Diamond Stacked Window Back",
    "image": "/images/neck-designs/B007.png",
    "tags": [
      "keyhole",
      "diamond"
    ]
  },
  {
    "id": "B008",
    "code": "B008",
    "section": "BACK",
    "name": "Triple-Diamond Vertical Chain Back",
    "image": "/images/neck-designs/B008.png",
    "tags": [
      "diamond"
    ]
  },
  {
    "id": "B009",
    "code": "B009",
    "section": "BACK",
    "name": "Vertical Oval Window Back",
    "image": "/images/neck-designs/B009.png",
    "tags": [
      "keyhole"
    ]
  },
  {
    "id": "B010",
    "code": "B010",
    "section": "BACK",
    "name": "Horizontal Oval Window Back",
    "image": "/images/neck-designs/B010.png",
    "tags": [
      "keyhole"
    ]
  },
  {
    "id": "B011",
    "code": "B011",
    "section": "BACK",
    "name": "Twin-Leaf Mirror Cutout Back",
    "image": "/images/neck-designs/B011.png",
    "tags": [
      "keyhole"
    ]
  },
  {
    "id": "B012",
    "code": "B012",
    "section": "BACK",
    "name": "Triple-Leaf Lotus Window Back",
    "image": "/images/neck-designs/B012.png",
    "tags": [
      "scallop",
      "keyhole"
    ]
  },
  {
    "id": "B013",
    "code": "B013",
    "section": "BACK",
    "name": "Butterfly-Wing Four-Cutout Back",
    "image": "/images/neck-designs/B013.png",
    "tags": [
      "keyhole"
    ]
  },
  {
    "id": "B014",
    "code": "B014",
    "section": "BACK",
    "name": "Temple Gopuram Stepped Back",
    "image": "/images/neck-designs/B014.png",
    "tags": [
      "square"
    ]
  },
  {
    "id": "B015",
    "code": "B015",
    "section": "BACK",
    "name": "Deep Matka Pot-Shaped Back",
    "image": "/images/neck-designs/B015.png",
    "tags": [
      "round"
    ]
  },
  {
    "id": "B016",
    "code": "B016",
    "section": "BACK",
    "name": "Open Back with Criss-Cross X-Strap",
    "image": "/images/neck-designs/B016.png",
    "tags": [
      "strappy"
    ]
  },
  {
    "id": "B017",
    "code": "B017",
    "section": "BACK",
    "name": "Open Back with Double-X Lattice",
    "image": "/images/neck-designs/B017.png",
    "tags": [
      "strappy"
    ]
  },
  {
    "id": "B018",
    "code": "B018",
    "section": "BACK",
    "name": "Open Back with Triple-X Corset Lattice",
    "image": "/images/neck-designs/B018.png",
    "tags": [
      "sweetheart",
      "strappy"
    ]
  },
  {
    "id": "B019",
    "code": "B019",
    "section": "BACK",
    "name": "Deep U-Back with 3 Ladder Bars",
    "image": "/images/neck-designs/B019.png",
    "tags": [
      "strappy",
      "round"
    ]
  },
  {
    "id": "B020",
    "code": "B020",
    "section": "BACK",
    "name": "Deep Square Back with 4 Ladder Straps",
    "image": "/images/neck-designs/B020.png",
    "tags": [
      "square",
      "strappy"
    ]
  },
  {
    "id": "B021",
    "code": "B021",
    "section": "BACK",
    "name": "Open Back with Twin Chevron Straps",
    "image": "/images/neck-designs/B021.png",
    "tags": [
      "v-neck",
      "strappy"
    ]
  },
  {
    "id": "B022",
    "code": "B022",
    "section": "BACK",
    "name": "Open Back with Inverted Chevron Straps",
    "image": "/images/neck-designs/B022.png",
    "tags": [
      "v-neck",
      "strappy"
    ]
  },
  {
    "id": "B023",
    "code": "B023",
    "section": "BACK",
    "name": "Split Open-Back with Center Bow Tie",
    "image": "/images/neck-designs/B023.png",
    "tags": [
      "dori"
    ]
  },
  {
    "id": "B024",
    "code": "B024",
    "section": "BACK",
    "name": "Split Open-Back with Double Bow Ties",
    "image": "/images/neck-designs/B024.png",
    "tags": [
      "dori"
    ]
  },
  {
    "id": "B025",
    "code": "B025",
    "section": "BACK",
    "name": "Backless Dual-Tie Dori Back",
    "image": "/images/neck-designs/B025.png",
    "tags": [
      "dori"
    ]
  },
  {
    "id": "B026",
    "code": "B026",
    "section": "BACK",
    "name": "Triple Circular Porthole Back",
    "image": "/images/neck-designs/B026.png",
    "tags": [
      "keyhole"
    ]
  },
  {
    "id": "B027",
    "code": "B027",
    "section": "BACK",
    "name": "Double Circular Cutout Back",
    "image": "/images/neck-designs/B027.png",
    "tags": [
      "keyhole"
    ]
  },
  {
    "id": "B028",
    "code": "B028",
    "section": "BACK",
    "name": "Large Inverted-Triangle Window Back",
    "image": "/images/neck-designs/B028.png",
    "tags": [
      "keyhole",
      "diamond"
    ]
  },
  {
    "id": "B029",
    "code": "B029",
    "section": "BACK",
    "name": "Large Upright-Triangle Window Back",
    "image": "/images/neck-designs/B029.png",
    "tags": [
      "keyhole",
      "diamond"
    ]
  },
  {
    "id": "B030",
    "code": "B030",
    "section": "BACK",
    "name": "Hourglass Twin-Triangle Window Back",
    "image": "/images/neck-designs/B030.png",
    "tags": [
      "keyhole",
      "diamond"
    ]
  },
  {
    "id": "B031",
    "code": "B031",
    "section": "BACK",
    "name": "Shield Crest Window Back",
    "image": "/images/neck-designs/B031.png",
    "tags": [
      "keyhole",
      "diamond"
    ]
  },
  {
    "id": "B032",
    "code": "B032",
    "section": "BACK",
    "name": "Half-Moon Lower-Back Window",
    "image": "/images/neck-designs/B032.png",
    "tags": [
      "keyhole"
    ]
  },
  {
    "id": "B033",
    "code": "B033",
    "section": "BACK",
    "name": "Hexagon Geometric Window Back",
    "image": "/images/neck-designs/B033.png",
    "tags": [
      "keyhole",
      "diamond"
    ]
  },
  {
    "id": "B034",
    "code": "B034",
    "section": "BACK",
    "name": "Framed Square Window Back",
    "image": "/images/neck-designs/B034.png",
    "tags": [
      "square",
      "keyhole"
    ]
  },
  {
    "id": "B035",
    "code": "B035",
    "section": "BACK",
    "name": "Twin-Arch Cathedral Window Back",
    "image": "/images/neck-designs/B035.png",
    "tags": [
      "keyhole",
      "round"
    ]
  },
  {
    "id": "B036",
    "code": "B036",
    "section": "BACK",
    "name": "Racerback with Vertical Center Slit",
    "image": "/images/neck-designs/B036.png",
    "tags": [
      "halter",
      "keyhole"
    ]
  },
  {
    "id": "B037",
    "code": "B037",
    "section": "BACK",
    "name": "Racerback with Diamond Window",
    "image": "/images/neck-designs/B037.png",
    "tags": [
      "halter",
      "keyhole",
      "diamond"
    ]
  },
  {
    "id": "B038",
    "code": "B038",
    "section": "BACK",
    "name": "Racerback with Twin Teardrops",
    "image": "/images/neck-designs/B038.png",
    "tags": [
      "halter",
      "keyhole"
    ]
  },
  {
    "id": "B039",
    "code": "B039",
    "section": "BACK",
    "name": "Scalloped Deep-U Back",
    "image": "/images/neck-designs/B039.png",
    "tags": [
      "scallop"
    ]
  },
  {
    "id": "B040",
    "code": "B040",
    "section": "BACK",
    "name": "Scalloped Deep-V Back",
    "image": "/images/neck-designs/B040.png",
    "tags": [
      "v-neck",
      "scallop"
    ]
  },
  {
    "id": "B041",
    "code": "B041",
    "section": "BACK",
    "name": "Five-Point Star Cutout Back",
    "image": "/images/neck-designs/B041.png",
    "tags": [
      "keyhole",
      "diamond"
    ]
  },
  {
    "id": "B042",
    "code": "B042",
    "section": "BACK",
    "name": "Four-Point Starburst Window Back",
    "image": "/images/neck-designs/B042.png",
    "tags": [
      "keyhole",
      "diamond"
    ]
  },
  {
    "id": "B043",
    "code": "B043",
    "section": "BACK",
    "name": "Clover Three-Petal Window Back",
    "image": "/images/neck-designs/B043.png",
    "tags": [
      "scallop",
      "keyhole"
    ]
  },
  {
    "id": "B044",
    "code": "B044",
    "section": "BACK",
    "name": "Quatrefoil Four-Petal Window Back",
    "image": "/images/neck-designs/B044.png",
    "tags": [
      "scallop",
      "keyhole"
    ]
  },
  {
    "id": "B045",
    "code": "B045",
    "section": "BACK",
    "name": "Double-Tier U-Back with Center Bow",
    "image": "/images/neck-designs/B045.png",
    "tags": [
      "dori",
      "round"
    ]
  },
  {
    "id": "B046",
    "code": "B046",
    "section": "BACK",
    "name": "Large Teardrop with Twin Bars Back",
    "image": "/images/neck-designs/B046.png",
    "tags": [
      "keyhole",
      "strappy"
    ]
  },
  {
    "id": "B047",
    "code": "B047",
    "section": "BACK",
    "name": "Asymmetric Diagonal Slash Window Back",
    "image": "/images/neck-designs/B047.png",
    "tags": [
      "keyhole",
      "asymmetric"
    ]
  },
  {
    "id": "B048",
    "code": "B048",
    "section": "BACK",
    "name": "Twin Parallel Diagonal Windows Back",
    "image": "/images/neck-designs/B048.png",
    "tags": [
      "keyhole",
      "asymmetric"
    ]
  },
  {
    "id": "B049",
    "code": "B049",
    "section": "BACK",
    "name": "Four-Pane Window Grid Back",
    "image": "/images/neck-designs/B049.png",
    "tags": [
      "square",
      "keyhole"
    ]
  },
  {
    "id": "B050",
    "code": "B050",
    "section": "BACK",
    "name": "Open-Back with Center Spine & 3 Rings",
    "image": "/images/neck-designs/B050.png",
    "tags": [
      "strappy"
    ]
  },
  {
    "id": "B051",
    "code": "B051",
    "section": "BACK",
    "name": "Deep-V Back with Lower Waist Bow",
    "image": "/images/neck-designs/B051.png",
    "tags": [
      "v-neck",
      "dori"
    ]
  },
  {
    "id": "B052",
    "code": "B052",
    "section": "BACK",
    "name": "Square Back with X-Straps & Center Ring",
    "image": "/images/neck-designs/B052.png",
    "tags": [
      "square",
      "strappy"
    ]
  },
  {
    "id": "B053",
    "code": "B053",
    "section": "BACK",
    "name": "Deep Paan Back with Top Dori Bow",
    "image": "/images/neck-designs/B053.png",
    "tags": [
      "dori",
      "round"
    ]
  },
  {
    "id": "B054",
    "code": "B054",
    "section": "BACK",
    "name": "Deep Sweetheart Back with Top Bow",
    "image": "/images/neck-designs/B054.png",
    "tags": [
      "sweetheart",
      "dori"
    ]
  },
  {
    "id": "B055",
    "code": "B055",
    "section": "BACK",
    "name": "Arch Window with Bottom V-Notch Back",
    "image": "/images/neck-designs/B055.png",
    "tags": [
      "v-neck",
      "keyhole",
      "round"
    ]
  },
  {
    "id": "B056",
    "code": "B056",
    "section": "BACK",
    "name": "Wide Boat Back with Deep Keyhole Slit",
    "image": "/images/neck-designs/B056.png",
    "tags": [
      "boat",
      "keyhole"
    ]
  },
  {
    "id": "B057",
    "code": "B057",
    "section": "BACK",
    "name": "Open Back with Twin Vertical Bars",
    "image": "/images/neck-designs/B057.png",
    "tags": [
      "strappy"
    ]
  },
  {
    "id": "FULL_F001",
    "code": "F001",
    "section": "FRONT & BACK",
    "name": "Classic Shallow Round Neck",
    "image": "/images/neck-designs/FULL_F001.png",
    "tags": [
      "round"
    ]
  },
  {
    "id": "FULL_F002",
    "code": "F002",
    "section": "FRONT & BACK",
    "name": "Deep Classic U-Neck",
    "image": "/images/neck-designs/FULL_F002.png",
    "tags": [
      "round"
    ]
  },
  {
    "id": "FULL_F003",
    "code": "F003",
    "section": "FRONT & BACK",
    "name": "Wide Scoop Neck",
    "image": "/images/neck-designs/FULL_F003.png",
    "tags": [
      "boat",
      "round"
    ]
  },
  {
    "id": "FULL_F004",
    "code": "F004",
    "section": "FRONT & BACK",
    "name": "Classic Boat Neck",
    "image": "/images/neck-designs/FULL_F004.png",
    "tags": [
      "boat"
    ]
  },
  {
    "id": "FULL_F005",
    "code": "F005",
    "section": "FRONT & BACK",
    "name": "Boat Neck with Center V-Notch",
    "image": "/images/neck-designs/FULL_F005.png",
    "tags": [
      "boat",
      "v-neck"
    ]
  },
  {
    "id": "FULL_F006",
    "code": "F006",
    "section": "FRONT & BACK",
    "name": "Boat Neck with Center U-Notch",
    "image": "/images/neck-designs/FULL_F006.png",
    "tags": [
      "boat"
    ]
  },
  {
    "id": "FULL_F007",
    "code": "F007",
    "section": "FRONT & BACK",
    "name": "Boat Neck with Twin Side Notches",
    "image": "/images/neck-designs/FULL_F007.png",
    "tags": [
      "boat"
    ]
  },
  {
    "id": "FULL_F008",
    "code": "F008",
    "section": "FRONT & BACK",
    "name": "Classic Square Neck",
    "image": "/images/neck-designs/FULL_F008.png",
    "tags": [
      "square"
    ]
  },
  {
    "id": "FULL_F009",
    "code": "F009",
    "section": "FRONT & BACK",
    "name": "Wide Shallow Square Neck",
    "image": "/images/neck-designs/FULL_F009.png",
    "tags": [
      "square"
    ]
  },
  {
    "id": "FULL_F010",
    "code": "F010",
    "section": "FRONT & BACK",
    "name": "Narrow Deep Square Neck",
    "image": "/images/neck-designs/FULL_F010.png",
    "tags": [
      "square"
    ]
  },
  {
    "id": "FULL_F011",
    "code": "F011",
    "section": "FRONT & BACK",
    "name": "Soft Rounded-Corner Square Neck",
    "image": "/images/neck-designs/FULL_F011.png",
    "tags": [
      "square",
      "round"
    ]
  },
  {
    "id": "FULL_F012",
    "code": "F012",
    "section": "FRONT & BACK",
    "name": "Trapezoid Wide-Base Square Neck",
    "image": "/images/neck-designs/FULL_F012.png",
    "tags": [
      "square"
    ]
  },
  {
    "id": "FULL_F013",
    "code": "F013",
    "section": "FRONT & BACK",
    "name": "Tapered Narrow-Base Square Neck",
    "image": "/images/neck-designs/FULL_F013.png",
    "tags": [
      "square"
    ]
  },
  {
    "id": "FULL_F014",
    "code": "F014",
    "section": "FRONT & BACK",
    "name": "Wide Shallow V-Neck",
    "image": "/images/neck-designs/FULL_F014.png",
    "tags": [
      "v-neck"
    ]
  },
  {
    "id": "FULL_F015",
    "code": "F015",
    "section": "FRONT & BACK",
    "name": "Deep Narrow Plunge V-Neck",
    "image": "/images/neck-designs/FULL_F015.png",
    "tags": [
      "v-neck"
    ]
  },
  {
    "id": "FULL_F016",
    "code": "F016",
    "section": "FRONT & BACK",
    "name": "Curved-Edge Soft V-Neck",
    "image": "/images/neck-designs/FULL_F016.png",
    "tags": [
      "v-neck"
    ]
  },
  {
    "id": "FULL_F017",
    "code": "F017",
    "section": "FRONT & BACK",
    "name": "Concave Flare V-Neck",
    "image": "/images/neck-designs/FULL_F017.png",
    "tags": [
      "v-neck"
    ]
  },
  {
    "id": "FULL_F018",
    "code": "F018",
    "section": "FRONT & BACK",
    "name": "Wide Shallow Sweetheart Neck",
    "image": "/images/neck-designs/FULL_F018.png",
    "tags": [
      "sweetheart"
    ]
  },
  {
    "id": "FULL_F019",
    "code": "F019",
    "section": "FRONT & BACK",
    "name": "Classic Paan Leaf Neck",
    "image": "/images/neck-designs/FULL_F019.png",
    "tags": [
      "round"
    ]
  },
  {
    "id": "FULL_F020",
    "code": "F020",
    "section": "FRONT & BACK",
    "name": "Narrow Pointed Almond Neck",
    "image": "/images/neck-designs/FULL_F020.png",
    "tags": [
      "round"
    ]
  },
  {
    "id": "FULL_F021",
    "code": "F021",
    "section": "FRONT & BACK",
    "name": "Classic Pentagonal Neck",
    "image": "/images/neck-designs/FULL_F021.png",
    "tags": [
      "square"
    ]
  },
  {
    "id": "FULL_F022",
    "code": "F022",
    "section": "FRONT & BACK",
    "name": "Triple-Arch Scallop Neck",
    "image": "/images/neck-designs/FULL_F022.png",
    "tags": [
      "scallop",
      "round"
    ]
  },
  {
    "id": "FULL_F023",
    "code": "F023",
    "section": "FRONT & BACK",
    "name": "Five-Arch Scallop Neck",
    "image": "/images/neck-designs/FULL_F023.png",
    "tags": [
      "scallop",
      "round"
    ]
  },
  {
    "id": "FULL_F024",
    "code": "F024",
    "section": "FRONT & BACK",
    "name": "Seven-Arch Fine Scallop Neck",
    "image": "/images/neck-designs/FULL_F024.png",
    "tags": [
      "scallop",
      "round"
    ]
  },
  {
    "id": "FULL_F025",
    "code": "F025",
    "section": "FRONT & BACK",
    "name": "Scalloped-Bottom Square Neck",
    "image": "/images/neck-designs/FULL_F025.png",
    "tags": [
      "square",
      "scallop"
    ]
  },
  {
    "id": "FULL_F026",
    "code": "F026",
    "section": "FRONT & BACK",
    "name": "Star Three-Point Crown Neck",
    "image": "/images/neck-designs/FULL_F026.png",
    "tags": [
      "diamond"
    ]
  },
  {
    "id": "FULL_F027",
    "code": "F027",
    "section": "FRONT & BACK",
    "name": "Starburst Multi-Point Neck",
    "image": "/images/neck-designs/FULL_F027.png",
    "tags": [
      "diamond"
    ]
  },
  {
    "id": "FULL_F028",
    "code": "F028",
    "section": "FRONT & BACK",
    "name": "Narrow Teardrop Keyhole Neck",
    "image": "/images/neck-designs/FULL_F028.png",
    "tags": [
      "keyhole"
    ]
  },
  {
    "id": "FULL_F029",
    "code": "F029",
    "section": "FRONT & BACK",
    "name": "Wide Teardrop Keyhole Neck",
    "image": "/images/neck-designs/FULL_F029.png",
    "tags": [
      "keyhole"
    ]
  },
  {
    "id": "FULL_F030",
    "code": "F030",
    "section": "FRONT & BACK",
    "name": "Round Keyhole Neck",
    "image": "/images/neck-designs/FULL_F030.png",
    "tags": [
      "keyhole",
      "round"
    ]
  },
  {
    "id": "FULL_F031",
    "code": "F031",
    "section": "FRONT & BACK",
    "name": "Diamond Keyhole Neck",
    "image": "/images/neck-designs/FULL_F031.png",
    "tags": [
      "keyhole",
      "diamond"
    ]
  },
  {
    "id": "FULL_F032",
    "code": "F032",
    "section": "FRONT & BACK",
    "name": "Vertical I-Slit Keyhole Neck",
    "image": "/images/neck-designs/FULL_F032.png",
    "tags": [
      "keyhole"
    ]
  },
  {
    "id": "FULL_F033",
    "code": "F033",
    "section": "FRONT & BACK",
    "name": "Off-Shoulder V-Neck",
    "image": "/images/neck-designs/FULL_F033.png",
    "tags": [
      "v-neck",
      "off-shoulder"
    ]
  },
  {
    "id": "FULL_F034",
    "code": "F034",
    "section": "FRONT & BACK",
    "name": "Off-Shoulder Wide Scoop Neck",
    "image": "/images/neck-designs/FULL_F034.png",
    "tags": [
      "boat",
      "off-shoulder",
      "round"
    ]
  },
  {
    "id": "FULL_F035",
    "code": "F035",
    "section": "FRONT & BACK",
    "name": "V-Neck with Twin Horizontal Bars",
    "image": "/images/neck-designs/FULL_F035.png",
    "tags": [
      "v-neck",
      "strappy"
    ]
  },
  {
    "id": "FULL_F036",
    "code": "F036",
    "section": "FRONT & BACK",
    "name": "U-Neck with Twin Horizontal Bars",
    "image": "/images/neck-designs/FULL_F036.png",
    "tags": [
      "strappy",
      "round"
    ]
  },
  {
    "id": "FULL_F037",
    "code": "F037",
    "section": "FRONT & BACK",
    "name": "Stepped Two-Tier Temple Neck",
    "image": "/images/neck-designs/FULL_F037.png",
    "tags": [
      "square",
      "dori"
    ]
  },
  {
    "id": "FULL_F038",
    "code": "F038",
    "section": "FRONT & BACK",
    "name": "Stepped Three-Tier Temple Neck",
    "image": "/images/neck-designs/FULL_F038.png",
    "tags": [
      "square",
      "dori"
    ]
  },
  {
    "id": "FULL_F039",
    "code": "F039",
    "section": "FRONT & BACK",
    "name": "Trefoil Clover Three-Lobe Neck",
    "image": "/images/neck-designs/FULL_F039.png",
    "tags": [
      "scallop"
    ]
  },
  {
    "id": "FULL_F040",
    "code": "F040",
    "section": "FRONT & BACK",
    "name": "Horseshoe Omega Curved Neck",
    "image": "/images/neck-designs/FULL_F040.png",
    "tags": [
      "round"
    ]
  },
  {
    "id": "FULL_F041",
    "code": "F041",
    "section": "FRONT & BACK",
    "name": "Pagoda Arch with Center Drop Neck",
    "image": "/images/neck-designs/FULL_F041.png",
    "tags": [
      "keyhole",
      "round"
    ]
  },
  {
    "id": "FULL_F042",
    "code": "F042",
    "section": "FRONT & BACK",
    "name": "Framed Double-U Cutout Band Neck",
    "image": "/images/neck-designs/FULL_F042.png",
    "tags": [
      "square",
      "keyhole"
    ]
  },
  {
    "id": "FULL_F043",
    "code": "F043",
    "section": "FRONT & BACK",
    "name": "Baroque Shield Crest Neck",
    "image": "/images/neck-designs/FULL_F043.png",
    "tags": [
      "diamond",
      "strappy"
    ]
  },
  {
    "id": "FULL_F044",
    "code": "F044",
    "section": "FRONT & BACK",
    "name": "Scalloped Edge V-Neck",
    "image": "/images/neck-designs/FULL_F044.png",
    "tags": [
      "v-neck",
      "scallop"
    ]
  },
  {
    "id": "FULL_F045",
    "code": "F045",
    "section": "FRONT & BACK",
    "name": "Square Neck with Center U-Dip",
    "image": "/images/neck-designs/FULL_F045.png",
    "tags": [
      "square"
    ]
  },
  {
    "id": "FULL_F046",
    "code": "F046",
    "section": "FRONT & BACK",
    "name": "Boat Neck with Twin Teardrops",
    "image": "/images/neck-designs/FULL_F046.png",
    "tags": [
      "boat",
      "keyhole"
    ]
  },
  {
    "id": "FULL_F047",
    "code": "F047",
    "section": "FRONT & BACK",
    "name": "Framed Double-Square Cutout Band",
    "image": "/images/neck-designs/FULL_F047.png",
    "tags": [
      "square",
      "keyhole"
    ]
  },
  {
    "id": "FULL_F048",
    "code": "F048",
    "section": "FRONT & BACK",
    "name": "Wide Square with Twin Vertical Bars",
    "image": "/images/neck-designs/FULL_F048.png",
    "tags": [
      "square",
      "strappy"
    ]
  },
  {
    "id": "FULL_F049",
    "code": "F049",
    "section": "FRONT & BACK",
    "name": "Sweetheart with Center Keyhole Drop",
    "image": "/images/neck-designs/FULL_F049.png",
    "tags": [
      "sweetheart",
      "keyhole"
    ]
  },
  {
    "id": "FULL_F050",
    "code": "F050",
    "section": "FRONT & BACK",
    "name": "Boat Neck with Wide Horizontal Diamond",
    "image": "/images/neck-designs/FULL_F050.png",
    "tags": [
      "boat",
      "diamond"
    ]
  },
  {
    "id": "FULL_F051",
    "code": "F051",
    "section": "FRONT & BACK",
    "name": "Scalloped Five-Wave Boat Neck",
    "image": "/images/neck-designs/FULL_F051.png",
    "tags": [
      "boat",
      "scallop"
    ]
  },
  {
    "id": "FULL_F052",
    "code": "F052",
    "section": "FRONT & BACK",
    "name": "Twin-Notch Crown U-Neck",
    "image": "/images/neck-designs/FULL_F052.png",
    "tags": [
      "diamond",
      "round"
    ]
  },
  {
    "id": "FULL_F053",
    "code": "F053",
    "section": "FRONT & BACK",
    "name": "Square Neck with Single Horizontal Bar",
    "image": "/images/neck-designs/FULL_F053.png",
    "tags": [
      "square",
      "strappy"
    ]
  },
  {
    "id": "FULL_F054",
    "code": "F054",
    "section": "FRONT & BACK",
    "name": "Flared Star-Corner Square Neck",
    "image": "/images/neck-designs/FULL_F054.png",
    "tags": [
      "square",
      "diamond"
    ]
  },
  {
    "id": "FULL_F055",
    "code": "F055",
    "section": "FRONT & BACK",
    "name": "Gullwing Double-Arch Neck",
    "image": "/images/neck-designs/FULL_F055.png",
    "tags": [
      "round"
    ]
  },
  {
    "id": "FULL_F056",
    "code": "F056",
    "section": "FRONT & BACK",
    "name": "Square Neck with Criss-Cross Straps",
    "image": "/images/neck-designs/FULL_F056.png",
    "tags": [
      "square",
      "strappy"
    ]
  },
  {
    "id": "FULL_F057",
    "code": "F057",
    "section": "FRONT & BACK",
    "name": "High Round with Triple-Diamond Chain",
    "image": "/images/neck-designs/FULL_F057.png",
    "tags": [
      "diamond",
      "round"
    ]
  }
];

export const FRONT_COMPATIBLE_DESIGNS: readonly NeckDesignCatalogItem[] =
  NECK_DESIGN_CATALOG.filter((d) => d.section === 'FRONT' || d.section === 'FRONT & BACK');

export const BACK_COMPATIBLE_DESIGNS: readonly NeckDesignCatalogItem[] =
  NECK_DESIGN_CATALOG.filter((d) => d.section === 'BACK' || d.section === 'FRONT & BACK');

export function findNeckDesignById(id: string | undefined): NeckDesignCatalogItem | undefined {
  if (!id) return undefined;
  return NECK_DESIGN_CATALOG.find((d) => d.id === id);
}

export function formatCatalogueDisplayCode(item: Pick<NeckDesignCatalogItem, 'code' | 'section'>): string {
  return item.section === 'FRONT & BACK' ? `${item.code} (F&B)` : item.code;
}

export function formatCombinedCatalogueSummary(
  frontCode?: string,
  backCode?: string
): string {
  const parts: string[] = [];
  if (frontCode) parts.push(`Front: ${frontCode}`);
  if (backCode) parts.push(`Back: ${backCode}`);
  return parts.join(' | ');
}

/**
 * Tailor-curated Front -> Back recommendation engine.
 * Suggests the best-matching Back (and Front & Back) designs whenever a Front design is selected.
 */
const PAIRING_RULES: Record<
  string,
  { preferredIds: string[]; preferredTags: string[]; reason: string }
> = {
  sweetheart: {
    preferredIds: ['B054', 'B001', 'B015', 'B004', 'B039', 'B053', 'FULL_F002', 'B045'],
    preferredTags: ['dori', 'sweetheart', 'scallop', 'round'],
    reason: 'Classic Bridal Sweetheart Pairing',
  },
  collar: {
    preferredIds: ['B003', 'FULL_F028', 'B006', 'B009', 'B026', 'B023', 'FULL_F030', 'B035'],
    preferredTags: ['keyhole', 'diamond'],
    reason: 'Balances High Collar Front',
  },
  boat: {
    preferredIds: ['B056', 'B006', 'B003', 'B013', 'B012', 'FULL_F005', 'B027', 'FULL_F029'],
    preferredTags: ['keyhole', 'diamond', 'boat', 'scallop'],
    reason: 'Tailored for Boat Neck Shoulders',
  },
  halter: {
    preferredIds: ['B036', 'B037', 'B038', 'B025', 'B016', 'B017', 'B023', 'B002'],
    preferredTags: ['halter', 'strappy', 'dori'],
    reason: 'Seamless Halter-to-Back Fit',
  },
  scallop: {
    preferredIds: ['B039', 'B040', 'FULL_F023', 'FULL_F024', 'B043', 'B044', 'FULL_F044', 'B001'],
    preferredTags: ['scallop', 'dori'],
    reason: 'Matching Scalloped Edge Trim',
  },
  'v-neck': {
    preferredIds: ['B002', 'B051', 'B053', 'B021', 'FULL_F035', 'B040', 'B016', 'B015'],
    preferredTags: ['v-neck', 'dori', 'strappy'],
    reason: 'Mirrors Front V-Line Silhouette',
  },
  square: {
    preferredIds: ['B034', 'B020', 'B052', 'B014', 'B057', 'FULL_F008', 'B049', 'FULL_F053'],
    preferredTags: ['square', 'strappy'],
    reason: 'Matching Geometric Square Cut',
  },
  'off-shoulder': {
    preferredIds: ['FULL_F033', 'FULL_F034', 'B025', 'B016', 'B019', 'B001', 'B002', 'B024'],
    preferredTags: ['off-shoulder', 'dori', 'strappy'],
    reason: 'Aligns with Off-Shoulder Cut',
  },
  asymmetric: {
    preferredIds: ['B047', 'B048', 'B025', 'B016', 'B023', 'B002', 'FULL_F033', 'B036'],
    preferredTags: ['asymmetric', 'strappy', 'dori'],
    reason: 'Modern Asymmetric Back Match',
  },
  strappy: {
    preferredIds: ['B016', 'B017', 'B019', 'B021', 'B052', 'FULL_F035', 'FULL_F036', 'B057'],
    preferredTags: ['strappy', 'dori'],
    reason: 'Matching Strappy Detail',
  },
  keyhole: {
    preferredIds: ['B003', 'B006', 'B009', 'B011', 'B046', 'FULL_F028', 'B027', 'B033'],
    preferredTags: ['keyhole', 'diamond'],
    reason: 'Harmonizes with Front Keyhole',
  },
  diamond: {
    preferredIds: ['B006', 'B007', 'B008', 'B033', 'B041', 'B042', 'FULL_F031', 'B030'],
    preferredTags: ['diamond', 'keyhole'],
    reason: 'Matching Geometric Motif',
  },
  round: {
    preferredIds: ['B001', 'B015', 'B053', 'B003', 'B011', 'B045', 'FULL_F002', 'B004'],
    preferredTags: ['dori', 'round', 'keyhole'],
    reason: 'Best-Selling Classic Back Match',
  },
};

const TAG_PRIORITY = [
  'halter',
  'off-shoulder',
  'asymmetric',
  'collar',
  'boat',
  'scallop',
  'sweetheart',
  'square',
  'v-neck',
  'strappy',
  'diamond',
  'keyhole',
  'round',
];

export function getRecommendedBackDesigns(
  frontId: string | undefined,
  limit = 8
): BackDesignRecommendation[] {
  const front = findNeckDesignById(frontId);
  if (!front) return [];

  const primaryTag =
    TAG_PRIORITY.find((t) => front.tags.includes(t)) || front.tags[0] || 'round';
  const rule = PAIRING_RULES[primaryTag] || PAIRING_RULES.round;

  const scored: BackDesignRecommendation[] = [];

  for (const candidate of BACK_COMPATIBLE_DESIGNS) {
    let score = 0;
    let reason = rule.reason;

    // If the user selected a reversible FRONT & BACK design, offer the exact matching pair as #1
    if (front.section === 'FRONT & BACK' && candidate.id === front.id) {
      score += 120;
      reason = 'Exact Matching Front & Back Set';
    }

    const prefIdx = rule.preferredIds.indexOf(candidate.id);
    if (prefIdx !== -1) {
      score += 100 - prefIdx * 6;
    }

    // Tag overlap bonus
    const sharedPrefTags = candidate.tags.filter((t) => rule.preferredTags.includes(t));
    score += sharedPrefTags.length * 14;

    const sharedFrontTags = candidate.tags.filter((t) => front.tags.includes(t));
    score += sharedFrontTags.length * 8;

    // Slight preference for dedicated BACK designs so recommendations feel rich & tailored
    if (candidate.section === 'BACK') {
      score += 5;
    }

    if (score > 0) {
      scored.push({ design: candidate, reason, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit);
}
